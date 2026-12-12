-- a booking can hold a room, chair or station. the desk books through this function because only owners
-- and admins write allocations directly, and the capacity check has to see every other booking at once
begin;

-- capacity above one lets several bookings share a resource, so a start time alone cannot be unique
alter table public.resource_allocations drop constraint if exists resource_allocations_resource_start_key;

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

  -- locking the resource makes two desks booking the last slot take turns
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

  insert into public.resource_allocations (tenant_id, resource_id, appointment_id, starts_at, ends_at)
  values (p_tenant_id, p_resource_id, p_appointment_id, v_appointment.starts_at, v_appointment.ends_at);
end;
$$;

-- a moved appointment takes its resource with it, so the old time is free again
create or replace function public.sync_resource_allocation_window()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.resource_allocations
  set starts_at = new.starts_at, ends_at = new.ends_at
  where appointment_id = new.id;
  return new;
end;
$$;

drop trigger if exists sync_resource_allocation_window on public.appointments;
create trigger sync_resource_allocation_window
  after update of starts_at, ends_at on public.appointments
  for each row
  when (old.starts_at is distinct from new.starts_at or old.ends_at is distinct from new.ends_at)
  execute function public.sync_resource_allocation_window();

revoke all on function public.allocate_appointment_resource(uuid, uuid, uuid) from public, anon;
grant execute on function public.allocate_appointment_resource(uuid, uuid, uuid) to authenticated, service_role;
revoke all on function public.sync_resource_allocation_window() from public, anon, authenticated;

commit;
