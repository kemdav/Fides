alter table public.tenant_settings
  add column review_display jsonb not null default '{}'::jsonb
  check (jsonb_typeof(review_display) = 'object');
