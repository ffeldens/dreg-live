import Link from 'next/link'
import { FULL_DIAGNOSIS_URL } from '@/lib/diagnosis-copy'

export function ClosedNotice({ title }: { title?: string }) {
  return (
    <div className="container-form flex min-h-[100dvh] flex-col items-center justify-center gap-4 py-8 text-center">
      <h1 className="text-xl font-bold text-paper">Esta sessão foi encerrada</h1>
      <p className="text-sm text-mute">
        {title
          ? `O diagnóstico ao vivo "${title}" não está mais recebendo respostas.`
          : 'Este diagnóstico ao vivo não está mais recebendo respostas.'}
      </p>
      <Link href={FULL_DIAGNOSIS_URL} className="btn-primary" target="_blank">
        Fazer o diagnóstico completo
      </Link>
    </div>
  )
}
