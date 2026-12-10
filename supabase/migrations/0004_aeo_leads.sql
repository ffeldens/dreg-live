-- Migracao 0004: leads da ferramenta /aeo-geo (avaliacao preliminar AEO/GEO).
--
-- Aditiva e idempotente. RLS ligada SEM policies: anon/authenticated nao
-- leem nem escrevem; so o service role (usado pelo app em /api/aeo-geo)
-- passa por cima da RLS.

create table if not exists aeo_leads (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  name text not null,
  company text not null,
  email text not null,
  site_url text not null,
  competitor_url text not null,
  scores jsonb not null default '{}'::jsonb,
  lgpd boolean not null default false
);

alter table aeo_leads enable row level security;

create index if not exists aeo_leads_created_at_idx on aeo_leads (created_at desc);
