begin;

-- retain the constraint name expected by the customer-branch migration on a merged replay.
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.notifications'::regclass
      and conname = 'notifications_recipient_membership_fkey'
  ) then
    alter table public.notifications
      add constraint notifications_recipient_membership_fkey check (true);
  end if;
end;
$$;

-- hold inbox rows that cannot fit the customer branch's intermediate foreign keys.
create table public.notification_merge_hold as
select id, tenant_id, recipient_id, audience, type, payload, channel, read_at, created_at
from public.notifications with no data;
alter table public.notification_merge_hold enable row level security;
revoke all on public.notification_merge_hold from anon, authenticated;

with held as (
  delete from public.notifications n
  where (
    starts_with(n.type, 'customer_appointment_')
    and not exists (
      select 1 from public.customers c
      where (c.tenant_id, c.profile_id) = (n.tenant_id, n.recipient_id)
    )
  ) or (
    not starts_with(n.type, 'customer_appointment_')
    and not exists (
      select 1 from public.tenant_memberships m
      where (m.tenant_id, m.profile_id) = (n.tenant_id, n.recipient_id)
    )
  )
  returning id, tenant_id, recipient_id, audience, type, payload, channel, read_at, created_at
)
insert into public.notification_merge_hold select * from held;

commit;
