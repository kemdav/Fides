-- ============================================================
-- Fides: storefront inquiries are written by the server only
--
-- Anyone holding the public key could insert any number of inquiries of any
-- size into any business, skipping the rate limit on the contact form.
-- The form now writes with the server key after checking the input.
-- ============================================================

begin;

drop policy if exists inquiries_insert_public on public.inquiries;
revoke insert on public.inquiries from anon, authenticated;

-- not valid: rows already stored are left as they are
alter table public.inquiries
  add constraint inquiries_text_lengths check (
    char_length(name) between 1 and 120
    and char_length(email) <= 254
    and coalesce(char_length(phone), 0) <= 30
    and char_length(topic) between 1 and 150
    and char_length(message) between 1 and 2000
  ) not valid;

commit;
