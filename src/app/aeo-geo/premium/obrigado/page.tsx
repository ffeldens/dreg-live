import type { Metadata } from 'next'

export const metadata: Metadata = { title: 'Pedido recebido · Sales Club', robots: { index: false, follow: false } }

export default function ObrigadoPage() {
  return (
    <div className="container-form flex min-h-[100dvh] flex-col justify-center py-8 text-center">
      <h1 className="mb-2 text-2xl font-bold text-paper">Pagamento recebido</h1>
      <p className="mb-2 text-sm text-mute">
        Estamos consultando as IAs e analisando os sites. O relatório chega no e-mail que você informou em até 15 minutos.
      </p>
      <p className="text-sm text-mute">Confira também a caixa de spam. Se o pagamento for por Pix ou boleto, a geração começa assim que ele for confirmado.</p>
    </div>
  )
}
