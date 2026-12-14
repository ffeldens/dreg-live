import { META_PIXEL_ID, pixelSnippet } from '@/lib/aeo/meta-pixel'

/** Meta Pixel (PageView) para as paginas de aquisicao do funil AEO/GEO. Nao usar em /r, /m nem /admin. */
export function MetaPixel() {
  if (!/^\d{6,20}$/.test(META_PIXEL_ID)) return null
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: pixelSnippet(META_PIXEL_ID) }} />
      <noscript>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img height="1" width="1" style={{ display: 'none' }} alt="" src={`https://www.facebook.com/tr?id=${META_PIXEL_ID}&ev=PageView&noscript=1`} />
      </noscript>
    </>
  )
}
