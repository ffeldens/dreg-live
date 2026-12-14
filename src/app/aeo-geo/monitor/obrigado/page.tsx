import type { Metadata } from 'next'

import { getBrand } from '@/lib/aeo/brand'
import { MetaPixel } from '@/components/aeo/MetaPixel'

export const metadata: Metadata = { title: `Assinatura recebida · ${getBrand().name}`, robots: { index: false, follow: false } }

export default function MonitorObrigadoPage() {
  return (
    <div className="container-form flex min-h-[100dvh] flex-col justify-center py-8 text-center">
      <MetaPixel />
      <h1 className="mb-2 text-2xl font-bold text-paper">Assinatura recebida</h1>
      <p className="mb-2 text-sm text-mute">
        Estamos consultando as IAs e analisando os sites. A primeira medição chega no e-mail que você informou em até 30 minutos, e as
        próximas, todo mês.
      </p>
      <p className="text-sm text-mute">
        Cada e-mail traz o link da sua página de evolução e o link para gerenciar ou cancelar a assinatura. Confira também a caixa de spam.
      </p>
    </div>
  )
}
