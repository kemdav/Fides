-- Allow signed-in customers to read their own reviews (including pending),
-- QR check-in passes, appointment status history, and booked branch details.

BEGIN;

-- 1. Reviews: customers can read reviews tied to their own customer record (any status)
DROP POLICY IF EXISTS reviews_customer_read_own ON public.reviews;
CREATE POLICY reviews_customer_read_own
ON public.reviews
FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.customers c
    WHERE c.tenant_id = reviews.tenant_id
      AND c.id = reviews.customer_id
      AND c.profile_id = (SELECT auth.uid())
  )
);

-- 2. QR passes: customers can read check-in passes for their own appointments
DROP POLICY IF EXISTS qr_passes_customer_read_own ON public.qr_passes;
CREATE POLICY qr_passes_customer_read_own
ON public.qr_passes
FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.appointments a
    JOIN public.customers c
      ON c.tenant_id = a.tenant_id
     AND c.id = a.customer_id
    WHERE a.tenant_id = qr_passes.tenant_id
      AND a.id = qr_passes.appointment_id
      AND c.profile_id = (SELECT auth.uid())
  )
);

-- 3. Appointment status history: customers can read history for their own appointments
DROP POLICY IF EXISTS appointment_status_history_customer_read_own ON public.appointment_status_history;
CREATE POLICY appointment_status_history_customer_read_own
ON public.appointment_status_history
FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.appointments a
    JOIN public.customers c
      ON c.tenant_id = a.tenant_id
     AND c.id = a.customer_id
    WHERE a.tenant_id = appointment_status_history.tenant_id
      AND a.id = appointment_status_history.appointment_id
      AND c.profile_id = (SELECT auth.uid())
  )
);

-- 4. Branches: customers can read branch details for branches where they hold an appointment
DROP POLICY IF EXISTS branches_customer_read_own ON public.branches;
CREATE POLICY branches_customer_read_own
ON public.branches
FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.appointments a
    JOIN public.customers c
      ON c.tenant_id = a.tenant_id
     AND c.id = a.customer_id
    WHERE a.tenant_id = branches.tenant_id
      AND a.branch_id = branches.id
      AND c.profile_id = (SELECT auth.uid())
  )
);

-- 5. Staff members: customers can read basic staff info for their own appointments
DROP POLICY IF EXISTS staff_members_customer_read_booked ON public.staff_members;
CREATE POLICY staff_members_customer_read_booked
ON public.staff_members
FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.appointments a
    JOIN public.customers c
      ON c.tenant_id = a.tenant_id
     AND c.id = a.customer_id
    WHERE a.tenant_id = staff_members.tenant_id
      AND a.staff_id = staff_members.id
      AND c.profile_id = (SELECT auth.uid())
  )
);

-- Ensure least-privilege SELECT grants are present for authenticated callers
GRANT SELECT ON public.reviews TO authenticated;
GRANT SELECT ON public.qr_passes TO authenticated;
GRANT SELECT ON public.appointment_status_history TO authenticated;
GRANT SELECT ON public.branches TO authenticated;
GRANT SELECT ON public.staff_members TO authenticated;

NOTIFY pgrst, 'reload schema';

COMMIT;
