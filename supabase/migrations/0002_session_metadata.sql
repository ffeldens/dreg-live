-- Migracao 0002: metadados de sessao para comparativo entre sessoes e
-- benchmark acumulado (ver /comparar e /benchmark).
--
-- Aditiva e idempotente - roda sem quebrar dados existentes em producao
-- (colunas novas com default, nada e removido/renomeado). Aplicar via SQL
-- Editor do Supabase ou conexao direta (pooler), na ordem: esta migration
-- primeiro, o resto do app depois.

alter table sessions add column if not exists audience_type text;   -- ex.: 'lojistas', 'c-level', 'socios', 'franqueados'
alter table sessions add column if not exists city text;            -- ex.: 'Teresina'
alter table sessions add column if not exists event_date date;
alter table sessions add column if not exists client_name text;     -- ex.: 'Grupo Sa Cavalcante'
alter table sessions add column if not exists in_benchmark boolean not null default true;

-- in_benchmark existe pra excluir sessoes de teste do acumulado (o
-- /admin expoe um toggle - default true pra sessao nova real entrar
-- automaticamente). Sessoes de teste (slug 'teste-%') devem ser marcadas
-- com in_benchmark = false ou simplesmente limpas via "Limpar sessoes de
-- teste", que ja existe no admin.

-- Nenhuma mudanca de RLS necessaria: a policy `sessions_select_anon` ja
-- libera select de todas as colunas de `sessions` pra `anon` (nenhum
-- metadado aqui e dado pessoal), o que e exatamente o que /comparar
-- (publica) precisa.

create index if not exists sessions_in_benchmark_idx on sessions (in_benchmark) where in_benchmark;
create index if not exists sessions_audience_type_idx on sessions (audience_type);
create index if not exists sessions_city_idx on sessions (city);
create index if not exists sessions_event_date_idx on sessions (event_date);
