-- S12: restrict subscription_invoices reads to tenant owners and admins
DROP POLICY IF EXISTS subscription_invoices_member_read ON public.subscription_invoices;
DROP POLICY IF EXISTS subscription_invoices_manager_read ON public.subscription_invoices;

CREATE POLICY subscription_invoices_manager_read
  ON public.subscription_invoices
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.tenant_memberships AS tm
      WHERE tm.tenant_id = subscription_invoices.tenant_id
        AND tm.profile_id = auth.uid()
        AND tm.role IN ('owner', 'admin')
    )
  );
