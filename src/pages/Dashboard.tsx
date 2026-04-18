import { useState, type ReactNode } from 'react'
import { Power, Plus, Download, Pencil, Trash2, Mic2, Volume2, AudioLines } from 'lucide-react'
import clsx from 'clsx'
import { NavLink } from 'react-router-dom'
import { useStore } from '../state/store'
import { getAllBuiltin } from '../plugins/registry'
import { Waveform } from '../components/LevelMeter'

export function Dashboard() {
  const audioStarted = useStore(s => s.audioStarted)
  const startAudio = useStore(s => s.startAudio)
  const stopAudio = useStore(s => s.stopAudio)
  const chain = useStore(s => s.chain)
  const midiDevices = useStore(s => s.midiDevices)
  const engine = useStore(s => s.engine)
  const installedIds = useStore(s => s.installedIds)
  const sampleRate = useStore(s => s.sampleRate)
  const latencyMs = useStore(s => s.latencyMs)
  const addPluginById = useStore(s => s.addPluginById)

  const [pluginPickerOpen, setPluginPickerOpen] = useState(false)
  const installed = getAllBuiltin().filter(m => installedIds.includes(m.manifest.id))
  const availableForChain = installedIds.length === 0 ? getAllBuiltin() : installed

  return (
    <div className="p-6 max-w-[1450px] mx-auto">
      <div className="rounded-3xl border border-border bg-gradient-to-b from-surface to-black overflow-hidden">
        <div className="grid grid-cols-1 xl:grid-cols-[1.1fr_1fr]">
          <section className="p-5 border-b xl:border-b-0 xl:border-r border-border">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h1 className="text-2xl font-semibold">MIDIPLACE</h1>
                <p className="text-xs text-neutral-400 mt-0.5">Cadena y monitoreo en tiempo real</p>
              </div>
              <div className="flex items-center gap-2">
                <button onClick={() => setPluginPickerOpen(o => !o)} className="btn text-xs">
                  <Plus size={14} /> Agregar plugin
                </button>
                <button onClick={audioStarted ? stopAudio : startAudio} className={audioStarted ? 'btn' : 'btn-solid'}>
                  <Power size={14} /> {audioStarted ? 'Detener' : 'Iniciar'}
                </button>
              </div>
            </div>

            {pluginPickerOpen && (
              <div className="mb-4 card p-2">
                {availableForChain.length === 0 ? (
                  <div className="px-2 py-2 text-xs text-neutral-500">Instala plugins desde el Marketplace</div>
                ) : availableForChain.map(p => (
                  <button
                    key={p.manifest.id}
                    onClick={async () => { await addPluginById(p.manifest.id); setPluginPickerOpen(false) }}
                    className="w-full text-left px-3 py-2 text-sm rounded-xl hover:bg-surface-2 flex items-center justify-between"
                  >
                    <span>{p.manifest.name}</span>
                    <span className="text-[10px] text-neutral-500">{p.manifest.category}</span>
                  </button>
                ))}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {chain.length === 0 ? (
                <div className="col-span-full border border-dashed border-border rounded-2xl py-10 text-center text-sm text-neutral-500">
                  No hay plugins en la cadena
                </div>
              ) : chain.map((plugin, i) => (
                <article
                  key={plugin.instanceId}
                  className={clsx(
                    'rounded-2xl border bg-surface/80 p-4 flex flex-col min-h-[164px]',
                    i === 0 && 'border-accent shadow-glow-accent',
                    i !== 0 && 'border-border'
                  )}
                >
                  <h3 className="font-semibold text-xl leading-tight mb-1">{plugin.manifest.name}</h3>
                  <p className="text-xs text-neutral-400 leading-relaxed mb-4 line-clamp-3">
                    {plugin.manifest.description}
                  </p>
                  <div className="mt-auto flex items-center justify-between text-neutral-500">
                    <span className="text-[10px] px-2 py-0.5 border border-border rounded-full">en</span>
                    <div className="flex items-center gap-2">
                      <Download size={13} />
                      <Pencil size={13} />
                      <Trash2 size={13} />
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </section>

          <section className="p-5">
            <div className="space-y-3 max-h-[420px] overflow-auto pr-1">
              <Panel
                icon={<Mic2 size={14} className="text-accent" />}
                title="Dispositivos MIDI"
                meta={`${midiDevices.length} conectados`}
                active
              >
                {midiDevices.length === 0
                  ? 'Conecta un dispositivo para enviar notas al motor de audio.'
                  : midiDevices.map(d => d.name).join(' · ')}
              </Panel>
              <Panel
                icon={<AudioLines size={14} className="text-accent" />}
                title="Estado del sistema"
                meta="Audio Engine"
              >
                {audioStarted ? 'Audio activo' : 'Audio inactivo'} · {chain.filter(c => !c.bypassed).length} efectos activos.
              </Panel>
              <Panel icon={<Volume2 size={14} className="text-accent" />} title="Sample rate" meta={`${(sampleRate / 1000).toFixed(0)} kHz`}>
                Latencia estimada: ~{latencyMs.toFixed(1)} ms.
              </Panel>
            </div>
            <NavLink to="/marketplace" className="btn justify-center w-full mt-3">
              Explorar Marketplace
            </NavLink>
          </section>
        </div>

        <footer className="border-t border-border px-5 py-4 flex items-center gap-4 bg-black/65">
          <button className="h-12 w-12 rounded-full bg-accent text-black flex items-center justify-center text-lg font-bold">
            ▶
          </button>
          <div className="flex-1">
            <Waveform analyser={engine?.outputAnalyser ?? null} />
          </div>
          <div className="min-w-24 text-sm text-neutral-300">Cadena</div>
        </footer>
      </div>
    </div>
  )
}

function Panel({
  icon,
  title,
  meta,
  active,
  children,
}: {
  icon: ReactNode
  title: string
  meta: string
  active?: boolean
  children: ReactNode
}) {
  return (
    <article className={clsx('rounded-2xl border p-4', active ? 'border-accent/60 bg-accent/5' : 'border-border bg-surface/50')}>
      <div className="flex items-center justify-between mb-1">
        <div className="flex items-center gap-2">
          {icon}
          <h3 className="font-semibold text-sm">{title}</h3>
        </div>
        <span className="text-[11px] text-neutral-500">{meta}</span>
      </div>
      <p className="text-sm text-neutral-300 leading-relaxed">{children}</p>
    </article>
  )
}
