begin;

-- owning the progress row is not enough when the membership is customer-only
create policy merchant_tutorial_progress_workspace_role
on public.merchant_tutorial_progress
as restrictive
for all to authenticated
using (
  exists (
    select 1 from public.tenant_memberships membership
    where membership.tenant_id = merchant_tutorial_progress.tenant_id
      and membership.profile_id = (select auth.uid())
      and membership.role in ('owner', 'admin', 'receptionist', 'staff')
  )
);

commit;
