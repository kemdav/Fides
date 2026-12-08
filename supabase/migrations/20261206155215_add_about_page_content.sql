alter table public.tenant_settings
  add column about_page jsonb not null default '{}'::jsonb
  check (jsonb_typeof(about_page) = 'object');
