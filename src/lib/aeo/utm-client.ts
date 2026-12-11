import { sanitizeUtm, type Utm } from './utm'

const KEY = 'aeo_utm'

/** Le utm_* da URL e persiste em sessionStorage (so sobrescreve se a URL trouxer utm_source). */
export function captureUtm(): void {
  try {
    const p = new URLSearchParams(window.location.search)
    const utm = sanitizeUtm({ utm_source: p.get('utm_source'), utm_medium: p.get('utm_medium'), utm_campaign: p.get('utm_campaign') })
    if (utm.utm_source) window.sessionStorage.setItem(KEY, JSON.stringify(utm))
  } catch {
    /* storage bloqueado: segue sem atribuicao */
  }
}

/** UTM da sessao (vazio se nao houver). */
export function readUtm(): Utm {
  try {
    const raw = window.sessionStorage.getItem(KEY)
    return raw ? sanitizeUtm(JSON.parse(raw)) : {}
  } catch {
    return {}
  }
}
