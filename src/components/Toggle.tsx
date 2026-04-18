import clsx from 'clsx'

interface ToggleProps {
  on: boolean
  onChange: (v: boolean) => void
  label?: string
  size?: 'sm' | 'md'
}

export function Toggle({ on, onChange, label, size = 'md' }: ToggleProps) {
  const w = size === 'sm' ? 'w-8 h-4' : 'w-10 h-5'
  const dot = size === 'sm' ? 'w-3 h-3' : 'w-4 h-4'
  const tr = size === 'sm' ? (on ? 'translate-x-4' : 'translate-x-0.5') : (on ? 'translate-x-5' : 'translate-x-0.5')
  return (
    <button
      onClick={() => onChange(!on)}
      className={clsx('inline-flex items-center gap-2')}
    >
      <div
        className={clsx(
          w, 'relative rounded-full transition-colors',
          on ? 'bg-accent/80' : 'bg-surface-3 border border-border'
        )}
      >
        <div
          className={clsx(
            dot, 'absolute top-1/2 -translate-y-1/2 rounded-full transition-all',
            on ? 'bg-black shadow-[0_0_8px_rgba(34,197,94,0.6)]' : 'bg-neutral-500',
            tr
          )}
        />
      </div>
      {label && <span className="text-xs text-neutral-400">{label}</span>}
    </button>
  )
}
