-- a resource can be blocked for a stretch (repairs, a private event) without closing the whole business
begin;

create table if not exists public.resource_closures (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete cascade,
  resource_id uuid not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  reason text,
  constraint resource_closures_valid_window check (ends_at > starts_at),
  constraint resource_closures_resource_fkey foreign key (tenant_id, resource_id)
    references public.resources (tenant_id, id) on delete cascade
);

create index if not exists resource_closures_resource_window_idx
  on public.resource_closures (tenant_id, resource_id, starts_at, ends_at);

alter table public.resource_closures enable row level security;
revoke all on public.resource_closures from anon;
grant select, insert, update, delete on public.resource_closures to authenticated;
grant select, insert, update, delete on public.resource_closures to service_role;

create policy resource_closures_tenant_read on public.resource_closures
  for select to authenticated
  using (
    public.is_platform_admin()
    or exists (
      select 1 from public.tenant_memberships tm
      where tm.tenant_id = resource_closures.tenant_id and tm.profile_id = (select auth.uid())
    )
  );

create policy resource_closures_owner_admin_manage on public.resource_closures
  for all to authenticated
  using (
    public.is_platform_admin()
    or exists (
      select 1 from public.tenant_memberships tm
      where tm.tenant_id = resource_closures.tenant_id and tm.profile_id = (select auth.uid())
        and tm.role in ('owner', 'admin')
    )
  )
  with check (
    public.is_platform_admin()
    or exists (
      select 1 from public.tenant_memberships tm
      where tm.tenant_id = resource_closures.tenant_id and tm.profile_id = (select auth.uid())
        and tm.role in ('owner', 'admin')
    )
  );

-- someone limited to some branches only sees the closures of those branches' resources
create policy resource_closures_branch_scope on public.resource_closures
  as restrictive for all to authenticated
  using (
    exists (
      select 1 from public.resources r
      where r.tenant_id = resource_closures.tenant_id and r.id = resource_closures.resource_id
        and public.branch_visible(r.tenant_id, r.branch_id)
    )
  )
  with check (
    exists (
      select 1 from public.resources r
      where r.tenant_id = resource_closures.tenant_id and r.id = resource_closures.resource_id
        and public.branch_visible(r.tenant_id, r.branch_id)
    )
  );

create trigger block_suspended_tenant_writes
  before insert or update or delete on public.resource_closures
  for each row execute function public.block_suspended_tenant_writes();

-- a blocked resource is never picked for a booking in that time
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
        and not exists (
          select 1 from public.resource_closures c
          where c.resource_id = r.id and c.tenant_id = r.tenant_id
            and c.starts_at < v_appointment.ends_at and c.ends_at > v_appointment.starts_at
        )
      order by r.name, r.id
    loop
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

-- the same for a resource picked by hand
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
  if exists (
    select 1 from public.resource_closures c
    where c.resource_id = p_resource_id and c.tenant_id = p_tenant_id
      and c.starts_at < v_appointment.ends_at and c.ends_at > v_appointment.starts_at
  ) then
    raise exception 'RESOURCE_UNAVAILABLE: That resource is blocked at that time. Choose another resource or time.' using errcode = 'P0001';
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

commit;
