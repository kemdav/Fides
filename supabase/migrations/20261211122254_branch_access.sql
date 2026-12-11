-- location-based access: an admin, receptionist or staff member can be limited to some branches.
-- a member with no rows here works across every branch, and the owner is never limited.
begin;

create table if not exists public.membership_branches (
  tenant_id  uuid not null,
  profile_id uuid not null,
  branch_id  uuid not null,
  created_at timestamptz not null default now(),
  primary key (tenant_id, profile_id, branch_id),
  foreign key (tenant_id, profile_id) references public.tenant_memberships (tenant_id, profile_id) on delete cascade,
  foreign key (tenant_id, branch_id) references public.branches (tenant_id, id) on delete cascade
);
create index if not exists membership_branches_branch_idx on public.membership_branches (branch_id);

alter table public.membership_branches enable row level security;
revoke all on public.membership_branches from anon, authenticated;
grant select on public.membership_branches to authenticated;

-- people in the business can see who works where; changes go through set_member_branches only
drop policy if exists membership_branches_select on public.membership_branches;
create policy membership_branches_select on public.membership_branches
  for select to authenticated
  using (
    (select public.is_platform_admin())
    or exists (
      select 1 from public.tenant_memberships m
      where m.tenant_id = membership_branches.tenant_id and m.profile_id = (select auth.uid())
        and m.role in ('owner', 'admin', 'receptionist', 'staff')
    )
  );

-- true unless the signed-in person is limited to other branches of this business.
-- server calls with the service key have no user, so they are never limited here and check in code
create or replace function public.branch_visible(p_tenant_id uuid, p_branch_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select not exists (
      select 1 from public.membership_branches mb
      where mb.tenant_id = p_tenant_id and mb.profile_id = (select auth.uid())
    )
    or exists (
      select 1 from public.membership_branches mb
      where mb.tenant_id = p_tenant_id and mb.profile_id = (select auth.uid()) and mb.branch_id = p_branch_id
    );
$$;

create or replace function public.staff_visible(p_tenant_id uuid, p_staff_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_staff_id is null or coalesce((
    select public.branch_visible(p_tenant_id, s.branch_id) from public.staff_members s
    where s.tenant_id = p_tenant_id and s.id = p_staff_id
  ), true);
$$;

create or replace function public.appointment_visible(p_tenant_id uuid, p_appointment_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_appointment_id is null or coalesce((
    select public.branch_visible(p_tenant_id, a.branch_id) from public.appointments a
    where a.tenant_id = p_tenant_id and a.id = p_appointment_id
  ), true);
$$;

create or replace function public.shift_visible(p_tenant_id uuid, p_shift_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
    select public.staff_visible(p_tenant_id, s.staff_id) from public.shifts s
    where s.tenant_id = p_tenant_id and s.id = p_shift_id
  ), true);
$$;

revoke all on function public.branch_visible(uuid, uuid) from public, anon;
revoke all on function public.staff_visible(uuid, uuid) from public, anon;
revoke all on function public.appointment_visible(uuid, uuid) from public, anon;
revoke all on function public.shift_visible(uuid, uuid) from public, anon;
grant execute on function public.branch_visible(uuid, uuid) to authenticated, service_role;
grant execute on function public.staff_visible(uuid, uuid) to authenticated, service_role;
grant execute on function public.appointment_visible(uuid, uuid) to authenticated, service_role;
grant execute on function public.shift_visible(uuid, uuid) to authenticated, service_role;

-- restrictive policies narrow every existing permissive one, so reads and direct writes stop at the branch
drop policy if exists appointments_branch_scope on public.appointments;
create policy appointments_branch_scope on public.appointments as restrictive
  for all to authenticated
  using (public.branch_visible(tenant_id, branch_id))
  with check (public.branch_visible(tenant_id, branch_id));

drop policy if exists appointment_services_branch_scope on public.appointment_services;
create policy appointment_services_branch_scope on public.appointment_services as restrictive
  for all to authenticated
  using (public.appointment_visible(tenant_id, appointment_id))
  with check (public.appointment_visible(tenant_id, appointment_id));

drop policy if exists payments_branch_scope on public.payments;
create policy payments_branch_scope on public.payments as restrictive
  for all to authenticated
  using (public.appointment_visible(tenant_id, appointment_id))
  with check (public.appointment_visible(tenant_id, appointment_id));

drop policy if exists staff_members_branch_scope on public.staff_members;
create policy staff_members_branch_scope on public.staff_members as restrictive
  for all to authenticated
  using (public.branch_visible(tenant_id, branch_id))
  with check (public.branch_visible(tenant_id, branch_id));

drop policy if exists resources_branch_scope on public.resources;
create policy resources_branch_scope on public.resources as restrictive
  for all to authenticated
  using (public.branch_visible(tenant_id, branch_id))
  with check (public.branch_visible(tenant_id, branch_id));

drop policy if exists business_hours_branch_scope on public.business_hours;
create policy business_hours_branch_scope on public.business_hours as restrictive
  for all to authenticated
  using (public.branch_visible(tenant_id, branch_id))
  with check (public.branch_visible(tenant_id, branch_id));

drop policy if exists shifts_branch_scope on public.shifts;
create policy shifts_branch_scope on public.shifts as restrictive
  for all to authenticated
  using (public.staff_visible(tenant_id, staff_id))
  with check (public.staff_visible(tenant_id, staff_id));

drop policy if exists breaks_branch_scope on public.breaks;
create policy breaks_branch_scope on public.breaks as restrictive
  for all to authenticated
  using (public.shift_visible(tenant_id, shift_id))
  with check (public.shift_visible(tenant_id, shift_id));

drop policy if exists leaves_branch_scope on public.leaves;
create policy leaves_branch_scope on public.leaves as restrictive
  for all to authenticated
  using (public.staff_visible(tenant_id, staff_id))
  with check (public.staff_visible(tenant_id, staff_id));

-- database functions run as their owner and skip row security, so the same rule is checked on every write
create or replace function public.enforce_branch_scope()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_new boolean := true;
  v_old boolean := true;
begin
  if (select auth.uid()) is null then
    if tg_op = 'DELETE' then return old; end if;
    return new;
  end if;
  -- each table names its branch differently, so every case reads only its own columns
  if tg_table_name in ('appointments', 'staff_members', 'resources', 'business_hours') then
    if tg_op <> 'DELETE' then v_new := public.branch_visible(new.tenant_id, new.branch_id); end if;
    if tg_op <> 'INSERT' then v_old := public.branch_visible(old.tenant_id, old.branch_id); end if;
  elsif tg_table_name = 'payments' then
    if tg_op <> 'DELETE' then v_new := public.appointment_visible(new.tenant_id, new.appointment_id); end if;
    if tg_op <> 'INSERT' then v_old := public.appointment_visible(old.tenant_id, old.appointment_id); end if;
  elsif tg_table_name in ('shifts', 'leaves') then
    if tg_op <> 'DELETE' then v_new := public.staff_visible(new.tenant_id, new.staff_id); end if;
    if tg_op <> 'INSERT' then v_old := public.staff_visible(old.tenant_id, old.staff_id); end if;
  end if;
  -- moving a row out of a branch they cannot see is refused as well as moving one into it
  if not (v_new and v_old) then
    raise exception 'branch_access_denied' using errcode = 'P0001';
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;
revoke all on function public.enforce_branch_scope() from public, anon, authenticated;

drop trigger if exists enforce_branch_scope on public.appointments;
create trigger enforce_branch_scope before insert or update or delete on public.appointments
  for each row execute function public.enforce_branch_scope();
drop trigger if exists enforce_branch_scope on public.staff_members;
create trigger enforce_branch_scope before insert or update or delete on public.staff_members
  for each row execute function public.enforce_branch_scope();
drop trigger if exists enforce_branch_scope on public.resources;
create trigger enforce_branch_scope before insert or update or delete on public.resources
  for each row execute function public.enforce_branch_scope();
drop trigger if exists enforce_branch_scope on public.business_hours;
create trigger enforce_branch_scope before insert or update or delete on public.business_hours
  for each row execute function public.enforce_branch_scope();
drop trigger if exists enforce_branch_scope on public.payments;
create trigger enforce_branch_scope before insert or update or delete on public.payments
  for each row execute function public.enforce_branch_scope();
drop trigger if exists enforce_branch_scope on public.shifts;
create trigger enforce_branch_scope before insert or update or delete on public.shifts
  for each row execute function public.enforce_branch_scope();
drop trigger if exists enforce_branch_scope on public.leaves;
create trigger enforce_branch_scope before insert or update or delete on public.leaves
  for each row execute function public.enforce_branch_scope();

-- an empty list means every branch. only an owner or an admin who is not limited can change it
create or replace function public.set_member_branches(p_tenant_id uuid, p_profile_id uuid, p_branch_ids uuid[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role public.app_role;
  v_ids uuid[] := coalesce(p_branch_ids, '{}');
begin
  perform public.assert_tenant_manager(p_tenant_id);
  if (select auth.uid()) is not null and exists (
    select 1 from public.membership_branches mb
    where mb.tenant_id = p_tenant_id and mb.profile_id = (select auth.uid())
  ) then
    raise exception 'branch_scope_manager_limited' using errcode = 'P0001';
  end if;
  if p_profile_id = (select auth.uid()) then
    raise exception 'branch_scope_self' using errcode = 'P0001';
  end if;

  select m.role into v_role from public.tenant_memberships m
  where m.tenant_id = p_tenant_id and m.profile_id = p_profile_id;
  if v_role is null then
    raise exception 'member_not_found' using errcode = 'P0001';
  end if;
  if v_role not in ('admin', 'receptionist', 'staff') then
    raise exception 'branch_scope_not_allowed' using errcode = 'P0001';
  end if;
  if exists (
    select 1 from unnest(v_ids) as wanted(id)
    where not exists (select 1 from public.branches b where b.tenant_id = p_tenant_id and b.id = wanted.id and b.active)
  ) then
    raise exception 'branch_not_found' using errcode = 'P0001';
  end if;

  delete from public.membership_branches where tenant_id = p_tenant_id and profile_id = p_profile_id;
  insert into public.membership_branches (tenant_id, profile_id, branch_id)
  select distinct p_tenant_id, p_profile_id, wanted.id from unnest(v_ids) as wanted(id);
end;
$$;
revoke all on function public.set_member_branches(uuid, uuid, uuid[]) from public, anon;
grant execute on function public.set_member_branches(uuid, uuid, uuid[]) to authenticated, service_role;

commit;
