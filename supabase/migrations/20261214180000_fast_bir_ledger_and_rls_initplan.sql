-- fast-path bir ledger totals without invoking the 10-table report_ledger view on unfiltered queries,
-- consolidate the four quarterly rpc calls into one, and optimize hot-path rls initplans.

BEGIN;

CREATE OR REPLACE FUNCTION public.is_tenant_report_viewer(p_tenant_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT
    coalesce((SELECT auth.role()), '') = 'service_role'
    OR current_user IN ('postgres', 'supabase_admin', 'service_role')
    OR (SELECT public.is_platform_admin())
    OR EXISTS (
      SELECT 1
      FROM public.tenant_memberships tm
      WHERE tm.tenant_id = p_tenant_id
        AND tm.profile_id = (SELECT auth.uid())
        AND tm.role IN ('owner', 'admin')
    );
$$;

CREATE OR REPLACE FUNCTION public.report_ledger_totals(
  p_tenant_id uuid,
  p_book text,
  p_from date,
  p_to date,
  p_method text DEFAULT NULL,
  p_category text DEFAULT NULL,
  p_search text DEFAULT NULL,
  p_branch_id uuid DEFAULT NULL
)
RETURNS TABLE (records bigint, gross_cents bigint, vat_cents bigint)
LANGUAGE plpgsql
STABLE
SET search_path = ''
AS $$
DECLARE
  v_from_ts timestamptz;
  v_to_ts timestamptz;
  v_vat_rate numeric;
BEGIN
  IF NOT public.is_tenant_report_viewer(p_tenant_id) OR p_from > p_to THEN
    RETURN QUERY SELECT 0::bigint, 0::bigint, 0::bigint;
    RETURN;
  END IF;

  v_from_ts := (p_from::timestamp AT TIME ZONE 'Asia/Manila');
  v_to_ts := ((p_to + 1)::timestamp AT TIME ZONE 'Asia/Manila');

  -- unfiltered totals skip lateral service/customer/staff joins in report_ledger
  IF p_method IS NULL AND p_category IS NULL AND p_search IS NULL THEN
    IF p_book = 'cash' THEN
      RETURN QUERY
      SELECT
        count(*)::bigint,
        coalesce(sum(p.amount_cents), 0)::bigint,
        coalesce(sum(p.vat_cents), 0)::bigint
      FROM public.payments p
      WHERE p.tenant_id = p_tenant_id
        AND p.status = 'paid'
        AND p.paid_at >= v_from_ts
        AND p.paid_at < v_to_ts
        AND (
          p_branch_id IS NULL
          OR EXISTS (
            SELECT 1 FROM public.appointments a
            WHERE a.tenant_id = p.tenant_id
              AND a.id = p.appointment_id
              AND a.branch_id = p_branch_id
          )
        );
      RETURN;
    END IF;

    IF p_book = 'sales' THEN
      v_vat_rate := coalesce(
        (SELECT s.vat_rate_percent FROM public.tenant_settings s WHERE s.tenant_id = p_tenant_id),
        12
      );

      RETURN QUERY
      WITH candidates AS (
        SELECT
          a.id,
          a.tenant_id,
          a.status,
          a.starts_at,
          a.total_cents
        FROM public.appointments a
        WHERE a.tenant_id = p_tenant_id
          AND (p_branch_id IS NULL OR a.branch_id = p_branch_id)
          AND (
            (
              a.status = 'completed'
              AND a.starts_at >= v_from_ts
              AND a.starts_at < v_to_ts
            )
            OR (
              a.status <> 'completed'
              AND a.payment_status = 'paid'
              AND a.status NOT IN ('cancelled', 'no_show', 'rejected')
              AND (
                (a.starts_at >= v_from_ts AND a.starts_at < v_to_ts)
                OR EXISTS (
                  SELECT 1 FROM public.payments p
                  WHERE p.tenant_id = a.tenant_id
                    AND p.appointment_id = a.id
                    AND p.status = 'paid'
                    AND p.paid_at >= v_from_ts
                    AND p.paid_at < v_to_ts
                )
              )
            )
          )
      ),
      rows AS (
        SELECT
          CASE
            WHEN c.status = 'completed' THEN c.starts_at
            ELSE coalesce(paid.last_paid_at, c.starts_at)
          END AS occurred_at,
          c.total_cents::bigint AS gross_cents,
          (
            CASE
              WHEN c.total_cents <= 0 THEN 0
              WHEN coalesce(paid.paid_cents, 0) >= c.total_cents THEN least(coalesce(paid.paid_vat_cents, 0), c.total_cents)
              WHEN coalesce(paid.paid_cents, 0) > 0 THEN
                coalesce(paid.paid_vat_cents, 0) + (
                  (c.total_cents - paid.paid_cents)
                  - round((c.total_cents - paid.paid_cents) / (1 + v_vat_rate / 100))
                )
              ELSE c.total_cents - round(c.total_cents / (1 + v_vat_rate / 100))
            END
          )::bigint AS vat_cents
        FROM candidates c
        LEFT JOIN LATERAL (
          SELECT
            coalesce(sum(p.amount_cents), 0)::bigint AS paid_cents,
            coalesce(sum(p.vat_cents), 0)::bigint AS paid_vat_cents,
            max(p.paid_at) AS last_paid_at
          FROM public.payments p
          WHERE p.tenant_id = c.tenant_id
            AND p.appointment_id = c.id
            AND p.status = 'paid'
        ) paid ON TRUE
      )
      SELECT
        count(*)::bigint,
        coalesce(sum(r.gross_cents), 0)::bigint,
        coalesce(sum(r.vat_cents), 0)::bigint
      FROM rows r
      WHERE r.occurred_at >= v_from_ts
        AND r.occurred_at < v_to_ts;
      RETURN;
    END IF;

    RETURN QUERY SELECT 0::bigint, 0::bigint, 0::bigint;
    RETURN;
  END IF;

  RETURN QUERY
  SELECT
    count(*)::bigint,
    coalesce(sum(l.gross_cents), 0)::bigint,
    coalesce(sum(l.vat_cents), 0)::bigint
  FROM public.report_ledger l
  WHERE l.tenant_id = p_tenant_id
    AND l.book = p_book
    AND l.occurred_at >= v_from_ts
    AND l.occurred_at < v_to_ts
    AND l.day BETWEEN p_from AND p_to
    AND (p_branch_id IS NULL OR l.branch_id = p_branch_id)
    AND (p_method IS NULL OR l.method = p_method)
    AND (p_category IS NULL OR l.category = p_category)
    AND (
      p_search IS NULL
      OR l.customer ILIKE '%' || replace(replace(replace(p_search, E'\\', E'\\\\'), '%', E'\\%'), '_', E'\\_') || '%' ESCAPE E'\\'
      OR l.reference ILIKE '%' || replace(replace(replace(p_search, E'\\', E'\\\\'), '%', E'\\%'), '_', E'\\_') || '%' ESCAPE E'\\'
    );
END;
$$;

-- consolidate the four quarterly totals requests into one pass
CREATE OR REPLACE FUNCTION public.report_ledger_quarter_totals(
  p_tenant_id uuid,
  p_book text,
  p_year int,
  p_branch_id uuid DEFAULT NULL
)
RETURNS TABLE (quarter int, records bigint, gross_cents bigint, vat_cents bigint)
LANGUAGE plpgsql
STABLE
SET search_path = ''
AS $$
DECLARE
  v_from_ts timestamptz;
  v_to_ts timestamptz;
  v_vat_rate numeric;
BEGIN
  IF NOT public.is_tenant_report_viewer(p_tenant_id) OR p_year < 1900 OR p_year > 2200 THEN
    RETURN;
  END IF;

  v_from_ts := (make_date(p_year, 1, 1)::timestamp AT TIME ZONE 'Asia/Manila');
  v_to_ts := (make_date(p_year + 1, 1, 1)::timestamp AT TIME ZONE 'Asia/Manila');

  IF p_book = 'cash' THEN
    RETURN QUERY
    SELECT
      extract(quarter FROM (p.paid_at AT TIME ZONE 'Asia/Manila'))::int AS quarter,
      count(*)::bigint,
      coalesce(sum(p.amount_cents), 0)::bigint,
      coalesce(sum(p.vat_cents), 0)::bigint
    FROM public.payments p
    WHERE p.tenant_id = p_tenant_id
      AND p.status = 'paid'
      AND p.paid_at >= v_from_ts
      AND p.paid_at < v_to_ts
      AND (
        p_branch_id IS NULL
        OR EXISTS (
          SELECT 1 FROM public.appointments a
          WHERE a.tenant_id = p.tenant_id
            AND a.id = p.appointment_id
            AND a.branch_id = p_branch_id
        )
      )
    GROUP BY 1
    ORDER BY 1;
    RETURN;
  END IF;

  IF p_book = 'sales' THEN
    v_vat_rate := coalesce(
      (SELECT s.vat_rate_percent FROM public.tenant_settings s WHERE s.tenant_id = p_tenant_id),
      12
    );

    RETURN QUERY
    WITH candidates AS (
      SELECT
        a.id,
        a.tenant_id,
        a.status,
        a.starts_at,
        a.total_cents
      FROM public.appointments a
      WHERE a.tenant_id = p_tenant_id
        AND (p_branch_id IS NULL OR a.branch_id = p_branch_id)
        AND (
          (
            a.status = 'completed'
            AND a.starts_at >= v_from_ts
            AND a.starts_at < v_to_ts
          )
          OR (
            a.status <> 'completed'
            AND a.payment_status = 'paid'
            AND a.status NOT IN ('cancelled', 'no_show', 'rejected')
            AND (
              (a.starts_at >= v_from_ts AND a.starts_at < v_to_ts)
              OR EXISTS (
                SELECT 1 FROM public.payments p
                WHERE p.tenant_id = a.tenant_id
                  AND p.appointment_id = a.id
                  AND p.status = 'paid'
                  AND p.paid_at >= v_from_ts
                  AND p.paid_at < v_to_ts
              )
            )
          )
        )
    ),
    rows AS (
      SELECT
        CASE
          WHEN c.status = 'completed' THEN c.starts_at
          ELSE coalesce(paid.last_paid_at, c.starts_at)
        END AS occurred_at,
        c.total_cents::bigint AS gross_cents,
        (
          CASE
            WHEN c.total_cents <= 0 THEN 0
            WHEN coalesce(paid.paid_cents, 0) >= c.total_cents THEN least(coalesce(paid.paid_vat_cents, 0), c.total_cents)
            WHEN coalesce(paid.paid_cents, 0) > 0 THEN
              coalesce(paid.paid_vat_cents, 0) + (
                (c.total_cents - paid.paid_cents)
                - round((c.total_cents - paid.paid_cents) / (1 + v_vat_rate / 100))
              )
            ELSE c.total_cents - round(c.total_cents / (1 + v_vat_rate / 100))
          END
        )::bigint AS vat_cents
      FROM candidates c
      LEFT JOIN LATERAL (
        SELECT
          coalesce(sum(p.amount_cents), 0)::bigint AS paid_cents,
          coalesce(sum(p.vat_cents), 0)::bigint AS paid_vat_cents,
          max(p.paid_at) AS last_paid_at
        FROM public.payments p
        WHERE p.tenant_id = c.tenant_id
          AND p.appointment_id = c.id
          AND p.status = 'paid'
      ) paid ON TRUE
    )
    SELECT
      extract(quarter FROM (r.occurred_at AT TIME ZONE 'Asia/Manila'))::int AS quarter,
      count(*)::bigint,
      coalesce(sum(r.gross_cents), 0)::bigint,
      coalesce(sum(r.vat_cents), 0)::bigint
    FROM rows r
    WHERE r.occurred_at >= v_from_ts
      AND r.occurred_at < v_to_ts
    GROUP BY 1
    ORDER BY 1;
    RETURN;
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.report_ledger_branch_totals(
  p_tenant_id uuid,
  p_book text,
  p_from date,
  p_to date
)
RETURNS TABLE (branch_id uuid, records bigint, gross_cents bigint, vat_cents bigint)
LANGUAGE plpgsql
STABLE
SET search_path = ''
AS $$
DECLARE
  v_from_ts timestamptz;
  v_to_ts timestamptz;
  v_vat_rate numeric;
BEGIN
  IF NOT public.is_tenant_report_viewer(p_tenant_id) OR p_from > p_to THEN
    RETURN;
  END IF;

  v_from_ts := (p_from::timestamp AT TIME ZONE 'Asia/Manila');
  v_to_ts := ((p_to + 1)::timestamp AT TIME ZONE 'Asia/Manila');

  IF p_book = 'cash' THEN
    RETURN QUERY
    SELECT
      a.branch_id,
      count(*)::bigint,
      coalesce(sum(p.amount_cents), 0)::bigint,
      coalesce(sum(p.vat_cents), 0)::bigint
    FROM public.payments p
    LEFT JOIN public.appointments a
      ON a.tenant_id = p.tenant_id
      AND a.id = p.appointment_id
    WHERE p.tenant_id = p_tenant_id
      AND p.status = 'paid'
      AND p.paid_at >= v_from_ts
      AND p.paid_at < v_to_ts
    GROUP BY a.branch_id;
    RETURN;
  END IF;

  IF p_book = 'sales' THEN
    v_vat_rate := coalesce(
      (SELECT s.vat_rate_percent FROM public.tenant_settings s WHERE s.tenant_id = p_tenant_id),
      12
    );

    RETURN QUERY
    WITH candidates AS (
      SELECT
        a.id,
        a.tenant_id,
        a.branch_id,
        a.status,
        a.starts_at,
        a.total_cents
      FROM public.appointments a
      WHERE a.tenant_id = p_tenant_id
        AND (
          (
            a.status = 'completed'
            AND a.starts_at >= v_from_ts
            AND a.starts_at < v_to_ts
          )
          OR (
            a.status <> 'completed'
            AND a.payment_status = 'paid'
            AND a.status NOT IN ('cancelled', 'no_show', 'rejected')
            AND (
              (a.starts_at >= v_from_ts AND a.starts_at < v_to_ts)
              OR EXISTS (
                SELECT 1 FROM public.payments p
                WHERE p.tenant_id = a.tenant_id
                  AND p.appointment_id = a.id
                  AND p.status = 'paid'
                  AND p.paid_at >= v_from_ts
                  AND p.paid_at < v_to_ts
              )
            )
          )
        )
    ),
    rows AS (
      SELECT
        c.branch_id,
        CASE
          WHEN c.status = 'completed' THEN c.starts_at
          ELSE coalesce(paid.last_paid_at, c.starts_at)
        END AS occurred_at,
        c.total_cents::bigint AS gross_cents,
        (
          CASE
            WHEN c.total_cents <= 0 THEN 0
            WHEN coalesce(paid.paid_cents, 0) >= c.total_cents THEN least(coalesce(paid.paid_vat_cents, 0), c.total_cents)
            WHEN coalesce(paid.paid_cents, 0) > 0 THEN
              coalesce(paid.paid_vat_cents, 0) + (
                (c.total_cents - paid.paid_cents)
                - round((c.total_cents - paid.paid_cents) / (1 + v_vat_rate / 100))
              )
            ELSE c.total_cents - round(c.total_cents / (1 + v_vat_rate / 100))
          END
        )::bigint AS vat_cents
      FROM candidates c
      LEFT JOIN LATERAL (
        SELECT
          coalesce(sum(p.amount_cents), 0)::bigint AS paid_cents,
          coalesce(sum(p.vat_cents), 0)::bigint AS paid_vat_cents,
          max(p.paid_at) AS last_paid_at
        FROM public.payments p
        WHERE p.tenant_id = c.tenant_id
          AND p.appointment_id = c.id
          AND p.status = 'paid'
      ) paid ON TRUE
    )
    SELECT
      r.branch_id,
      count(*)::bigint,
      coalesce(sum(r.gross_cents), 0)::bigint,
      coalesce(sum(r.vat_cents), 0)::bigint
    FROM rows r
    WHERE r.occurred_at >= v_from_ts
      AND r.occurred_at < v_to_ts
    GROUP BY r.branch_id;
    RETURN;
  END IF;
END;
$$;

-- cache auth lookups per statement and keep non-staff roles from running is_assigned_service_staff per row
DROP POLICY IF EXISTS appointments_operational_access ON public.appointments;
CREATE POLICY appointments_operational_access
ON public.appointments
FOR ALL TO authenticated
USING (
  (SELECT public.is_platform_admin())
  OR EXISTS (
    SELECT 1 FROM public.tenant_memberships tm
    WHERE tm.tenant_id = appointments.tenant_id
      AND tm.profile_id = (SELECT auth.uid())
      AND tm.role IN ('owner', 'admin', 'receptionist')
  )
)
WITH CHECK (
  (SELECT public.is_platform_admin())
  OR EXISTS (
    SELECT 1 FROM public.tenant_memberships tm
    WHERE tm.tenant_id = appointments.tenant_id
      AND tm.profile_id = (SELECT auth.uid())
      AND tm.role IN ('owner', 'admin', 'receptionist')
  )
);

DROP POLICY IF EXISTS appointments_assigned_service_staff_read ON public.appointments;
CREATE POLICY appointments_assigned_service_staff_read
ON public.appointments
FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.tenant_memberships tm
    WHERE tm.tenant_id = appointments.tenant_id
      AND tm.profile_id = (SELECT auth.uid())
      AND tm.role = 'staff'
  )
  AND public.is_assigned_service_staff(tenant_id, id)
);

DROP POLICY IF EXISTS appointment_services_operational_access ON public.appointment_services;
CREATE POLICY appointment_services_operational_access
ON public.appointment_services
FOR ALL TO authenticated
USING (
  (SELECT public.is_platform_admin())
  OR EXISTS (
    SELECT 1 FROM public.appointments a
    JOIN public.tenant_memberships tm ON tm.tenant_id = a.tenant_id
    WHERE a.tenant_id = appointment_services.tenant_id
      AND a.id = appointment_services.appointment_id
      AND tm.profile_id = (SELECT auth.uid())
      AND tm.role IN ('owner', 'admin', 'receptionist')
  )
)
WITH CHECK (
  (SELECT public.is_platform_admin())
  OR EXISTS (
    SELECT 1 FROM public.tenant_memberships tm
    WHERE tm.tenant_id = appointment_services.tenant_id
      AND tm.profile_id = (SELECT auth.uid())
      AND tm.role IN ('owner', 'admin', 'receptionist')
  )
);

DROP POLICY IF EXISTS appointment_services_assigned_service_staff_read ON public.appointment_services;
CREATE POLICY appointment_services_assigned_service_staff_read
ON public.appointment_services
FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.tenant_memberships tm
    WHERE tm.tenant_id = appointment_services.tenant_id
      AND tm.profile_id = (SELECT auth.uid())
      AND tm.role = 'staff'
  )
  AND public.is_assigned_service_staff(tenant_id, appointment_id)
  AND EXISTS (
    SELECT 1 FROM public.staff_members staff
    WHERE staff.tenant_id = appointment_services.tenant_id
      AND staff.id = appointment_services.staff_id
      AND staff.profile_id = (SELECT auth.uid())
      AND staff.active
  )
);

DROP POLICY IF EXISTS payments_operational_select ON public.payments;
CREATE POLICY payments_operational_select
ON public.payments
FOR SELECT TO authenticated
USING (
  (SELECT public.is_platform_admin())
  OR EXISTS (
    SELECT 1 FROM public.tenant_memberships tm
    WHERE tm.tenant_id = payments.tenant_id
      AND tm.profile_id = (SELECT auth.uid())
      AND tm.role IN ('owner', 'admin', 'receptionist')
  )
);

REVOKE ALL ON FUNCTION public.is_tenant_report_viewer(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_tenant_report_viewer(uuid) TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.report_ledger_totals(uuid, text, date, date, text, text, text, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.report_ledger_totals(uuid, text, date, date, text, text, text, uuid) TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.report_ledger_quarter_totals(uuid, text, int, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.report_ledger_quarter_totals(uuid, text, int, uuid) TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.report_ledger_branch_totals(uuid, text, date, date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.report_ledger_branch_totals(uuid, text, date, date) TO authenticated, service_role;

NOTIFY pgrst, 'reload schema';

COMMIT;
