/**
 * Modulo central de marca do funil AEO/GEO (white-label).
 *
 * BRAND=salesclub (padrao, ou env ausente/desconhecida): comportamento identico ao historico, inclusive
 * cada hexadecimal e cada texto. BRAND=vejaia: identidade da Veja-IA (kit oficial v01), faturada pela MudAcao.
 *
 * Seguro para o cliente (sem 'server-only'): o next.config repassa BRAND como NEXT_PUBLIC_BRAND no build,
 * entao componentes 'use client' leem a mesma marca que o servidor. Le a env a cada chamada (testavel).
 * Escopo: so o modulo AEO/GEO. O app DREG de palco continua Sales Club.
 */

export type BrandId = 'salesclub' | 'vejaia'

/** Cores em HTML inline (e-mail, relatorio, portal). As mesmas chaves existem como variaveis CSS em globals.css. */
export interface Palette {
  ink: string // fundo da pagina
  card: string // cartao
  line: string // linha/borda
  mute: string // texto suave
  brand: string // cor da marca: CTA, cabecalhos
  vivid: string // realce/hover da marca
  hover: string
  wine: string // fundo de destaque (tom escuro da marca)
  deep: string // fundo do bloco "proximo passo"
  paper: string // texto principal
  pure: string // branco
  cool: string
  teal: string // acerto/positivo
  soft: string // texto claro sobre a cor da marca
  warn: string // aviso
  gold: string // atencao / prioridade media
  alt: string // 4a serie dos graficos
  dim: string // texto suave em paginas de erro
  dim2: string // texto suave no portal do assinante
}

export interface Link {
  label: string
  url: string
}

export interface Brand {
  id: BrandId
  name: string
  tagline: string
  /** Site da marca (JSON-LD, relatorio, e-mail, llms.txt). */
  siteUrl: string
  siteLabel: string
  /** Dominio padrao quando NEXT_PUBLIC_SITE_URL nao esta definida. */
  defaultBase: string
  /** Contato publico (FAQ, e-mails ao cliente, relatorio). */
  email: string
  /** Controlador dos dados e emissor da fatura. */
  legalName: string
  cnpj: string
  address: string
  instagram: string
  linkedin: string
  youtube: string
  /** Pagina do diagnostico comercial (CTA de execucao do relatorio e do e-mail). */
  diagnosticUrl: string
  /** Quem aparece no CTA de execucao: "o diagnostico comercial do <upsellOwner>". */
  upsellOwner: string
  /** Titulo do app (layout raiz) quando o projeto roda esta marca. */
  appTitle: string
  /** Remetente padrao (RESEND_FROM sobrescreve). */
  from: string
  reportCc: string
  /** LGPD: quem o titular autoriza a entrar em contato. */
  controller: string
  /** "Tem um codigo <promoOwner>?" (com a preposicao: "do Sales Club", "da Veja-IA"). */
  promoOwner: string
  palette: Palette
  /** Arquivos em /public (logo para fundo escuro, logo branco monocromatico para faixa de cor, icone). */
  assets: { logoReverse: string; logoWhitePng: string; faviconSvg: string; icon180: string; icon512: string } | null
  /** Bloco discreto "solucao X + Y"; null = sem bloco. */
  partnership: string | null
  /** Meta Pixel padrao; '' = sem pixel (so NEXT_PUBLIC_META_PIXEL_ID liga). */
  pixelFallbackId: string
  leads: {
    /** Envia o lead ao endpoint do site do Sales Club (Pipedrive + planilha). */
    postToSite: boolean
    /** Prefixo da origem: "<prefixo>" e "<prefixo>-<canal>". */
    sourcePrefix: string
    /** Marca gravada no lead do Supabase (null = nao grava; comportamento historico). */
    tag: string | null
  }
  /** Rodape das paginas publicas. */
  footer: {
    lpTitle: string
    lpBlurb: string
    monitorTitle: string
    monitorBlurb: string
    tagline: string
    legalLine: string
    links: Link[]
  }
  /** Fontes extras (link de stylesheet) e familia de titulo; so a Veja-IA usa. */
  fontsHref: string | null
}

const SALES_CLUB_PALETTE: Palette = {
  ink: '#0C0C0C',
  card: '#121316',
  line: '#1F2124',
  mute: '#54595F',
  brand: '#AF0002',
  vivid: '#FA0100',
  hover: '#BF2C2D',
  wine: '#350001',
  deep: '#1a0b0b',
  paper: '#FAFAFA',
  pure: '#FFFFFF',
  cool: '#F8F9FC',
  teal: '#6AD1D2',
  soft: '#FFD0D0',
  warn: '#FFB4B4',
  gold: '#F5B642',
  alt: '#9B8CFF',
  dim: '#9aa0a6',
  dim2: '#8a9097',
}

/**
 * Kit Veja-IA v01 (tokens.css): noite #141329, violeta #6338DF, lima #CCF882, nevoa #F4F1FC, apoio #56536D.
 * As demais sao derivadas dos tokens para uso dark-first (o apoio puro tem contraste baixo sobre a noite).
 */
const VEJAIA_PALETTE: Palette = {
  ink: '#141329', // noite
  card: '#1C1A3B',
  line: '#2D2A55',
  mute: '#8F8CAB', // apoio clareado para ler sobre a noite
  brand: '#6338DF', // violeta
  vivid: '#8B6AF0',
  hover: '#7447E8',
  wine: '#2B1B6B',
  deep: '#1B1442',
  paper: '#F4F1FC', // nevoa
  pure: '#FFFFFF',
  cool: '#F8F6FE',
  teal: '#CCF882', // lima
  soft: '#E2DAFB',
  warn: '#FFB4B4',
  gold: '#F5B642',
  alt: '#FF9AC1',
  dim: '#A9A6C0',
  dim2: '#A9A6C0',
}

const SALES_CLUB: Brand = {
  id: 'salesclub',
  name: 'Sales Club',
  tagline: 'O maior ecossistema de vendas do Brasil',
  siteUrl: 'https://salesclub.com.br',
  siteLabel: 'salesclub.com.br',
  defaultBase: 'https://diagnostico.mudacao.com.br',
  email: 'contato@salesclub.com.br',
  legalName: 'Sales Club',
  cnpj: '42.839.048/0001-38',
  address: 'Sales Village, R. Verbo Divino, 2001, 17º andar, Torre A, Chácara Santo Antônio, São Paulo/SP, CEP 04719-002',
  instagram: 'https://instagram.com/salesclub_oficial',
  linkedin: 'https://linkedin.com/company/salesclub-oficial',
  youtube: 'https://www.youtube.com/@salesclub_oficial',
  diagnosticUrl: 'https://salesclub.com.br/servicos/diagnostico-comercial',
  upsellOwner: 'Sales Club',
  appTitle: 'Diagnóstico Comercial DREG · Sales Club',
  from: 'Sales Club <diagnostico@mudacao.com.br>',
  reportCc: 'felipe@feldens.com',
  controller: 'o Sales Club',
  promoOwner: 'do Sales Club',
  palette: SALES_CLUB_PALETTE,
  assets: null,
  partnership: null,
  pixelFallbackId: '3787907997992821',
  leads: { postToSite: true, sourcePrefix: 'aeo-geo', tag: null },
  footer: {
    lpTitle: 'Este diagnóstico é uma ferramenta do Sales Club.',
    lpBlurb: 'O Sales Club é uma consultoria em estruturação comercial. Ajudamos empresas a transformar a venda em processo: previsível, medido e repetível, em vez de dependente de uns poucos talentos.',
    monitorTitle: 'O Monitor AEO e GEO é uma ferramenta do Sales Club.',
    monitorBlurb: 'O Sales Club é uma consultoria em estruturação comercial. Ajudamos empresas a transformar a venda em processo: previsível, medido e repetível.',
    tagline: 'Vendas não é talento. É processo.',
    legalLine: '',
    links: [
      { label: 'Conheça o Sales Club em salesclub.com.br', url: 'https://salesclub.com.br' },
      { label: 'Política de Privacidade', url: 'https://salesclub.com.br/politica-de-privacidade' },
      { label: 'Contato', url: 'https://salesclub.com.br/contato' },
    ],
  },
  fontsHref: null,
}

// TODO-CNPJ: dados do CNPJ da MudAcao conferidos no comprovante de inscricao (Redesim) de 03/06/2025.
const VEJAIA: Brand = {
  id: 'vejaia',
  name: 'Veja-IA',
  tagline: 'Presença da sua empresa nas respostas das IAs',
  siteUrl: 'https://vejaia.com.br',
  siteLabel: 'vejaia.com.br',
  defaultBase: 'https://vejaia.com.br',
  // Provisorio ate a F3 (dominio de e-mail proprio no Resend): mesma caixa do remetente.
  email: 'diagnostico@mudacao.com.br',
  legalName: 'MUDACAO CAPACITACAO LTDA',
  cnpj: '61.088.401/0001-30',
  address: 'Rua Itapaiuna, 1800, Apto 221, Bloco K1, Jardim Morumbi, São Paulo/SP, CEP 05705-901',
  instagram: '',
  linkedin: '',
  youtube: '',
  diagnosticUrl: 'https://salesclub.com.br/servicos/diagnostico-comercial',
  upsellOwner: 'Sales Club, parceiro da Veja-IA',
  appTitle: 'Veja-IA · Sua empresa aparece nas respostas das IAs?',
  from: 'Veja-IA <diagnostico@mudacao.com.br>',
  reportCc: 'felipe@feldens.com',
  controller: 'a MudAção, controladora dos dados da Veja-IA,',
  promoOwner: 'da Veja-IA',
  palette: VEJAIA_PALETTE,
  assets: {
    logoReverse: '/brand/vejaia/logo-reverso.svg',
    logoWhitePng: '/brand/vejaia/logo-monocromatico-branco.png',
    faviconSvg: '/brand/vejaia/icone-favicon.svg',
    icon180: '/brand/vejaia/icone-180.png',
    icon512: '/brand/vejaia/icone-512.png',
  },
  partnership: 'Veja-IA é uma solução MudAção + Sales Club.',
  pixelFallbackId: '',
  leads: { postToSite: false, sourcePrefix: 'veja-ia', tag: 'vejaia' },
  footer: {
    lpTitle: 'Este diagnóstico é uma ferramenta da Veja-IA.',
    lpBlurb: 'A Veja-IA mostra se a sua empresa aparece quando um comprador pergunta a uma IA, o que as IAs dizem sobre ela e o que fazer para aparecer.',
    monitorTitle: 'O Monitor AEO e GEO é uma ferramenta da Veja-IA.',
    monitorBlurb: 'A Veja-IA mostra se a sua empresa aparece quando um comprador pergunta a uma IA, o que as IAs dizem sobre ela e o que fazer para aparecer.',
    tagline: '',
    legalLine: 'Controladora dos dados: MUDACAO CAPACITACAO LTDA, CNPJ 61.088.401/0001-30.',
    links: [
      { label: 'Artigos sobre AEO e GEO', url: 'https://vejaia.com.br/artigos' },
      { label: 'Conheça a MudAção em mudacao.com.br', url: 'https://mudacao.com.br' },
      { label: 'Conheça o Sales Club em salesclub.com.br', url: 'https://salesclub.com.br' },
      { label: 'Política de Privacidade', url: 'https://mudacao.com.br/privacidade' },
      { label: 'Contato', url: 'https://mudacao.com.br/contato' },
    ],
  },
  fontsHref: 'https://fonts.googleapis.com/css2?family=Inter:wght@400;700&family=Space+Grotesk:wght@700&display=swap',
}

const BRANDS: Record<BrandId, Brand> = { salesclub: SALES_CLUB, vejaia: VEJAIA }

/** Marca ativa. BRAND (servidor) ou NEXT_PUBLIC_BRAND (espelho no cliente); qualquer outro valor = salesclub. */
export function brandId(): BrandId {
  const v = (process.env.BRAND || process.env.NEXT_PUBLIC_BRAND || '').trim().toLowerCase()
  return v === 'vejaia' ? 'vejaia' : 'salesclub'
}

export function getBrand(id: BrandId = brandId()): Brand {
  return BRANDS[id]
}

/** Consentimento LGPD padrao dos formularios: "Autorizo <controlador> a entrar em contato comigo sobre <assunto>, conforme a LGPD." */
export function lgpdText(subject: 'este relatório' | 'este serviço', b: Brand = getBrand()): string {
  return `Autorizo ${b.controller} a entrar em contato comigo sobre ${subject}, conforme a LGPD.`
}


/** Logo branco (PNG absoluto, para e-mail e relatorio sobre a faixa de cor da marca); '' quando a marca nao tem logo. */
export function logoImgHtml(base: string, b: Brand = getBrand()): string {
  if (!b.assets) return ''
  return `<img src="${base}${b.assets.logoWhitePng}" alt="${b.name}" height="28" style="display:block;border:0;height:28px;width:auto;">`
}

const PALETTE_KEYS = Object.keys(SALES_CLUB_PALETTE) as (keyof Palette)[]

/** Paleta da marca ativa, lida a cada acesso (`pal.brand`, `${pal.ink}`): troca com BRAND sem reimportar. */
export const pal: Palette = Object.defineProperties(
  {} as Palette,
  Object.fromEntries(PALETTE_KEYS.map((k) => [k, { enumerable: true, get: () => getBrand().palette[k] }])),
)

/** Objeto de cores com nomes locais, ex.: `colorMap({ bg: 'ink', txt: 'paper' })`; cada leitura consulta a marca ativa. */
export function colorMap<T extends Record<string, keyof Palette>>(m: T): { readonly [K in keyof T]: string } {
  return Object.defineProperties(
    {},
    Object.fromEntries(Object.entries(m).map(([name, key]) => [name, { enumerable: true, get: () => getBrand().palette[key] }])),
  ) as { readonly [K in keyof T]: string }
}

/** As 4 series dos graficos (marca do cliente primeiro). */
export function chartColors(): string[] {
  const p = getBrand().palette
  return [p.vivid, p.teal, p.gold, p.alt]
}
