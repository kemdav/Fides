create or replace function public.move_service_category(
  p_tenant_id uuid, p_id uuid, p_target_id uuid, p_before boolean
) returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_target_position bigint;
  v_updated integer;
  v_expected integer;
begin
  -- share the lock used by create, archive, restore and the older move operations.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_tenant_id::text, 0));

  if p_id is null or p_target_id is null or p_id = p_target_id or p_before is null then
    raise exception 'Invalid category move' using errcode = '22023';
  end if;

  with ordered as (
    select id, row_number() over (order by sort_order, id) as position
    from public.service_categories where tenant_id = p_tenant_id and active
  )
  select position into v_target_position from ordered where id = p_target_id;

  if v_target_position is null or not exists (
    select 1 from public.service_categories where tenant_id = p_tenant_id and id = p_id and active
  ) then
    raise exception 'Category not found' using errcode = 'P0002';
  end if;

  with ordered as (
    select id, sort_order, row_number() over (order by sort_order, id) as position
    from public.service_categories where tenant_id = p_tenant_id and active
  ), moved as (
    select id, sort_order,
      row_number() over (order by case when id = p_id
        then v_target_position * 2 + case when p_before then -1 else 1 end
        else position * 2 end)::integer as new_position
    from ordered
  ), changes as (
    select id, new_position from moved where sort_order <> new_position
  ), updated as (
    update public.service_categories c set sort_order = changes.new_position
    from changes where c.tenant_id = p_tenant_id and c.id = changes.id
    returning c.id
  )
  select (select count(*) from updated), (select count(*) from changes) into v_updated, v_expected;

  if v_updated <> v_expected then
    raise exception 'Category could not be changed' using errcode = '42501';
  end if;
end;
$$;

revoke all on function public.move_service_category(uuid, uuid, uuid, boolean) from public, anon, authenticated;
grant execute on function public.move_service_category(uuid, uuid, uuid, boolean) to authenticated;

create or replace function public.reorder_service_categories(p_tenant_id uuid, p_category_ids uuid[])
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_count integer := coalesce(cardinality(p_category_ids), 0);
  v_updated integer;
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_tenant_id::text, 0));

  if v_count < 2 or v_count <> (select count(distinct id) from unnest(p_category_ids) as ids(id)) then
    raise exception 'Invalid category order' using errcode = '22023';
  end if;

  if v_count <> (select count(*) from public.service_categories where tenant_id = p_tenant_id and active)
    or v_count <> (select count(*) from public.service_categories where tenant_id = p_tenant_id and active and id = any(p_category_ids))
  then
    raise exception 'The active categories changed' using errcode = '40001';
  end if;

  update public.service_categories c
  set sort_order = requested.position::integer
  from unnest(p_category_ids) with ordinality as requested(id, position)
  where c.tenant_id = p_tenant_id and c.active and c.id = requested.id;

  get diagnostics v_updated = row_count;
  if v_updated <> v_count then
    raise exception 'Categories could not be reordered' using errcode = '42501';
  end if;
end;
$$;

revoke all on function public.reorder_service_categories(uuid, uuid[]) from public, anon, authenticated;
grant execute on function public.reorder_service_categories(uuid, uuid[]) to authenticated;

create or replace function public.delete_service_category(p_tenant_id uuid, p_id uuid)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_tenant_id::text, 0));

  -- lock the category against new service assignments before removing existing links.
  perform 1 from public.service_categories
  where tenant_id = p_tenant_id and id = p_id
  for update;
  if not found then
    raise exception 'Category not found' using errcode = 'P0002';
  end if;

  update public.services set category_id = null where tenant_id = p_tenant_id and category_id = p_id;

  delete from public.service_categories where tenant_id = p_tenant_id and id = p_id;
  if not found then
    raise exception 'Category could not be deleted' using errcode = '42501';
  end if;
end;
$$;

revoke all on function public.delete_service_category(uuid, uuid) from public, anon, authenticated;
grant execute on function public.delete_service_category(uuid, uuid) to authenticated;

create or replace function public.save_service_category_changes(
  p_tenant_id uuid, p_renames jsonb, p_category_ids uuid[] default null
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_rename record;
begin
  if jsonb_typeof(p_renames) is distinct from 'array' then
    raise exception 'Invalid category changes' using errcode = '22023';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_tenant_id::text, 0));

  if p_category_ids is not null then
    perform public.reorder_service_categories(p_tenant_id, p_category_ids);
  end if;

  -- reuse the single-category validation inside the same transaction as the order.
  for v_rename in select id, name from jsonb_to_recordset(p_renames) as changes(id uuid, name text)
  loop
    perform public.manage_service_category(p_tenant_id, 'rename', v_rename.id, v_rename.name);
  end loop;
end;
$$;

revoke all on function public.save_service_category_changes(uuid, jsonb, uuid[]) from public, anon, authenticated;
grant execute on function public.save_service_category_changes(uuid, jsonb, uuid[]) to authenticated;

create or replace function public.save_service_category_draft(
  p_tenant_id uuid, p_renames jsonb, p_deleted_ids uuid[], p_category_ids uuid[] default null
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_category_id uuid;
begin
  if coalesce(cardinality(p_deleted_ids), 0) <> (select count(distinct id) from unnest(p_deleted_ids) as ids(id)) then
    raise exception 'Invalid categories to delete' using errcode = '22023';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_tenant_id::text, 0));

  -- remove the categories first so the new order only needs to include the remaining ones.
  for v_category_id in select id from unnest(p_deleted_ids) as ids(id) order by id
  loop
    perform public.delete_service_category(p_tenant_id, v_category_id);
  end loop;

  perform public.save_service_category_changes(p_tenant_id, p_renames, p_category_ids);
end;
$$;

revoke all on function public.save_service_category_draft(uuid, jsonb, uuid[], uuid[]) from public, anon, authenticated;
grant execute on function public.save_service_category_draft(uuid, jsonb, uuid[], uuid[]) to authenticated;
