/**
 * Dados institucionais do Sales Club usados no cabecalho e no rodape do relatorio.
 * Fonte: novosite/src/lib/site.ts (siteConfig) e politica de privacidade do site
 * oficial. WhatsApp fica de fora de proposito: esta desabilitado no site
 * (siteConfig.whatsapp.enabled = false desde 2026-08-21). Telefone nao existe no site.
 */
export const SALES_CLUB = {
  name: 'Sales Club',
  tagline: 'O maior ecossistema de vendas do Brasil',
  siteUrl: 'https://salesclub.com.br',
  siteLabel: 'salesclub.com.br',
  email: 'contato@salesclub.com.br',
  cnpj: '42.839.048/0001-38',
  address: 'Sales Village — R. Verbo Divino, 2001, 17º andar, Torre A, Chácara Santo Antônio, São Paulo/SP, CEP 04719-002',
  instagram: 'https://instagram.com/salesclub_oficial',
  linkedin: 'https://linkedin.com/company/salesclub-oficial',
  youtube: 'https://www.youtube.com/@salesclub_oficial',
  diagnosticUrl: 'https://salesclub.com.br/servicos/diagnostico-comercial',
} as const
