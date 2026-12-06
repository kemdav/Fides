-- Add featured flag to services and enforce at most 3 active featured services per tenant.

alter table public.services
  add column featured boolean not null default false;

create or replace function public.enforce_featured_service_rules()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_featured_count integer;
begin
  if coalesce(new.is_archived, false) or not coalesce(new.active, true) then
    new.featured := false;
    return new;
  end if;

  if new.featured then
    perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(new.tenant_id::text, 1));
    select count(*)
    into v_featured_count
    from public.services
    where tenant_id = new.tenant_id
      and featured = true
      and active = true
      and is_archived = false
      and id is distinct from new.id;

    if v_featured_count >= 3 then
      raise exception 'At most 3 services can be featured on the storefront' using errcode = '22023';
    end if;
  end if;

  return new;
end;
$$;

revoke all on function public.enforce_featured_service_rules() from public, anon, authenticated;

create trigger enforce_featured_service_rules
before insert or update on public.services
for each row execute function public.enforce_featured_service_rules();

drop function if exists public.save_catalog_service(
  uuid, uuid, text, text, integer, integer, integer, uuid, boolean, uuid[], boolean, text
);

create function public.save_catalog_service(
  p_tenant_id uuid, p_id uuid, p_name text, p_description text,
  p_duration_minutes integer, p_buffer_minutes integer, p_price_cents integer,
  p_category_id uuid, p_active boolean, p_staff_ids uuid[], p_replace_image boolean, p_image_url text,
  p_featured boolean default null
) returns table (id uuid, slug text, image_url text, previous_image_url text)
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_service public.services;
  v_previous_url text;
  v_next_featured boolean;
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

  v_next_featured := case
    when p_active is false then false
    when p_featured is not null then p_featured
    when p_id is not null then v_service.featured
    else false
  end;

  if p_id is null then
    insert into public.services (tenant_id, name, slug, description, duration_minutes, buffer_minutes, price_cents, category_id, active, image_url, featured)
    values (p_tenant_id, p_name, 'service-' || gen_random_uuid(), p_description, p_duration_minutes, p_buffer_minutes,
      p_price_cents, p_category_id, p_active, p_image_url, v_next_featured)
    returning * into v_service;
  else
    update public.services s set name = p_name, description = p_description, duration_minutes = p_duration_minutes,
      buffer_minutes = p_buffer_minutes, price_cents = p_price_cents, category_id = p_category_id, active = p_active,
      image_url = case when p_replace_image then p_image_url else s.image_url end,
      featured = v_next_featured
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

revoke all on function public.save_catalog_service(uuid, uuid, text, text, integer, integer, integer, uuid, boolean, uuid[], boolean, text, boolean)
from public, anon, authenticated;
grant execute on function public.save_catalog_service(uuid, uuid, text, text, integer, integer, integer, uuid, boolean, uuid[], boolean, text, boolean)
to authenticated;
