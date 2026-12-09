-- demo receipts for the customer account servease4@gmail.com at Bella Vita.
-- run after seed.sql: psql "$DATABASE_URL" -f supabase/seed-customer-receipts.sql
-- safe to re-run. it skips with a notice when that account does not exist yet,
-- so sign up as that customer first.
DO $fixture$
DECLARE
  v_tenant constant uuid := '11111111-1111-4111-8111-111111111111';
  v_email constant text := 'servease4@gmail.com';
  v_user uuid;
  v_name text;
  v_customer uuid;
BEGIN
  SELECT id, coalesce(raw_user_meta_data ->> 'full_name', 'Servease Customer')
    INTO v_user, v_name
  FROM auth.users WHERE lower(email) = v_email;

  IF v_user IS NULL THEN
    RAISE NOTICE 'No account for %, nothing seeded.', v_email;
    RETURN;
  END IF;

  INSERT INTO public.tenant_memberships (tenant_id, profile_id, role)
  VALUES (v_tenant, v_user, 'customer')
  ON CONFLICT (tenant_id, profile_id) DO NOTHING;

  SELECT id INTO v_customer FROM public.customers
  WHERE tenant_id = v_tenant AND (profile_id = v_user OR lower(email) = v_email)
  ORDER BY (profile_id = v_user) DESC LIMIT 1;

  IF v_customer IS NULL THEN
    v_customer := '77777777-7777-4777-8777-777777777701';
    INSERT INTO public.customers (id, tenant_id, profile_id, full_name, email)
    VALUES (v_customer, v_tenant, v_user, v_name, v_email);
  ELSE
    UPDATE public.customers SET profile_id = v_user WHERE id = v_customer AND profile_id IS NULL;
  END IF;

  INSERT INTO public.appointments (id, tenant_id, customer_id, staff_id, source, status, starts_at, ends_at, total_cents, paid_cents, payment_status, created_by)
  VALUES
  ('77777777-7777-4777-8777-777777777711', v_tenant, v_customer, '33333333-3333-4333-8333-333333333301', 'online', 'completed',
    now() - interval '12 days', now() - interval '12 days' + interval '45 minutes', 150000, 150000, 'paid', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
  ('77777777-7777-4777-8777-777777777712', v_tenant, v_customer, '33333333-3333-4333-8333-333333333302', 'online', 'completed',
    now() - interval '7 days', now() - interval '7 days' + interval '60 minutes', 95000, 95000, 'paid', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
  ('77777777-7777-4777-8777-777777777713', v_tenant, v_customer, '33333333-3333-4333-8333-333333333302', 'online', 'completed',
    now() - interval '20 days', now() - interval '20 days' + interval '105 minutes', 245000, 245000, 'paid', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
  ('77777777-7777-4777-8777-777777777714', v_tenant, v_customer, '33333333-3333-4333-8333-333333333301', 'online', 'confirmed',
    now() + interval '4 days', now() + interval '4 days' + interval '45 minutes', 150000, 30000, 'partial', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa')
  ON CONFLICT (id) DO UPDATE SET
    customer_id = EXCLUDED.customer_id, status = EXCLUDED.status, starts_at = EXCLUDED.starts_at, ends_at = EXCLUDED.ends_at,
    total_cents = EXCLUDED.total_cents, paid_cents = EXCLUDED.paid_cents, payment_status = EXCLUDED.payment_status;

  INSERT INTO public.appointment_services (tenant_id, appointment_id, service_id, staff_id, price_cents, duration_minutes)
  VALUES
  (v_tenant, '77777777-7777-4777-8777-777777777711', '22222222-2222-4222-8222-222222222201', '33333333-3333-4333-8333-333333333301', 150000, 45),
  (v_tenant, '77777777-7777-4777-8777-777777777712', '22222222-2222-4222-8222-222222222203', '33333333-3333-4333-8333-333333333302', 95000, 60),
  (v_tenant, '77777777-7777-4777-8777-777777777713', '22222222-2222-4222-8222-222222222201', '33333333-3333-4333-8333-333333333302', 150000, 45),
  (v_tenant, '77777777-7777-4777-8777-777777777713', '22222222-2222-4222-8222-222222222203', '33333333-3333-4333-8333-333333333302', 95000, 60),
  (v_tenant, '77777777-7777-4777-8777-777777777714', '22222222-2222-4222-8222-222222222201', '33333333-3333-4333-8333-333333333301', 150000, 45)
  ON CONFLICT (appointment_id, service_id) DO UPDATE SET
    staff_id = EXCLUDED.staff_id, price_cents = EXCLUDED.price_cents, duration_minutes = EXCLUDED.duration_minutes;

  -- one full payment, one cash payment, a deposit plus balance, and an open deposit
  INSERT INTO public.payments (id, tenant_id, appointment_id, customer_id, amount_cents, vat_cents, net_cents, method, status, reference, reference_number, paid_at)
  SELECT p.id, v_tenant, p.appointment_id, v_customer, p.amount_cents,
         p.amount_cents - round(p.amount_cents / 1.12)::int, round(p.amount_cents / 1.12)::int,
         p.method::public.payment_method, 'paid', p.reference, p.reference, p.paid_at
  FROM (VALUES
    ('77777777-7777-4777-8777-777777777721'::uuid, '77777777-7777-4777-8777-777777777711'::uuid, 150000, 'gcash', 'GC-SEED-045286', now() - interval '12 days' + interval '1 hour'),
    ('77777777-7777-4777-8777-777777777722'::uuid, '77777777-7777-4777-8777-777777777712'::uuid, 95000, 'cash', 'CASH-SEED-0712', now() - interval '7 days' + interval '1 hour'),
    ('77777777-7777-4777-8777-777777777723'::uuid, '77777777-7777-4777-8777-777777777713'::uuid, 50000, 'card', 'CARD-SEED-043762', now() - interval '22 days'),
    ('77777777-7777-4777-8777-777777777724'::uuid, '77777777-7777-4777-8777-777777777713'::uuid, 195000, 'cash', 'CASH-SEED-0720', now() - interval '20 days' + interval '2 hours'),
    ('77777777-7777-4777-8777-777777777725'::uuid, '77777777-7777-4777-8777-777777777714'::uuid, 30000, 'gcash', 'GC-SEED-051903', now() - interval '1 day')
  ) AS p(id, appointment_id, amount_cents, method, reference, paid_at)
  ON CONFLICT (id) DO UPDATE SET
    amount_cents = EXCLUDED.amount_cents, vat_cents = EXCLUDED.vat_cents, net_cents = EXCLUDED.net_cents,
    method = EXCLUDED.method, status = 'paid', paid_at = EXCLUDED.paid_at;
END
$fixture$;
