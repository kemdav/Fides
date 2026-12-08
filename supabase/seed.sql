-- ============================================================================
-- Fides — Local Development & QA Seed Data
-- ============================================================================

BEGIN;

-- 1. Seed Active Tenant
INSERT INTO public.tenants (id, name, slug, status, logo_url, brand_color, secondary_color, accent_color)
VALUES (
'11111111-1111-4111-8111-111111111111',
'Bella Vita Studio',
'bella-vita',
'active',
NULL,
'#FBF8F3',
'#231F1A',
'#C96E4B'
)
ON CONFLICT (id) DO UPDATE SET
name = EXCLUDED.name,
slug = EXCLUDED.slug,
status = 'active',
brand_color = EXCLUDED.brand_color,
secondary_color = EXCLUDED.secondary_color,
accent_color = EXCLUDED.accent_color;

-- 2. Seed Auth Users (Password for all accounts: Password123!)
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
VALUES
(
'00000000-0000-0000-0000-000000000000',
'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
'authenticated',
'authenticated',
'owner@bellavita.com',
extensions.crypt('Password123!', extensions.gen_salt('bf')),
NOW(),
'{"provider":"email","providers":["email"],"role":"owner","tenant_id":"11111111-1111-4111-8111-111111111111"}'::jsonb,
'{"full_name":"Maria Santos"}'::jsonb,
NOW(),
NOW(),
'',
'',
'',
''
),
(
'00000000-0000-0000-0000-000000000000',
'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
'authenticated',
'authenticated',
'staff@bellavita.com',
extensions.crypt('Password123!', extensions.gen_salt('bf')),
NOW(),
'{"provider":"email","providers":["email"],"role":"staff","tenant_id":"11111111-1111-4111-8111-111111111111"}'::jsonb,
'{"full_name":"Marco Reyes"}'::jsonb,
NOW(),
NOW(),
'',
'',
'',
''
),
(
'00000000-0000-0000-0000-000000000000',
'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
'authenticated',
'authenticated',
'admin@fides.app',
extensions.crypt('Password123!', extensions.gen_salt('bf')),
NOW(),
'{"provider":"email","providers":["email"],"role":"admin"}'::jsonb,
'{"full_name":"Fides Admin"}'::jsonb,
NOW(),
NOW(),
'',
'',
'',
''
),
(
'00000000-0000-0000-0000-000000000000',
'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
'authenticated',
'authenticated',
'reception@bellavita.example',
extensions.crypt('Password123!', extensions.gen_salt('bf')),
NOW(),
'{"provider":"email","providers":["email"],"role":"receptionist","tenant_id":"11111111-1111-4111-8111-111111111111"}'::jsonb,
'{"full_name":"Chloe Lim"}'::jsonb,
NOW(),
NOW(),
'',
'',
'',
''
),
(
'00000000-0000-0000-0000-000000000000',
'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
'authenticated',
'authenticated',
'sofia.lim@bellavita.example',
extensions.crypt('Password123!', extensions.gen_salt('bf')),
NOW(),
'{"provider":"email","providers":["email"],"role":"staff","tenant_id":"11111111-1111-4111-8111-111111111111"}'::jsonb,
'{"full_name":"Sofia Lim"}'::jsonb,
NOW(),
NOW(),
'',
'',
'',
''
)
ON CONFLICT (id) DO NOTHING;
-- 3. Seed Auth Identities (required by Supabase GoTrue email login)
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
VALUES
(
'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
'{"sub":"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa","email":"owner@bellavita.com","email_verified":true,"phone_verified":false}'::jsonb,
'email',
NOW(),
NOW(),
NOW()
),
(
'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
'{"sub":"bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb","email":"staff@bellavita.com","email_verified":true,"phone_verified":false}'::jsonb,
'email',
NOW(),
NOW(),
NOW()
),
(
'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
'{"sub":"cccccccc-cccc-4ccc-8ccc-cccccccccccc","email":"admin@fides.app","email_verified":true,"phone_verified":false}'::jsonb,
'email',
NOW(),
NOW(),
NOW()
),
(
'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
'{"sub":"dddddddd-dddd-4ddd-8ddd-dddddddddddd","email":"reception@bellavita.example","email_verified":true,"phone_verified":false}'::jsonb,
'email',
NOW(),
NOW(),
NOW()
),
(
'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
'{"sub":"eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee","email":"sofia.lim@bellavita.example","email_verified":true,"phone_verified":false}'::jsonb,
'email',
NOW(),
NOW(),
NOW()
)
ON CONFLICT (id) DO NOTHING;

-- 4. Profiles & Tenant Memberships
INSERT INTO public.profiles (id, email, full_name, role, tenant_id)
VALUES
('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'owner@bellavita.com', 'Maria Santos', 'owner', '11111111-1111-4111-8111-111111111111'),
('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'staff@bellavita.com', 'Marco Reyes', 'staff', '11111111-1111-4111-8111-111111111111'),
('cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'admin@fides.app', 'Fides Admin', 'admin', NULL),
('dddddddd-dddd-4ddd-8ddd-dddddddddddd', 'reception@bellavita.example', 'Chloe Lim', 'receptionist', '11111111-1111-4111-8111-111111111111'),
('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee', 'sofia.lim@bellavita.example', 'Sofia Lim', 'staff', '11111111-1111-4111-8111-111111111111')
ON CONFLICT (id) DO UPDATE SET
email = EXCLUDED.email,
full_name = EXCLUDED.full_name,
role = EXCLUDED.role,
tenant_id = EXCLUDED.tenant_id;

-- local platform admin for /admin/login
INSERT INTO public.platform_admins (user_id, display_name)
VALUES ('cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'Fides Admin')
ON CONFLICT (user_id) DO NOTHING;

INSERT INTO public.tenant_memberships (tenant_id, profile_id, role)
VALUES
('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'owner'),
('11111111-1111-4111-8111-111111111111', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'staff'),
('11111111-1111-4111-8111-111111111111', 'dddddddd-dddd-4ddd-8ddd-dddddddddddd', 'receptionist'),
('11111111-1111-4111-8111-111111111111', 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee', 'staff')
ON CONFLICT (tenant_id, profile_id) DO UPDATE SET
role = EXCLUDED.role;

-- 5. Approved Account Application
-- the demo business is on the Business tier

INSERT INTO public.account_applications (
id,
reference_code,
user_id,
full_name,
email,
phone,
status,
plan_code,
terms_accepted_at,
consent_accepted_at,
submitted_at,
reviewed_at,
reviewed_by,
approved_at,
decided_at,
tenant_id
)
VALUES (
'66666666-6666-4666-8666-666666666601',
'FID-1001',
'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
'Maria Santos',
'owner@bellavita.com',
'+63 917 555 0143',
'approved',
'business',
NOW(),
NOW(),
NOW(),
NOW(),
'Local seed',
NOW(),
NOW(),
'11111111-1111-4111-8111-111111111111'
)
ON CONFLICT (user_id) DO UPDATE SET
status = 'approved',
plan_code = EXCLUDED.plan_code,
reviewed_at = NOW(),
approved_at = NOW(),
decided_at = NOW(),
tenant_id = '11111111-1111-4111-8111-111111111111';

-- the business and owner details every real registration has, which the admin lists read
INSERT INTO public.application_businesses (
application_id, business_name, business_type, established_year, street_address, city, province, zip_code
)
SELECT id, 'Bella Vita Studio', 'Salon', 2019, '24 Mango Avenue', 'Cebu City', 'Cebu', '6000'
FROM public.account_applications WHERE reference_code = 'FID-1001'
ON CONFLICT (application_id) DO NOTHING;

INSERT INTO public.application_identities (application_id, owner_legal_name, date_of_birth, id_type)
SELECT id, 'Maria Santos', DATE '1990-03-12', 'passport'
FROM public.account_applications WHERE reference_code = 'FID-1001'
ON CONFLICT (application_id) DO NOTHING;

-- 6. Tenant Settings
INSERT INTO public.tenant_settings (
tenant_id,
dominant_color,
secondary_color,
accent_color,
typography,
headline,
supporting_message,
business_category,
business_email,
phone_number,
instagram,
street_address,
city_province,
postal_code,
custom_domain_token,
is_published
)
VALUES (
'11111111-1111-4111-8111-111111111111',
'#FBF8F3',
'#231F1A',
'#C96E4B',
'Ovo + Mulish',
'A little time for yourself.',
'Thoughtful hair, skin, and nail care in a calm neighbourhood studio.',
'Beauty & wellness',
'hello@bellavita.ph',
'+63 917 555 0143',
'@bellavitastudio',
'142 Leviste Street, Salcedo Village',
'Makati, Metro Manila',
'1227',
'bv-7f9a2c4e8b1d',
TRUE
)
ON CONFLICT (tenant_id) DO NOTHING;

-- 6. Service Categories
INSERT INTO public.service_categories (id, tenant_id, name, slug, sort_order, active)
VALUES
('77777777-7777-4777-8777-777777777701', '11111111-1111-4111-8111-111111111111', 'Style & Care', 'style-and-care', 1, TRUE),
('77777777-7777-4777-8777-777777777702', '11111111-1111-4111-8111-111111111111', 'Rest & Recover', 'rest-and-recover', 2, TRUE),
('77777777-7777-4777-8777-777777777703', '11111111-1111-4111-8111-111111111111', 'Feel Your Best', 'feel-your-best', 3, TRUE)
ON CONFLICT (id) DO NOTHING;

-- 7. Services (6 services across 3 categories)
INSERT INTO public.services (id, tenant_id, name, slug, description, duration_minutes, price_cents, category_id, active)
VALUES
(
  '22222222-2222-4222-8222-222222222201',
  '11111111-1111-4111-8111-111111111111',
  'Signature haircut',
  'signature-haircut',
  'A precision cut tailored to your face shape and style, finished with a relaxing scalp massage and blowout.',
  45, 65000,
  '77777777-7777-4777-8777-777777777701',
  TRUE
),
(
  '22222222-2222-4222-8222-222222222202',
  '11111111-1111-4111-8111-111111111111',
  'Balayage & gloss',
  'balayage-gloss',
  'Hand-painted highlights blended with a glossing treatment for natural, sun-kissed dimension.',
  120, 480000,
  '77777777-7777-4777-8777-777777777701',
  TRUE
),
(
  '22222222-2222-4222-8222-222222222203',
  '11111111-1111-4111-8111-111111111111',
  'Botanical spa manicure',
  'botanical-spa-manicure',
  'A nourishing hand and nail treatment with plant-based products, cuticle care, shaping, and polish.',
  60, 95000,
  '77777777-7777-4777-8777-777777777703',
  TRUE
),
(
  '22222222-2222-4222-8222-222222222204',
  '11111111-1111-4111-8111-111111111111',
  'Wellness massage',
  'wellness-massage',
  'A full-body relaxation massage using warm aromatic oils to ease tension and restore balance.',
  60, 120000,
  '77777777-7777-4777-8777-777777777702',
  TRUE
),
(
  '22222222-2222-4222-8222-222222222205',
  '11111111-1111-4111-8111-111111111111',
  'Hydra facial treatment',
  'hydra-facial-treatment',
  'A deep-cleansing facial with hydrating serums, gentle exfoliation, and LED light therapy.',
  50, 95000,
  '77777777-7777-4777-8777-777777777703',
  TRUE
),
(
  '22222222-2222-4222-8222-222222222206',
  '11111111-1111-4111-8111-111111111111',
  'Scalp detox & therapy',
  'scalp-detox-therapy',
  'A restorative scalp treatment with tea tree and peppermint to soothe, purify, and promote healthy hair growth.',
  30, 45000,
  '77777777-7777-4777-8777-777777777702',
  TRUE
)
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  slug = EXCLUDED.slug,
  description = EXCLUDED.description,
  duration_minutes = EXCLUDED.duration_minutes,
  price_cents = EXCLUDED.price_cents,
  category_id = EXCLUDED.category_id,
  active = EXCLUDED.active;

-- 7. Staff Members
INSERT INTO public.staff_members (id, tenant_id, full_name, title, bio, phone, active, profile_id, commission_type, commission_value, sort_order)
VALUES
('33333333-3333-4333-8333-333333333304', '11111111-1111-4111-8111-111111111111', 'Maria Santos', 'Business management', 'Manages the Bella Vita workspace.', '+63 917 555 0143', TRUE, 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'fixed', 0, 0),
('33333333-3333-4333-8333-333333333301', '11111111-1111-4111-8111-111111111111', 'Marco Reyes', 'Senior Stylist', 'Specializes in precision cuts and balayage.', '+63 917 555 0144', TRUE, 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'percentage', 20, 1),
('33333333-3333-4333-8333-333333333302', '11111111-1111-4111-8111-111111111111', 'Elena Cruz', 'Color Specialist', 'Works across hair and skin services.', NULL, TRUE, NULL, 'fixed', 50, 2),
('33333333-3333-4333-8333-333333333303', '11111111-1111-4111-8111-111111111111', 'Sofia Lim', 'Nail & Skin Therapist', 'Offers wellness treatments and nail care.', '+63 917 555 0145', TRUE, 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee', 'percentage', 15, 3),
('33333333-3333-4333-8333-333333333305', '11111111-1111-4111-8111-111111111111', 'Chloe Lim', 'Front Desk Coordinator', 'Handles bookings and customer check-ins.', '+63 917 555 0146', TRUE, 'dddddddd-dddd-4ddd-8ddd-dddddddddddd', 'fixed', 0, 4),
('33333333-3333-4333-8333-333333333306', '11111111-1111-4111-8111-111111111111', 'Jules Navarro', 'Former Stylist', NULL, NULL, FALSE, NULL, 'fixed', 125, 5),
('33333333-3333-4333-8333-333333333307', '11111111-1111-4111-8111-111111111111', 'Lia Ramos', 'Junior Therapist', NULL, NULL, TRUE, NULL, 'fixed', 0, 6)
ON CONFLICT (id) DO UPDATE SET
  full_name = EXCLUDED.full_name,
  title = EXCLUDED.title,
  bio = EXCLUDED.bio,
  phone = EXCLUDED.phone,
  active = EXCLUDED.active,
  profile_id = EXCLUDED.profile_id,
  commission_type = EXCLUDED.commission_type,
  commission_value = EXCLUDED.commission_value,
  sort_order = EXCLUDED.sort_order;

-- 7b. Staff Service Skills
INSERT INTO public.staff_service_skills (tenant_id, staff_id, service_id)
VALUES
-- Marco Reyes: Signature haircut, Balayage & gloss
('11111111-1111-4111-8111-111111111111', '33333333-3333-4333-8333-333333333301', '22222222-2222-4222-8222-222222222201'),
('11111111-1111-4111-8111-111111111111', '33333333-3333-4333-8333-333333333301', '22222222-2222-4222-8222-222222222202'),
-- Elena Cruz: Signature haircut, Balayage & gloss, Botanical spa manicure, Hydra facial
('11111111-1111-4111-8111-111111111111', '33333333-3333-4333-8333-333333333302', '22222222-2222-4222-8222-222222222201'),
('11111111-1111-4111-8111-111111111111', '33333333-3333-4333-8333-333333333302', '22222222-2222-4222-8222-222222222202'),
('11111111-1111-4111-8111-111111111111', '33333333-3333-4333-8333-333333333302', '22222222-2222-4222-8222-222222222203'),
('11111111-1111-4111-8111-111111111111', '33333333-3333-4333-8333-333333333302', '22222222-2222-4222-8222-222222222205'),
-- Sofia Lim: Botanical spa manicure, Wellness massage, Scalp detox
('11111111-1111-4111-8111-111111111111', '33333333-3333-4333-8333-333333333303', '22222222-2222-4222-8222-222222222203'),
('11111111-1111-4111-8111-111111111111', '33333333-3333-4333-8333-333333333303', '22222222-2222-4222-8222-222222222204'),
('11111111-1111-4111-8111-111111111111', '33333333-3333-4333-8333-333333333303', '22222222-2222-4222-8222-222222222206'),
-- Jules Navarro: An inactive staff member can retain service assignments.
('11111111-1111-4111-8111-111111111111', '33333333-3333-4333-8333-333333333306', '22222222-2222-4222-8222-222222222201')
ON CONFLICT (staff_id, service_id) DO NOTHING;

-- 7c. Invitation states (display only)
INSERT INTO public.staff_invitations (id, tenant_id, full_name, email, role, title, created_at, expires_at, cancelled_at)
VALUES
('31313131-3131-4131-8131-313131313101', '11111111-1111-4111-8111-111111111111', 'Jade Rivera', 'jade.rivera@example.com', 'staff', 'Hair Stylist', now() - interval '1 day', now() + interval '6 days', NULL),
('31313131-3131-4131-8131-313131313102', '11111111-1111-4111-8111-111111111111', 'Nina Torres', 'nina.torres@example.com', 'receptionist', 'Front Desk Associate', now() - interval '10 days', now() - interval '3 days', NULL),
('31313131-3131-4131-8131-313131313103', '11111111-1111-4111-8111-111111111111', 'Emil Garcia', 'emil.garcia@example.com', 'staff', 'Massage Therapist', now() - interval '3 days', now() + interval '4 days', now() - interval '1 day')
ON CONFLICT (id) DO UPDATE SET
  created_at = EXCLUDED.created_at,
  expires_at = EXCLUDED.expires_at,
  cancelled_at = EXCLUDED.cancelled_at,
  accepted_at = NULL;

-- 7d. Real shifts, breaks and approved leave on the tenant's calendar
WITH schedule (id, staff_id, day_offset, start_time, end_time) AS (VALUES
  ('32323232-3232-4232-8232-323232323201'::uuid, '33333333-3333-4333-8333-333333333301'::uuid, 0, time '09:00', time '17:00'),
  ('32323232-3232-4232-8232-323232323202'::uuid, '33333333-3333-4333-8333-333333333302'::uuid, 0, time '10:00', time '18:30'),
  ('32323232-3232-4232-8232-323232323203'::uuid, '33333333-3333-4333-8333-333333333303'::uuid, 0, time '10:00', time '16:00'),
  ('32323232-3232-4232-8232-323232323204'::uuid, '33333333-3333-4333-8333-333333333303'::uuid, 1, time '11:00', time '19:00'),
  ('32323232-3232-4232-8232-323232323205'::uuid, '33333333-3333-4333-8333-333333333305'::uuid, 0, time '08:30', time '16:30'),
  ('32323232-3232-4232-8232-323232323206'::uuid, '33333333-3333-4333-8333-333333333301'::uuid, 2, time '12:00', time '20:00')
)
INSERT INTO public.shifts (id, tenant_id, staff_id, starts_at, ends_at)
SELECT id, '11111111-1111-4111-8111-111111111111', staff_id,
  (((now() at time zone 'Asia/Manila')::date + day_offset) + start_time) at time zone 'Asia/Manila',
  (((now() at time zone 'Asia/Manila')::date + day_offset) + end_time) at time zone 'Asia/Manila'
FROM schedule
ON CONFLICT (id) DO UPDATE SET starts_at = EXCLUDED.starts_at, ends_at = EXCLUDED.ends_at;

INSERT INTO public.breaks (id, tenant_id, shift_id, starts_at, ends_at)
SELECT pause.id, shift.tenant_id, shift.id, shift.starts_at + interval '3 hours', shift.starts_at + interval '4 hours'
FROM (VALUES
  ('34343434-3434-4434-8434-343434343401'::uuid, '32323232-3232-4232-8232-323232323201'::uuid),
  ('34343434-3434-4434-8434-343434343402'::uuid, '32323232-3232-4232-8232-323232323204'::uuid)
) AS pause(id, shift_id)
JOIN public.shifts AS shift ON shift.id = pause.shift_id
ON CONFLICT (id) DO UPDATE SET starts_at = EXCLUDED.starts_at, ends_at = EXCLUDED.ends_at;

INSERT INTO public.leaves (id, tenant_id, staff_id, starts_on, ends_on, reason, approved)
VALUES ('35353535-3535-4535-8535-353535353501', '11111111-1111-4111-8111-111111111111',
  '33333333-3333-4333-8333-333333333303', (now() at time zone 'Asia/Manila')::date,
  (now() at time zone 'Asia/Manila')::date, 'Planned leave', TRUE)
ON CONFLICT (id) DO UPDATE SET starts_on = EXCLUDED.starts_on, ends_on = EXCLUDED.ends_on, approved = EXCLUDED.approved;

-- 8. Customers
INSERT INTO public.customers (id, tenant_id, full_name, email, phone)
VALUES
('44444444-4444-4444-8444-444444444401', '11111111-1111-4111-8111-111111111111', 'Camille Rivera', 'camille@example.com', '+63 917 100 0001'),
('44444444-4444-4444-8444-444444444402', '11111111-1111-4111-8111-111111111111', 'David Tan', 'david@example.com', '+63 917 100 0002'),
('44444444-4444-4444-8444-444444444403', '11111111-1111-4111-8111-111111111111', 'Hannah Mendoza', 'hannah@example.com', '+63 917 100 0003'),
('44444444-4444-4444-8444-444444444404', '11111111-1111-4111-8111-111111111111', 'Isabel Villanueva', 'isabel@example.com', '+63 917 100 0004')
ON CONFLICT (id) DO NOTHING;

-- 9. Completed and upcoming appointments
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
'55555555-5555-4555-8555-555555555501',
'11111111-1111-4111-8111-111111111111',
'44444444-4444-4444-8444-444444444401',
'33333333-3333-4333-8333-333333333301',
'online',
'completed',
least((((now() at time zone 'Asia/Manila')::date + time '09:00') at time zone 'Asia/Manila'), now() - interval '50 minutes'),
least((((now() at time zone 'Asia/Manila')::date + time '09:45') at time zone 'Asia/Manila'), now() - interval '5 minutes'),
150000,
'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
),
(
'55555555-5555-4555-8555-555555555502',
'11111111-1111-4111-8111-111111111111',
'44444444-4444-4444-8444-444444444402',
'33333333-3333-4333-8333-333333333302',
'online',
'in_service',
((now() at time zone 'Asia/Manila')::date + time '11:00') at time zone 'Asia/Manila',
((now() at time zone 'Asia/Manila')::date + time '13:00') at time zone 'Asia/Manila',
480000,
'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
),
(
'55555555-5555-4555-8555-555555555503',
'11111111-1111-4111-8111-111111111111',
'44444444-4444-4444-8444-444444444403',
'33333333-3333-4333-8333-333333333303',
'walk_in',
'confirmed',
(((now() at time zone 'Asia/Manila')::date + 1) + time '14:00') at time zone 'Asia/Manila',
(((now() at time zone 'Asia/Manila')::date + 1) + time '15:00') at time zone 'Asia/Manila',
95000,
'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
),
(
'55555555-5555-4555-8555-555555555504',
'11111111-1111-4111-8111-111111111111',
'44444444-4444-4444-8444-444444444404',
'33333333-3333-4333-8333-333333333301',
'online',
'pending_approval',
(((now() at time zone 'Asia/Manila')::date + 2) + time '16:00') at time zone 'Asia/Manila',
(((now() at time zone 'Asia/Manila')::date + 2) + time '16:45') at time zone 'Asia/Manila',
150000,
'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
),
(
'55555555-5555-4555-8555-555555555505',
'11111111-1111-4111-8111-111111111111',
'44444444-4444-4444-8444-444444444403',
'33333333-3333-4333-8333-333333333302',
'walk_in',
'completed',
now() - interval '3 hours',
now() - interval '2 hours 15 minutes',
150000,
'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
),
-- extra confirmed appointment for check-in testing
(
'55555555-5555-4555-8555-555555555506',
'11111111-1111-4111-8111-111111111111',
'44444444-4444-4444-8444-444444444401',
'33333333-3333-4333-8333-333333333301',
'online',
'confirmed',
((now() at time zone 'Asia/Manila')::date + time '15:00') at time zone 'Asia/Manila',
((now() at time zone 'Asia/Manila')::date + time '15:45') at time zone 'Asia/Manila',
65000,
'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
)
ON CONFLICT (id) DO UPDATE SET
  starts_at = EXCLUDED.starts_at, ends_at = EXCLUDED.ends_at, status = EXCLUDED.status;

-- 10. Appointment Service Line Items
INSERT INTO public.appointment_services (
tenant_id,
appointment_id,
service_id,
staff_id,
price_cents,
duration_minutes
)
VALUES
('11111111-1111-4111-8111-111111111111', '55555555-5555-4555-8555-555555555501', '22222222-2222-4222-8222-222222222201', '33333333-3333-4333-8333-333333333301', 150000, 45),
('11111111-1111-4111-8111-111111111111', '55555555-5555-4555-8555-555555555502', '22222222-2222-4222-8222-222222222202', '33333333-3333-4333-8333-333333333302', 480000, 120),
('11111111-1111-4111-8111-111111111111', '55555555-5555-4555-8555-555555555503', '22222222-2222-4222-8222-222222222203', '33333333-3333-4333-8333-333333333303', 95000, 60),
('11111111-1111-4111-8111-111111111111', '55555555-5555-4555-8555-555555555504', '22222222-2222-4222-8222-222222222201', '33333333-3333-4333-8333-333333333301', 150000, 45),
('11111111-1111-4111-8111-111111111111', '55555555-5555-4555-8555-555555555505', '22222222-2222-4222-8222-222222222201', '33333333-3333-4333-8333-333333333302', 150000, 45),
('11111111-1111-4111-8111-111111111111', '55555555-5555-4555-8555-555555555506', '22222222-2222-4222-8222-222222222201', '33333333-3333-4333-8333-333333333301', 65000, 45)
ON CONFLICT (appointment_id, service_id) DO NOTHING;

-- ============================================================================
-- 11. Platform demo data for the admin portal
-- ============================================================================
-- sixteen businesses in every state an administrator meets, built with the real
-- functions (approve, reject, issue invoice, verify payment, run billing) so every
-- screen agrees with the database. all accounts use Password123!.
--   ops@fides.app            second platform administrator (Karla Mendoza)
--   <owner>@<business>.ph    one owner per business, for example katrina@luminailbar.ph
-- the billing job's emails are discarded at the end, so nothing is queued to send.

DO $demo$
DECLARE
  v_start timestamptz := now();
  v_admins uuid[] := ARRAY['cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'cccccccc-cccc-4ccc-8ccc-cccccccccc02']::uuid[];
  v_names text[] := ARRAY['Fides Admin', 'Karla Mendoza'];
  rec record;
  n integer := 0;
  v_actor uuid;
  v_actor_name text;
  v_user uuid;
  v_app uuid;
  v_tenant uuid;
  v_tier uuid;
  v_price integer;
  v_end timestamptz;
  v_first integer;
  v_inv uuid;
  v_sid uuid;
  v_s timestamptz;
  v_e timestamptz;
  j integer;
  v_open record;
  v_amount integer;
  v_waited integer;
  v_paid timestamptz;
BEGIN
  IF EXISTS (SELECT 1 FROM auth.users WHERE email = 'ops@fides.app') THEN
    RETURN;
  END IF;

  -- the second administrator
  INSERT INTO auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at, confirmation_token, email_change, email_change_token_new, recovery_token)
  VALUES ('00000000-0000-0000-0000-000000000000', v_admins[2], 'authenticated', 'authenticated', 'ops@fides.app', extensions.crypt('Password123!', extensions.gen_salt('bf')), NOW(),
    '{"provider":"email","providers":["email"],"role":"admin"}'::jsonb, '{"full_name":"Karla Mendoza"}'::jsonb, NOW(), NOW(), '', '', '', '');
  INSERT INTO auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  VALUES (v_admins[2], v_admins[2], v_admins[2]::text, jsonb_build_object('sub', v_admins[2]::text, 'email', 'ops@fides.app', 'email_verified', true, 'phone_verified', false), 'email', NOW(), NOW(), NOW());
  INSERT INTO public.profiles (id, email, full_name, role, tenant_id) VALUES (v_admins[2], 'ops@fides.app', 'Karla Mendoza', 'admin', NULL)
  ON CONFLICT (id) DO UPDATE SET email = EXCLUDED.email, full_name = EXCLUDED.full_name, role = EXCLUDED.role, tenant_id = NULL;
  INSERT INTO public.platform_admins (user_id, display_name) VALUES (v_admins[2], 'Karla Mendoza');

  FOR rec IN
    SELECT * FROM (VALUES
      ('FID-1002', 'Katrina Villanueva', 'katrina@luminailbar.ph', '+63 918 224 7710', 'Lumi Nail Bar', 'Salon', 2021, 'Unit 4, 88 Tomas Morato Avenue', 'Quezon City', 'Metro Manila', '1103', 'basic', 'lumi-nail-bar', 'renewing', 95, 3),
      ('FID-1003', 'Rafael Dizon', 'rafael@kapehbarber.ph', '+63 927 310 4482', 'Kapeh Barber Co.', 'Barbershop', 2018, '215 Jupiter Street, Bel-Air', 'Makati', 'Metro Manila', '1209', 'basic', 'kapeh-barber-co', 'active', 160, 5),
      ('FID-1004', 'Imelda Cabrera', 'imelda@sunrisewellness.ph', '+63 922 877 1305', 'Sunrise Wellness Spa', 'Spa', 2016, '12 Lanang Road', 'Davao City', 'Davao del Sur', '8000', 'business', 'sunrise-wellness-spa', 'overdue', 70, 2),
      ('FID-1005', 'Andrea Tan', 'andrea@glowlabclinic.ph', '+63 917 640 2218', 'Glow Lab Skin Clinic', 'Clinic', 2020, '32nd Street corner 5th Avenue, Bonifacio Global City', 'Taguig', 'Metro Manila', '1634', 'enterprise', 'glow-lab-skin-clinic', 'renewing', 130, 4),
      ('FID-1006', 'Joshua Pelayo', 'joshua@thecutabove.ph', '+63 936 418 9920', 'The Cut Above Salon', 'Salon', 2022, 'Diversion Road, Mandurriao', 'Iloilo City', 'Iloilo', '5000', 'business', 'the-cut-above-salon', 'trial', 12, 0),
      ('FID-1007', 'Maricel Soriano', 'maricel@zengardenmassage.ph', '+63 915 902 6671', 'Zen Garden Massage', 'Spa', 2019, '45 Session Road', 'Baguio City', 'Benguet', '2600', 'basic', 'zen-garden-massage', 'suspended', 110, 3),
      ('FID-1008', 'Paolo Ramos', 'paolo@pawfectgrooming.ph', '+63 949 235 7714', 'Pawfect Grooming', 'Pet grooming', 2023, '9 Shaw Boulevard', 'Pasig', 'Metro Manila', '1600', 'business', 'pawfect-grooming', 'restricted', 48, 1),
      ('FID-1009', 'Dennis Villaflor', 'dennis@inkandiron.ph', '+63 908 551 3846', 'Ink & Iron Tattoo', 'Tattoo studio', 2017, 'Osmena Boulevard', 'Cebu City', 'Cebu', '6000', 'business', 'ink-and-iron-tattoo', 'cancelling', 150, 4),
      ('FID-1010', 'Lourdes Mercado', 'lourdes@mamalourdesbeauty.ph', '+63 932 118 4057', 'Mama Lourdes Beauty Parlor', 'Salon', 2012, 'Corrales Avenue', 'Cagayan de Oro', 'Misamis Oriental', '9000', 'basic', 'mama-lourdes-beauty', 'trial', 2, 0),
      ('FID-1011', 'Grace Alcantara', 'grace@aurorahairbeauty.ph', '+63 917 330 6249', 'Aurora Hair & Beauty', 'Salon', 2020, 'Rizal Avenue', 'Dumaguete', 'Negros Oriental', '6200', 'basic', 'aurora-hair-beauty', 'proof_rejected', 75, 2),
      ('FID-1012', 'Bianca Reyes', 'bianca@blushandbrew.ph', '+63 920 764 1182', 'Blush & Brew Salon', 'Salon', 2024, 'Ortigas Avenue Extension', 'Pasig', 'Metro Manila', '1600', 'business', 'blush-and-brew-salon', 'pending', 1, 0),
      ('FID-1013', 'Miguel Abad', 'miguel@alonsurfspa.ph', '+63 906 482 7731', 'Alon Surf & Spa', 'Spa', 2021, 'National Highway, Urbiztondo', 'San Juan', 'La Union', '2514', 'basic', 'alon-surf-spa', 'pending', 6, 0),
      ('FID-1014', 'Jericho Navarro', 'jericho@barkadabarbers.ph', '+63 975 018 5526', 'Barkada Barbershop', 'Barbershop', 2023, 'Sumulong Highway', 'Antipolo', 'Rizal', '1870', 'basic', 'barkada-barbershop', 'pending', 3, 0),
      ('FID-1015', 'Carlo Uy', 'carlo@nuvodental.ph', '+63 917 905 3374', 'Nuvo Dental Studio', 'Clinic', 2019, 'Mabolo Street', 'Cebu City', 'Cebu', '6000', 'enterprise', 'nuvo-dental-studio', 'changes', 8, 0),
      ('FID-1016', 'Trisha Gonzales', 'trisha@luxelashesph.ph', '+63 919 673 2290', 'Luxe Lashes PH', 'Salon', 2024, 'Katipunan Avenue', 'Quezon City', 'Metro Manila', '1108', 'basic', 'luxe-lashes-ph', 'rejected', 9, 0),
      ('FID-1017', 'Eddie Manalo', 'eddie@quickcutsexpress.ph', '+63 928 309 6615', 'QuickCuts Express', 'Barbershop', 2022, 'Magsaysay Boulevard', 'Naga City', 'Camarines Sur', '4400', 'basic', 'quickcuts-express', 'rejected', 4, 0)
    ) AS v(ref, owner, email, phone, biz, btype, yr, street, city, prov, zip, plan, slug, kind, age, hist)
  LOOP
    n := n + 1;
    v_actor := v_admins[1 + (n % 2)];
    v_actor_name := v_names[1 + (n % 2)];
    v_user := md5('demo-owner:' || rec.email)::uuid;
    -- an application still being decided was sent `age` days ago. an approved one was sent a few days before it was approved
    v_waited := CASE WHEN rec.kind IN ('pending', 'changes', 'rejected') THEN rec.age ELSE rec.age + 3 END;

    INSERT INTO auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at, confirmation_token, email_change, email_change_token_new, recovery_token)
    VALUES ('00000000-0000-0000-0000-000000000000', v_user, 'authenticated', 'authenticated', rec.email, extensions.crypt('Password123!', extensions.gen_salt('bf')), NOW(),
      '{"provider":"email","providers":["email"],"role":"owner"}'::jsonb, jsonb_build_object('full_name', rec.owner), NOW(), NOW(), '', '', '', '');
    INSERT INTO auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    VALUES (v_user, v_user, v_user::text, jsonb_build_object('sub', v_user::text, 'email', rec.email, 'email_verified', true, 'phone_verified', false), 'email', NOW(), NOW(), NOW());

    INSERT INTO public.account_applications (reference_code, user_id, full_name, email, phone, status, plan_code, terms_accepted_at, consent_accepted_at, submitted_at)
    VALUES (rec.ref, v_user, rec.owner, rec.email, rec.phone, 'pending', rec.plan,
      now() - make_interval(days => v_waited), now() - make_interval(days => v_waited), now() - make_interval(days => v_waited))
    RETURNING id INTO v_app;
    INSERT INTO public.application_businesses (application_id, business_name, business_type, established_year, street_address, city, province, zip_code)
    VALUES (v_app, rec.biz, rec.btype, rec.yr, rec.street, rec.city, rec.prov, rec.zip);
    INSERT INTO public.application_identities (application_id, owner_legal_name, date_of_birth, id_type)
    VALUES (v_app, rec.owner, DATE '1988-01-01' + (n * 211), 'passport');

    -- the documents each applicant uploaded. the files come from `npm run seed:documents`.
    -- Barkada Barbershop forgot its BIR certificate, and clinics add their licences
    INSERT INTO public.application_documents (application_id, user_id, document_type, file_name, storage_path, mime_type, size_bytes)
    SELECT v_app, v_user, d.code, replace(d.code, '_', '-') || '.pdf', v_app::text || '/' || d.code || '-demo.pdf', 'application/pdf', 1180
      FROM public.document_types d
     WHERE (d.is_required AND NOT (rec.slug = 'barkada-barbershop' AND d.code = 'bir_registration'))
        OR (rec.btype = 'Clinic' AND d.code IN ('doh_clinic_license', 'professional_licenses'));

    -- applications that are not approved
    IF rec.kind = 'pending' THEN
      CONTINUE;
    ELSIF rec.kind = 'changes' THEN
      PERFORM public.request_application_changes(v_app, v_actor, v_actor_name, ARRAY['mayors_permit'], ARRAY[]::text[],
        'The mayor''s permit on file expired in March. Please upload the current one.', md5(rec.ref) || md5(rec.ref || 'link'), now() + interval '5 days');
      UPDATE public.account_applications SET reviewed_at = now() - interval '5 days' WHERE id = v_app;
      UPDATE public.admin_activity_log SET created_at = now() - interval '5 days' WHERE application_id = v_app;
      CONTINUE;
    ELSIF rec.kind = 'rejected' THEN
      PERFORM public.reject_application(v_app, v_actor, v_actor_name,
        CASE rec.slug WHEN 'luxe-lashes-ph' THEN 'The business permit does not match the business name on the application.'
          ELSE 'The owner ID photo is unreadable. Please apply again with a clear copy.' END);
      UPDATE public.account_applications SET reviewed_at = now() - make_interval(days => rec.age - 2), decided_at = now() - make_interval(days => rec.age - 2) WHERE id = v_app;
      UPDATE public.admin_activity_log SET created_at = now() - make_interval(days => rec.age - 2) WHERE application_id = v_app;
      CONTINUE;
    END IF;

    -- approved businesses
    v_tenant := public.approve_application(v_app, v_actor, v_actor_name, rec.slug, 30);
    UPDATE public.account_applications
       SET reviewed_at = now() - make_interval(days => rec.age), approved_at = now() - make_interval(days => rec.age), decided_at = now() - make_interval(days => rec.age)
     WHERE id = v_app;
    UPDATE public.tenants SET created_at = now() - make_interval(days => rec.age) WHERE id = v_tenant;
    UPDATE public.subscriptions SET created_at = now() - make_interval(days => rec.age) WHERE tenant_id = v_tenant;
    UPDATE public.admin_activity_log SET created_at = now() - make_interval(days => rec.age) WHERE application_id = v_app AND action = 'Verification completed';

    IF rec.kind = 'trial' THEN
      UPDATE public.subscriptions
         SET trial_ends_at = now() + make_interval(days => 30 - rec.age), current_period_start = now() - make_interval(days => rec.age),
             current_period_end = now() + make_interval(days => 30 - rec.age), trial_conversion_scheduled = (rec.slug = 'the-cut-above-salon')
       WHERE tenant_id = v_tenant;
      CONTINUE;
    END IF;

    SELECT id, price_cents INTO v_tier, v_price FROM public.subscription_tiers WHERE code = rec.plan;
    v_end := now() + CASE rec.kind
      WHEN 'renewing' THEN interval '4 days'
      WHEN 'active' THEN interval '13 days'
      WHEN 'overdue' THEN interval '-3 days'
      WHEN 'restricted' THEN interval '-9 days'
      WHEN 'suspended' THEN interval '8 days'
      WHEN 'cancelling' THEN interval '9 days'
      ELSE interval '3 days' END;
    IF rec.slug = 'glow-lab-skin-clinic' THEN v_end := now() + interval '5 days'; END IF;
    v_first := CASE WHEN rec.kind IN ('overdue', 'restricted') THEN 1 ELSE 0 END;

    -- paid months, oldest first. only the current month keeps its activity log entry
    FOR j IN REVERSE rec.hist .. v_first LOOP
      v_e := v_end - make_interval(months => j);
      v_s := v_e - interval '1 month';
      v_inv := public.issue_invoice(v_tenant, 'renewal', v_tier, v_s, v_e, v_s);
      UPDATE public.subscription_invoices SET issued_at = v_s - interval '7 days' WHERE id = v_inv;
      INSERT INTO public.subscription_payment_submissions (tenant_id, invoice_id, bank_transfer_reference, transfer_date, amount_cents)
      VALUES (v_tenant, v_inv, 'BPI-' || (100000000 + abs(hashtext(v_inv::text)) % 900000000), (v_s - interval '1 day')::date, v_price)
      RETURNING id INTO v_sid;
      PERFORM public.verify_payment(v_sid, NULL, v_actor, v_actor_name);
      -- this month's payment was verified in the last day or two, the older ones the day after they were sent
      v_paid := CASE WHEN j = 0 THEN now() - interval '1 hour' * (4 + abs(hashtext(v_inv::text)) % 36) ELSE v_s - interval '1 day' END;
      UPDATE public.subscription_invoices SET paid_at = v_paid WHERE id = v_inv;
      UPDATE public.subscription_payment_submissions SET submitted_at = v_paid - interval '1 day', reviewed_at = v_paid, transfer_date = (v_paid - interval '1 day')::date WHERE id = v_sid;
      IF j > 0 THEN
        DELETE FROM public.admin_activity_log WHERE category = 'billing' AND application_id = v_app;
      END IF;
    END LOOP;

    UPDATE public.subscriptions
       SET status = 'active', current_period_start = v_end - interval '1 month', current_period_end = v_end,
           trial_ends_at = NULL, trial_conversion_scheduled = false, cancel_at_period_end = false
     WHERE tenant_id = v_tenant;

    -- the next invoice, already late
    IF rec.kind IN ('overdue', 'restricted') THEN
      v_inv := public.issue_invoice(v_tenant, 'renewal', v_tier, v_end, v_end + interval '1 month', v_end);
      UPDATE public.subscription_invoices SET issued_at = v_end - interval '7 days' WHERE id = v_inv;
    END IF;

    IF rec.kind = 'suspended' THEN
      PERFORM public.set_account_access(ARRAY[v_app], true, v_actor, v_actor_name,
        'Chargeback dispute reported by the owner''s bank. Held while we confirm with the owner.');
    ELSIF rec.kind = 'cancelling' THEN
      UPDATE public.subscriptions
         SET cancel_at_period_end = true, cancelled_at = now() - interval '2 days', cancellation_reason = 'Closing the studio at the end of the year.'
       WHERE tenant_id = v_tenant;
    ELSIF rec.slug = 'kapeh-barber-co' THEN
      PERFORM public.change_tenant_plan(v_app, 'business', v_actor, v_actor_name, 'Upgraded at the owner''s request: opened a second chair and needs the reports.');
    END IF;
  END LOOP;

  -- renewals a week ahead, overdue marks and the automatic restriction
  PERFORM public.run_billing();

  -- payments the owners sent and nobody has looked at yet, and one that was turned down
  FOR rec IN
    SELECT * FROM (VALUES
      ('lumi-nail-bar', 'pending', 1.0, 'GCASH 4471 2290 331', 1),
      ('sunrise-wellness-spa', 'pending', 0.5, 'BDO-0043817722', 2),
      ('glow-lab-skin-clinic', 'pending', 1.0, 'BPI-2200918845', 0),
      ('aurora-hair-beauty', 'rejected', 1.0, 'UB-77120045', 3)
    ) AS p(slug, mode, share, reference, days)
  LOOP
    SELECT i.id, i.tenant_id, i.total_cents - i.amount_paid_cents AS owed INTO v_open
      FROM public.subscription_invoices i JOIN public.tenants t ON t.id = i.tenant_id
     WHERE t.slug = rec.slug AND i.status IN ('unpaid', 'overdue')
     ORDER BY i.issued_at DESC LIMIT 1;
    CONTINUE WHEN v_open.id IS NULL;
    v_amount := round(v_open.owed * rec.share);
    INSERT INTO public.subscription_payment_submissions (tenant_id, invoice_id, bank_transfer_reference, transfer_date, amount_cents)
    VALUES (v_open.tenant_id, v_open.id, rec.reference, current_date - rec.days, v_amount)
    RETURNING id INTO v_sid;
    UPDATE public.subscription_payment_submissions SET submitted_at = now() - make_interval(days => rec.days, hours => 2) WHERE id = v_sid;
    IF rec.mode = 'rejected' THEN
      PERFORM public.reject_payment(v_sid, 'The transfer reference does not match any deposit in our bank statement. Please send the correct reference or a clearer receipt.', v_admins[2], v_names[2]);
      UPDATE public.subscription_payment_submissions SET reviewed_at = now() - make_interval(days => rec.days - 1) WHERE id = v_sid;
    END IF;
  END LOOP;

  -- the day each billing or access decision happened, spread over the last week and a half
  UPDATE public.admin_activity_log
     SET created_at = now() - (interval '1 hour' * (6 + abs(hashtext(id::text)) % 230))
   WHERE created_at >= v_start AND category IN ('billing', 'account');

  -- earlier plan edits
  INSERT INTO public.admin_activity_log (application_id, business_name, actor, actor_id, action, category, before_value, after_value, reason, created_at)
  VALUES
    (NULL, 'Business plan', v_names[1], v_admins[1], 'Plan price updated', 'pricing', '₱1,299 per month', '₱1,499 per month', 'Now includes the reports and commission tracking.', now() - interval '16 days'),
    (NULL, 'Basic plan', v_names[2], v_admins[2], 'Plan limits updated', 'pricing', '10 staff accounts', '15 staff accounts', 'Small teams kept hitting the old limit.', now() - interval '11 days'),
    (NULL, 'Enterprise plan', v_names[1], v_admins[1], 'Plan description updated', 'pricing', '', '', 'Clarified what multi-branch includes.', now() - interval '6 days');

  -- shoppers with an account, for the user distribution
  INSERT INTO auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at, confirmation_token, email_change, email_change_token_new, recovery_token)
  SELECT '00000000-0000-0000-0000-000000000000', md5('demo-customer:' || c.email)::uuid, 'authenticated', 'authenticated', c.email,
         extensions.crypt('Password123!', extensions.gen_salt('bf')), NOW(), '{"provider":"email","providers":["email"],"role":"customer"}'::jsonb,
         jsonb_build_object('full_name', c.name), now() - make_interval(days => c.age), now() - make_interval(days => c.age), '', '', '', ''
    FROM (VALUES
      ('Anna Lim', 'anna.lim@example.com', 40), ('Jose Bautista', 'jose.bautista@example.com', 33), ('Mika Esguerra', 'mika.esguerra@example.com', 29),
      ('Paolo Dela Cruz', 'paolo.delacruz@example.com', 21), ('Sheena Robles', 'sheena.robles@example.com', 17), ('Kevin Tiu', 'kevin.tiu@example.com', 9),
      ('Jasmine Ocampo', 'jasmine.ocampo@example.com', 5), ('Luis Mangubat', 'luis.mangubat@example.com', 2)
    ) AS c(name, email, age);
  INSERT INTO auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  SELECT u.id, u.id, u.id::text, jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true, 'phone_verified', false), 'email', NOW(), NOW(), NOW()
    FROM auth.users u WHERE u.email LIKE '%@example.com';
  INSERT INTO public.profiles (id, email, full_name, role, tenant_id)
  SELECT u.id, u.email, u.raw_user_meta_data ->> 'full_name', 'customer', NULL FROM auth.users u WHERE u.email LIKE '%@example.com'
  ON CONFLICT (id) DO UPDATE SET email = EXCLUDED.email, full_name = EXCLUDED.full_name, role = EXCLUDED.role, tenant_id = NULL;

  -- messages from the public contact form
  INSERT INTO public.support_messages (name, email, topic, message, status, created_at, handled_by, handled_at)
  SELECT m.name, m.email, m.topic, m.message, m.status, now() - make_interval(days => m.days, hours => 3),
         CASE WHEN m.status = 'new' THEN NULL ELSE v_admins[1 + (m.days % 2)] END,
         CASE WHEN m.status = 'new' THEN NULL ELSE now() - make_interval(days => m.days, hours => -4) END
    FROM (VALUES
      ('Patricia Domingo', 'patricia@brewandbloom.ph', 'Pricing', 'Hi! We run two small salons in Cebu. Is there a plan that covers both locations, and can we move our existing customer list over?', 'new', 0),
      ('Ramon Castillo', 'ramon.castillo@gmail.com', 'Demo request', 'We are a barbershop group with four branches in Pampanga and would like a demo of the booking and reporting tools next week.', 'new', 1),
      ('Camille Ignacio', 'camille@glowupstudio.ph', 'Support', 'I forgot which email I used to register my studio. Can you tell me so I can reset my password?', 'new', 2),
      ('Joy Fernandez', 'joy@zenithspa.ph', 'Support', 'Our staff cannot see the appointment I created yesterday on the calendar. Can someone check our account?', 'answered', 3),
      ('Leah Ocampo', 'leah.ocampo@yahoo.com', 'General', 'Do you support GCash for customer payments at the shop? Our clients prefer paying that way.', 'answered', 5),
      ('Noel Tolentino', 'noel.tolentino@gmail.com', 'Demo request', 'Looking at Fides for our dental clinic. Do you handle patient reminders and walk-in queues?', 'answered', 6),
      ('Benjie Salonga', 'benjie@sbarbers.ph', 'Pricing', 'Thanks for the quick reply. We decided to start with the Business plan and will register this week.', 'archived', 9)
    ) AS m(name, email, topic, message, status, days);

  -- nothing the demo set up should be emailed
  DELETE FROM public.mail_outbox;
  DELETE FROM public.password_reset_codes;
END
$demo$;

-- ============================================================================
-- 12. Notification demo data for Bella Vita
-- ============================================================================
-- real bookings, a waiting list, payments and storefront messages from the past
-- few days, so the database writes the notifications itself.
--   bea.flores@example.com   a customer of Bella Vita with an account (Password123!)

DO $notices$
DECLARE
  v_tenant uuid := '11111111-1111-4111-8111-111111111111';
  v_owner uuid := 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  v_bea uuid := 'ffffffff-ffff-4fff-8fff-ffffffffff01';
  v_bea_customer uuid := '44444444-4444-4444-8444-444444444405';
  v_marco uuid := '33333333-3333-4333-8333-333333333301';
  v_elena uuid := '33333333-3333-4333-8333-333333333302';
  v_sofia uuid := '33333333-3333-4333-8333-333333333303';
  v_day date := (now() at time zone 'Asia/Manila')::date;
  v_massage uuid;
  v_visit uuid;
  v_upcoming uuid;
  v_moved uuid;
  v_dropped uuid;
  v_arrived uuid;
  v_from_list uuid;
  v_entry uuid;

BEGIN
  IF EXISTS (SELECT 1 FROM auth.users WHERE id = v_bea) THEN
    RETURN;
  END IF;

  INSERT INTO auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at, confirmation_token, email_change, email_change_token_new, recovery_token)
  VALUES ('00000000-0000-0000-0000-000000000000', v_bea, 'authenticated', 'authenticated', 'bea.flores@example.com',
          extensions.crypt('Password123!', extensions.gen_salt('bf')), now(), '{"provider":"email","providers":["email"],"role":"customer"}'::jsonb,
          '{"full_name":"Bea Flores"}'::jsonb, now() - interval '20 days', now(), '', '', '', '');
  INSERT INTO auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  VALUES (v_bea, v_bea, v_bea::text, jsonb_build_object('sub', v_bea::text, 'email', 'bea.flores@example.com', 'email_verified', true, 'phone_verified', false), 'email', now(), now(), now());
  INSERT INTO public.profiles (id, email, full_name, role, tenant_id)
  VALUES (v_bea, 'bea.flores@example.com', 'Bea Flores', 'customer', v_tenant)
  ON CONFLICT (id) DO UPDATE SET full_name = EXCLUDED.full_name, role = EXCLUDED.role, tenant_id = EXCLUDED.tenant_id;
  INSERT INTO public.customers (id, tenant_id, profile_id, full_name, email, phone)
  VALUES (v_bea_customer, v_tenant, v_bea, 'Bea Flores', 'bea.flores@example.com', '+63 917 100 0005');

  -- the earlier sections wrote notices all stamped with the moment of seeding
  DELETE FROM public.notifications WHERE tenant_id = v_tenant;

  SELECT id INTO v_massage FROM public.services WHERE tenant_id = v_tenant AND name = 'Wellness massage';

  -- every notice raised since the last call happened this long ago. older than a day counts as read
  CREATE TEMP TABLE seeded_notices (id uuid PRIMARY KEY) ON COMMIT DROP;

  -- four days ago: bea's visit was booked, approved, completed and paid
  INSERT INTO public.appointments (tenant_id, customer_id, staff_id, source, status, starts_at, ends_at, total_cents)
  VALUES (v_tenant, v_bea_customer, v_sofia, 'online', 'pending_approval', ((v_day - 2) + time '10:00') at time zone 'Asia/Manila', ((v_day - 2) + time '11:00') at time zone 'Asia/Manila', 145000)
  RETURNING id INTO v_visit;
  UPDATE public.appointments SET status = 'confirmed' WHERE id = v_visit;
  UPDATE public.notifications n SET created_at = now() - interval '4 days', read_at = now() - interval '3 days'
   WHERE n.tenant_id = v_tenant AND NOT EXISTS (SELECT 1 FROM seeded_notices s WHERE s.id = n.id);
  INSERT INTO seeded_notices SELECT id FROM public.notifications WHERE tenant_id = v_tenant ON CONFLICT DO NOTHING;

  UPDATE public.appointments SET status = 'completed' WHERE id = v_visit;
  INSERT INTO public.payments (tenant_id, appointment_id, customer_id, amount_cents, status, method, paid_at, recorded_by)
  VALUES (v_tenant, v_visit, v_bea_customer, 145000, 'paid', 'cash', now() - interval '2 days', v_owner);
  UPDATE public.notifications n SET created_at = now() - interval '2 days', read_at = now() - interval '1 day'
   WHERE n.tenant_id = v_tenant AND NOT EXISTS (SELECT 1 FROM seeded_notices s WHERE s.id = n.id);
  INSERT INTO seeded_notices SELECT id FROM public.notifications WHERE tenant_id = v_tenant ON CONFLICT DO NOTHING;

  -- yesterday: a storefront message, and a booking bea later moved
  INSERT INTO public.inquiries (tenant_id, name, email, phone, topic, message)
  VALUES (v_tenant, 'Nina Bautista', 'nina.bautista@example.com', '+63 917 200 0001', 'Gift voucher for a birthday',
          'Hello! I would like to buy a gift voucher for my sister. Can it cover a signature haircut and a scalp treatment, and can you send a digital copy?');
  UPDATE public.notifications n SET created_at = now() - interval '26 hours', read_at = now() - interval '22 hours'
   WHERE n.tenant_id = v_tenant AND NOT EXISTS (SELECT 1 FROM seeded_notices s WHERE s.id = n.id);
  INSERT INTO seeded_notices SELECT id FROM public.notifications WHERE tenant_id = v_tenant ON CONFLICT DO NOTHING;

  INSERT INTO public.appointments (tenant_id, customer_id, staff_id, source, status, starts_at, ends_at, total_cents)
  VALUES (v_tenant, v_bea_customer, v_marco, 'online', 'confirmed', ((v_day + 4) + time '10:00') at time zone 'Asia/Manila', ((v_day + 4) + time '10:45') at time zone 'Asia/Manila', 65000)
  RETURNING id INTO v_moved;
  PERFORM set_config('request.jwt.claims', jsonb_build_object('sub', v_bea, 'role', 'authenticated')::text, true);
  UPDATE public.appointments SET starts_at = ((v_day + 5) + time '13:00') at time zone 'Asia/Manila', ends_at = ((v_day + 5) + time '13:45') at time zone 'Asia/Manila' WHERE id = v_moved;
  PERFORM set_config('request.jwt.claims', '', true);
  UPDATE public.notifications n SET created_at = now() - interval '20 hours'
   WHERE n.tenant_id = v_tenant AND NOT EXISTS (SELECT 1 FROM seeded_notices s WHERE s.id = n.id);
  INSERT INTO seeded_notices SELECT id FROM public.notifications WHERE tenant_id = v_tenant ON CONFLICT DO NOTHING;

  -- this morning: a cancellation, a check-in and a booking from the waiting list
  INSERT INTO public.appointments (tenant_id, customer_id, staff_id, source, status, starts_at, ends_at, total_cents)
  VALUES (v_tenant, v_bea_customer, v_elena, 'online', 'confirmed', ((v_day + 6) + time '15:00') at time zone 'Asia/Manila', ((v_day + 6) + time '16:00') at time zone 'Asia/Manila', 120000)
  RETURNING id INTO v_dropped;
  DELETE FROM public.notifications WHERE payload ->> 'appointmentId' = v_dropped::text;
  PERFORM set_config('request.jwt.claims', jsonb_build_object('sub', v_bea, 'role', 'authenticated')::text, true);
  UPDATE public.appointments SET status = 'cancelled', cancelled_at = now(), cancellation_reason = 'Schedule conflict' WHERE id = v_dropped;
  PERFORM set_config('request.jwt.claims', '', true);
  UPDATE public.notifications n SET created_at = now() - interval '5 hours'
   WHERE n.tenant_id = v_tenant AND NOT EXISTS (SELECT 1 FROM seeded_notices s WHERE s.id = n.id);
  INSERT INTO seeded_notices SELECT id FROM public.notifications WHERE tenant_id = v_tenant ON CONFLICT DO NOTHING;

  INSERT INTO public.appointments (tenant_id, customer_id, staff_id, source, status, starts_at, ends_at, total_cents)
  VALUES (v_tenant, '44444444-4444-4444-8444-444444444402', v_marco, 'phone', 'confirmed', ((v_day + 1) + time '09:00') at time zone 'Asia/Manila', ((v_day + 1) + time '09:45') at time zone 'Asia/Manila', 65000)
  RETURNING id INTO v_arrived;
  UPDATE public.appointments SET status = 'checked_in' WHERE id = v_arrived;
  UPDATE public.notifications n SET created_at = now() - interval '3 hours'
   WHERE n.tenant_id = v_tenant AND NOT EXISTS (SELECT 1 FROM seeded_notices s WHERE s.id = n.id);
  INSERT INTO seeded_notices SELECT id FROM public.notifications WHERE tenant_id = v_tenant ON CONFLICT DO NOTHING;

  INSERT INTO public.waitlist_entries (tenant_id, customer_id, status)
  VALUES (v_tenant, v_bea_customer, 'waiting') RETURNING id INTO v_entry;
  UPDATE public.waitlist_entries SET status = 'notified' WHERE id = v_entry;
  INSERT INTO public.waitlist_entries (tenant_id, customer_id, staff_id, status)
  VALUES (v_tenant, '44444444-4444-4444-8444-444444444403', v_sofia, 'waiting') RETURNING id INTO v_entry;
  INSERT INTO public.appointments (tenant_id, customer_id, staff_id, source, status, starts_at, ends_at, total_cents, waitlist_entry_id)
  VALUES (v_tenant, '44444444-4444-4444-8444-444444444403', v_sofia, 'walk_in', 'confirmed', ((v_day + 1) + time '16:00') at time zone 'Asia/Manila', ((v_day + 1) + time '17:00') at time zone 'Asia/Manila', 95000, v_entry)
  RETURNING id INTO v_from_list;
  UPDATE public.waitlist_entries SET status = 'converted', converted_appointment_id = v_from_list WHERE id = v_entry;
  UPDATE public.notifications n SET created_at = now() - interval '90 minutes'
   WHERE n.tenant_id = v_tenant AND NOT EXISTS (SELECT 1 FROM seeded_notices s WHERE s.id = n.id);
  INSERT INTO seeded_notices SELECT id FROM public.notifications WHERE tenant_id = v_tenant ON CONFLICT DO NOTHING;

  -- just now: an online booking waiting for approval and a new message
  INSERT INTO public.appointments (tenant_id, customer_id, staff_id, source, status, starts_at, ends_at, total_cents)
  VALUES (v_tenant, v_bea_customer, v_sofia, 'online', 'pending_approval', ((v_day + 3) + time '14:00') at time zone 'Asia/Manila', ((v_day + 3) + time '15:00') at time zone 'Asia/Manila', 145000)
  RETURNING id INTO v_upcoming;
  UPDATE public.notifications n SET created_at = now() - interval '35 minutes'
   WHERE n.tenant_id = v_tenant AND NOT EXISTS (SELECT 1 FROM seeded_notices s WHERE s.id = n.id);
  INSERT INTO seeded_notices SELECT id FROM public.notifications WHERE tenant_id = v_tenant ON CONFLICT DO NOTHING;

  INSERT INTO public.inquiries (tenant_id, name, email, phone, topic, message)
  VALUES (v_tenant, 'Isabel Navarro', 'isabel.navarro@example.com', '+63 917 200 0002', 'Bridal hair and makeup',
          'Hi Bella Vita! I am looking for bridal hair and makeup for a January wedding in Quezon City. Do you offer an on-location package for me and three bridesmaids?');
  UPDATE public.notifications n SET created_at = now() - interval '8 minutes'
   WHERE n.tenant_id = v_tenant AND NOT EXISTS (SELECT 1 FROM seeded_notices s WHERE s.id = n.id);
  INSERT INTO seeded_notices SELECT id FROM public.notifications WHERE tenant_id = v_tenant ON CONFLICT DO NOTHING;

  INSERT INTO public.appointment_services (tenant_id, appointment_id, service_id, staff_id, price_cents, duration_minutes)
  SELECT v_tenant, a.id, v_massage, a.staff_id, a.total_cents, (extract(epoch FROM a.ends_at - a.starts_at) / 60)::integer
    FROM public.appointments a
   WHERE a.id IN (v_visit, v_moved, v_dropped, v_arrived, v_from_list, v_upcoming) AND v_massage IS NOT NULL;

  -- the scheduled job would send tomorrow's reminder within the hour
  INSERT INTO public.appointments (id, tenant_id, customer_id, staff_id, source, status, starts_at, ends_at, total_cents)
  VALUES ('55555555-5555-4555-8555-555555555507', v_tenant, v_bea_customer, v_sofia, 'phone', 'confirmed', date_trunc('hour', now()) + interval '20 hours', date_trunc('hour', now()) + interval '21 hours', 145000);
  INSERT INTO public.appointment_services (tenant_id, appointment_id, service_id, staff_id, price_cents, duration_minutes)
  SELECT v_tenant, '55555555-5555-4555-8555-555555555507', v_massage, v_sofia, 145000, 60 WHERE v_massage IS NOT NULL;
  DELETE FROM public.notifications WHERE payload ->> 'appointmentId' = '55555555-5555-4555-8555-555555555507';
  PERFORM public.send_booking_reminders();

  -- demo history is only for the bell: nothing here should be emailed
  DELETE FROM public.notification_outbox WHERE tenant_id = v_tenant;
END
$notices$;

COMMIT;
