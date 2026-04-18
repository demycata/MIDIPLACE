import { useMemo, useState } from 'react'
import {
  AudioLines,
  CheckCircle2,
  CirclePause,
  Mic2,
  Play,
  Plus,
  Sparkles,
  Star,
  Volume2,
} from 'lucide-react'
import clsx from 'clsx'
import { useStore } from '../state/store'
import { getAllBuiltin } from '../plugins/registry'
import { EffectChainItem } from '../components/EffectChainItem'
import { Waveform } from '../components/LevelMeter'

const voicePalette = ['Jarvis', 'Samuel L. Jackson', 'Bob Ross', 'Morgan Freeman', 'Linus Tech Tips', 'Sam Altman']

export function Dashboard() {
  const audioStarted = useStore(s => s.audioStarted)
  const startAudio = useStore(s => s.startAudio)
  const stopAudio = useStore(s => s.stopAudio)
  const chain = useStore(s => s.chain)
  const engine = useStore(s => s.engine)
  const addPluginById = useStore(s => s.addPluginById)
  const installedIds = useStore(s => s.installedIds)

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

  const timeline = useMemo(() => {
    const base = chain.length > 0 ? chain.map(c => c.manifest.name) : ['Jarvis', 'Morgan Freeman', 'Samuel L. Jackson', 'Bob Ross']
    return [...base, ...voicePalette].slice(0, 8)
  }, [chain])

  return (
    <div className="h-full p-3">
      <div className="h-full rounded-2xl border border-border bg-[#0a0a0a] shadow-card flex overflow-hidden">
        <section className="flex-1 min-w-0 p-4 md:p-5 border-r border-border/80 flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h1 className="text-sm uppercase tracking-[0.14em] text-neutral-500">Voicebox</h1>
              <p className="text-xs text-neutral-600">Style transfer · Voice cloning</p>
            </div>
            <button onClick={audioStarted ? stopAudio : startAudio} className={audioStarted ? 'btn-accent' : 'btn-solid'}>
              {audioStarted ? <CirclePause size={14} /> : <Play size={14} />}
              {audioStarted ? 'Audio ON' : 'Audio OFF'}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
            {voicePalette.map((voice, idx) => (
              <button
                key={voice}
                className={clsx(
                  'text-left rounded-xl border p-3.5 bg-[#101010] transition-colors',
                  idx % 3 === 0 ? 'border-gold/35 hover:border-gold/60' : 'border-border hover:border-border-strong'
                )}
              >
                <div className="flex items-start justify-between gap-2 mb-1.5">
                  <div className="font-medium text-sm text-neutral-100">{voice}</div>
                  {idx % 3 === 0 && <Star size={13} className="text-gold" />}
                </div>
                <p className="text-[11px] text-neutral-500 leading-relaxed min-h-[34px]">
                  {idx % 2 === 0 ? 'Preset de voz optimizado para narración clara y expresiva.' : 'Modelo con presencia vocal cálida y pausas naturales.'}
                </p>
                <div className="mt-2 text-[10px] text-neutral-600">en · Qwen 1.7B</div>
              </button>
            ))}
          </div>

          <div className="mt-3 rounded-xl border border-gold/30 bg-gradient-to-r from-[#18140a] to-[#111111] p-3.5">
            <div className="flex items-start justify-between gap-4">
              <p className="text-sm text-neutral-200 leading-relaxed">
                I&apos;ve narrated penguins, galaxies, and the entire history of mankind. But nothing prepared me for the moment a computer learned to do my job from a five second audio clip.
              </p>
              <button className="w-7 h-7 shrink-0 rounded-full bg-gold text-black flex items-center justify-center">
                <Plus size={13} />
              </button>
            </div>
            <div className="mt-3 flex items-center gap-2">
              <span className="chip">English</span>
              <span className="chip">Qwen 1.7B</span>
              <span className="chip-gold">Radio</span>
            </div>
          </div>

          <div className="mt-auto pt-4">
            <div className="rounded-xl border border-border bg-[#0e0e0e] px-3 py-2.5 flex items-center gap-3">
              <button className="w-9 h-9 rounded-full bg-gold text-black flex items-center justify-center">
                <Play size={16} />
              </button>
              <div className="flex-1 min-w-0">
                <Waveform analyser={engine?.outputAnalyser ?? null} />
              </div>
              <div className="text-xs text-neutral-400 hidden md:block">Morgan Freeman</div>
              <Volume2 size={14} className="text-neutral-500" />
            </div>
          </div>
        </section>

        <aside className="w-[330px] hidden lg:flex flex-col p-4 bg-[#0d0d0d]">
          <div className="flex items-center gap-2 mb-3">
            <Sparkles size={13} className="text-gold" />
            <h2 className="text-xs uppercase tracking-[0.14em] text-neutral-500">Timeline</h2>
          </div>

          <div className="space-y-1.5 overflow-auto pr-1">
            {timeline.map((name, idx) => (
              <div key={`${name}-${idx}`} className="rounded-lg border border-border bg-[#111111] px-3 py-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-sm text-neutral-200">{name}</div>
                  <Mic2 size={12} className="text-neutral-500" />
                </div>
                <p className="text-[11px] text-neutral-500 leading-relaxed mt-1 max-h-8 overflow-hidden">
                  {idx % 2 === 0
                    ? 'A world is increasingly shaped by artificial intelligence; the human voice remains our most powerful bridge.'
                    : 'The architecture of modern text-to-speech systems reveals a precise balance between rhythm and emotion.'}
                </p>
              </div>
            ))}
          </div>

          <div className="mt-3 rounded-xl border border-border bg-[#111111] p-3">
            <div className="flex items-center justify-between mb-2">
              <div className="text-xs uppercase tracking-[0.12em] text-neutral-500">Cadena de efectos</div>
              <div className="relative">
                <button onClick={() => setPluginPickerOpen(o => !o)} className="btn !text-xs !px-2 !py-1">
                  <Plus size={12} /> Agregar
                </button>
                {pluginPickerOpen && (
                  <div className="absolute right-0 top-full mt-1 w-56 card p-1.5 z-10">
                    {availableForChain.length === 0 && (
                      <div className="px-3 py-2 text-xs text-neutral-500">Instala plugins desde Marketplace</div>
                    )}
                    {availableForChain.map(p => (
                      <button
                        key={p.manifest.id}
                        onClick={async () => { await addPluginById(p.manifest.id); setPluginPickerOpen(false) }}
                        className="w-full text-left px-3 py-2 text-xs rounded-md hover:bg-surface-2 flex items-center justify-between"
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
              <div className="text-xs text-neutral-500 py-2">Agregá un plugin para empezar.</div>
            ) : (
              <div className="space-y-2 max-h-44 overflow-auto">
                {chain.map((p, i) => (
                  <EffectChainItem
                    key={p.instanceId}
                    plugin={p}
                    index={i}
                    onDragStart={setDragIdx}
                    onDropOn={onDrop}
                  />
                ))}
              </div>
            )}
          </div>

          <div className="mt-3 rounded-lg border border-border p-2.5 bg-black/30">
            <div className="flex items-center justify-between text-xs">
              <span className="text-neutral-500">Estado</span>
              <span className="chip-accent">
                <CheckCircle2 size={11} />
                Online
              </span>
            </div>
            <div className="mt-2 flex items-center gap-2 text-[11px] text-neutral-500">
              <AudioLines size={12} />
              {audioStarted ? 'Captura y síntesis activa' : 'Presioná Audio ON para iniciar'}
            </div>
          </div>
        </aside>
      </div>
    </div>
  )
}
