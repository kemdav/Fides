-- auth can set app metadata and confirmation after inserting the user row
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  meta jsonb;
  resolved_role public.app_role;
  resolved_tenant uuid;
  raw_tenant text;
  signup_slug text;
  customer_name text;
  signup_phone text;
  candidates uuid[];
  matched_customer uuid;
begin
  meta := coalesce(new.raw_app_meta_data, '{}'::jsonb);
  resolved_role := coalesce((meta ->> 'role')::public.app_role, 'owner');
  raw_tenant := meta ->> 'tenant_id';
  if raw_tenant ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    resolved_tenant := raw_tenant::uuid;
  end if;

  customer_name := coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name');
  if tg_op = 'INSERT' then
    insert into public.profiles (id, email, full_name, role, tenant_id)
    values (new.id, new.email, customer_name, resolved_role, resolved_tenant)
    on conflict (id) do nothing;
  end if;

  -- app metadata on the new auth row can only come from a trusted admin caller
  signup_slug := meta ->> 'customer_signup_slug';
  if signup_slug is null or new.email_confirmed_at is null then
    return new;
  end if;

  if tg_op = 'UPDATE' then
    if old.email_confirmed_at is not null and old.raw_app_meta_data ->> 'customer_signup_slug' = signup_slug then
      return new;
    end if;
  end if;

  if resolved_role <> 'customer' or new.email is null then
    raise exception 'invalid customer signup';
  end if;

  select t.id into resolved_tenant
    from public.tenants t
    join public.tenant_settings s on s.tenant_id = t.id
   where t.slug = signup_slug and t.status = 'active' and s.is_published
   for share of t, s;
  if not found then
    raise exception 'customer registration is unavailable';
  end if;

  update public.profiles set full_name = customer_name, role = 'customer', tenant_id = null where id = new.id;

  signup_phone := nullif(new.raw_user_meta_data ->> 'phone', '');
  select array_agg(c.id) into candidates
    from public.customers c
   where c.tenant_id = resolved_tenant
     and lower(btrim(c.email)) = lower(new.email);

  if cardinality(candidates) > 1 and signup_phone is not null then
    select array_agg(c.id) into candidates
      from public.customers c
     where c.id = any(candidates)
       and case
         when regexp_replace(c.phone, '[^0-9]', '', 'g') ~ '^0[0-9]{10}$'
         then '63' || substr(regexp_replace(c.phone, '[^0-9]', '', 'g'), 2)
         else regexp_replace(c.phone, '[^0-9]', '', 'g')
       end = ltrim(signup_phone, '+');
    if candidates is null then
      raise exception 'ambiguous customer registration';
    end if;
  end if;

  if cardinality(candidates) > 1 then
    raise exception 'ambiguous customer registration';
  end if;

  matched_customer := candidates[1];
  if matched_customer is null then
    insert into public.customers (tenant_id, profile_id, full_name, email, phone)
    values (resolved_tenant, new.id, customer_name, new.email, signup_phone);
  else
    update public.customers set profile_id = new.id
     where id = matched_customer and tenant_id = resolved_tenant and profile_id is null
       and lower(btrim(email)) = lower(new.email);
    if not found then
      raise exception 'customer record is already linked or has changed';
    end if;
  end if;

  insert into public.tenant_memberships (tenant_id, profile_id, role)
  values (resolved_tenant, new.id, 'customer');

  return new;
end;
$$;

revoke all on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_customer_signup_verified
  after update of raw_app_meta_data, email_confirmed_at on auth.users
  for each row execute function public.handle_new_user();
