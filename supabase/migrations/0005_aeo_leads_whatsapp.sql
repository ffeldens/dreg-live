-- Migracao 0005: WhatsApp do lead da ferramenta /aeo-geo. Aditiva e idempotente.
alter table aeo_leads add column if not exists whatsapp text;
