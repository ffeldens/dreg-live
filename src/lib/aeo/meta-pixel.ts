import { getBrand } from './brand'

// Meta Pixel do Sales Club (o mesmo do site oficial, novosite). Mesmo fallback do novosite.
// Carregado so nas paginas de aquisicao do funil AEO/GEO (nunca em relatorio/portal/admin).
// Veja-IA: sem fallback (pixel proprio so por NEXT_PUBLIC_META_PIXEL_ID); vazio = MetaPixel nao renderiza.
export const META_PIXEL_ID = (process.env.NEXT_PUBLIC_META_PIXEL_ID ?? '').trim() || getBrand().pixelFallbackId

type Fbq = (...args: unknown[]) => void

/** Dispara evento padrao do Meta Pixel; no-op se o pixel nao carregou (SSR, bloqueador de anuncios). */
export function trackMeta(event: 'Lead' | 'InitiateCheckout', params?: Record<string, unknown>): void {
  if (typeof window === 'undefined') return
  const fbq = (window as unknown as { fbq?: Fbq }).fbq
  if (typeof fbq !== 'function') return
  try {
    if (params) fbq('track', event, params)
    else fbq('track', event)
  } catch {
    // analytics nunca pode quebrar o formulario
  }
}

/** Snippet oficial do pixel (base + PageView). O id vem de constante interna, so digitos. */
export function pixelSnippet(id: string): string {
  return `!function(f,b,e,v,n,t,s)
{if(f.fbq)return;n=f.fbq=function(){n.callMethod?
n.callMethod.apply(n,arguments):n.queue.push(arguments)};
if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
n.queue=[];t=b.createElement(e);t.async=!0;
t.src=v;s=b.getElementsByTagName(e)[0];
s.parentNode.insertBefore(t,s)}(window, document,'script',
'https://connect.facebook.net/en_US/fbevents.js');
fbq('init', '${id}');
fbq('track', 'PageView');`
}
