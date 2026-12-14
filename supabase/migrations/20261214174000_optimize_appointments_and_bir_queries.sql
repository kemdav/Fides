-- speed up appointment_list / report_ledger lateral joins and branch-scoped rls checks
create index if not exists appointment_services_tenant_appointment_idx
  on public.appointment_services (tenant_id, appointment_id);

create index if not exists membership_branches_profile_tenant_idx
  on public.membership_branches (profile_id, tenant_id, branch_id);
