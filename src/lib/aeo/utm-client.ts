import { sanitizeReferrer, sanitizeUtm, type Utm } from './utm'

const KEY = 'aeo_utm'
const REF_KEY = 'aeo_ref'

/** Le utm_* da URL e persiste em sessionStorage (so sobrescreve se a URL trouxer utm_source). */
export function captureUtm(): void {
  try {
    const p = new URLSearchParams(window.location.search)
    const utm = sanitizeUtm({ utm_source: p.get('utm_source'), utm_medium: p.get('utm_medium'), utm_campaign: p.get('utm_campaign') })
    if (utm.utm_source) window.sessionStorage.setItem(KEY, JSON.stringify(utm))
    // Referrer externo da 1a pagina da sessao (navegacao interna nao sobrescreve); so hostname.
    if (!window.sessionStorage.getItem(REF_KEY)) {
      const ref = sanitizeReferrer(document.referrer)
      if (ref && ref !== sanitizeReferrer(window.location.hostname)) window.sessionStorage.setItem(REF_KEY, ref)
    }
  } catch {
    /* storage bloqueado: segue sem atribuicao */
  }
}

/** UTM da sessao + referrer externo (vazio se nao houver). */
export function readUtm(): Utm {
  try {
    const raw = window.sessionStorage.getItem(KEY)
    const utm = raw ? sanitizeUtm(JSON.parse(raw)) : {}
    const ref = sanitizeReferrer(window.sessionStorage.getItem(REF_KEY))
    return ref ? { ...utm, referrer: ref } : utm
  } catch {
    return {}
  }
}
