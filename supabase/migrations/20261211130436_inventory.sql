-- inventory: a catalog of supplies, stock per branch, and an append-only movement ledger. stock changes only through
-- the functions below, each guarded by role, plan and branch, so every count can be traced to who moved what and why.
-- completing an appointment uses the supplies its services list; reopening it puts them back.

-- the plan option. enterprise includes it; existing tiers start without it and an administrator can switch it on
insert into public.tier_features (tier_id, feature_key, enabled)
select t.id, 'inventory', t.name = 'Enterprise'
from public.subscription_tiers t
on conflict (tier_id, feature_key) do nothing;

do $$ begin
  create type public.inventory_movement_kind as enum
    ('receive', 'adjust', 'count', 'transfer_out', 'transfer_in', 'service_use', 'service_return');
exception when duplicate_object then null; end $$;

create table if not exists public.inventory_items (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  sku text check (sku is null or char_length(btrim(sku)) between 1 and 40),
  unit text not null default 'pcs' check (char_length(btrim(unit)) between 1 and 20),
  unit_cost_cents integer not null default 0 check (unit_cost_cents between 0 and 100000000),
  reorder_level numeric(12, 3) not null default 0 check (reorder_level >= 0),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, id)
);
create unique index if not exists inventory_items_active_name on public.inventory_items (tenant_id, lower(btrim(name))) where active;

create table if not exists public.inventory_stock (
  tenant_id uuid not null,
  branch_id uuid not null,
  item_id uuid not null,
  quantity numeric(12, 3) not null default 0,
  updated_at timestamptz not null default now(),
  primary key (branch_id, item_id),
  foreign key (tenant_id, branch_id) references public.branches (tenant_id, id) on delete cascade,
  foreign key (tenant_id, item_id) references public.inventory_items (tenant_id, id) on delete cascade
);
create index if not exists inventory_stock_tenant_idx on public.inventory_stock (tenant_id, item_id);

create table if not exists public.inventory_movements (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  branch_id uuid not null,
  item_id uuid not null,
  kind public.inventory_movement_kind not null,
  -- the signed change, so the balance is the running sum
  quantity numeric(12, 3) not null check (quantity <> 0),
  balance_after numeric(12, 3) not null,
  unit_cost_cents integer check (unit_cost_cents is null or unit_cost_cents between 0 and 100000000),
  appointment_id uuid,
  transfer_id uuid,
  note text check (note is null or char_length(note) <= 200),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  foreign key (tenant_id, branch_id) references public.branches (tenant_id, id) on delete cascade,
  foreign key (tenant_id, item_id) references public.inventory_items (tenant_id, id) on delete cascade,
  foreign key (tenant_id, appointment_id) references public.appointments (tenant_id, id) on delete set null (appointment_id)
);
create index if not exists inventory_movements_ledger_idx on public.inventory_movements (tenant_id, branch_id, created_at desc);
create index if not exists inventory_movements_item_idx on public.inventory_movements (tenant_id, item_id, created_at desc);
create index if not exists inventory_movements_appointment_idx on public.inventory_movements (appointment_id) where appointment_id is not null;

create table if not exists public.service_supplies (
  tenant_id uuid not null,
  service_id uuid not null,
  item_id uuid not null,
  quantity numeric(12, 3) not null check (quantity > 0 and quantity <= 100000),
  primary key (service_id, item_id),
  foreign key (tenant_id, service_id) references public.services (tenant_id, id) on delete cascade,
  foreign key (tenant_id, item_id) references public.inventory_items (tenant_id, id) on delete cascade
);
create index if not exists service_supplies_item_idx on public.service_supplies (tenant_id, item_id);

drop trigger if exists set_updated_at on public.inventory_items;
create trigger set_updated_at before update on public.inventory_items for each row execute function public.set_updated_at();

drop trigger if exists block_suspended_tenant_writes on public.inventory_items;
create trigger block_suspended_tenant_writes before insert or update or delete on public.inventory_items
  for each row execute function public.block_suspended_tenant_writes();
drop trigger if exists block_suspended_tenant_writes on public.inventory_movements;
create trigger block_suspended_tenant_writes before insert or update or delete on public.inventory_movements
  for each row execute function public.block_suspended_tenant_writes();
drop trigger if exists block_suspended_tenant_writes on public.service_supplies;
create trigger block_suspended_tenant_writes before insert or update or delete on public.service_supplies
  for each row execute function public.block_suspended_tenant_writes();

-- reads for the business's own people; every write goes through the functions below
alter table public.inventory_items enable row level security;
alter table public.inventory_stock enable row level security;
alter table public.inventory_movements enable row level security;
alter table public.service_supplies enable row level security;

revoke all on public.inventory_items, public.inventory_stock, public.inventory_movements, public.service_supplies from anon, authenticated;
grant select on public.inventory_items, public.inventory_stock, public.inventory_movements, public.service_supplies to authenticated;
grant all on public.inventory_items, public.inventory_stock, public.inventory_movements, public.service_supplies to service_role;

drop policy if exists inventory_items_member_read on public.inventory_items;
create policy inventory_items_member_read on public.inventory_items for select to authenticated
  using (public.is_platform_admin() or exists (
    select 1 from public.tenant_memberships tm where tm.tenant_id = inventory_items.tenant_id and tm.profile_id = (select auth.uid())
  ));
drop policy if exists inventory_stock_member_read on public.inventory_stock;
create policy inventory_stock_member_read on public.inventory_stock for select to authenticated
  using (public.is_platform_admin() or exists (
    select 1 from public.tenant_memberships tm where tm.tenant_id = inventory_stock.tenant_id and tm.profile_id = (select auth.uid())
  ));
drop policy if exists inventory_movements_member_read on public.inventory_movements;
create policy inventory_movements_member_read on public.inventory_movements for select to authenticated
  using (public.is_platform_admin() or exists (
    select 1 from public.tenant_memberships tm where tm.tenant_id = inventory_movements.tenant_id and tm.profile_id = (select auth.uid())
  ));
drop policy if exists service_supplies_member_read on public.service_supplies;
create policy service_supplies_member_read on public.service_supplies for select to authenticated
  using (public.is_platform_admin() or exists (
    select 1 from public.tenant_memberships tm where tm.tenant_id = service_supplies.tenant_id and tm.profile_id = (select auth.uid())
  ));

-- a member limited to some branches sees only their stock and movements
drop policy if exists inventory_stock_branch_scope on public.inventory_stock;
create policy inventory_stock_branch_scope on public.inventory_stock as restrictive for all to authenticated
  using (public.branch_visible(tenant_id, branch_id)) with check (public.branch_visible(tenant_id, branch_id));
drop policy if exists inventory_movements_branch_scope on public.inventory_movements;
create policy inventory_movements_branch_scope on public.inventory_movements as restrictive for all to authenticated
  using (public.branch_visible(tenant_id, branch_id)) with check (public.branch_visible(tenant_id, branch_id));

-- guards shared by the functions below
create or replace function public.assert_inventory_enabled(p_tenant_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.tenant_has_feature(p_tenant_id, 'inventory') then
    raise exception 'inventory_not_in_plan' using errcode = 'P0001';
  end if;
end;
$$;

-- receiving, counting and moving stock is front-desk work: owners, admins and receptionists
create or replace function public.assert_inventory_operator(p_tenant_id uuid, p_branch_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.assert_tenant_operator(p_tenant_id);
  if (select auth.uid()) is not null and not public.is_platform_admin() and not exists (
    select 1 from public.tenant_memberships tm
    where tm.tenant_id = p_tenant_id and tm.profile_id = (select auth.uid()) and tm.role in ('owner', 'admin', 'receptionist')
  ) then
    raise exception 'FORBIDDEN: inventory is managed by owners, admins and receptionists' using errcode = 'P0001';
  end if;
  if p_branch_id is not null then
    if not exists (select 1 from public.branches b where b.tenant_id = p_tenant_id and b.id = p_branch_id) then
      raise exception 'branch_not_found' using errcode = 'P0001';
    end if;
    if not public.branch_visible(p_tenant_id, p_branch_id) then
      raise exception 'branch_access_denied' using errcode = 'P0001';
    end if;
  end if;
end;
$$;

-- the one place stock changes: locks the count, writes the ledger line and returns the new balance
create or replace function public.inventory_apply(
  p_tenant_id uuid,
  p_branch_id uuid,
  p_item_id uuid,
  p_kind public.inventory_movement_kind,
  p_delta numeric,
  p_allow_negative boolean,
  p_unit_cost_cents integer default null,
  p_appointment_id uuid default null,
  p_transfer_id uuid default null,
  p_note text default null
)
returns numeric
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_balance numeric;
begin
  insert into public.inventory_stock (tenant_id, branch_id, item_id)
  values (p_tenant_id, p_branch_id, p_item_id)
  on conflict (branch_id, item_id) do nothing;

  select s.quantity into v_balance from public.inventory_stock s
  where s.branch_id = p_branch_id and s.item_id = p_item_id
  for update;

  v_balance := v_balance + p_delta;
  if v_balance < 0 and not p_allow_negative then
    raise exception 'inventory_insufficient' using errcode = 'P0001';
  end if;

  update public.inventory_stock set quantity = v_balance, updated_at = now()
  where branch_id = p_branch_id and item_id = p_item_id;

  insert into public.inventory_movements
    (tenant_id, branch_id, item_id, kind, quantity, balance_after, unit_cost_cents, appointment_id, transfer_id, note, created_by)
  values
    (p_tenant_id, p_branch_id, p_item_id, p_kind, p_delta, v_balance, p_unit_cost_cents, p_appointment_id, p_transfer_id,
     nullif(btrim(p_note), ''), (select auth.uid()));
  return v_balance;
end;
$$;

create or replace function public.save_inventory_item(
  p_tenant_id uuid,
  p_name text,
  p_unit text,
  p_unit_cost_cents integer,
  p_reorder_level numeric,
  p_sku text default null,
  p_item_id uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  perform public.assert_tenant_manager(p_tenant_id);
  perform public.assert_inventory_enabled(p_tenant_id);
  if p_name is null or char_length(btrim(p_name)) not between 1 and 80
    or p_unit is null or char_length(btrim(p_unit)) not between 1 and 20
    or p_unit_cost_cents is null or p_unit_cost_cents not between 0 and 100000000
    or p_reorder_level is null or p_reorder_level < 0 or p_reorder_level > 1000000
    or (p_sku is not null and char_length(btrim(p_sku)) > 40) then
    raise exception 'inventory_invalid' using errcode = 'P0001';
  end if;
  if exists (
    select 1 from public.inventory_items i
    where i.tenant_id = p_tenant_id and i.active and i.id is distinct from p_item_id
      and lower(btrim(i.name)) = lower(btrim(p_name))
  ) then
    raise exception 'inventory_item_exists' using errcode = 'P0001';
  end if;

  if p_item_id is null then
    insert into public.inventory_items (tenant_id, name, sku, unit, unit_cost_cents, reorder_level)
    values (p_tenant_id, btrim(p_name), nullif(btrim(p_sku), ''), btrim(p_unit), p_unit_cost_cents, p_reorder_level)
    returning id into v_id;
  else
    update public.inventory_items
    set name = btrim(p_name), sku = nullif(btrim(p_sku), ''), unit = btrim(p_unit),
        unit_cost_cents = p_unit_cost_cents, reorder_level = p_reorder_level
    where tenant_id = p_tenant_id and id = p_item_id and active
    returning id into v_id;
    if v_id is null then
      raise exception 'inventory_item_not_found' using errcode = 'P0001';
    end if;
  end if;
  return v_id;
end;
$$;

-- archiving keeps the history; the item stops being used by services
create or replace function public.archive_inventory_item(p_tenant_id uuid, p_item_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.assert_tenant_manager(p_tenant_id);
  update public.inventory_items set active = false where tenant_id = p_tenant_id and id = p_item_id and active;
  if not found then
    raise exception 'inventory_item_not_found' using errcode = 'P0001';
  end if;
  delete from public.service_supplies where tenant_id = p_tenant_id and item_id = p_item_id;
end;
$$;

-- receive adds stock, adjust changes it by an amount with a reason, count sets it to what is on the shelf
create or replace function public.record_inventory_change(
  p_tenant_id uuid,
  p_branch_id uuid,
  p_item_id uuid,
  p_kind text,
  p_quantity numeric,
  p_unit_cost_cents integer default null,
  p_note text default null
)
returns numeric
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_current numeric;
  v_delta numeric;
begin
  perform public.assert_inventory_operator(p_tenant_id, p_branch_id);
  perform public.assert_inventory_enabled(p_tenant_id);
  if not exists (select 1 from public.branches b where b.tenant_id = p_tenant_id and b.id = p_branch_id and b.active) then
    raise exception 'branch_not_found' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.inventory_items i where i.tenant_id = p_tenant_id and i.id = p_item_id and i.active) then
    raise exception 'inventory_item_not_found' using errcode = 'P0001';
  end if;
  if p_quantity is null or abs(p_quantity) > 1000000
    or (p_note is not null and char_length(p_note) > 200)
    or (p_unit_cost_cents is not null and p_unit_cost_cents not between 0 and 100000000) then
    raise exception 'inventory_invalid' using errcode = 'P0001';
  end if;

  if p_kind = 'receive' then
    if p_quantity <= 0 then raise exception 'inventory_invalid' using errcode = 'P0001'; end if;
    v_delta := p_quantity;
    -- the latest purchase price becomes the item's cost
    if p_unit_cost_cents is not null then
      update public.inventory_items set unit_cost_cents = p_unit_cost_cents where tenant_id = p_tenant_id and id = p_item_id;
    end if;
  elsif p_kind = 'adjust' then
    if p_quantity = 0 then raise exception 'inventory_invalid' using errcode = 'P0001'; end if;
    if nullif(btrim(p_note), '') is null then raise exception 'inventory_note_required' using errcode = 'P0001'; end if;
    v_delta := p_quantity;
  elsif p_kind = 'count' then
    if p_quantity < 0 then raise exception 'inventory_invalid' using errcode = 'P0001'; end if;
    select coalesce((select s.quantity from public.inventory_stock s where s.branch_id = p_branch_id and s.item_id = p_item_id), 0)
    into v_current;
    v_delta := p_quantity - v_current;
    if v_delta = 0 then return v_current; end if;
  else
    raise exception 'inventory_invalid' using errcode = 'P0001';
  end if;

  return public.inventory_apply(
    p_tenant_id, p_branch_id, p_item_id, p_kind::public.inventory_movement_kind, v_delta, false,
    case when p_kind = 'receive' then p_unit_cost_cents end, null, null, p_note
  );
end;
$$;

create or replace function public.transfer_inventory(
  p_tenant_id uuid,
  p_item_id uuid,
  p_from_branch_id uuid,
  p_to_branch_id uuid,
  p_quantity numeric,
  p_note text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_transfer uuid := gen_random_uuid();
begin
  perform public.assert_inventory_operator(p_tenant_id, p_from_branch_id);
  perform public.assert_inventory_operator(p_tenant_id, p_to_branch_id);
  perform public.assert_inventory_enabled(p_tenant_id);
  if p_from_branch_id = p_to_branch_id or p_quantity is null or p_quantity <= 0 or p_quantity > 1000000
    or (p_note is not null and char_length(p_note) > 200) then
    raise exception 'inventory_invalid' using errcode = 'P0001';
  end if;
  -- stock can leave a closed branch but only arrive at an open one
  if not exists (select 1 from public.branches b where b.tenant_id = p_tenant_id and b.id = p_to_branch_id and b.active) then
    raise exception 'branch_not_found' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.inventory_items i where i.tenant_id = p_tenant_id and i.id = p_item_id and i.active) then
    raise exception 'inventory_item_not_found' using errcode = 'P0001';
  end if;

  perform public.inventory_apply(p_tenant_id, p_from_branch_id, p_item_id, 'transfer_out', -p_quantity, false, null, null, v_transfer, p_note);
  perform public.inventory_apply(p_tenant_id, p_to_branch_id, p_item_id, 'transfer_in', p_quantity, false, null, null, v_transfer, p_note);
  return v_transfer;
end;
$$;

-- what one of a service uses, e.g. 15 ml of colour. an empty list clears it
create or replace function public.set_service_supplies(p_tenant_id uuid, p_service_id uuid, p_supplies jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  perform public.assert_tenant_manager(p_tenant_id);
  perform public.assert_inventory_enabled(p_tenant_id);
  if not exists (select 1 from public.services s where s.tenant_id = p_tenant_id and s.id = p_service_id) then
    raise exception 'service_not_found' using errcode = 'P0001';
  end if;
  if p_supplies is null or jsonb_typeof(p_supplies) <> 'array' or jsonb_array_length(p_supplies) > 30 then
    raise exception 'inventory_invalid' using errcode = 'P0001';
  end if;

  with input as (
    select (entry ->> 'item_id')::uuid as item_id, (entry ->> 'quantity')::numeric as quantity
    from jsonb_array_elements(p_supplies) entry
  )
  select count(*) filter (where item_id is null or quantity is null or quantity <= 0 or quantity > 100000)
         + (count(*) - count(distinct item_id))
  into v_count from input;
  if v_count > 0 then
    raise exception 'inventory_invalid' using errcode = 'P0001';
  end if;
  if exists (
    select 1 from jsonb_array_elements(p_supplies) entry
    where not exists (
      select 1 from public.inventory_items i
      where i.tenant_id = p_tenant_id and i.id = (entry ->> 'item_id')::uuid and i.active
    )
  ) then
    raise exception 'inventory_item_not_found' using errcode = 'P0001';
  end if;

  delete from public.service_supplies where tenant_id = p_tenant_id and service_id = p_service_id;
  insert into public.service_supplies (tenant_id, service_id, item_id, quantity)
  select p_tenant_id, p_service_id, (entry ->> 'item_id')::uuid, (entry ->> 'quantity')::numeric
  from jsonb_array_elements(p_supplies) entry;
end;
$$;

-- completing an appointment uses its services' supplies at its branch; reopening it returns what was used.
-- a completed visit is never blocked by a count, so stock may go below zero and shows up as a shortage
create or replace function public.inventory_on_appointment_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_line record;
begin
  if new.status = 'completed' and old.status is distinct from 'completed' then
    if not public.tenant_has_feature(new.tenant_id, 'inventory') then return new; end if;
    -- already used and not returned: nothing to do
    if exists (
      select 1 from public.inventory_movements m
      where m.appointment_id = new.id and m.kind in ('service_use', 'service_return')
      group by m.item_id having sum(m.quantity) <> 0
    ) then
      return new;
    end if;
    for v_line in
      with used as (
        select aps.service_id, 1::numeric as times
        from public.appointment_services aps
        where aps.tenant_id = new.tenant_id and aps.appointment_id = new.id and aps.service_id is not null
        union all
        select pi.service_id, pi.quantity::numeric
        from public.appointment_services aps
        join public.package_items pi on pi.tenant_id = aps.tenant_id and pi.package_id = aps.package_id
        where aps.tenant_id = new.tenant_id and aps.appointment_id = new.id and aps.service_id is null and aps.package_id is not null
      )
      select ss.item_id, sum(ss.quantity * used.times) as quantity
      from used
      join public.service_supplies ss on ss.tenant_id = new.tenant_id and ss.service_id = used.service_id
      join public.inventory_items i on i.tenant_id = new.tenant_id and i.id = ss.item_id and i.active
      group by ss.item_id
    loop
      perform public.inventory_apply(new.tenant_id, new.branch_id, v_line.item_id, 'service_use', -v_line.quantity, true, null, new.id);
    end loop;
  elsif old.status = 'completed' and new.status is distinct from 'completed' then
    for v_line in
      select m.branch_id, m.item_id, -sum(m.quantity) as quantity
      from public.inventory_movements m
      where m.appointment_id = new.id and m.kind in ('service_use', 'service_return')
      group by m.branch_id, m.item_id
      having sum(m.quantity) < 0
    loop
      perform public.inventory_apply(new.tenant_id, v_line.branch_id, v_line.item_id, 'service_return', v_line.quantity, true, null, new.id);
    end loop;
  end if;
  return new;
end;
$$;

drop trigger if exists inventory_on_appointment_status on public.appointments;
create trigger inventory_on_appointment_status after update of status on public.appointments
  for each row when (old.status is distinct from new.status)
  execute function public.inventory_on_appointment_status();

revoke all on function public.assert_inventory_enabled(uuid) from public, anon, authenticated;
revoke all on function public.assert_inventory_operator(uuid, uuid) from public, anon, authenticated;
revoke all on function public.inventory_apply(uuid, uuid, uuid, public.inventory_movement_kind, numeric, boolean, integer, uuid, uuid, text) from public, anon, authenticated;
revoke all on function public.inventory_on_appointment_status() from public, anon, authenticated;
revoke all on function public.save_inventory_item(uuid, text, text, integer, numeric, text, uuid) from public, anon;
revoke all on function public.archive_inventory_item(uuid, uuid) from public, anon;
revoke all on function public.record_inventory_change(uuid, uuid, uuid, text, numeric, integer, text) from public, anon;
revoke all on function public.transfer_inventory(uuid, uuid, uuid, uuid, numeric, text) from public, anon;
revoke all on function public.set_service_supplies(uuid, uuid, jsonb) from public, anon;
grant execute on function public.save_inventory_item(uuid, text, text, integer, numeric, text, uuid) to authenticated, service_role;
grant execute on function public.archive_inventory_item(uuid, uuid) to authenticated, service_role;
grant execute on function public.record_inventory_change(uuid, uuid, uuid, text, numeric, integer, text) to authenticated, service_role;
grant execute on function public.transfer_inventory(uuid, uuid, uuid, uuid, numeric, text) to authenticated, service_role;
grant execute on function public.set_service_supplies(uuid, uuid, jsonb) to authenticated, service_role;

notify pgrst, 'reload schema';
