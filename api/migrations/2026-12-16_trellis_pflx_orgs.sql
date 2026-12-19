-- Applied to PFLX Supabase (hyxiagexyptzvetqjmnj) on 16 Dec 2026.
-- Each Trellis school (institution) can be linked to one PFLX organization (key in app_data 'pflx_organizations' -> data.orgs).
-- Server-only, like the rest of the trellis schema: RLS on, no policies.
create table if not exists trellis.pflx_orgs (
  institution_id uuid primary key references trellis.institutions(id) on delete cascade,
  org_key text not null unique check (org_key ~ '^[A-Za-z0-9_-]{1,40}$'),
  linked_at timestamptz not null default now(),
  linked_by uuid,
  synced_at timestamptz,
  prev jsonb -- the PFLX org fields (without logo) just before the last sync, to undo it
);
alter table trellis.pflx_orgs enable row level security;
revoke all on trellis.pflx_orgs from anon, authenticated;
-- Link a school (operator only):  insert into trellis.pflx_orgs (institution_id, org_key) select id, 'ASBGV' from trellis.institutions where slug = 'asbgv';
