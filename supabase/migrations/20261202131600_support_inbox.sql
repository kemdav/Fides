-- messages sent through the public contact form, kept so an administrator can answer them.
-- only the server reads and writes this table: it holds names and email addresses.

begin;

create table if not exists public.support_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120),
  email text not null check (char_length(email) between 3 and 200),
  topic text not null default 'General' check (char_length(topic) between 1 and 60),
  message text not null check (char_length(message) between 10 and 2000),
  status text not null default 'new' check (status in ('new', 'answered', 'archived')),
  created_at timestamptz not null default now(),
  handled_by uuid references auth.users (id) on delete set null,
  handled_at timestamptz
);

comment on table public.support_messages is 'contact form messages for the admin support inbox. contains personal data, server access only';

create index if not exists support_messages_status_idx on public.support_messages (status, created_at desc);

alter table public.support_messages enable row level security;
revoke all on public.support_messages from public, anon, authenticated;
grant select, insert, update on public.support_messages to service_role;

commit;
