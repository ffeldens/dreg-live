import { QRCodeSVG } from 'qrcode.react'

export function ZeroState({ url, title }: { url: string; title?: string }) {
  const display = url.replace(/^https?:\/\//, '')
  return (
    <div className="flex h-[100dvh] w-full flex-col items-center justify-center gap-8 bg-ink">
      {title && (
        <p className="text-[clamp(1.1rem,2vw,1.5rem)] font-semibold uppercase tracking-wide text-paper">
          {title}
        </p>
      )}
      <p className="text-[clamp(1.5rem,3vw,2.5rem)] font-bold uppercase tracking-wide text-brand-vivid">
        Diagnóstico Comercial DREG · Sales Club
      </p>
      <div className="rounded-2xl bg-paper-pure p-8 shadow-card">
        <QRCodeSVG value={url} size={360} bgColor="#FFFFFF" fgColor="#0C0C0C" />
      </div>
      <p className="text-[clamp(1.75rem,4vw,3rem)] font-extrabold text-paper">Aponte a câmera</p>
      <p className="text-[clamp(1.1rem,2vw,1.5rem)] font-medium text-paper/70">{display}</p>
    </div>
  )
}
