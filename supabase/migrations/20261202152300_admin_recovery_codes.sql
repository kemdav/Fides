-- one-time codes an administrator can use when their authenticator is lost. only a keyed hash is stored.
-- using one turns two-step verification off (done by the server), so the admin signs in and sets it up again.

begin;

create table if not exists public.admin_recovery_codes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  code_hash text not null,
  created_at timestamptz not null default now(),
  used_at timestamptz,
  unique (user_id, code_hash)
);

comment on table public.admin_recovery_codes is 'two-step verification recovery codes for administrators. server access only';

alter table public.admin_recovery_codes enable row level security;
revoke all on public.admin_recovery_codes from public, anon, authenticated;
grant select, insert, update, delete on public.admin_recovery_codes to service_role;

commit;
