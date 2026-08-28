import { QRCodeSVG } from 'qrcode.react'

export function QRBlock({ url, size = 120 }: { url: string; size?: number }) {
  const display = url.replace(/^https?:\/\//, '')
  return (
    <div className="flex flex-col items-center gap-2">
      <div className="rounded-xl bg-paper-pure p-2.5">
        <QRCodeSVG value={url} size={size} bgColor="#FFFFFF" fgColor="#0C0C0C" />
      </div>
      <p className="text-center text-sm font-medium text-paper/80">{display}</p>
    </div>
  )
}
