-- Migracao 0010: marca (white-label) nas tabelas do funil AEO/GEO. Aditiva e idempotente. F5 do plano da Veja-IA.
-- Rodar a mao no SQL Editor do Supabase (projeto jeezihxvhvlkpkovpptz), ANTES de tirar AEO_CRON_DISABLED do projeto veja-ia.
-- Sem ela o app segue funcionando como hoje (o codigo detecta a coluna ausente e cai no comportamento antigo).
-- Valores: 'salesclub' (padrao: todo registro antigo e todo registro do diagnostico.mudacao.com.br) ou 'vejaia'.

alter table aeo_leads add column if not exists brand text not null default 'salesclub';
alter table aeo_premium_jobs add column if not exists brand text not null default 'salesclub';
alter table aeo_monitor_subscriptions add column if not exists brand text not null default 'salesclub';

-- Fila: cada deployment so busca jobs da propria marca.
create index if not exists aeo_premium_jobs_brand_status_idx on aeo_premium_jobs (brand, status, created_at);
-- Cron mensal do Monitor: assinaturas vencidas da propria marca.
create index if not exists aeo_monitor_subscriptions_brand_due_idx on aeo_monitor_subscriptions (brand, status, next_run_at);
create index if not exists aeo_leads_brand_created_idx on aeo_leads (brand, created_at);

-- Faz o PostgREST (API do Supabase) enxergar as colunas novas na hora.
notify pgrst, 'reload schema';
