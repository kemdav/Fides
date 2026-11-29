-- one row per entry of the admin lists, so they can be searched, counted and paged in the database.
-- names and owners live in separate tables, which a plain query cannot search together.
-- security_invoker plus a service_role only grant: browsers cannot read these.

create view public.admin_review_list
with (security_invoker = true) as
select
  a.id,
  false as erased,
  case when a.status = 'suspended' then 'approved' else a.status::text end as tab,
  coalesce(b.business_name, a.full_name) as business_name,
  a.reference_code,
  coalesce(i.owner_legal_name, a.full_name) as owner_name,
  a.email,
  coalesce(a.resubmitted_at, a.submitted_at) as waiting_since,
  case
    when a.status in ('pending', 'changes_requested') then coalesce(a.resubmitted_at, a.submitted_at)
    else coalesce(a.decided_at, a.approved_at, a.reviewed_at, a.resubmitted_at, a.submitted_at)
  end as sort_at
from public.account_applications a
left join public.application_businesses b on b.application_id = a.id
left join public.application_identities i on i.application_id = a.id
union all
-- rejected applications that have already been erased only survive in the history table
select
  r.id,
  true,
  'rejected',
  coalesce(r.business_name, r.full_name),
  coalesce(r.reference_code, ''),
  coalesce(r.owner_legal_name, r.full_name),
  r.email,
  coalesce(r.submitted_at, r.rejected_at),
  r.rejected_at
from public.rejected_accounts r
where r.application_id is null
   or not exists (select 1 from public.account_applications a where a.id = r.application_id);

create view public.admin_tenant_list
with (security_invoker = true) as
select
  a.id as application_id,
  a.status::text as status,
  a.approved_at,
  coalesce(b.business_name, a.full_name) as business_name,
  a.reference_code,
  coalesce(i.owner_legal_name, a.full_name) as owner_name,
  a.email,
  coalesce(t.code, a.plan_code) as plan_code,
  s.status::text as billing_status,
  case when s.status = 'trialing' then s.trial_ends_at else s.current_period_end end as next_billing
from public.account_applications a
left join public.application_businesses b on b.application_id = a.id
left join public.application_identities i on i.application_id = a.id
left join lateral (
  -- the running subscription if there is one, else the last one the business had
  select *
  from public.subscriptions
  where tenant_id = a.tenant_id
  order by (status in ('trialing', 'active', 'past_due')) desc, created_at desc
  limit 1
) s on true
left join public.subscription_tiers t on t.id = s.tier_id
where a.status in ('approved', 'suspended') and a.tenant_id is not null;

revoke all on public.admin_review_list, public.admin_tenant_list from public, anon, authenticated;
grant select on public.admin_review_list, public.admin_tenant_list to service_role;
