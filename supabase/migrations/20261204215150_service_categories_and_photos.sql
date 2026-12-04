alter table public.services add column image_url text;
alter table public.services add constraint services_photo_path_check check (
  image_url is null or image_url ~ (
    '^https?://[a-zA-Z0-9.:-]+/storage/v1/object/public/service-photos/' || tenant_id::text ||
    '/[0-9a-f-]{36}[.](jpg|png|webp)$'
  )
);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('service-photos', 'service-photos', true, 3145728, array['image/jpeg', 'image/png', 'image/webp']);

create policy service_photos_operator_read on storage.objects
for select to authenticated
using (
  bucket_id = 'service-photos' and exists (
    select 1 from public.tenant_memberships tm
    where tm.tenant_id::text = (storage.foldername(name))[1]
      and tm.profile_id = auth.uid() and tm.role in ('owner', 'admin')
  )
);

create policy service_photos_operator_insert on storage.objects
for insert to authenticated
with check (
  bucket_id = 'service-photos'
  and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(jpg|png|webp)$'
  and exists (
    select 1 from public.tenant_memberships tm
    join public.tenants t on t.id = tm.tenant_id
    where tm.tenant_id::text = (storage.foldername(name))[1]
      and tm.profile_id = auth.uid() and tm.role in ('owner', 'admin')
      and t.status not in ('suspended', 'archived')
  )
);

create policy service_photos_operator_delete on storage.objects
for delete to authenticated
using (
  bucket_id = 'service-photos' and exists (
    select 1 from public.tenant_memberships tm
    join public.tenants t on t.id = tm.tenant_id
    where tm.tenant_id::text = (storage.foldername(name))[1]
      and tm.profile_id = auth.uid() and tm.role in ('owner', 'admin')
      and t.status not in ('suspended', 'archived')
      and not exists (
        select 1 from public.services s where s.tenant_id = t.id
        and right(s.image_url, length('/service-photos/' || objects.name)) = '/service-photos/' || objects.name
      )
  )
);

create function public.manage_service_category(
  p_tenant_id uuid, p_operation text, p_id uuid default null, p_name text default null
) returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_category public.service_categories;
  v_neighbor uuid;
begin
  -- serialize category changes so concurrent moves always use the current order.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_tenant_id::text, 0));

  if p_operation in ('create', 'rename') and (p_name is null or length(btrim(p_name)) not between 1 and 80) then
    raise exception 'Invalid category name' using errcode = '22023';
  end if;

  if p_operation = 'create' then
    insert into public.service_categories (tenant_id, name, slug, sort_order)
    select p_tenant_id, btrim(p_name), 'category-' || gen_random_uuid(), coalesce(max(sort_order), -1) + 1
    from public.service_categories where tenant_id = p_tenant_id;
    return;
  end if;

  select * into v_category from public.service_categories where tenant_id = p_tenant_id and id = p_id;
  if not found then raise exception 'Category not found' using errcode = 'P0002'; end if;

  if p_operation = 'rename' then
    update public.service_categories set name = btrim(p_name) where tenant_id = p_tenant_id and id = p_id;
  elsif p_operation in ('archive', 'restore') then
    update public.service_categories set active = (p_operation = 'restore') where tenant_id = p_tenant_id and id = p_id;
  elsif p_operation in ('up', 'down') and v_category.active then
    -- older categories may share a sort order, so normalize before swapping.
    with ordered as (
      select id, row_number() over (order by sort_order, id)::integer as position
      from public.service_categories where tenant_id = p_tenant_id and active
    )
    update public.service_categories c set sort_order = ordered.position
    from ordered where c.tenant_id = p_tenant_id and c.id = ordered.id and c.sort_order <> ordered.position;

    select sort_order into v_category.sort_order from public.service_categories where tenant_id = p_tenant_id and id = p_id;
    select id into v_neighbor from public.service_categories where tenant_id = p_tenant_id and active
      and sort_order = v_category.sort_order + case when p_operation = 'up' then -1 else 1 end;
    if not found then return; end if;
    update public.service_categories set sort_order = case when id = p_id
        then v_category.sort_order + case when p_operation = 'up' then -1 else 1 end
        else v_category.sort_order end
      where tenant_id = p_tenant_id and id in (p_id, v_neighbor);
  else
    raise exception 'Invalid category operation' using errcode = '22023';
  end if;

  if not found then raise exception 'Category could not be changed' using errcode = '42501'; end if;
end;
$$;

revoke all on function public.manage_service_category(uuid, text, uuid, text) from public, anon, authenticated;
grant execute on function public.manage_service_category(uuid, text, uuid, text) to authenticated;

create function public.save_catalog_service(
  p_tenant_id uuid, p_id uuid, p_name text, p_description text,
  p_duration_minutes integer, p_buffer_minutes integer, p_price_cents integer,
  p_category_id uuid, p_active boolean, p_staff_ids uuid[], p_replace_image boolean, p_image_url text
) returns table (id uuid, slug text, image_url text, previous_image_url text)
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_service public.services;
  v_previous_url text;
begin
  if p_id is not null then
    select * into v_service from public.services s where s.tenant_id = p_tenant_id and s.id = p_id for update;
    if not found then raise exception 'Service not found' using errcode = 'P0002'; end if;
    v_previous_url := v_service.image_url;
  end if;

  if p_category_id is not null and p_category_id is distinct from v_service.category_id then
    perform 1 from public.service_categories c where c.tenant_id = p_tenant_id and c.id = p_category_id and c.active for share;
    if not found then raise exception 'Choose an active category' using errcode = '22023'; end if;
  end if;

  if p_id is null then
    insert into public.services (tenant_id, name, slug, description, duration_minutes, buffer_minutes, price_cents, category_id, active, image_url)
    values (p_tenant_id, p_name, 'service-' || gen_random_uuid(), p_description, p_duration_minutes, p_buffer_minutes,
      p_price_cents, p_category_id, p_active, p_image_url)
    returning * into v_service;
  else
    update public.services s set name = p_name, description = p_description, duration_minutes = p_duration_minutes,
      buffer_minutes = p_buffer_minutes, price_cents = p_price_cents, category_id = p_category_id, active = p_active,
      image_url = case when p_replace_image then p_image_url else s.image_url end
    where s.tenant_id = p_tenant_id and s.id = p_id
    returning * into v_service;
    if not found then raise exception 'Service could not be changed' using errcode = '42501'; end if;

    delete from public.staff_service_skills skills where skills.tenant_id = p_tenant_id and skills.service_id = p_id;
  end if;

  insert into public.staff_service_skills (tenant_id, service_id, staff_id)
  select distinct p_tenant_id, v_service.id, staff_id from unnest(p_staff_ids) as staff(staff_id);

  return query select v_service.id, v_service.slug, v_service.image_url, v_previous_url;
end;
$$;

revoke all on function public.save_catalog_service(uuid, uuid, text, text, integer, integer, integer, uuid, boolean, uuid[], boolean, text)
from public, anon, authenticated;
grant execute on function public.save_catalog_service(uuid, uuid, text, text, integer, integer, integer, uuid, boolean, uuid[], boolean, text)
to authenticated;
