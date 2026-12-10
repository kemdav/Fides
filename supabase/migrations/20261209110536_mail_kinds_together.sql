-- the allowed email kinds were rewritten by the subscription migrations and by the appointment alerts migration,
-- each with its own list. this keeps every kind, whichever order they ran in.

begin;

alter table public.mail_outbox drop constraint if exists mail_outbox_kind_check;
alter table public.mail_outbox add constraint mail_outbox_kind_check check (kind in (
  'invoice_issued', 'payment_verified', 'payment_rejected', 'restriction_warning',
  'account_restricted', 'account_restored', 'plan_price', 'appointment_event',
  'renewal_reminder', 'trial_ending'
));

commit;
