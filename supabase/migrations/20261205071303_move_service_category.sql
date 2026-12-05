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
