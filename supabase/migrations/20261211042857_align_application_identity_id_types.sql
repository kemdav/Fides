begin;

set local lock_timeout = '5s';

-- the original hosted schema and the baseline use different spellings.
alter table public.application_identities
  drop constraint application_identities_id_type_check,
  add constraint application_identities_id_type_check check (id_type in (
    'passport', 'philhealth',
    'drivers_license', 'national_id', 'sss_gsis',
    'drivers license', 'national id', 'sss gsis'
  ));

commit;
