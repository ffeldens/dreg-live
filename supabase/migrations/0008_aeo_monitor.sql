-- Migracao 0008: Monitor AEO/GEO (assinatura mensal). Aditiva e idempotente.
-- Rodar a mao no SQL Editor do Supabase (projeto jeezihxvhvlkpkovpptz). RLS ligada SEM policies: so o service role (app) acessa.
-- Depende da 0006 (aeo_premium_jobs). Cada rodada mensal e um job comum do pipeline premium com
-- payment_ref = {"provider":"monitor","subscription_id":"<id desta tabela>",...}.

create table if not exists aeo_monitor_subscriptions (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  -- Stripe. stripe_subscription_id unico = a reentrega de webhook nao duplica assinatura.
  stripe_subscription_id text not null unique,
  stripe_customer_id text,

  -- active: re-medida todo mes | past_due: cobranca falhou, re-medicao pausada | canceled: terminal
  status text not null default 'active'
    check (status in ('active', 'past_due', 'canceled')),

  -- dados do formulario
  name text not null,
  company text not null,
  email text not null,
  whatsapp text,
  site_url text not null,
  competitors jsonb not null default '[]'::jsonb,
  pitch text,
  lgpd boolean not null default true,

  -- URL secreta da pagina de evolucao: /aeo-geo/m/<token> (48 hex)
  token text not null unique,

  -- plano (aberto para o anual: a cobranca pode ser anual, a re-medicao e sempre mensal)
  plan_interval text not null default 'month' check (plan_interval in ('month', 'year')),
  price_cents int not null default 19700,

  -- agenda e ciclo de vida
  next_run_at timestamptz,
  last_run_at timestamptz,
  last_job_id uuid,
  cancel_at timestamptz,
  canceled_at timestamptz
);

alter table aeo_monitor_subscriptions enable row level security;

create index if not exists aeo_monitor_subs_due_idx on aeo_monitor_subscriptions (status, next_run_at);
create index if not exists aeo_monitor_subs_email_idx on aeo_monitor_subscriptions (lower(email), site_url);

-- Rodadas de uma assinatura (pagina de evolucao e comparador): jobs filtrados por payment_ref.subscription_id.
create index if not exists aeo_premium_jobs_monitor_sub_idx
  on aeo_premium_jobs ((payment_ref ->> 'subscription_id'), created_at);
