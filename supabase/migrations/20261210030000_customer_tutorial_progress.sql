-- where a signed-in customer is in the in-app guided tutorial ("How booking works"),
-- so it follows their account across browsers and devices.
-- one row per customer, business and tutorial. customers only ever see and write their own row.

BEGIN;

CREATE TABLE IF NOT EXISTS public.customer_tutorial_progress (
    profile_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    tour_key TEXT NOT NULL CHECK (tour_key IN ('booking')),
    status TEXT NOT NULL CHECK (status IN ('in_progress', 'completed', 'dismissed')),
    step SMALLINT NOT NULL DEFAULT 0 CHECK (step BETWEEN 0 AND 9),
    started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    finished_at TIMESTAMPTZ,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (profile_id, tenant_id, tour_key)
);

COMMENT ON TABLE public.customer_tutorial_progress IS
    'Progress of a customer through an in-app tutorial at one business. Own rows only.';

DROP TRIGGER IF EXISTS customer_tutorial_progress_set_updated_at ON public.customer_tutorial_progress;
CREATE TRIGGER customer_tutorial_progress_set_updated_at
    BEFORE UPDATE ON public.customer_tutorial_progress
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.customer_tutorial_progress ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.customer_tutorial_progress FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.customer_tutorial_progress TO authenticated;

-- a row is the caller's own and the caller is a customer of that business. no delete: restarting updates the row.
DROP POLICY IF EXISTS tutorial_progress_customer_select ON public.customer_tutorial_progress;
CREATE POLICY tutorial_progress_customer_select
ON public.customer_tutorial_progress
FOR SELECT TO authenticated
USING (profile_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS tutorial_progress_customer_insert ON public.customer_tutorial_progress;
CREATE POLICY tutorial_progress_customer_insert
ON public.customer_tutorial_progress
FOR INSERT TO authenticated
WITH CHECK (
  profile_id = (SELECT auth.uid())
  AND EXISTS (
    SELECT 1
    FROM public.customers c
    WHERE c.tenant_id = customer_tutorial_progress.tenant_id
      AND c.profile_id = (SELECT auth.uid())
  )
);

DROP POLICY IF EXISTS tutorial_progress_customer_update ON public.customer_tutorial_progress;
CREATE POLICY tutorial_progress_customer_update
ON public.customer_tutorial_progress
FOR UPDATE TO authenticated
USING (profile_id = (SELECT auth.uid()))
WITH CHECK (
  profile_id = (SELECT auth.uid())
  AND EXISTS (
    SELECT 1
    FROM public.customers c
    WHERE c.tenant_id = customer_tutorial_progress.tenant_id
      AND c.profile_id = (SELECT auth.uid())
  )
);

NOTIFY pgrst, 'reload schema';

COMMIT;
