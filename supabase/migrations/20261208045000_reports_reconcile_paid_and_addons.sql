-- ============================================================================
-- Fides — Reconcile Reports Views & RPCs After reports_hardening + CPG-227
-- Migration: 20261208045000_reports_reconcile_paid_and_addons.sql
-- Purpose:
--   20261206101600_reports_hardening.sql (from main) runs after
--   20261205151500_appointment_packages_addons.sql and overwrites report_ledger
--   and report_summary. This migration combines:
--   1. All security/VAT hardening from 20261206101600 (is_tenant_report_viewer,
--      historical paid_vat_cents split, Walk-in Client fallback, p_from <= p_to).
--   2. LEFT JOIN support for package and add-on lines (service_id IS NULL).
--   3. Inclusion of paid active appointments (payment_status = 'paid' and
--      status NOT IN ('cancelled', 'no_show', 'rejected')) keyed by paid_at
--      in Asia/Manila when not yet marked 'completed', plus COALESCE staff
--      attribution across appointment_services and appointments.
-- ============================================================================

BEGIN;

CREATE OR REPLACE VIEW public.report_ledger
WITH (security_invoker = true) AS
SELECT
  'sales'::text AS book,
  a.id,
  a.tenant_id,
  CASE
    WHEN a.status = 'completed' THEN a.starts_at
    ELSE coalesce(paid.last_paid_at, a.starts_at)
  END AS occurred_at,
  ((CASE
    WHEN a.status = 'completed' THEN a.starts_at
    ELSE coalesce(paid.last_paid_at, a.starts_at)
  END) AT TIME ZONE 'Asia/Manila')::date AS day,
  coalesce(
    nullif(btrim(c.full_name), ''),
    nullif(btrim(substring(a.notes FROM '(?i)customer:\s*([^\n;]+)')), ''),
    'Walk-in Client'
  ) AS customer,
  coalesce(paid.reference, 'APT-' || upper(left(a.id::text, 8))) AS reference,
  coalesce(lines.service, 'Service') AS service,
  greatest(coalesce(lines.quantity, 0), 1) AS quantity,
  coalesce(paid.method, 'unpaid') AS method,
  coalesce(lines.category, 'Uncategorised') AS category,
  m.full_name AS staff_name,
  a.total_cents::bigint AS gross_cents,
  (
    CASE
      WHEN a.total_cents <= 0 THEN 0
      WHEN coalesce(paid.paid_cents, 0) >= a.total_cents THEN least(coalesce(paid.paid_vat_cents, 0), a.total_cents)
      WHEN coalesce(paid.paid_cents, 0) > 0 THEN
        coalesce(paid.paid_vat_cents, 0) + (
          (a.total_cents - paid.paid_cents)
          - round((a.total_cents - paid.paid_cents) / (1 + coalesce(s.vat_rate_percent, 12) / 100))
        )
      ELSE a.total_cents - round(a.total_cents / (1 + coalesce(s.vat_rate_percent, 12) / 100))
    END
  )::bigint AS vat_cents
FROM public.appointments a
LEFT JOIN public.customers c ON c.tenant_id = a.tenant_id AND c.id = a.customer_id
LEFT JOIN public.staff_members m ON m.tenant_id = a.tenant_id AND m.id = a.staff_id
LEFT JOIN public.tenant_settings s ON s.tenant_id = a.tenant_id
LEFT JOIN LATERAL (
  SELECT
    (array_agg(resolved.line_name ORDER BY resolved.type_rank, resolved.line_name))[1]
      || CASE WHEN count(*) > 1 THEN ' +' || (count(*) - 1) ELSE '' END AS service,
    count(*)::int AS quantity,
    (array_agg(resolved.category_name ORDER BY resolved.type_rank, resolved.line_name)
      FILTER (WHERE resolved.category_name IS NOT NULL))[1] AS category
  FROM (
    SELECT
      CASE aps.line_type
        WHEN 'package' THEN 0
        WHEN 'service' THEN 1
        ELSE 2
      END AS type_rank,
      coalesce(nullif(btrim(aps.item_name), ''), sv.name, pk.name, ad.name, 'Service') AS line_name,
      coalesce(cat.name, pkg_cat.category_name) AS category_name
    FROM public.appointment_services aps
    LEFT JOIN public.services sv ON sv.tenant_id = aps.tenant_id AND sv.id = aps.service_id
    LEFT JOIN public.service_categories cat ON cat.tenant_id = sv.tenant_id AND cat.id = sv.category_id
    LEFT JOIN public.packages pk ON pk.tenant_id = aps.tenant_id AND pk.id = aps.package_id
    LEFT JOIN LATERAL (
      SELECT sc.name AS category_name
      FROM public.package_items pi
      JOIN public.services psv ON psv.tenant_id = pi.tenant_id AND psv.id = pi.service_id
      LEFT JOIN public.service_categories sc ON sc.tenant_id = psv.tenant_id AND sc.id = psv.category_id
      WHERE aps.package_id IS NOT NULL
        AND pi.tenant_id = aps.tenant_id
        AND pi.package_id = aps.package_id
        AND sc.name IS NOT NULL
      ORDER BY psv.name
      LIMIT 1
    ) pkg_cat ON TRUE
    LEFT JOIN public.service_addons ad ON ad.tenant_id = aps.tenant_id AND ad.id = aps.addon_id
    WHERE aps.tenant_id = a.tenant_id AND aps.appointment_id = a.id
  ) resolved
) lines ON TRUE
LEFT JOIN LATERAL (
  SELECT
    (array_agg(coalesce(p.reference_number, p.reference) ORDER BY p.paid_at DESC NULLS LAST))[1] AS reference,
    CASE
      WHEN count(DISTINCT CASE WHEN p.method::text IN ('gcash', 'maya', 'ewallet') THEN 'ewallet' ELSE p.method::text END) > 1 THEN 'split'
      ELSE min(CASE WHEN p.method::text IN ('gcash', 'maya', 'ewallet') THEN 'ewallet' ELSE p.method::text END)
    END AS method,
    coalesce(sum(p.amount_cents), 0)::bigint AS paid_cents,
    coalesce(sum(p.vat_cents), 0)::bigint AS paid_vat_cents,
    max(p.paid_at) AS last_paid_at
  FROM public.payments p
  WHERE p.tenant_id = a.tenant_id AND p.appointment_id = a.id AND p.status = 'paid'
) paid ON TRUE
WHERE (
  a.status = 'completed'
  OR (
    a.payment_status = 'paid'
    AND a.status NOT IN ('cancelled', 'no_show', 'rejected')
  )
)
  AND public.is_tenant_report_viewer(a.tenant_id)
UNION ALL
SELECT
  'cash',
  p.id,
  p.tenant_id,
  p.paid_at,
  (p.paid_at AT TIME ZONE 'Asia/Manila')::date,
  coalesce(
    nullif(btrim(c.full_name), ''),
    nullif(btrim(substring(a.notes FROM '(?i)customer:\s*([^\n;]+)')), ''),
    'Walk-in Client'
  ),
  coalesce(p.reference_number, p.reference, 'PAY-' || upper(left(p.id::text, 8))),
  coalesce(lines.service, 'Payment'),
  greatest(coalesce(lines.quantity, 0), 1),
  CASE WHEN p.method::text IN ('gcash', 'maya', 'ewallet') THEN 'ewallet' ELSE p.method::text END,
  coalesce(lines.category, 'Uncategorised'),
  m.full_name,
  p.amount_cents::bigint,
  p.vat_cents::bigint
FROM public.payments p
LEFT JOIN public.appointments a ON a.tenant_id = p.tenant_id AND a.id = p.appointment_id
LEFT JOIN public.customers c ON c.tenant_id = p.tenant_id AND c.id = coalesce(p.customer_id, a.customer_id)
LEFT JOIN public.staff_members m ON m.tenant_id = p.tenant_id AND m.id = a.staff_id
LEFT JOIN LATERAL (
  SELECT
    (array_agg(resolved.line_name ORDER BY resolved.type_rank, resolved.line_name))[1]
      || CASE WHEN count(*) > 1 THEN ' +' || (count(*) - 1) ELSE '' END AS service,
    count(*)::int AS quantity,
    (array_agg(resolved.category_name ORDER BY resolved.type_rank, resolved.line_name)
      FILTER (WHERE resolved.category_name IS NOT NULL))[1] AS category
  FROM (
    SELECT
      CASE aps.line_type
        WHEN 'package' THEN 0
        WHEN 'service' THEN 1
        ELSE 2
      END AS type_rank,
      coalesce(nullif(btrim(aps.item_name), ''), sv.name, pk.name, ad.name, 'Service') AS line_name,
      coalesce(cat.name, pkg_cat.category_name) AS category_name
    FROM public.appointment_services aps
    LEFT JOIN public.services sv ON sv.tenant_id = aps.tenant_id AND sv.id = aps.service_id
    LEFT JOIN public.service_categories cat ON cat.tenant_id = sv.tenant_id AND cat.id = sv.category_id
    LEFT JOIN public.packages pk ON pk.tenant_id = aps.tenant_id AND pk.id = aps.package_id
    LEFT JOIN LATERAL (
      SELECT sc.name AS category_name
      FROM public.package_items pi
      JOIN public.services psv ON psv.tenant_id = pi.tenant_id AND psv.id = pi.service_id
      LEFT JOIN public.service_categories sc ON sc.tenant_id = psv.tenant_id AND sc.id = psv.category_id
      WHERE aps.package_id IS NOT NULL
        AND pi.tenant_id = aps.tenant_id
        AND pi.package_id = aps.package_id
        AND sc.name IS NOT NULL
      ORDER BY psv.name
      LIMIT 1
    ) pkg_cat ON TRUE
    LEFT JOIN public.service_addons ad ON ad.tenant_id = aps.tenant_id AND ad.id = aps.addon_id
    WHERE aps.tenant_id = p.tenant_id AND aps.appointment_id = p.appointment_id
  ) resolved
) lines ON TRUE
WHERE p.status = 'paid'
  AND p.paid_at IS NOT NULL
  AND public.is_tenant_report_viewer(p.tenant_id);

CREATE OR REPLACE FUNCTION public.report_summary(
  p_tenant_id uuid,
  p_from date,
  p_to date,
  p_source text DEFAULT NULL,
  p_trend_from date DEFAULT NULL
)
RETURNS jsonb
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  WITH base AS (
    SELECT
      a.id,
      coalesce(a.staff_id, line_staff.staff_id) AS staff_id,
      a.source::text AS source,
      CASE
        WHEN a.status = 'completed'
          OR (
            a.payment_status = 'paid'
            AND a.status NOT IN ('cancelled', 'no_show', 'rejected')
          )
          THEN 'completed'
        ELSE a.status::text
      END AS status,
      a.total_cents,
      CASE
        WHEN a.status = 'completed' THEN a.starts_at
        WHEN a.payment_status = 'paid' AND a.status NOT IN ('cancelled', 'no_show', 'rejected')
          THEN coalesce(paid.last_paid_at, a.starts_at)
        ELSE a.starts_at
      END AS effective_at
    FROM public.appointments a
    LEFT JOIN LATERAL (
      SELECT max(p.paid_at) AS last_paid_at
      FROM public.payments p
      WHERE p.tenant_id = a.tenant_id AND p.appointment_id = a.id AND p.status = 'paid'
    ) paid ON TRUE
    LEFT JOIN LATERAL (
      SELECT aps.staff_id
      FROM public.appointment_services aps
      WHERE aps.tenant_id = a.tenant_id AND aps.appointment_id = a.id AND aps.staff_id IS NOT NULL
      ORDER BY aps.id
      LIMIT 1
    ) line_staff ON TRUE
    WHERE public.is_tenant_report_viewer(p_tenant_id)
      AND p_from <= p_to
      AND a.tenant_id = p_tenant_id
      AND (
        a.status IN ('completed', 'cancelled', 'no_show')
        OR (
          a.payment_status = 'paid'
          AND a.status NOT IN ('cancelled', 'no_show', 'rejected')
        )
      )
      AND (p_source IS NULL OR a.source::text = p_source)
  ),
  scoped AS (
    SELECT
      id,
      staff_id,
      source,
      status,
      total_cents,
      (effective_at AT TIME ZONE 'Asia/Manila')::date AS day
    FROM base
    WHERE effective_at >= (least(p_from, coalesce(p_trend_from, p_from))::timestamp AT TIME ZONE 'Asia/Manila')
      AND effective_at < ((p_to + 1)::timestamp AT TIME ZONE 'Asia/Manila')
  ),
  period AS (SELECT * FROM scoped WHERE day >= p_from),
  work AS (
    SELECT
      staff.id AS staff_id,
      count(*) AS services,
      sum(line.price_cents) AS revenue,
      sum(
        CASE
          WHEN staff.commission_value <= 0 THEN 0
          WHEN staff.commission_type = 'percentage' THEN round(line.price_cents * staff.commission_value / 100)
          ELSE round(staff.commission_value * 100)
        END
      ) AS commission
    FROM period
    JOIN public.appointment_services line
      ON line.tenant_id = p_tenant_id AND line.appointment_id = period.id
    JOIN public.staff_members staff
      ON staff.tenant_id = p_tenant_id AND staff.id = coalesce(line.staff_id, period.staff_id)
    WHERE period.status = 'completed'
    GROUP BY staff.id
  )
  SELECT jsonb_build_object(
    'daily', coalesce((
      SELECT jsonb_agg(d) FROM (
        SELECT day, source, count(*) AS count, sum(total_cents) AS gross
        FROM period WHERE status = 'completed' GROUP BY day, source ORDER BY day
      ) d
    ), '[]'::jsonb),
    'outcomes', coalesce((
      SELECT jsonb_agg(o) FROM (
        SELECT staff_id, status, count(*) AS count FROM period GROUP BY staff_id, status
      ) o
    ), '[]'::jsonb),
    'staff', coalesce((SELECT jsonb_agg(w) FROM work w), '[]'::jsonb),
    'months', coalesce((
      SELECT jsonb_agg(t) FROM (
        SELECT to_char(day, 'YYYY-MM') AS month, sum(total_cents) AS gross
        FROM scoped
        WHERE status = 'completed' AND p_trend_from IS NOT NULL AND day >= p_trend_from
        GROUP BY 1
      ) t
    ), '[]'::jsonb)
  );
$$;

CREATE OR REPLACE FUNCTION public.get_staff_commission_totals(
  p_tenant_id uuid,
  p_period_start timestamptz,
  p_period_end timestamptz,
  p_staff_id uuid DEFAULT NULL
)
RETURNS TABLE (staff_id uuid, commission_cents bigint)
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT
    staff.id,
    sum(
      CASE staff.commission_type
        WHEN 'percentage' THEN round(line.price_cents * staff.commission_value / 100)
        ELSE round(staff.commission_value * 100)
      END
    )::bigint
  FROM public.appointments AS appointment
  LEFT JOIN LATERAL (
    SELECT max(p.paid_at) AS last_paid_at
    FROM public.payments p
    WHERE p.tenant_id = appointment.tenant_id AND p.appointment_id = appointment.id AND p.status = 'paid'
  ) paid ON TRUE
  LEFT JOIN LATERAL (
    SELECT aps.staff_id
    FROM public.appointment_services aps
    WHERE aps.tenant_id = appointment.tenant_id AND aps.appointment_id = appointment.id AND aps.staff_id IS NOT NULL
    ORDER BY aps.id
    LIMIT 1
  ) fallback_staff ON TRUE
  JOIN public.appointment_services AS line
    ON line.tenant_id = appointment.tenant_id AND line.appointment_id = appointment.id
  JOIN public.staff_members AS staff
    ON staff.tenant_id = appointment.tenant_id AND staff.id = coalesce(line.staff_id, appointment.staff_id, fallback_staff.staff_id)
  WHERE appointment.tenant_id = p_tenant_id
    AND (
      appointment.status = 'completed'
      OR (
        appointment.payment_status = 'paid'
        AND appointment.status NOT IN ('cancelled', 'no_show', 'rejected')
      )
    )
    AND (
      CASE
        WHEN appointment.status = 'completed' THEN appointment.starts_at
        ELSE coalesce(paid.last_paid_at, appointment.starts_at)
      END
    ) >= p_period_start
    AND (
      CASE
        WHEN appointment.status = 'completed' THEN appointment.starts_at
        ELSE coalesce(paid.last_paid_at, appointment.starts_at)
      END
    ) < p_period_end
    AND staff.commission_value > 0
    AND (p_staff_id IS NULL OR staff.id = p_staff_id)
  GROUP BY staff.id;
$$;

REVOKE ALL ON public.report_ledger FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.report_ledger TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.report_summary(uuid, date, date, text, date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.report_summary(uuid, date, date, text, date) TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.get_staff_commission_totals(uuid, timestamptz, timestamptz, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_staff_commission_totals(uuid, timestamptz, timestamptz, uuid) TO service_role;

NOTIFY pgrst, 'reload schema';

COMMIT;
