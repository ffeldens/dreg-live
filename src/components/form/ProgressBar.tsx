export function ProgressBar({ value, label }: { value: number; label: string }) {
  return (
    <div className="mb-6">
      <div className="mb-1.5 flex items-center justify-between text-xs font-medium text-mute">
        <span>{label}</span>
        <span>{Math.round(value * 100)}%</span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-ink-line">
        <div
          className="h-full rounded-full bg-brand-vivid transition-all duration-300"
          style={{ width: `${Math.min(100, Math.max(2, value * 100))}%` }}
        />
      </div>
    </div>
  )
}
