import type { Metadata } from 'next'
import { getBrand } from '@/lib/aeo/brand'
import { MetaPixel } from '@/components/aeo/MetaPixel'
import { OrderStatus } from '@/components/aeo/OrderStatus'

export const metadata: Metadata = { title: `Pedido recebido · ${getBrand().name}`, robots: { index: false, follow: false } }

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export default async function ObrigadoPage({ searchParams }: { searchParams: Promise<{ job?: string }> }) {
  const { job } = await searchParams
  return (
    <div className="container-form flex min-h-[100dvh] flex-col justify-center py-8 text-center">
      <MetaPixel />
      <h1 className="mb-2 text-2xl font-bold text-paper">Pagamento recebido</h1>
      {job && UUID.test(job) && <OrderStatus jobId={job} />}
      <p className="mb-2 text-sm text-mute">
        Estamos consultando as IAs e analisando os sites. O relatório chega no e-mail que você informou em até 30 minutos.
      </p>
      <p className="text-sm text-mute">Confira também a caixa de spam. Se o pagamento for por Pix ou boleto, a geração começa assim que ele for confirmado.</p>
    </div>
  )
}
