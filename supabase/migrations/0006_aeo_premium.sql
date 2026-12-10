-- Migracao 0006: ferramenta /aeo-geo PREMIUM (relatorio pago, gerado em fila).
--
-- Aditiva e idempotente. RLS ligada SEM policies: so o service role (app) acessa.

create table if not exists aeo_premium_jobs (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  -- pending_payment -> paid -> processing -> done | failed
  status text not null default 'pending_payment'
    check (status in ('pending_payment', 'paid', 'processing', 'done', 'failed')),
  -- extract -> questions -> queries -> technical -> report -> deliver
  stage text not null default 'extract',

  -- dados do pedido
  name text not null,
  company text not null,
  email text not null,
  whatsapp text,
  site_url text not null,
  competitor_urls text[] not null default '{}',
  pitch text,
  lgpd boolean not null default false,

  -- URL secreta do relatorio: /aeo-geo/r/<report_token>
  report_token text not null unique,

  -- pagamento (Hubla)
  paid_at timestamptz,
  payment_ref jsonb,
  lead_posted_at timestamptz,

  -- fila / execucao
  locked_until timestamptz,
  attempts int not null default 0,
  progress_done int not null default 0,
  progress_total int not null default 0,
  progress_label text,
  engines text[] not null default '{}',
  state jsonb not null default '{}'::jsonb,
  report jsonb,
  error text,

  -- unit economics (estimativa: tokens reais x tabela de precos)
  tokens_in bigint not null default 0,
  tokens_out bigint not null default 0,
  cost_usd numeric(10, 4) not null default 0,
  cost_brl numeric(10, 2) not null default 0,
  usage_by_stage jsonb not null default '{}'::jsonb,

  -- entrega
  email_sent_at timestamptz,
  email_id text,
  finished_at timestamptz
);

alter table aeo_premium_jobs enable row level security;

create index if not exists aeo_premium_jobs_status_idx on aeo_premium_jobs (status, created_at);
create index if not exists aeo_premium_jobs_email_idx on aeo_premium_jobs (lower(email), created_at desc);

-- Idempotencia dos webhooks da Hubla (header x-hubla-idempotency) + trilha de auditoria.
create table if not exists aeo_premium_events (
  id text primary key,
  created_at timestamptz not null default now(),
  type text,
  job_id uuid,
  outcome text,
  payload jsonb
);

alter table aeo_premium_events enable row level security;
