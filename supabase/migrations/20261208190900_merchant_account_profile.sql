insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('merchant-account-photos', 'merchant-account-photos', false, 2097152,
  array['image/jpeg', 'image/png', 'image/webp']);

create policy "read own merchant account photo" on storage.objects
for select to authenticated
using (bucket_id = 'merchant-account-photos' and name = (select auth.uid())::text || '/photo');

create policy "upload own merchant account photo" on storage.objects
for insert to authenticated
with check (bucket_id = 'merchant-account-photos' and name = (select auth.uid())::text || '/photo');

create policy "replace own merchant account photo" on storage.objects
for update to authenticated
using (bucket_id = 'merchant-account-photos' and name = (select auth.uid())::text || '/photo')
with check (bucket_id = 'merchant-account-photos' and name = (select auth.uid())::text || '/photo');
