-- customer account page: an optional address on the customer record and a private profile photo
alter table public.customers add column address text
  constraint customers_address_length check (address is null or char_length(address) <= 200);

-- customers already update their own row through customers_self_update; only the new column needs a grant
grant update (address) on public.customers to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('customer-account-photos', 'customer-account-photos', false, 2097152,
  array['image/jpeg', 'image/png', 'image/webp']);

create policy "read own customer account photo" on storage.objects
for select to authenticated
using (bucket_id = 'customer-account-photos' and name = (select auth.uid())::text || '/photo');

create policy "upload own customer account photo" on storage.objects
for insert to authenticated
with check (bucket_id = 'customer-account-photos' and name = (select auth.uid())::text || '/photo');

create policy "replace own customer account photo" on storage.objects
for update to authenticated
using (bucket_id = 'customer-account-photos' and name = (select auth.uid())::text || '/photo')
with check (bucket_id = 'customer-account-photos' and name = (select auth.uid())::text || '/photo');
