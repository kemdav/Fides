-- ============================================================================
-- Fides — Customer reviews merchant reply fields, customer self-read RLS,
-- and moderation listing index (CPG-231)
-- ============================================================================

begin;

-- 1. Add merchant reply columns and consistency constraints to public.reviews
alter table public.reviews
  add column if not exists merchant_reply text,
  add column if not exists replied_at timestamptz,
  add column if not exists replied_by uuid references public.profiles(id) on delete set null;

alter table public.reviews
  drop constraint if exists reviews_merchant_reply_nonblank,
  drop constraint if exists reviews_merchant_reply_length,
  drop constraint if exists reviews_replied_at_consistency;

alter table public.reviews
  add constraint reviews_merchant_reply_nonblank
    check (merchant_reply is null or length(btrim(merchant_reply)) > 0),
  add constraint reviews_merchant_reply_length
    check (merchant_reply is null or char_length(merchant_reply) <= 1000),
  add constraint reviews_replied_at_consistency
    check (
      (merchant_reply is null and replied_at is null)
      or (merchant_reply is not null and replied_at is not null)
    );

-- 2. Index for merchant moderation listing ordered by created_at desc
create index if not exists reviews_tenant_status_created_idx
  on public.reviews (tenant_id, status, created_at desc);

-- 3. Customer self-read RLS policy (customers can view their own pending/hidden reviews)
drop policy if exists reviews_customer_read_own on public.reviews;
create policy reviews_customer_read_own
  on public.reviews
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.customers c
      where c.id = reviews.customer_id
        and c.tenant_id = reviews.tenant_id
        and c.profile_id = auth.uid()
    )
  );

-- 4. Tighten customer insert policy so customers cannot pre-populate merchant reply fields
drop policy if exists reviews_customer_insert_completed_appointment on public.reviews;
create policy reviews_customer_insert_completed_appointment
  on public.reviews
  for insert
  to authenticated
  with check (
    status = 'pending'
    and published_at is null
    and merchant_reply is null
    and replied_at is null
    and replied_by is null
    and appointment_id is not null
    and exists (
      select 1
      from public.customers c
      join public.appointments a
        on a.tenant_id = c.tenant_id
       and a.customer_id = c.id
      where c.id = reviews.customer_id
        and c.tenant_id = reviews.tenant_id
        and c.profile_id = auth.uid()
        and a.id = reviews.appointment_id
        and a.status = 'completed'
        and (reviews.staff_id is null or a.staff_id = reviews.staff_id)
    )
  );

-- 5. Least-privilege column grant for merchant reply fields
grant update (merchant_reply, replied_at, replied_by) on public.reviews to authenticated;

commit;
