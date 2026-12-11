-- a shared resource (a room, a chair) is created in the branch the workspace shows, and its name only has to be
-- unique within that branch. a null branch keeps the old behaviour: the business's main branch.

drop function if exists public.save_shared_resource(uuid, text, public.resource_type, integer, uuid[], uuid);

create or replace function public.save_shared_resource(
  p_tenant_id uuid,
  p_name text,
  p_type public.resource_type,
  p_capacity integer,
  p_service_ids uuid[],
  p_resource_id uuid default null,
  p_branch_id uuid default null
)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_id uuid;
  v_branch uuid;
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

  -- an edit keeps the resource where it is; a new one goes to the given branch or the main one
  if p_resource_id is not null then
    select r.branch_id into v_branch from public.resources r
    where r.tenant_id = p_tenant_id and r.id = p_resource_id and r.active;
    if v_branch is null then
      raise no_data_found;
    end if;
  else
    v_branch := coalesce(p_branch_id, (
      select b.id from public.branches b where b.tenant_id = p_tenant_id and b.is_default
    ));
  end if;

  if exists (
    select 1 from public.resources
    where tenant_id = p_tenant_id and branch_id = v_branch and active and id is distinct from p_resource_id
      and lower(btrim(name)) = lower(btrim(p_name))
  ) then
    raise unique_violation;
  end if;

  if p_resource_id is null then
    insert into public.resources (tenant_id, branch_id, name, type, capacity)
    values (p_tenant_id, v_branch, btrim(p_name), p_type, p_capacity)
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

revoke all on function public.save_shared_resource(uuid, text, public.resource_type, integer, uuid[], uuid, uuid) from public, anon;
grant execute on function public.save_shared_resource(uuid, text, public.resource_type, integer, uuid[], uuid, uuid) to authenticated;

notify pgrst, 'reload schema';
