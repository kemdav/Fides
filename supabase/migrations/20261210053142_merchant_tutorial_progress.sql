-- where a merchant is in an in-app guided tutorial ("Brand your website" in the website setup),
-- so a guide they closed does not open again on another browser or device.
-- one row per person, business and tutorial. members only ever see and write their own row.

BEGIN;

CREATE TABLE IF NOT EXISTS public.merchant_tutorial_progress (
    profile_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    tour_key TEXT NOT NULL CHECK (tour_key IN ('branding')),
    status TEXT NOT NULL CHECK (status IN ('in_progress', 'completed', 'dismissed')),
    step SMALLINT NOT NULL DEFAULT 0 CHECK (step BETWEEN 0 AND 9),
    started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    finished_at TIMESTAMPTZ,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (profile_id, tenant_id, tour_key)
);

COMMENT ON TABLE public.merchant_tutorial_progress IS
    'Progress of a business member through an in-app tutorial at that business. Own rows only.';

DROP TRIGGER IF EXISTS merchant_tutorial_progress_set_updated_at ON public.merchant_tutorial_progress;
CREATE TRIGGER merchant_tutorial_progress_set_updated_at
    BEFORE UPDATE ON public.merchant_tutorial_progress
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.merchant_tutorial_progress ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.merchant_tutorial_progress FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.merchant_tutorial_progress TO authenticated;

-- a row is the caller's own and the caller works at that business. no delete: replaying updates the row.
DROP POLICY IF EXISTS merchant_tutorial_progress_select ON public.merchant_tutorial_progress;
CREATE POLICY merchant_tutorial_progress_select
ON public.merchant_tutorial_progress
FOR SELECT TO authenticated
USING (profile_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS merchant_tutorial_progress_insert ON public.merchant_tutorial_progress;
CREATE POLICY merchant_tutorial_progress_insert
ON public.merchant_tutorial_progress
FOR INSERT TO authenticated
WITH CHECK (
  profile_id = (SELECT auth.uid())
  AND EXISTS (
    SELECT 1
    FROM public.tenant_memberships tm
    WHERE tm.tenant_id = merchant_tutorial_progress.tenant_id
      AND tm.profile_id = (SELECT auth.uid())
  )
);

DROP POLICY IF EXISTS merchant_tutorial_progress_update ON public.merchant_tutorial_progress;
CREATE POLICY merchant_tutorial_progress_update
ON public.merchant_tutorial_progress
FOR UPDATE TO authenticated
USING (profile_id = (SELECT auth.uid()))
WITH CHECK (
  profile_id = (SELECT auth.uid())
  AND EXISTS (
    SELECT 1
    FROM public.tenant_memberships tm
    WHERE tm.tenant_id = merchant_tutorial_progress.tenant_id
      AND tm.profile_id = (SELECT auth.uid())
  )
);

NOTIFY pgrst, 'reload schema';

COMMIT;
