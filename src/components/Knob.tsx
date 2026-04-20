import { useRef, useState } from 'react'
import clsx from 'clsx'

interface KnobProps {
  value: number
  min: number
  max: number
  default?: number
  label?: string
  unit?: string
  onChange: (v: number) => void
  size?: number
}

/** Knob digital — drag vertical para modificar valor */
export function Knob({ value, min, max, label, unit, onChange, size = 56, default: def }: KnobProps) {
  const [dragging, setDragging] = useState(false)
  const startRef = useRef({ y: 0, v: value })

  const pct = (value - min) / (max - min)
  const angle = -135 + pct * 270 // -135° → +135°
  const fmt = (v: number) => {
    if (unit === 'db') return `${v.toFixed(1)} dB`
    if (unit === 'hz') return v >= 1000 ? `${(v / 1000).toFixed(1)} kHz` : `${v.toFixed(0)} Hz`
    if (unit === 'ms') return `${v.toFixed(0)} ms`
    if (unit === '%') return `${Math.round(pct * 100)}`
    if (unit === 'ratio') return v.toFixed(1)
    return v.toFixed(2)
  }

  const onPointerDown = (e: React.PointerEvent) => {
    (e.target as HTMLElement).setPointerCapture(e.pointerId)
    startRef.current = { y: e.clientY, v: value }
    setDragging(true)
  }
  const onPointerMove = (e: React.PointerEvent) => {
    if (!dragging) return
    const dy = startRef.current.y - e.clientY
    const range = max - min
    const delta = (dy / 200) * range * (e.shiftKey ? 0.2 : 1)
    const next = Math.max(min, Math.min(max, startRef.current.v + delta))
    onChange(next)
  }
  const onPointerUp = () => setDragging(false)
  const onDoubleClick = () => { if (def !== undefined) onChange(def) }

  return (
    <div className="flex flex-col items-center gap-1 select-none">
      <div
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onDoubleClick={onDoubleClick}
        className={clsx(
          'relative rounded-full cursor-ns-resize',
          'bg-gradient-to-br from-surface-3 to-surface border border-border',
          dragging && 'ring-1 ring-accent'
        )}
        style={{ width: size, height: size }}
        title={label ? `${label} — doble click: reset` : 'doble click: reset'}
      >
        <svg width={size} height={size} className="absolute inset-0">
          <circle cx={size/2} cy={size/2} r={size/2 - 3} fill="none"
                  stroke="#2a2f2a" strokeWidth="3" />
          <circle cx={size/2} cy={size/2} r={size/2 - 3} fill="none"
                  stroke="#22c55e" strokeWidth="3" strokeLinecap="round"
                  strokeDasharray={`${pct * Math.PI * 2 * (size/2 - 3) * 0.75} 9999`}
                  transform={`rotate(-225 ${size/2} ${size/2})`} />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center"
             style={{ transform: `rotate(${angle}deg)` }}>
          <div className="w-0.5 h-1/3 bg-accent rounded-full mb-auto mt-1" />
        </div>
      </div>
      {label && <div className="text-[10px] uppercase tracking-wider text-neutral-500 font-medium">{label}</div>}
      <div className="text-xs tabular-nums text-neutral-300">{fmt(value)}</div>
    </div>
  )
}
