import type { Metadata } from 'next'
import { MetaPixel } from '@/components/aeo/MetaPixel'
import { UtmCapture } from '@/components/aeo/UtmCapture'
import { PremiumForm } from '@/components/aeo/PremiumForm'
import { getBrand } from '@/lib/aeo/brand'
import { formatBRL, premiumEnabled, premiumPriceCents } from '@/lib/aeo/premium/config'
import { GUARANTEE } from '@/lib/aeo/lp/vejaia'

export const metadata: Metadata = {
  title: `Relatório Premium AEO e GEO · ${getBrand().name}`,
  description: 'Veja quem as IAs recomendam quando seu cliente pergunta, comparado a até 3 concorrentes.',
  robots: { index: false, follow: false },
}

const ITEMS = [
  'Perguntas reais de comprador, geradas a partir da proposta de valor do seu site',
  'Consulta direta ao ChatGPT, Perplexity, Claude e Gemini (os motores habilitados são declarados no relatório)',
  'Placar de presença e share of voice: você contra até 3 concorrentes',
  'Pergunta por pergunta: onde o concorrente aparece e você não',
  'Comparativo técnico dos 4 sites e plano de ação em duas trilhas: conteúdo e técnica',
]

export default async function PremiumPage({ searchParams }: { searchParams: Promise<{ cancelado?: string }> }) {
  const sp = await searchParams
  const price = formatBRL(premiumPriceCents())
  if (!premiumEnabled()) {
    return (
      <div className="container-form flex min-h-[100dvh] flex-col justify-center py-8 text-center">
        <h1 className="mb-2 text-2xl font-bold text-paper">Relatório Premium em breve</h1>
        <p className="mb-4 text-sm text-mute">Estamos finalizando o relatório que mede o que as IAs realmente respondem sobre sua empresa.</p>
        <a className="btn-secondary" href="/aeo-geo">Voltar para a avaliação gratuita</a>
      </div>
    )
  }
  return (
    <div className="container-form flex min-h-[100dvh] flex-col py-8">
      <MetaPixel />
      <UtmCapture />
      <p className="mb-1 text-xs font-semibold uppercase tracking-widest text-brand-vivid">{`${getBrand().name} · Premium`}</p>
      <h1 className="mb-2 text-xl font-bold text-paper">Quem as IAs recomendam no seu lugar?</h1>
      <p className="mb-4 text-sm text-mute">
        A avaliação gratuita mede a prontidão técnica do seu site. O relatório Premium mede o resultado real: o que as IAs respondem quando
        o seu cliente pergunta, e quem aparece nessas respostas.
      </p>
      <ul className="mb-6 flex flex-col gap-2 text-sm text-paper/90">
        {ITEMS.map((t) => (
          <li key={t} className="flex gap-2"><span className="text-brand-vivid">✓</span><span>{t}</span></li>
        ))}
      </ul>
      <p className="mb-1 text-lg font-bold text-paper">{price}</p>
      <p className="mb-1 text-xs text-mute">{`Tem um código ${getBrand().promoOwner}? Use no campo`} &quot;Código promocional&quot; do formulário.</p>
      {getBrand().id === 'vejaia' && (
        <p className="mb-3 rounded-lg border border-brand-vivid/40 bg-brand/10 p-3 text-sm font-semibold text-paper-pure">{GUARANTEE}</p>
      )}
      <p className="mb-6 text-xs text-mute">Pagamento único e seguro (Stripe). Relatório gerado automaticamente e enviado ao seu e-mail em alguns minutos.</p>
      {sp.cancelado && <p className="mb-4 text-sm text-brand-vivid">Pagamento não concluído. Você pode preencher e tentar de novo.</p>}
      <PremiumForm price={price} />
      <p className="mt-6 text-center text-xs text-mute"><a className="underline" href="/aeo-geo">Voltar para a avaliação gratuita</a></p>
    </div>
  )
}
