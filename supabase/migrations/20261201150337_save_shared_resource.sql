create or replace function public.save_shared_resource(
  p_tenant_id uuid,
  p_name text,
  p_type public.resource_type,
  p_capacity integer,
  p_service_ids uuid[],
  p_resource_id uuid default null
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if not exists (
    select 1 from public.tenant_memberships
    where tenant_id = p_tenant_id and profile_id = auth.uid() and role in ('owner', 'admin')
  ) then
    raise insufficient_privilege;
  end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('shared-resource:' || p_tenant_id::text, 0));
  if p_name is null or char_length(btrim(p_name)) not between 1 and 80
    or p_capacity is null or p_capacity < 1 or coalesce(cardinality(p_service_ids), 0) = 0 then
    raise sqlstate '22023';
  end if;

  if exists (
    select 1 from public.resources
    where tenant_id = p_tenant_id and active and id is distinct from p_resource_id
      and lower(btrim(name)) = lower(btrim(p_name))
  ) then
    raise unique_violation;
  end if;

  if p_resource_id is null then
    insert into public.resources (tenant_id, name, type, capacity)
    values (p_tenant_id, btrim(p_name), p_type, p_capacity)
    returning id into v_id;
  else
    update public.resources set name = btrim(p_name), type = p_type, capacity = p_capacity
    where tenant_id = p_tenant_id and id = p_resource_id and active
    returning id into v_id;
    if v_id is null then
      raise no_data_found;
    end if;
  end if;

  delete from public.service_resources where tenant_id = p_tenant_id and resource_id = v_id;
  insert into public.service_resources (tenant_id, resource_id, service_id)
  select p_tenant_id, v_id, service_id from (select distinct unnest(p_service_ids) as service_id) as links;
  return v_id;
end;
$$;

revoke all on function public.save_shared_resource(uuid, text, public.resource_type, integer, uuid[], uuid)
  from public, anon, authenticated;
grant execute on function public.save_shared_resource(uuid, text, public.resource_type, integer, uuid[], uuid)
  to authenticated;
