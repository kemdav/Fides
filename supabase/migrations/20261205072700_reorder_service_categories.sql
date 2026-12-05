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
