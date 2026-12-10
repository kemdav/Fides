-- custom domains now route requests to a business, so a verified domain must be unambiguous and re-verified whenever it changes

-- when the dns last confirmed the domain, so a passing hiccup does not take a website offline
alter table public.tenant_settings add column if not exists custom_domain_verified_at timestamptz;
update public.tenant_settings
set custom_domain_verified_at = coalesce(custom_domain_last_checked_at, now())
where custom_domain_status = 'active' and custom_domain_verified_at is null;

-- store domains lower case and trimmed
update public.tenant_settings
set custom_domain = nullif(lower(btrim(custom_domain)), '')
where custom_domain is distinct from nullif(lower(btrim(custom_domain)), '');

-- if two businesses were ever marked verified for the same domain, keep the earliest check and make the others verify again
with ranked as (
  select tenant_id,
    row_number() over (partition by custom_domain order by custom_domain_last_checked_at asc nulls last, tenant_id) as position
  from public.tenant_settings
  where custom_domain is not null and custom_domain_status = 'active'
)
update public.tenant_settings s
set custom_domain_status = 'pending_verification'
from ranked r
where s.tenant_id = r.tenant_id and r.position > 1;

create unique index if not exists tenant_settings_active_custom_domain_key
  on public.tenant_settings (custom_domain)
  where custom_domain is not null and custom_domain_status = 'active';

-- a changed or removed domain is no longer verified, unless the dns check is the one setting the status
create or replace function public.tenant_settings_custom_domain_before_write()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.custom_domain := nullif(lower(btrim(new.custom_domain)), '');
  if new.custom_domain is null then
    new.custom_domain_status := 'pending_verification';
    new.custom_domain_verified_at := null;
  elsif tg_op = 'UPDATE'
    and new.custom_domain is distinct from old.custom_domain
    and new.custom_domain_status is not distinct from old.custom_domain_status then
    new.custom_domain_status := 'pending_verification';
    new.custom_domain_last_checked_at := null;
    new.custom_domain_verified_at := null;
  end if;
  return new;
end;
$$;

drop trigger if exists tenant_settings_custom_domain_before_write on public.tenant_settings;
create trigger tenant_settings_custom_domain_before_write
  before insert or update of custom_domain, custom_domain_status on public.tenant_settings
  for each row execute function public.tenant_settings_custom_domain_before_write();

-- host lookup for the proxy: only verified domains of live businesses whose plan includes custom domains
create or replace function public.tenant_slug_for_domain(p_host text)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select t.slug
  from public.tenant_settings s
  join public.tenants t on t.id = s.tenant_id
  where s.custom_domain = lower(btrim(p_host))
    and s.custom_domain_status = 'active'
    and t.status in ('active', 'suspended')
    and public.tenant_has_feature(t.id, 'custom_domain_qr')
  limit 1;
$$;

revoke all on function public.tenant_slug_for_domain(text) from public, anon, authenticated;
grant execute on function public.tenant_slug_for_domain(text) to service_role;
revoke all on function public.tenant_settings_custom_domain_before_write() from public, anon, authenticated;

-- verified domains are checked again once a day; the app drops one whose records have been gone for three days
create or replace function public.custom_domains_due(p_limit integer default 20)
returns table (tenant_id uuid, custom_domain text, custom_domain_token text, custom_domain_verified_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select s.tenant_id, s.custom_domain, s.custom_domain_token, s.custom_domain_verified_at
  from public.tenant_settings s
  where s.custom_domain is not null
    and s.custom_domain_status = 'active'
    and (s.custom_domain_last_checked_at is null or s.custom_domain_last_checked_at < now() - interval '24 hours')
  order by s.custom_domain_last_checked_at asc nulls first
  limit greatest(1, least(coalesce(p_limit, 20), 100));
$$;

revoke all on function public.custom_domains_due(integer) from public, anon, authenticated;
grant execute on function public.custom_domains_due(integer) to service_role;

-- wakes the app's scheduled route (the mail route, which also rechecks domains) only when a domain is due
create or replace function public.call_domain_recheck()
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_url text;
  v_secret text;
begin
  if not exists (select 1 from public.custom_domains_due(1)) then
    return null;
  end if;

  select s.decrypted_secret into v_url from vault.decrypted_secrets s where s.name = 'mail_sender_url';
  select s.decrypted_secret into v_secret from vault.decrypted_secrets s where s.name = 'mail_sender_secret';
  if v_url is null or v_secret is null then
    return null;
  end if;

  return net.http_get(
    url := v_url,
    headers := jsonb_build_object('Authorization', 'Bearer ' || v_secret),
    timeout_milliseconds := 60000
  );
end;
$$;

revoke all on function public.call_domain_recheck() from public, anon, authenticated;

select cron.schedule('recheck-custom-domains', '40 * * * *', $job$select public.call_domain_recheck()$job$);
