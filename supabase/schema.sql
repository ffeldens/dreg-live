-- Diagnostico Comercial DREG ao Vivo - schema Supabase (Postgres)
-- Ver PRD secao 6.1: variante preferida - dados pessoais em tabela `leads`
-- separada 1:1 de `responses`, que fica 100% anonima. Isso permite ao
-- telao (e a pagina /resultado/[id]) ler `responses` direto com a chave
-- anon via Realtime, sem nunca expor nome/e-mail/whatsapp.
--
-- Rodar este arquivo inteiro no SQL editor do Supabase, em um projeto novo.

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------
-- sessions
-- ---------------------------------------------------------------------

create table if not exists sessions (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,           -- ex.: 'sales-club-set-2026'
  title text not null,                 -- exibido no telao
  is_open boolean not null default true,   -- aceita novas respostas?
  is_active boolean not null default false, -- e a sessao exibida em / e /live?
  -- Metadados p/ comparativo entre sessoes e benchmark acumulado - ver
  -- supabase/migrations/0002_session_metadata.sql e /comparar, /benchmark.
  audience_type text,                  -- ex.: 'lojistas', 'c-level', 'socios', 'franqueados'
  city text,                           -- ex.: 'Teresina'
  event_date date,
  client_name text,                    -- ex.: 'Grupo Sa Cavalcante'
  in_benchmark boolean not null default true, -- false p/ excluir do acumulado (sessao de teste)
  created_at timestamptz not null default now()
);

-- So uma sessao pode estar ativa por vez (selecionada no /admin).
create unique index if not exists sessions_single_active_idx
  on sessions (is_active)
  where is_active;

create index if not exists sessions_in_benchmark_idx on sessions (in_benchmark) where in_benchmark;
create index if not exists sessions_audience_type_idx on sessions (audience_type);
create index if not exists sessions_city_idx on sessions (city);
create index if not exists sessions_event_date_idx on sessions (event_date);

alter table sessions enable row level security;

-- Leitura publica: o telao e o formulario precisam saber qual sessao
-- esta ativa e se esta aberta. Nenhum dado sensivel aqui.
create policy "sessions_select_anon" on sessions
  for select
  to anon
  using (true);

-- Escrita de sessoes so pelo service role (usado pelas rotas /api do
-- admin) - anon nao cria/edita/fecha sessao.

-- ---------------------------------------------------------------------
-- responses (100% anonima - sem nome/e-mail/whatsapp/empresa)
-- ---------------------------------------------------------------------

create table if not exists responses (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references sessions(id) on delete cascade,
  answers jsonb not null,              -- { "d1_icp": 4, ..., "g2_indicadores": 2 }
  open_answer text not null,
  score_overall numeric(4,2) not null,
  score_d numeric(4,2) not null,
  score_r numeric(4,2) not null,
  score_e numeric(4,2) not null,
  score_g numeric(4,2) not null,
  bottleneck text not null check (bottleneck in ('D', 'R', 'E', 'G')),
  hidden boolean not null default false,   -- admin pode ocultar da nuvem/telao
  email_sent boolean not null default false,
  client_id uuid,                      -- gerado no cliente p/ retry idempotente (ver /api/submit)
  -- true so apos a etapa de contato (whatsapp/email/LGPD) ser concluida -
  -- so entao existe lead e o e-mail e disparado. completed=false e uma
  -- linha parcial (10 likert respondidos, aberta pode ainda faltar),
  -- gravada por /api/partial para nao perder o questionario em caso de
  -- abandono - ver supabase/migrations/0003_form_flow_contact_last.sql.
  completed boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists responses_session_created_idx
  on responses (session_id, created_at desc);

-- client_id evita duplicidade em retry do formulario: se o mesmo client_id
-- reenviar (rede caiu antes da resposta chegar ao navegador), o servidor
-- devolve o registro ja existente em vez de criar outro. NULL nao conflita
-- consigo mesmo (index unico do Postgres ignora NULLs), entao respostas
-- antigas sem client_id continuam validas.
create unique index if not exists responses_client_id_key
  on responses (client_id);

-- Consultas de "pendentes de fato" (admin/resend) filtram completed=true e
-- email_sent=false - indice parcial mantem isso barato mesmo com muitas
-- linhas parciais acumuladas.
create index if not exists responses_completed_idx on responses (completed) where not completed;

alter table responses enable row level security;

-- Formulario publico grava direto (fallback) e o telao/resultado leem
-- direto - nenhuma coluna aqui e pessoal, entao select publico e seguro.
create policy "responses_select_anon" on responses
  for select
  to anon
  using (true);

create policy "responses_insert_anon" on responses
  for insert
  to anon
  with check (true);

-- Sem policy de update/delete para anon: ocultar resposta (hidden) e
-- reenvio de e-mail (email_sent) so acontecem via service role (/admin).

alter publication supabase_realtime add table responses;

-- ---------------------------------------------------------------------
-- leads (dados pessoais, 1:1 com responses, jamais legivel por anon)
-- ---------------------------------------------------------------------

create table if not exists leads (
  response_id uuid primary key references responses(id) on delete cascade,
  -- name/company saem do formulario (fluxo novo pede so whatsapp/email/
  -- LGPD, no final) - ficam opcionais para nao quebrar leads antigos nem
  -- travar a criacao de leads novos. Ver migrations/0003.
  name text,
  email text not null,
  whatsapp text not null,
  company text,
  role text,
  consent boolean not null default false,
  created_at timestamptz not null default now()
);

alter table leads enable row level security;

-- Nenhuma policy para `anon` = select/insert/update/delete todos negados
-- por padrao com RLS habilitado. Apenas o service role (que ignora RLS)
-- le/escreve esta tabela - usado pela rota POST /api/submit e pelo
-- export CSV do /admin.

-- ---------------------------------------------------------------------
-- views auxiliares (uso opcional pelo admin/export; o telao agrega no
-- cliente a partir de `responses`, conforme PRD)
-- ---------------------------------------------------------------------

create or replace view live_stats as
select
  session_id,
  count(*) filter (where not hidden) as respondents,
  avg(score_overall) filter (where not hidden) as overall,
  avg(score_d) filter (where not hidden) as d,
  avg(score_r) filter (where not hidden) as r,
  avg(score_e) filter (where not hidden) as e,
  avg(score_g) filter (where not hidden) as g
from responses
group by session_id;

create or replace view live_questions as
select
  r.session_id,
  t.key,
  avg(t.value::numeric) as avg_raw,
  count(*) as n
from responses r, jsonb_each_text(r.answers) as t(key, value)
where not r.hidden
group by r.session_id, t.key;

create or replace view live_open as
select session_id, id as response_id, open_answer, created_at
from responses
where not hidden;

-- ---------------------------------------------------------------------
-- export para o admin (join responses + leads) - so acessivel via
-- service role (RLS de leads bloqueia anon mesmo dentro da view).
-- ---------------------------------------------------------------------

-- left join em leads: uma resposta parcial (completed=false, abandonada
-- antes do contato) nao tem lead ainda, mas continua exportavel - colunas
-- de contato saem vazias e `completed` diz pro time o que e lead x anonimo.
create or replace view export_full as
select
  r.id as response_id,
  r.session_id,
  s.slug as session_slug,
  l.name,
  l.email,
  l.whatsapp,
  l.company,
  l.role,
  l.consent,
  r.answers,
  r.open_answer,
  r.score_overall,
  r.score_d,
  r.score_r,
  r.score_e,
  r.score_g,
  r.bottleneck,
  r.completed,
  r.hidden,
  r.email_sent,
  r.created_at
from responses r
left join leads l on l.response_id = r.id
join sessions s on s.id = r.session_id;
