DO $fixture$
BEGIN

INSERT INTO auth.users (
  instance_id,
  id,
  aud,
  role,
  email,
  encrypted_password,
  email_confirmed_at,
  raw_app_meta_data,
  raw_user_meta_data,
  created_at,
  updated_at,
  confirmation_token,
  email_change,
  email_change_token_new,
  recovery_token
)
VALUES (
  '00000000-0000-0000-0000-000000000000',
  '66666666-6666-4666-8666-666666666601',
  'authenticated',
  'authenticated',
  'hannah@example.com',
  extensions.crypt('Password123!', extensions.gen_salt('bf')),
  now(),
  '{"provider":"email","providers":["email"],"role":"customer"}'::jsonb,
  '{"full_name":"Hannah Mendoza"}'::jsonb,
  now(),
  now(),
  '',
  '',
  '',
  ''
)
ON CONFLICT (id) DO UPDATE SET
  email = EXCLUDED.email,
  encrypted_password = EXCLUDED.encrypted_password,
  email_confirmed_at = EXCLUDED.email_confirmed_at,
  raw_app_meta_data = EXCLUDED.raw_app_meta_data,
  raw_user_meta_data = EXCLUDED.raw_user_meta_data,
  updated_at = now();

INSERT INTO auth.identities (
  id,
  user_id,
  provider_id,
  identity_data,
  provider,
  last_sign_in_at,
  created_at,
  updated_at
)
VALUES (
  '66666666-6666-4666-8666-666666666601',
  '66666666-6666-4666-8666-666666666601',
  '66666666-6666-4666-8666-666666666601',
  '{"sub":"66666666-6666-4666-8666-666666666601","email":"hannah@example.com","email_verified":true,"phone_verified":false}'::jsonb,
  'email',
  now(),
  now(),
  now()
)
ON CONFLICT (id) DO UPDATE SET
  identity_data = EXCLUDED.identity_data,
  updated_at = now();

INSERT INTO public.profiles (id, email, full_name, role, tenant_id)
VALUES (
  '66666666-6666-4666-8666-666666666601',
  'hannah@example.com',
  'Hannah Mendoza',
  'customer',
  NULL
)
ON CONFLICT (id) DO UPDATE SET
  email = EXCLUDED.email,
  full_name = EXCLUDED.full_name,
  role = EXCLUDED.role,
  tenant_id = NULL;

INSERT INTO public.tenant_memberships (tenant_id, profile_id, role)
VALUES (
  '11111111-1111-4111-8111-111111111111',
  '66666666-6666-4666-8666-666666666601',
  'customer'
)
ON CONFLICT (tenant_id, profile_id) DO UPDATE SET
  role = EXCLUDED.role;

UPDATE public.customers
SET profile_id = '66666666-6666-4666-8666-666666666601'
WHERE tenant_id = '11111111-1111-4111-8111-111111111111'
  AND id = '44444444-4444-4444-8444-444444444403'
  AND email = 'hannah@example.com'
  AND (profile_id IS NULL OR profile_id = '66666666-6666-4666-8666-666666666601');

  IF NOT EXISTS (
    SELECT 1
    FROM public.customers
    WHERE tenant_id = '11111111-1111-4111-8111-111111111111'
      AND id = '44444444-4444-4444-8444-444444444403'
      AND profile_id = '66666666-6666-4666-8666-666666666601'
  ) THEN
    RAISE EXCEPTION 'Could not link the Bella Vita demo customer to the demo login.';
  END IF;

INSERT INTO public.appointments (
  id,
  tenant_id,
  customer_id,
  staff_id,
  source,
  status,
  starts_at,
  ends_at,
  total_cents,
  created_by
)
VALUES
(
  '66666666-6666-4666-8666-666666666602',
  '11111111-1111-4111-8111-111111111111',
  '44444444-4444-4444-8444-444444444403',
  '33333333-3333-4333-8333-333333333301',
  'online',
  'confirmed',
  (((now() at time zone 'Asia/Manila')::date + 3) + time '10:00') at time zone 'Asia/Manila',
  (((now() at time zone 'Asia/Manila')::date + 3) + time '10:45') at time zone 'Asia/Manila',
  150000,
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
),
(
  '66666666-6666-4666-8666-666666666603',
  '11111111-1111-4111-8111-111111111111',
  '44444444-4444-4444-8444-444444444403',
  '33333333-3333-4333-8333-333333333303',
  'online',
  'pending_approval',
  (((now() at time zone 'Asia/Manila')::date + 5) + time '14:00') at time zone 'Asia/Manila',
  (((now() at time zone 'Asia/Manila')::date + 5) + time '15:00') at time zone 'Asia/Manila',
  95000,
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
),
(
  '66666666-6666-4666-8666-666666666604',
  '11111111-1111-4111-8111-111111111111',
  '44444444-4444-4444-8444-444444444403',
  '33333333-3333-4333-8333-333333333302',
  'online',
  'completed',
  now() - interval '7 days',
  now() - interval '6 days 15 minutes',
  95000,
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
)
ON CONFLICT (id) DO UPDATE SET
  customer_id = EXCLUDED.customer_id,
  staff_id = EXCLUDED.staff_id,
  status = EXCLUDED.status,
  starts_at = EXCLUDED.starts_at,
  ends_at = EXCLUDED.ends_at,
  total_cents = EXCLUDED.total_cents;

INSERT INTO public.appointment_services (
  tenant_id,
  appointment_id,
  service_id,
  staff_id,
  price_cents,
  duration_minutes
)
VALUES
(
  '11111111-1111-4111-8111-111111111111',
  '66666666-6666-4666-8666-666666666602',
  '22222222-2222-4222-8222-222222222201',
  '33333333-3333-4333-8333-333333333301',
  150000,
  45
),
(
  '11111111-1111-4111-8111-111111111111',
  '66666666-6666-4666-8666-666666666603',
  '22222222-2222-4222-8222-222222222203',
  '33333333-3333-4333-8333-333333333303',
  95000,
  60
),
(
  '11111111-1111-4111-8111-111111111111',
  '66666666-6666-4666-8666-666666666604',
  '22222222-2222-4222-8222-222222222203',
  '33333333-3333-4333-8333-333333333302',
  95000,
  60
)
ON CONFLICT (appointment_id, service_id) DO UPDATE SET
  staff_id = EXCLUDED.staff_id,
  price_cents = EXCLUDED.price_cents,
  duration_minutes = EXCLUDED.duration_minutes;

INSERT INTO public.notifications (id, tenant_id, recipient_id, audience, type, payload, read_at)
VALUES
(
  '66666666-6666-4666-8666-666666666605',
  '11111111-1111-4111-8111-111111111111',
  '66666666-6666-4666-8666-666666666601',
  'customer',
  'booking_confirmed',
  jsonb_build_object(
    'appointmentId', '66666666-6666-4666-8666-666666666602',
    'startsAt', ((((now() at time zone 'Asia/Manila')::date + 3) + time '10:00') at time zone 'Asia/Manila'),
    'timezone', 'Asia/Manila'
  ),
  NULL
),
(
  '66666666-6666-4666-8666-666666666606',
  '11111111-1111-4111-8111-111111111111',
  '66666666-6666-4666-8666-666666666601',
  'customer',
  'booking_received',
  jsonb_build_object(
    'appointmentId', '66666666-6666-4666-8666-666666666603',
    'startsAt', ((((now() at time zone 'Asia/Manila')::date + 5) + time '14:00') at time zone 'Asia/Manila'),
    'timezone', 'Asia/Manila'
  ),
  NULL
)
ON CONFLICT (id) DO UPDATE SET
  audience = EXCLUDED.audience,
  type = EXCLUDED.type,
  payload = EXCLUDED.payload,
  read_at = NULL;

END
$fixture$;
