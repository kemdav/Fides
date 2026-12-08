-- an applicant can be asked to correct business details as well as upload documents again.
-- the request names the fields, and the database changes only those.

begin;

alter table public.application_change_requests
  add column if not exists business_fields text[] not null default '{}';

alter table public.application_change_requests drop constraint if exists application_change_requests_document_types_check;
alter table public.application_change_requests
  add constraint application_change_requests_something_asked
  check (cardinality(document_types) + cardinality(business_fields) > 0);

drop function if exists public.request_application_changes(uuid, uuid, text, text[], text, text, timestamptz);
drop function if exists public.submit_application_changes(text, jsonb);

create or replace function public.request_application_changes(
  p_application_id uuid,
  p_actor_id uuid,
  p_actor_name text,
  p_document_types text[],
  p_business_fields text[],
  p_note text,
  p_token_hash text,
  p_expires_at timestamptz
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_app public.account_applications%rowtype;
  v_business text;
  v_labels text;
  v_fields text;
begin
  select * into v_app from public.account_applications where id = p_application_id for update;
  if not found then
    raise exception 'APPLICATION_NOT_FOUND';
  end if;
  if v_app.status <> 'pending' then
    raise exception 'APPLICATION_NOT_PENDING';
  end if;
  if cardinality(p_document_types) + cardinality(p_business_fields) = 0 then
    raise exception 'NOTHING_REQUESTED';
  end if;
  if exists (
    select 1 from unnest(p_document_types) as wanted
    where not exists (select 1 from public.document_types t where t.code = wanted)
  ) then
    raise exception 'DOCUMENT_UNKNOWN';
  end if;
  if not (p_business_fields <@ array['business_name', 'business_type', 'established_year', 'street_address', 'city', 'province', 'zip_code']) then
    raise exception 'FIELD_UNKNOWN';
  end if;

  delete from public.application_change_requests where application_id = p_application_id and used_at is null;
  insert into public.application_change_requests
    (application_id, document_types, business_fields, note, token_hash, expires_at, requested_by)
  values (p_application_id, p_document_types, p_business_fields, p_note, p_token_hash, p_expires_at, p_actor_name);

  update public.account_applications
     set status = 'changes_requested', reviewed_at = now(), reviewed_by = p_actor_name, review_notes = p_note
   where id = p_application_id;

  select business_name into v_business from public.application_businesses where application_id = p_application_id;
  select string_agg(label, ', ' order by sort_order) into v_labels
    from public.document_types where code = any (p_document_types);
  v_fields := array_to_string(array(select replace(f, '_', ' ') from unnest(p_business_fields) as f), ', ');

  insert into public.admin_activity_log
    (application_id, business_name, actor, actor_id, action, category, before_value, after_value, reason)
  values (
    p_application_id, coalesce(v_business, v_app.full_name), p_actor_name, p_actor_id,
    'Changes requested', 'verification', 'Pending', 'Changes requested',
    concat_ws('. ', 'Upload again: ' || v_labels, 'Correct: ' || nullif(v_fields, ''), p_note)
  );
end;
$$;

create or replace function public.submit_application_changes(p_token_hash text, p_documents jsonb, p_business jsonb)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_request public.application_change_requests%rowtype;
  v_app public.account_applications%rowtype;
  v_business text;
  v_sent text[];
  v_keys text[];
begin
  select * into v_request from public.application_change_requests
   where token_hash = p_token_hash and used_at is null and expires_at > now()
   for update;
  if not found then
    raise exception 'LINK_INVALID';
  end if;

  select * into v_app from public.account_applications where id = v_request.application_id for update;
  if v_app.status <> 'changes_requested' then
    raise exception 'LINK_INVALID';
  end if;

  v_sent := coalesce((select array_agg(d.document_type) from jsonb_to_recordset(p_documents) as d(document_type text)), '{}');
  if cardinality(v_sent) <> cardinality(v_request.document_types)
     or not (v_sent @> v_request.document_types and v_sent <@ v_request.document_types) then
    raise exception 'DOCUMENTS_MISMATCH';
  end if;

  v_keys := coalesce((select array_agg(k) from jsonb_object_keys(coalesce(p_business, '{}'::jsonb)) as k), '{}');
  if cardinality(v_keys) <> cardinality(v_request.business_fields)
     or not (v_keys @> v_request.business_fields and v_keys <@ v_request.business_fields) then
    raise exception 'DETAILS_MISMATCH';
  end if;

  insert into public.application_documents
    (application_id, user_id, document_type, file_name, storage_path, mime_type, size_bytes)
  select v_app.id, v_app.user_id, d.document_type, d.file_name, d.storage_path, d.mime_type, d.size_bytes
    from jsonb_to_recordset(p_documents)
      as d(document_type text, file_name text, storage_path text, mime_type text, size_bytes bigint)
  on conflict (application_id, document_type) do update
    set file_name = excluded.file_name,
        storage_path = excluded.storage_path,
        mime_type = excluded.mime_type,
        size_bytes = excluded.size_bytes,
        created_at = now();

  if cardinality(v_keys) > 0 then
    update public.application_businesses set
      business_name = case when 'business_name' = any (v_keys) then p_business ->> 'business_name' else business_name end,
      business_type = case when 'business_type' = any (v_keys) then p_business ->> 'business_type' else business_type end,
      established_year = case when 'established_year' = any (v_keys) then (p_business ->> 'established_year')::integer else established_year end,
      street_address = case when 'street_address' = any (v_keys) then p_business ->> 'street_address' else street_address end,
      city = case when 'city' = any (v_keys) then p_business ->> 'city' else city end,
      province = case when 'province' = any (v_keys) then p_business ->> 'province' else province end,
      zip_code = case when 'zip_code' = any (v_keys) then p_business ->> 'zip_code' else zip_code end,
      updated_at = now()
    where application_id = v_app.id;
  end if;

  update public.application_change_requests set used_at = now() where id = v_request.id;
  update public.account_applications
     set status = 'pending', resubmitted_at = now(), review_notes = null
   where id = v_app.id;

  select business_name into v_business from public.application_businesses where application_id = v_app.id;
  insert into public.admin_activity_log
    (application_id, business_name, actor, actor_id, action, category, before_value, after_value, reason)
  values (
    v_app.id, coalesce(v_business, v_app.full_name), v_app.full_name, null,
    'Application resubmitted', 'verification', 'Changes requested', 'Pending',
    concat_ws(' ',
      case when cardinality(v_sent) > 0 then 'The applicant uploaded ' || cardinality(v_sent) || ' requested document(s).' end,
      case when cardinality(v_keys) > 0 then 'They corrected: ' || array_to_string(array(select replace(f, '_', ' ') from unnest(v_keys) as f), ', ') || '.' end
    )
  );

  return v_app.id;
end;
$$;

revoke all on function public.request_application_changes(uuid, uuid, text, text[], text[], text, text, timestamptz) from public, anon, authenticated;
revoke all on function public.submit_application_changes(text, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.request_application_changes(uuid, uuid, text, text[], text[], text, text, timestamptz) to service_role;
grant execute on function public.submit_application_changes(text, jsonb, jsonb) to service_role;

commit;

notify pgrst, 'reload schema';
