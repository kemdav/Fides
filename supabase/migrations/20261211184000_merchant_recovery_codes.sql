-- one-time codes a business owner or staff member can use to sign in when the authenticator app is lost.
-- only a keyed hash is stored, and only the server can reach the table.
begin;

create table if not exists public.merchant_recovery_codes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  code_hash text not null,
  created_at timestamptz not null default now(),
  used_at timestamptz,
  unique (user_id, code_hash)
);

comment on table public.merchant_recovery_codes is 'authenticator recovery codes for business accounts. server access only';

alter table public.merchant_recovery_codes enable row level security;
revoke all on public.merchant_recovery_codes from public, anon, authenticated;
grant select, insert, update, delete on public.merchant_recovery_codes to service_role;

commit;
