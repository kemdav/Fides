begin;

create table if not exists public.branches (
  id         uuid primary key default gen_random_uuid(),
  tenant_id  uuid not null references public.tenants (id) on delete cascade,
  name       text not null check (char_length(btrim(name)) between 1 and 80),
  address    text check (address is null or char_length(address) <= 300),
  phone      text check (phone is null or char_length(phone) <= 40),
  email      text check (email is null or char_length(email) <= 254),
  active     boolean not null default true,
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, id)
);

create unique index if not exists branches_one_default_per_tenant on public.branches (tenant_id) where is_default;
create unique index if not exists branches_name_per_tenant on public.branches (tenant_id, lower(btrim(name)));

drop trigger if exists set_updated_at on public.branches;
create trigger set_updated_at before update on public.branches
  for each row execute function public.set_updated_at();

insert into public.branches (tenant_id, name, is_default)
select t.id, 'Main', true from public.tenants t
where not exists (select 1 from public.branches b where b.tenant_id = t.id and b.is_default);

create or replace function public.create_default_branch()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.branches (tenant_id, name, is_default) values (new.id, 'Main', true)
  on conflict do nothing;
  return new;
end;
$$;
revoke all on function public.create_default_branch() from public, anon, authenticated;

drop trigger if exists create_default_branch on public.tenants;
create trigger create_default_branch after insert on public.tenants
  for each row execute function public.create_default_branch();

create or replace function public.tenant_branch_limit(p_tenant_id uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when public.tenant_plan_id(p_tenant_id) is null then null
    when not exists (select 1 from public.tier_features f
      where f.tier_id = public.tenant_plan_id(p_tenant_id) and f.feature_key = 'branches') then 1
    else (select f.limit_value + coalesce((
        select s.add_on_branches from public.subscriptions s
        where s.tenant_id = p_tenant_id and s.status in ('trialing', 'active', 'past_due')
        order by s.created_at desc limit 1), 0)
      from public.tier_features f
      where f.tier_id = public.tenant_plan_id(p_tenant_id) and f.feature_key = 'branches')
  end;
$$;

create or replace function public.tenant_add_on_branches(p_tenant_id uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select s.add_on_branches from public.subscriptions s
    where s.tenant_id = p_tenant_id and s.status in ('trialing', 'active', 'past_due')
    order by s.created_at desc limit 1), 0);
$$;

create or replace function public.enforce_branch_rules()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_active integer;
  v_limit integer;
begin
  if tg_op = 'UPDATE' and old.is_default and (new.is_default is distinct from old.is_default or new.active is false) then
    raise exception 'default_branch_locked' using errcode = 'P0001';
  end if;
  if tg_op = 'UPDATE' and new.tenant_id <> old.tenant_id then
    raise exception 'branch_tenant_locked' using errcode = 'P0001';
  end if;

  if new.active and (tg_op = 'INSERT' or old.active is not true) then
    select count(*) into v_active from public.branches b
    where b.tenant_id = new.tenant_id and b.active and b.id <> new.id;

    if v_active >= 1
       and not public.tenant_has_feature(new.tenant_id, 'multiple_branches')
       and public.tenant_add_on_branches(new.tenant_id) = 0 then
      raise exception 'branches_not_in_plan' using errcode = 'P0001';
    end if;

    v_limit := public.tenant_branch_limit(new.tenant_id);
    if v_limit is not null and v_active + 1 > v_limit then
      raise exception 'branch_limit_reached' using errcode = 'P0001';
    end if;
  end if;
  return new;
end;
$$;
revoke all on function public.enforce_branch_rules() from public, anon, authenticated;

drop trigger if exists enforce_branch_rules on public.branches;
create trigger enforce_branch_rules before insert or update on public.branches
  for each row execute function public.enforce_branch_rules();

alter table public.staff_members   add column if not exists branch_id uuid references public.branches (id) on delete restrict;
alter table public.resources       add column if not exists branch_id uuid references public.branches (id) on delete restrict;
alter table public.business_hours  add column if not exists branch_id uuid references public.branches (id) on delete restrict;
alter table public.appointments    add column if not exists branch_id uuid references public.branches (id) on delete restrict;

update public.staff_members  x set branch_id = b.id from public.branches b where b.tenant_id = x.tenant_id and b.is_default and x.branch_id is null;
update public.resources      x set branch_id = b.id from public.branches b where b.tenant_id = x.tenant_id and b.is_default and x.branch_id is null;
update public.business_hours x set branch_id = b.id from public.branches b where b.tenant_id = x.tenant_id and b.is_default and x.branch_id is null;
update public.appointments   x set branch_id = coalesce(
  (select s.branch_id from public.staff_members s where s.id = x.staff_id),
  b.id) from public.branches b where b.tenant_id = x.tenant_id and b.is_default and x.branch_id is null;

create or replace function public.assign_branch()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_branch uuid;
begin
  if tg_table_name = 'appointments' then
    if new.branch_id is null and new.staff_id is not null then
      select s.branch_id into v_branch from public.staff_members s where s.id = new.staff_id and s.tenant_id = new.tenant_id;
      new.branch_id := v_branch;
    end if;
  end if;
  if new.branch_id is null then
    select b.id into new.branch_id from public.branches b where b.tenant_id = new.tenant_id and b.is_default;
  elsif not exists (select 1 from public.branches b where b.id = new.branch_id and b.tenant_id = new.tenant_id) then
    raise exception 'branch_tenant_mismatch' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke all on function public.assign_branch() from public, anon, authenticated;

drop trigger if exists assign_branch on public.staff_members;
create trigger assign_branch before insert or update of branch_id on public.staff_members for each row execute function public.assign_branch();
drop trigger if exists assign_branch on public.resources;
create trigger assign_branch before insert or update of branch_id on public.resources for each row execute function public.assign_branch();
drop trigger if exists assign_branch on public.business_hours;
create trigger assign_branch before insert or update of branch_id on public.business_hours for each row execute function public.assign_branch();
drop trigger if exists assign_branch on public.appointments;
create trigger assign_branch before insert or update of branch_id on public.appointments for each row execute function public.assign_branch();

alter table public.staff_members  alter column branch_id set not null;
alter table public.resources      alter column branch_id set not null;
alter table public.business_hours alter column branch_id set not null;
alter table public.appointments   alter column branch_id set not null;

alter table public.business_hours drop constraint if exists business_hours_tenant_day_key;
alter table public.business_hours add constraint business_hours_branch_day_key unique (branch_id, day_of_week);

create index if not exists staff_members_branch_idx on public.staff_members (branch_id);
create index if not exists resources_branch_idx on public.resources (branch_id);
create index if not exists appointments_branch_idx on public.appointments (branch_id, starts_at);

create or replace view public.appointment_list
with (security_invoker = true) as
select
  a.id,
  a.tenant_id,
  a.starts_at,
  a.status::text as status,
  a.source::text as source,
  a.staff_id,
  nullif(btrim(c.full_name), '') as customer_name,
  nullif(btrim(substring(a.notes from '(?i)customer:\s*([^\n;]+)')), '') as noted_name,
  m.full_name as staff_name,
  s.first_service,
  s.service_names,
  coalesce(s.staff_ids, '{}'::uuid[]) as assigned_staff_ids,
  a.branch_id
from public.appointments a
left join public.customers c on c.tenant_id = a.tenant_id and c.id = a.customer_id
left join public.staff_members m on m.tenant_id = a.tenant_id and m.id = a.staff_id
left join lateral (
  select
    (array_agg(sv.name order by sv.name))[1] as first_service,
    string_agg(sv.name, ', ' order by sv.name) as service_names,
    array_agg(aps.staff_id) filter (where aps.staff_id is not null) as staff_ids
  from public.appointment_services aps
  join public.services sv on sv.tenant_id = aps.tenant_id and sv.id = aps.service_id
  where aps.tenant_id = a.tenant_id and aps.appointment_id = a.id
) s on true;

alter table public.branches enable row level security;
revoke all on public.branches from anon, authenticated;
grant select on public.branches to authenticated;

drop policy if exists branches_select on public.branches;
create policy branches_select on public.branches
  for select to authenticated
  using (
    exists (
      select 1 from public.tenant_memberships m
      where m.tenant_id = branches.tenant_id and m.profile_id = (select auth.uid())
    )
    or (select public.is_platform_admin())
  );

revoke all on function public.tenant_branch_limit(uuid) from public, anon, authenticated;
revoke all on function public.tenant_add_on_branches(uuid) from public, anon, authenticated;
grant execute on function public.tenant_branch_limit(uuid) to service_role;
grant execute on function public.tenant_add_on_branches(uuid) to service_role;

commit;
