-- qualify the outer object name inside tenant membership checks.
alter policy service_photos_operator_insert on storage.objects
with check (
  bucket_id = 'service-photos'
  and objects.name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}[.](jpg|png|webp)$'
  and exists (
    select 1 from public.tenant_memberships tm
    join public.tenants t on t.id = tm.tenant_id
    where tm.tenant_id::text = (storage.foldername(objects.name))[1]
      and tm.profile_id = auth.uid() and tm.role in ('owner', 'admin')
      and t.status not in ('suspended', 'archived')
  )
);

alter policy service_photos_operator_delete on storage.objects
using (
  bucket_id = 'service-photos' and exists (
    select 1 from public.tenant_memberships tm
    join public.tenants t on t.id = tm.tenant_id
    where tm.tenant_id::text = (storage.foldername(objects.name))[1]
      and tm.profile_id = auth.uid() and tm.role in ('owner', 'admin')
      and t.status not in ('suspended', 'archived')
      and not exists (
        select 1 from public.services s where s.tenant_id = t.id
        and right(s.image_url, length('/service-photos/' || objects.name)) = '/service-photos/' || objects.name
      )
  )
);
