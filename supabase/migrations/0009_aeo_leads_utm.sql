-- Migracao 0009: atribuicao por canal (UTM) nos leads do diagnostico gratuito /aeo-geo. Aditiva e idempotente.
-- Rodar a mao no SQL Editor do Supabase (projeto jeezihxvhvlkpkovpptz). Sem ela o app segue funcionando
-- (grava o lead sem a coluna e a origem por canal continua indo ao site oficial).
-- Formato: {"utm_source":"linkedin","utm_medium":"social","utm_campaign":"aeo-geo"}

alter table aeo_leads add column if not exists utm jsonb;

create index if not exists aeo_leads_utm_source_idx on aeo_leads ((utm->>'utm_source'));
