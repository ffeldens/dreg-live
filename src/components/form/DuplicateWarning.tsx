export function DuplicateWarning({
  onContinue,
  onDismiss,
}: {
  onContinue: () => void
  onDismiss: () => void
}) {
  return (
    <div className="container-form flex min-h-[100dvh] flex-col items-center justify-center gap-4 py-8 text-center">
      <h1 className="text-xl font-bold text-paper">Você já respondeu</h1>
      <p className="text-sm text-mute">
        Detectamos neste celular que você já enviou uma resposta para esta sessão. Quer responder
        de novo mesmo assim?
      </p>
      <div className="flex w-full flex-col gap-3">
        <button type="button" className="btn-primary w-full" onClick={onContinue}>
          Responder de novo
        </button>
        <button type="button" className="btn-secondary w-full" onClick={onDismiss}>
          Não, já respondi
        </button>
      </div>
    </div>
  )
}
