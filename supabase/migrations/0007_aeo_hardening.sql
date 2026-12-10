-- Migracao 0007: rate limit persistente e cache de PDF do relatorio premium.
-- Aditiva e idempotente. RLS ligada SEM policies: so o service role (app) acessa.
-- Sem esta migracao o app continua funcionando (rate limit cai para memoria por instancia e o PDF
-- e gerado a cada pedido), so perde a protecao/otimizacao.

create table if not exists aeo_rate_hits (
  id bigint generated always as identity primary key,
  bucket text not null,
  key text not null,
  at timestamptz not null default now()
);
create index if not exists aeo_rate_hits_lookup on aeo_rate_hits (bucket, key, at desc);
alter table aeo_rate_hits enable row level security;

create table if not exists aeo_premium_pdfs (
  job_id uuid primary key references aeo_premium_jobs(id) on delete cascade,
  pdf_base64 text not null,
  created_at timestamptz not null default now()
);
alter table aeo_premium_pdfs enable row level security;
