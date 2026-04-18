import { useEffect, useRef } from 'react'
import { Save, RotateCcw, Headphones, SlidersHorizontal, Zap } from 'lucide-react'
import clsx from 'clsx'
import { useStore } from '../state/store'

const PRESETS: Record<string, number[]> = {
  Flat:      [0, 0, 0, 0, 0],
  Rock:      [4, 1, -2, 3, 4],
  Jazz:      [2, 2, 1, -1, 2],
  Metal:     [6, -2, -4, 2, 5],
  'Acústico':[3, 2, 0, 1, 3],
  'Bass Boost':[8, 4, 0, 0, 0],
}

const LABELS = ['Graves', 'Graves Med', 'Medios', 'Agudos Med', 'Agudos']

export function Settings() {
  const eqState = useStore(s => s.eqState)
  const setEqGain = useStore(s => s.setEqGain)
  const setEqQ = useStore(s => s.setEqQ)
  const resetEq = useStore(s => s.resetEq)
  const inputGain = useStore(s => s.inputGain)
  const masterGain = useStore(s => s.masterGain)
  const setInputGain = useStore(s => s.setInputGain)
  const setMasterGain = useStore(s => s.setMasterGain)
  const sampleRate = useStore(s => s.sampleRate)
  const latencyMs = useStore(s => s.latencyMs)
  const bufferSize = useStore(s => s.bufferSize)

  const canvasRef = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const cv = canvasRef.current!
    const ctx = cv.getContext('2d')!
    const w = cv.width, h = cv.height
    ctx.clearRect(0, 0, w, h)

    // Grid
    ctx.strokeStyle = 'rgba(255,255,255,0.04)'
    ctx.lineWidth = 1
    ctx.beginPath(); ctx.moveTo(0, h/2); ctx.lineTo(w, h/2); ctx.stroke()
    ctx.fillStyle = 'rgba(255,255,255,0.4)'
    ctx.font = '11px Inter, sans-serif'
    ctx.fillText('+12dB', 10, 18); ctx.fillText('-12dB', 10, h - 10)
    ctx.fillText('100', w * 0.22, h - 6)
    ctx.fillText('1k',  w * 0.5,  h - 6)
    ctx.fillText('10k', w * 0.78, h - 6)

    // Curve: sumar respuestas biquad
    const nPts = 400
    const curve = new Float32Array(nPts)
    const fmin = 20, fmax = 20000
    for (let i = 0; i < nPts; i++) {
      const t = i / (nPts - 1)
      const f = fmin * Math.pow(fmax / fmin, t)
      let db = 0
      eqState.forEach((band, idx) => {
        // Aproximación simple: campana gaussiana centrada en freq
        const bw = idx === 0 || idx === 4 ? 1.2 : 0.7 / band.q
        const dx = Math.log2(f / band.freq)
        db += band.gain * Math.exp(-(dx * dx) / (2 * bw * bw))
      })
      curve[i] = db
    }
    ctx.strokeStyle = '#22c55e'
    ctx.lineWidth = 2
    ctx.shadowColor = 'rgba(34,197,94,0.5)'; ctx.shadowBlur = 8
    ctx.beginPath()
    for (let i = 0; i < nPts; i++) {
      const x = (i / (nPts - 1)) * w
      const y = h/2 - (curve[i] / 12) * (h/2 - 20)
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y)
    }
    ctx.stroke()
    ctx.shadowBlur = 0

    // Puntos de cada banda
    eqState.forEach(band => {
      const t = Math.log(band.freq / fmin) / Math.log(fmax / fmin)
      const x = t * w
      const y = h/2 - (band.gain / 12) * (h/2 - 20)
      ctx.fillStyle = '#22c55e'
      ctx.shadowColor = 'rgba(34,197,94,0.8)'; ctx.shadowBlur = 10
      ctx.beginPath(); ctx.arc(x, y, 6, 0, Math.PI * 2); ctx.fill()
      ctx.shadowBlur = 0
      ctx.fillStyle = '#0a0b0a'
      ctx.beginPath(); ctx.arc(x, y, 2.5, 0, Math.PI * 2); ctx.fill()
    })
  }, [eqState])

  const applyPreset = (name: string) => {
    const vals = PRESETS[name]
    vals.forEach((g, i) => setEqGain(i, g))
  }

  return (
    <div className="p-6 max-w-[1400px] mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-semibold">Ajustes de Audio</h1>
          <p className="text-sm text-neutral-500">Configura el ecualizador y los parámetros de audio</p>
        </div>
        <div className="flex gap-2">
          <button onClick={resetEq} className="btn"><RotateCcw size={13} /> Resetear</button>
          <button className="btn-solid"><Save size={13} /> Guardar Cambios</button>
        </div>
      </div>

      {/* EQ */}
      <div className="card p-5 mb-5">
        <div className="flex items-center justify-between mb-4">
          <div>
            <div className="section-title">
              <SlidersHorizontal size={14} className="text-accent" />
              Ecualizador Paramétrico
            </div>
            <p className="text-xs text-neutral-500 mt-0.5">Ajusta las frecuencias para moldear tu sonido</p>
          </div>
          <div className="flex flex-wrap gap-1">
            {Object.keys(PRESETS).map(p => (
              <button key={p} onClick={() => applyPreset(p)}
                className={clsx('px-3 py-1.5 text-xs rounded-lg border',
                  'bg-surface-2 text-neutral-400 border-border hover:text-accent hover:border-accent/40')}>
                {p}
              </button>
            ))}
          </div>
        </div>

        <div className="mb-5 rounded-lg bg-surface-2/40 border border-border p-3">
          <canvas ref={canvasRef} width={1200} height={260} className="w-full h-56" />
        </div>

        <div className="grid grid-cols-5 gap-4">
          {eqState.map((band, i) => (
            <div key={i} className="flex flex-col items-center gap-2">
              <div className="text-xs text-neutral-300 font-medium">{LABELS[i]}</div>
              <div className="text-[10px] text-neutral-500 tabular-nums">
                {band.freq >= 1000 ? `${(band.freq/1000).toFixed(1)}kHz` : `${band.freq}Hz`}
              </div>
              <input
                type="range"
                min={-12} max={12} step={0.1}
                value={band.gain}
                onChange={(e) => setEqGain(i, Number(e.target.value))}
              />
              <div className="text-xs tabular-nums text-accent font-medium">
                {band.gain.toFixed(1)} dB
              </div>
              <div className="text-[10px] text-neutral-500 mt-1">Q</div>
              <input
                type="range"
                min={0.3} max={10} step={0.1}
                value={band.q}
                onChange={(e) => setEqQ(i, Number(e.target.value))}
              />
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Audio config */}
        <div className="card p-5">
          <div className="section-title mb-4">
            <Headphones size={14} className="text-accent" />
            Configuración de Audio
          </div>
          <div className="space-y-4">
            <LabeledSlider
              label="Ganancia de Entrada"
              desc="Nivel de señal de entrada"
              value={inputGain * 100}
              onChange={(v) => setInputGain(v / 100)}
              min={0} max={100}
              suffix="%"
            />
            <LabeledSlider
              label="Volumen Master"
              desc="Volumen general de salida"
              value={masterGain * 100}
              onChange={(v) => setMasterGain(v / 100)}
              min={0} max={100}
              suffix="%"
            />
            <LabeledSlider
              label="Ganancia de Salida"
              desc="Nivel de señal de salida"
              value={masterGain * 100}
              onChange={(v) => setMasterGain(v / 100)}
              min={0} max={100}
              suffix="%"
            />
          </div>
        </div>

        {/* Technical config */}
        <div className="card p-5">
          <div className="section-title mb-4">
            <Zap size={14} className="text-accent" />
            Configuración Técnica
          </div>
          <div className="space-y-3 text-sm">
            <div className="flex items-center justify-between">
              <div>
                <div>Sample Rate</div>
                <div className="text-[11px] text-neutral-500">Frecuencia de muestreo</div>
              </div>
              <select defaultValue={String(sampleRate)}
                className="bg-surface-2 border border-border rounded-md px-2 py-1 text-xs"
                disabled>
                <option>{(sampleRate/1000).toFixed(0)} kHz</option>
              </select>
            </div>
            <div className="flex items-center justify-between">
              <div>
                <div>Buffer Size</div>
                <div className="text-[11px] text-neutral-500">Tamaño del buffer de audio</div>
              </div>
              <select defaultValue={bufferSize}
                className="bg-surface-2 border border-border rounded-md px-2 py-1 text-xs">
                <option>128 samples</option>
                <option>256 samples</option>
                <option>512 samples</option>
              </select>
            </div>
            <div className="flex items-center justify-between">
              <div>
                <div>Latencia Estimada</div>
                <div className="text-[11px] text-neutral-500">Retardo de procesamiento</div>
              </div>
              <span className="text-accent tabular-nums text-sm">~{latencyMs.toFixed(1)} ms</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

const LabeledSlider = ({ label, desc, value, onChange, min, max, suffix }:
  { label: string; desc?: string; value: number; onChange: (v: number) => void; min: number; max: number; suffix?: string }) => (
  <div>
    <div className="flex items-baseline justify-between mb-1.5">
      <div>
        <div className="text-sm">{label}</div>
        {desc && <div className="text-[11px] text-neutral-500">{desc}</div>}
      </div>
      <span className="text-xs tabular-nums text-accent">{value.toFixed(0)}{suffix}</span>
    </div>
    <input type="range" min={min} max={max} step={1} value={value} onChange={(e) => onChange(Number(e.target.value))} />
  </div>
)
