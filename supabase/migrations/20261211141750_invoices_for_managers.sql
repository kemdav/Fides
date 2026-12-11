-- invoices are billing records: only owners and admins of the business read them, as the pdf route already assumes
begin;

drop policy if exists subscription_invoices_member_read on public.subscription_invoices;
create policy subscription_invoices_manager_read
  on public.subscription_invoices
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.tenant_memberships as tm
      where tm.tenant_id = subscription_invoices.tenant_id
        and tm.profile_id = (select auth.uid())
        and tm.role in ('owner', 'admin')
    )
  );

commit;
