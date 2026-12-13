-- online bookings and walk-ins reserve a resource on their own, and a moved booking has to fit
begin;

-- picks a free resource for every service of a booking that has resources linked to it.
-- a service nobody linked a resource to needs none, so businesses that do not use resources see no change.
create or replace function public.reserve_resources_for_appointment(p_appointment_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_appointment record;
  v_service uuid;
  v_resource record;
  v_used integer;
  v_reserved boolean;
begin
  select a.id, a.tenant_id, a.branch_id, a.starts_at, a.ends_at, a.status into v_appointment
  from public.appointments a
  where a.id = p_appointment_id;
  if not found or v_appointment.status in ('cancelled', 'rejected', 'expired', 'no_show') then
    return;
  end if;

  for v_service in
    select s.service_id
    from public.appointment_services s
    where s.appointment_id = p_appointment_id and s.service_id is not null
    union
    select pi.service_id
    from public.appointment_services s
    join public.package_items pi on pi.package_id = s.package_id and pi.tenant_id = s.tenant_id
    where s.appointment_id = p_appointment_id and s.package_id is not null
  loop
    -- already covered by a resource this booking holds
    if exists (
      select 1
      from public.resource_allocations ra
      join public.service_resources sr on sr.resource_id = ra.resource_id and sr.tenant_id = ra.tenant_id
      where ra.appointment_id = p_appointment_id and sr.service_id = v_service
    ) then
      continue;
    end if;

    v_reserved := false;
    for v_resource in
      select r.id, r.capacity
      from public.resources r
      join public.service_resources sr on sr.resource_id = r.id and sr.tenant_id = r.tenant_id
      where sr.service_id = v_service
        and r.tenant_id = v_appointment.tenant_id
        and r.active
        and r.branch_id = v_appointment.branch_id
      order by r.name, r.id
    loop
      -- locking the resource makes two bookings for the last place take turns
      perform 1 from public.resources r where r.id = v_resource.id for update;
      select count(*) into v_used
      from public.resource_allocations ra
      join public.appointments a on a.id = ra.appointment_id
      where ra.resource_id = v_resource.id
        and ra.appointment_id <> p_appointment_id
        and a.status not in ('cancelled', 'rejected', 'expired', 'no_show')
        and ra.starts_at < v_appointment.ends_at
        and ra.ends_at > v_appointment.starts_at;
      if v_used < v_resource.capacity then
        insert into public.resource_allocations (tenant_id, resource_id, appointment_id, starts_at, ends_at)
        values (v_appointment.tenant_id, v_resource.id, p_appointment_id, v_appointment.starts_at, v_appointment.ends_at);
        v_reserved := true;
        exit;
      end if;
    end loop;

    -- no linked resource at this branch means the service needs none
    if not v_reserved and exists (
      select 1
      from public.resources r
      join public.service_resources sr on sr.resource_id = r.id and sr.tenant_id = r.tenant_id
      where sr.service_id = v_service
        and r.tenant_id = v_appointment.tenant_id
        and r.active
        and r.branch_id = v_appointment.branch_id
    ) then
      raise exception 'RESOURCE_FULL: That resource is fully booked at that time. Choose another resource or time.'
        using errcode = 'P0001';
    end if;
  end loop;
end;
$$;

revoke all on function public.reserve_resources_for_appointment(uuid) from public, anon, authenticated;
grant execute on function public.reserve_resources_for_appointment(uuid) to service_role;

-- runs when the booking's own transaction commits, so every path that saves service lines is covered
-- and a full resource refuses the whole booking
create or replace function public.reserve_resources_after_lines()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.reserve_resources_for_appointment(new.appointment_id);
  return null;
end;
$$;
revoke all on function public.reserve_resources_after_lines() from public, anon, authenticated;

drop trigger if exists reserve_resources_after_lines on public.appointment_services;
create constraint trigger reserve_resources_after_lines
  after insert on public.appointment_services
  deferrable initially deferred
  for each row
  execute function public.reserve_resources_after_lines();

-- a resource chosen by hand replaces the automatic pick, then any other service is topped up
create or replace function public.allocate_appointment_resource(
  p_tenant_id uuid,
  p_appointment_id uuid,
  p_resource_id uuid
) returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_appointment record;
  v_resource record;
  v_used integer;
begin
  perform public.assert_tenant_operator(p_tenant_id);

  select a.branch_id, a.starts_at, a.ends_at into v_appointment
  from public.appointments a
  where a.id = p_appointment_id and a.tenant_id = p_tenant_id;
  if not found then
    raise exception 'RESOURCE_NO_BOOKING: This booking could not be found.' using errcode = 'P0001';
  end if;
  if not public.branch_visible(p_tenant_id, v_appointment.branch_id) then
    raise exception 'FORBIDDEN: this booking is at a branch you are not assigned to' using errcode = 'P0001';
  end if;

  select r.capacity, r.active, r.branch_id into v_resource
  from public.resources r
  where r.id = p_resource_id and r.tenant_id = p_tenant_id
  for update;
  if not found or not v_resource.active or v_resource.branch_id <> v_appointment.branch_id then
    raise exception 'RESOURCE_UNAVAILABLE: That resource is not available at this branch.' using errcode = 'P0001';
  end if;

  select count(*) into v_used
  from public.resource_allocations ra
  join public.appointments a on a.id = ra.appointment_id
  where ra.resource_id = p_resource_id
    and ra.appointment_id <> p_appointment_id
    and a.status not in ('cancelled', 'rejected', 'expired', 'no_show')
    and ra.starts_at < v_appointment.ends_at
    and ra.ends_at > v_appointment.starts_at;
  if v_used >= v_resource.capacity then
    raise exception 'RESOURCE_FULL: That resource is fully booked at that time. Choose another resource or time.' using errcode = 'P0001';
  end if;

  delete from public.resource_allocations where appointment_id = p_appointment_id and tenant_id = p_tenant_id;
  insert into public.resource_allocations (tenant_id, resource_id, appointment_id, starts_at, ends_at)
  values (p_tenant_id, p_resource_id, p_appointment_id, v_appointment.starts_at, v_appointment.ends_at);

  perform public.reserve_resources_for_appointment(p_appointment_id);
end;
$$;

-- a moved booking takes its resource along, and is refused when the resource is full at the new time
create or replace function public.sync_resource_allocation_window()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_allocation record;
  v_capacity integer;
  v_used integer;
begin
  if new.status in ('cancelled', 'rejected', 'expired', 'no_show') then
    return new;
  end if;
  for v_allocation in
    select ra.id, ra.resource_id from public.resource_allocations ra where ra.appointment_id = new.id
  loop
    select r.capacity into v_capacity from public.resources r where r.id = v_allocation.resource_id for update;
    select count(*) into v_used
    from public.resource_allocations ra
    join public.appointments a on a.id = ra.appointment_id
    where ra.resource_id = v_allocation.resource_id
      and ra.appointment_id <> new.id
      and a.status not in ('cancelled', 'rejected', 'expired', 'no_show')
      and ra.starts_at < new.ends_at
      and ra.ends_at > new.starts_at;
    if v_used >= v_capacity then
      raise exception 'RESOURCE_FULL: That resource is fully booked at that time. Choose another resource or time.'
        using errcode = 'P0001';
    end if;
    update public.resource_allocations set starts_at = new.starts_at, ends_at = new.ends_at where id = v_allocation.id;
  end loop;
  return new;
end;
$$;

commit;
