-- tracks first-time website setup completion and dashboard prompt dismissal independently of draft_settings
alter table public.tenant_settings
  add column if not exists setup_completed_at timestamptz,
  add column if not exists setup_dismissed_at timestamptz;

update public.tenant_settings
set setup_completed_at = coalesce(published_at, now())
where is_published = true
  and setup_completed_at is null;
