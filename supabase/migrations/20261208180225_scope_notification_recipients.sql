begin;

-- enforce a tenant relationship for both customer and merchant recipients.
alter table public.notifications
  drop constraint notifications_recipient_membership_fkey,
  add column merchant_recipient_id uuid generated always as (
    case when not starts_with(type, 'customer_appointment_') then recipient_id end
  ) stored,
  add column customer_recipient_id uuid generated always as (
    case when starts_with(type, 'customer_appointment_') then recipient_id end
  ) stored,
  add constraint notifications_recipient_membership_fkey
    foreign key (tenant_id, merchant_recipient_id)
    references public.tenant_memberships (tenant_id, profile_id) on delete cascade,
  add constraint notifications_recipient_customer_fkey
    foreign key (tenant_id, customer_recipient_id)
    references public.customers (tenant_id, profile_id) on delete cascade;

commit;
