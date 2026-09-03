-- Migracao 0003: fluxo do formulario invertido (10 Likert -> aberta ->
-- contato) e captura de questionario parcial em caso de abandono.
--
-- Aditiva e idempotente - roda sem quebrar dados existentes em producao.

-- Nome e empresa saem do formulario (fluxo novo so pede whatsapp/e-mail/
-- LGPD no final) - viram opcionais. Nao apaga nada; leads antigos mantem
-- os valores que ja tinham.
alter table leads alter column name drop not null;
alter table leads alter column company drop not null;

-- Marca se a resposta chegou ao fim (contato preenchido, lead criado,
-- e-mail disparado) ou e uma linha parcial (10 likert respondidos, aberta
-- talvez ainda nao) gravada para nao perder o questionario em caso de
-- abandono antes do contato. Ver /api/partial e /api/submit.
alter table responses add column if not exists completed boolean not null default false;

comment on column responses.completed is
  'true somente apos a etapa de contato (whatsapp/email/LGPD) ser concluida '
  '- so entao existe lead e o e-mail e disparado. Linhas com completed=false '
  'sao parciais: 10 likert respondidos (aberta pode ou nao ter sido '
  'preenchida ainda), gravadas em /api/partial para nao perder o '
  'questionario em caso de abandono.';

-- Indice parcial: consultas do admin/resend filtram "pendentes de fato"
-- (completed=true e email_sent=false) - poucas linhas na maioria das
-- sessoes, mas o indice parcial mantem a consulta de "quem falta concluir"
-- barata mesmo em sessoes grandes.
create index if not exists responses_completed_idx on responses (completed) where not completed;

-- export_full passa a LEFT JOIN em leads (linha parcial ainda nao tem
-- lead) e expoe completed, pra CSV/admin distinguirem lead x anonimo.
-- drop+create em vez de create or replace: a nova coluna (completed) vai
-- no meio da lista, e create or replace nao reordena colunas de uma view
-- existente (e o que de fato rodou em producao).
drop view if exists export_full;
create view export_full as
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
