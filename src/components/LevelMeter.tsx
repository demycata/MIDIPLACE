import { useEffect, useRef } from 'react'

interface LevelMeterProps {
  dbFS: number
  label?: string
  vertical?: boolean
}

/**
 * Meter de niveles — mapea -60..+6 dBFS → barra con zonas verde/amarillo/rojo.
 */
export function LevelMeter({ dbFS, label, vertical }: LevelMeterProps) {
  const pct = Math.max(0, Math.min(1, (dbFS + 60) / 66))
  const color =
    dbFS > -3 ? 'bg-danger'
    : dbFS > -12 ? 'bg-gold'
    : 'bg-accent'

  if (vertical) {
    return (
      <div className="flex flex-col items-center gap-1">
        {label && <div className="text-[10px] uppercase tracking-wider text-neutral-500">{label}</div>}
        <div className="w-2 h-24 bg-surface-3 rounded relative overflow-hidden border border-border">
          <div className={`absolute left-0 right-0 bottom-0 ${color} transition-[height] duration-75`}
               style={{ height: `${pct * 100}%` }} />
        </div>
        <div className="text-[10px] tabular-nums text-neutral-500">{dbFS.toFixed(0)} dB</div>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-1">
      {label && <div className="text-[10px] uppercase tracking-wider text-neutral-500">{label}</div>}
      <div className="h-1.5 bg-surface-3 rounded relative overflow-hidden border border-border">
        <div className={`absolute inset-y-0 left-0 ${color} transition-[width] duration-75`}
             style={{ width: `${pct * 100}%` }} />
      </div>
    </div>
  )
}

/** Waveform "oscilloscope-style" del analyser */
export function Waveform({ analyser }: { analyser: AnalyserNode | null }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    if (!analyser) return
    const canvas = ref.current!
    const ctx = canvas.getContext('2d')!
    const data = new Float32Array(analyser.fftSize)
    let raf = 0
    const draw = () => {
      raf = requestAnimationFrame(draw)
      const w = canvas.width, h = canvas.height
      analyser.getFloatTimeDomainData(data)
      ctx.fillStyle = 'rgba(10,11,10,0.4)'
      ctx.fillRect(0, 0, w, h)
      ctx.strokeStyle = '#d7ae45'
      ctx.lineWidth = 1.2
      ctx.shadowColor = 'rgba(215,174,69,0.5)'
      ctx.shadowBlur = 6
      ctx.beginPath()
      const step = w / data.length
      for (let i = 0; i < data.length; i++) {
        const y = (1 - (data[i] + 1) / 2) * h
        if (i === 0) ctx.moveTo(0, y); else ctx.lineTo(i * step, y)
      }
      ctx.stroke()
      ctx.shadowBlur = 0
      // Grid line center
      ctx.strokeStyle = 'rgba(255,255,255,0.04)'
      ctx.lineWidth = 1
      ctx.beginPath(); ctx.moveTo(0, h/2); ctx.lineTo(w, h/2); ctx.stroke()
    }
    draw()
    return () => cancelAnimationFrame(raf)
  }, [analyser])
  return <canvas ref={ref} width={900} height={180} className="w-full h-24 rounded-lg bg-surface-2/40" />
}
