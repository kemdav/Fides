alter table public.tenant_settings
  add column logo_initials text
  check (logo_initials = btrim(logo_initials) and char_length(logo_initials) between 1 and 4);
