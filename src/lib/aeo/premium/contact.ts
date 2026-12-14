import { getBrand } from '../brand'

/**
 * Dados institucionais do Sales Club (alias de compatibilidade). Fonte: getBrand('salesclub') em ../brand,
 * que reproduz novosite/src/lib/site.ts (siteConfig) e a politica de privacidade do site oficial.
 * WhatsApp fica de fora de proposito: esta desabilitado no site (siteConfig.whatsapp.enabled = false desde
 * 2026-08-21). Telefone nao existe no site.
 *
 * Quem renderiza cabecalho/rodape do relatorio, e-mails e paginas NAO deve importar este objeto: use
 * getBrand() (muda com BRAND). Este alias serve a codigo que fala do Sales Club como empresa.
 */
const sc = getBrand('salesclub')
export const SALES_CLUB = {
  name: sc.name,
  tagline: sc.tagline,
  siteUrl: sc.siteUrl,
  siteLabel: sc.siteLabel,
  email: sc.email,
  cnpj: sc.cnpj,
  address: sc.address,
  instagram: sc.instagram,
  linkedin: sc.linkedin,
  youtube: sc.youtube,
  diagnosticUrl: sc.diagnosticUrl,
} as const
