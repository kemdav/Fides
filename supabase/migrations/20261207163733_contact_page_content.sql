alter table public.tenant_settings
  add column contact_page jsonb not null default '{}'::jsonb
  check (jsonb_typeof(contact_page) = 'object');
