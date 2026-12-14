import { getBrand } from '@/lib/aeo/brand'

/** Logo da marca no topo das paginas de aquisicao. So a Veja-IA tem logo; no Sales Club nao renderiza nada. */
export function BrandMark() {
  const b = getBrand()
  if (!b.assets) return null
  return (
    <div className="mx-auto w-full max-w-3xl px-5 pt-8">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={b.assets.logoReverse} alt={b.name} width={139} height={40} className="h-10 w-auto" />
    </div>
  )
}
