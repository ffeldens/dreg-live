/** Selo "uma solucao MudAcao + Sales Club" da Veja-IA: simbolo + nome da MudAcao e logo do Sales Club, em branco sobre a noite. */
export function Partners({ className = '', label = true }: { className?: string; label?: boolean }) {
  return (
    <div className={`flex flex-wrap items-center gap-x-4 gap-y-2 ${className}`}>
      {label && <span className="text-sm text-mute">Uma solução</span>}
      <span className="inline-flex items-center gap-2">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/vejaia/parceiros/mudacao-simbolo-branco.png" alt="" width={24} height={24} className="h-6 w-6" />
        <span className="vj-display text-lg leading-none text-paper-pure">MudAção</span>
      </span>
      <span aria-hidden="true" className="text-mute">+</span>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brand/vejaia/parceiros/salesclub-logo.svg" alt="Sales Club" width={97} height={22} className="h-[22px] w-auto" />
    </div>
  )
}
