import { useState } from 'react'
import { Power, Piano, Guitar, Music, Plus, ChevronDown, AudioLines, CheckCircle2 } from 'lucide-react'
import clsx from 'clsx'
import { useStore } from '../state/store'
import { getAllBuiltin } from '../plugins/registry'
import { EffectChainItem } from '../components/EffectChainItem'
import { LevelMeter, Waveform } from '../components/LevelMeter'
import { NavLink } from 'react-router-dom'

export function Dashboard() {
  const audioStarted = useStore(s => s.audioStarted)
  const startAudio = useStore(s => s.startAudio)
  const stopAudio = useStore(s => s.stopAudio)
  const instrument = useStore(s => s.instrument)
  const detected = useStore(s => s.detectedInstrument)
  const setInstrument = useStore(s => s.setInstrument)
  const chain = useStore(s => s.chain)
  const midiDevices = useStore(s => s.midiDevices)
  const engine = useStore(s => s.engine)
  const levels = useStore(s => s.levels)
  const installedIds = useStore(s => s.installedIds)
  const sampleRate = useStore(s => s.sampleRate)
  const latencyMs = useStore(s => s.latencyMs)
  const addPluginById = useStore(s => s.addPluginById)

  const [dragIdx, setDragIdx] = useState<number | null>(null)
  const [pluginPickerOpen, setPluginPickerOpen] = useState(false)

  const onDrop = (toIdx: number) => {
    if (dragIdx === null || !engine) return
    const fromInst = engine.getChain()[dragIdx]
    if (fromInst) engine.movePlugin(fromInst.instanceId, toIdx)
    setDragIdx(null)
  }

  const installed = getAllBuiltin().filter(m => installedIds.includes(m.manifest.id))
  const availableForChain = installedIds.length === 0 ? getAllBuiltin() : installed

  const activeInstrument = instrument === 'auto' ? detected : instrument

  return (
    <div className="p-6 max-w-[1400px] mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-semibold">Dashboard</h1>
          <p className="text-sm text-neutral-500">Controla tu cadena de efectos y monitorea el audio</p>
        </div>
        <div className="flex items-center gap-3">
          <div className={clsx(
            'flex items-center gap-2 px-3 py-1.5 text-xs rounded-lg border',
            audioStarted ? 'border-accent/40 text-accent bg-accent/10' : 'border-border text-neutral-400 bg-surface-2'
          )}>
            <span className={clsx('w-1.5 h-1.5 rounded-full', audioStarted ? 'bg-accent animate-pulse-soft' : 'bg-neutral-500')} />
            Audio {audioStarted ? 'Activo' : 'Inactivo'}
          </div>
          <button
            onClick={audioStarted ? stopAudio : startAudio}
            className={audioStarted ? 'btn' : 'btn-solid'}
          >
            <Power size={14} />
            {audioStarted ? 'Detener' : 'Iniciar Audio'}
          </button>
        </div>
      </div>

      {/* Instrument selector */}
      <div className="card p-4 mb-5">
        <div className="flex items-center gap-4 flex-wrap">
          <span className="text-xs text-neutral-500 uppercase tracking-wider">Instrumento</span>
          <div className="flex gap-2">
            {([
              { k: 'piano' as const, Ic: Piano, l: 'Piano' },
              { k: 'guitar' as const, Ic: Guitar, l: 'Guitarra' },
              { k: 'bass' as const, Ic: Music, l: 'Bajo' },
            ]).map(({ k, Ic, l }) => (
              <button
                key={k}
                onClick={() => setInstrument(k)}
                className={clsx(
                  'inline-flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg border transition-colors',
                  activeInstrument === k
                    ? 'border-accent/40 text-accent bg-accent/10'
                    : 'border-border text-neutral-400 bg-surface-2 hover:border-border-strong'
                )}
              >
                <Ic size={13} />
                {l}
              </button>
            ))}
          </div>
          <div className="ml-auto">
            <span className="chip-accent">
              <CheckCircle2 size={11} />
              {instrument === 'auto' ? 'Detectado automáticamente' : 'Manual'}
            </span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Columna izquierda — 2 columnas */}
        <div className="lg:col-span-2 space-y-5">
          {/* Monitor */}
          <div className="card p-5">
            <div className="flex items-center justify-between mb-4">
              <div className="section-title">
                <AudioLines size={14} className="text-accent" />
                Monitor de Audio
              </div>
              <div className="flex items-center gap-4">
                <div className="flex items-center gap-2 text-[11px] text-neutral-500">
                  <span>INPUT</span>
                  <span className="tabular-nums text-neutral-300 w-8 text-right">
                    {Math.round((levels.input + 60) / 66 * 100)}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-[11px] text-neutral-500">
                  <span>MASTER</span>
                  <span className="tabular-nums text-neutral-300 w-8 text-right">
                    {Math.round((levels.output + 60) / 66 * 100)}
                  </span>
                </div>
              </div>
            </div>
            <Waveform analyser={engine?.outputAnalyser ?? null} />
            <div className="mt-3 flex gap-3">
              <div className="flex-1"><LevelMeter dbFS={levels.input} label="Input" /></div>
              <div className="flex-1"><LevelMeter dbFS={levels.output} label="Output" /></div>
            </div>
          </div>

          {/* Cadena de efectos */}
          <div className="card p-5">
            <div className="flex items-center justify-between mb-4">
              <div className="section-title">Cadena de Efectos</div>
              <div className="relative">
                <button onClick={() => setPluginPickerOpen(o => !o)} className="btn">
                  <Plus size={13} /> Agregar plugin <ChevronDown size={13} />
                </button>
                {pluginPickerOpen && (
                  <div className="absolute right-0 top-full mt-1 w-64 card p-1.5 z-10">
                    {availableForChain.length === 0 && (
                      <div className="px-3 py-2 text-xs text-neutral-500">
                        Instala plugins desde el Marketplace
                      </div>
                    )}
                    {availableForChain.map(p => (
                      <button
                        key={p.manifest.id}
                        onClick={async () => { await addPluginById(p.manifest.id); setPluginPickerOpen(false) }}
                        className="w-full text-left px-3 py-2 text-sm rounded-md hover:bg-surface-2 flex items-center justify-between"
                      >
                        <span>{p.manifest.name}</span>
                        <span className="text-[10px] text-neutral-500">{p.manifest.category}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {chain.length === 0 ? (
              <div className="border border-dashed border-border rounded-xl py-10 text-center text-sm text-neutral-500">
                Arrastrá o agregá un plugin para empezar tu cadena
              </div>
            ) : (
              <div className="space-y-2">
                {chain.map((p, i) => (
                  <EffectChainItem
                    key={p.instanceId}
                    plugin={p}
                    index={i}
                    onDragStart={setDragIdx}
                    onDropOn={onDrop}
                  />
                ))}
                <div className="text-[11px] text-neutral-600 pt-1 text-center">
                  Cadena de efectos · {chain.filter(c => !c.bypassed).length} activos
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Columna derecha */}
        <div className="space-y-5">
          {/* MIDI */}
          <div className="card p-5">
            <div className="flex items-center justify-between mb-3">
              <div className="section-title">Dispositivos MIDI</div>
              <span className="text-[11px] text-neutral-500">{midiDevices.length} conectado{midiDevices.length !== 1 ? 's' : ''}</span>
            </div>
            {midiDevices.length === 0 ? (
              <div className="py-8 text-center">
                <div className="w-10 h-10 rounded-lg bg-surface-2 border border-border mx-auto mb-2 flex items-center justify-center">
                  <Music size={16} className="text-neutral-500" />
                </div>
                <div className="text-xs text-neutral-500">Conecta un dispositivo MIDI</div>
              </div>
            ) : (
              <div className="space-y-2">
                {midiDevices.map(d => (
                  <div key={d.id} className="flex items-center justify-between p-2.5 rounded-lg bg-surface-2 border border-border">
                    <div className="min-w-0">
                      <div className="text-sm truncate">{d.name}</div>
                      <div className="text-[10px] text-neutral-500">{d.manufacturer || d.kind}</div>
                    </div>
                    <span className="w-1.5 h-1.5 rounded-full bg-accent animate-pulse-soft" />
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Estado del sistema */}
          <div className="card p-5">
            <div className="section-title mb-3">Estado del Sistema</div>
            <dl className="space-y-3 text-sm">
              <Row label="Plugins instalados" value={String(installedIds.length)} />
              <Row label="Efectos activos" value={String(chain.filter(c => !c.bypassed).length)} />
              <Row label="Sample Rate" value={`${(sampleRate / 1000).toFixed(0)} kHz`} />
              <Row label="Latencia" value={`~${latencyMs.toFixed(1)} ms`} accent />
            </dl>
          </div>

          <NavLink to="/marketplace" className="btn justify-center w-full">
            <Plus size={14} /> Explorar Marketplace
          </NavLink>
        </div>
      </div>
    </div>
  )
}

const Row = ({ label, value, accent }: { label: string; value: string; accent?: boolean }) => (
  <div className="flex items-center justify-between">
    <dt className="text-neutral-500 text-xs">{label}</dt>
    <dd className={clsx('tabular-nums text-sm', accent ? 'text-accent font-medium' : 'text-neutral-100')}>{value}</dd>
  </div>
)
