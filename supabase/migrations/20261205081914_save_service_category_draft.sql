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
