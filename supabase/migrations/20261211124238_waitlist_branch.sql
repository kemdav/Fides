-- the walk-in waitlist belongs to a branch, so each branch's front desk sees only its own queue.
-- an entry takes its staff member's branch, otherwise the business's main branch, the same way appointments do.

alter table public.waitlist_entries add column if not exists branch_id uuid;

update public.waitlist_entries w
set branch_id = coalesce(
  (select s.branch_id from public.staff_members s where s.tenant_id = w.tenant_id and s.id = w.staff_id),
  (select b.id from public.branches b where b.tenant_id = w.tenant_id and b.is_default)
)
where w.branch_id is null;

alter table public.waitlist_entries alter column branch_id set not null;
alter table public.waitlist_entries drop constraint if exists waitlist_entries_branch_fkey;
alter table public.waitlist_entries add constraint waitlist_entries_branch_fkey
  foreign key (tenant_id, branch_id) references public.branches (tenant_id, id) on delete restrict;
create index if not exists waitlist_entries_branch_idx on public.waitlist_entries (tenant_id, branch_id, status);

create or replace function public.assign_branch()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_branch uuid;
begin
  if tg_table_name in ('appointments', 'waitlist_entries') then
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

drop trigger if exists assign_branch on public.waitlist_entries;
create trigger assign_branch before insert or update of branch_id on public.waitlist_entries
  for each row execute function public.assign_branch();

drop policy if exists waitlist_entries_branch_scope on public.waitlist_entries;
create policy waitlist_entries_branch_scope on public.waitlist_entries as restrictive
  for all to authenticated
  using (public.branch_visible(tenant_id, branch_id))
  with check (public.branch_visible(tenant_id, branch_id));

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
  if tg_table_name in ('appointments', 'staff_members', 'resources', 'business_hours', 'waitlist_entries') then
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

drop trigger if exists enforce_branch_scope on public.waitlist_entries;
create trigger enforce_branch_scope before insert or update or delete on public.waitlist_entries
  for each row execute function public.enforce_branch_scope();
