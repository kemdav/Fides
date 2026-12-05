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
