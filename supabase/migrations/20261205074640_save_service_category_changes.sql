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
