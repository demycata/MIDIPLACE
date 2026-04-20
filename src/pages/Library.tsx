import { useMemo, useState } from 'react'
import { Plus, Search, Play, Trash2 } from 'lucide-react'
import clsx from 'clsx'
import { useStore } from '../state/store'
import { getAllBuiltin, getAllExternal } from '../plugins/registry'
import { Toggle } from '../components/Toggle'
import { Knob } from '../components/Knob'
import { NavLink } from 'react-router-dom'

export function Library() {
  const installedIds = useStore(s => s.installedIds)
  const externalInstalledIds = useStore(s => s.externalInstalledIds)
  const chain = useStore(s => s.chain)
  const addPluginById = useStore(s => s.addPluginById)
  const removePlugin = useStore(s => s.removePlugin)
  const toggleBypass = useStore(s => s.toggleBypass)
  const setPluginParam = useStore(s => s.setPluginParam)
  const uninstall = useStore(s => s.uninstall)
  const uninstallExternal = useStore(s => s.uninstallExternal)

  const [q, setQ] = useState('')
  const [filter, setFilter] = useState<string>('Todos')

  const installed = useMemo(() => {
    const all = [...getAllBuiltin(), ...getAllExternal()]
    const idSet = new Set([...installedIds, ...externalInstalledIds])
    const seen = new Set<string>()
    return all.filter(p => {
      if (!idSet.has(p.manifest.id) || seen.has(p.manifest.id)) return false
      seen.add(p.manifest.id)
      return true
    })
  }, [installedIds, externalInstalledIds])

  const isExternal = (id: string) => externalInstalledIds.includes(id)
  const doUninstall = (id: string) => {
    if (isExternal(id)) uninstallExternal(id)
    else uninstall(id)
  }

  const counts = {
    total: installed.length,
    active: chain.filter(c => !c.bypassed).length,
    inChain: chain.length,
    free: installed.filter(p => p.manifest.price === 0).length,
    premium: installed.filter(p => p.manifest.price > 0).length,
  }

  const filterTags = ['Todos', ...Array.from(new Set(installed.map(p => p.manifest.category)))]
  const filtered = installed.filter(p => {
    if (q && !p.manifest.name.toLowerCase().includes(q.toLowerCase())) return false
    if (filter !== 'Todos' && p.manifest.category !== filter) return false
    return true
  })

  return (
    <div className="p-6 max-w-[1400px] mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-semibold">Mi Biblioteca</h1>
          <p className="text-sm text-neutral-500">Gestiona tus plugins instalados y configura presets</p>
        </div>
        <NavLink to="/marketplace" className="btn-solid">
          <Plus size={14} /> Agregar Plugins
        </NavLink>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-6">
        <Stat label="Total instalados" value={counts.total} />
        <Stat label="Activos" value={counts.active} accent />
        <Stat label="En Cadena" value={counts.inChain} />
        <Stat label="Gratuitos" value={counts.free} />
        <Stat label="Premium" value={counts.premium} gold />
      </div>

      {/* Search + filters */}
      <div className="flex items-center gap-3 mb-5">
        <div className="relative flex-1">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-500" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Buscar en mi biblioteca..."
            className="w-full pl-9 pr-3 py-2 text-sm rounded-lg bg-surface-2 border border-border focus:border-accent/60 focus:outline-none"
          />
        </div>
        <div className="flex gap-1">
          {filterTags.map(t => (
            <button key={t} onClick={() => setFilter(t)}
              className={clsx('px-3 py-1.5 text-xs rounded-lg border',
                filter === t ? 'bg-accent/15 text-accent border-accent/40' : 'bg-surface-2 text-neutral-400 border-border')}>
              {t}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="card py-16 text-center text-sm text-neutral-500">
          No hay plugins en tu biblioteca. Visitá el Marketplace para instalar.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filtered.map(p => {
            const inChain = chain.find(c => c.manifest.id === p.manifest.id)
            return (
              <div key={p.manifest.id} className="card p-5">
                <div className="flex items-start gap-3 mb-3">
                  <div className="w-10 h-10 rounded-lg bg-surface-3 border border-border flex items-center justify-center text-sm">
                    {p.manifest.icon?.slice(0, 1) ?? '·'}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-semibold">{p.manifest.name}</div>
                    <div className="text-[11px] text-neutral-500">{p.manifest.vendor}</div>
                    <div className="flex gap-1.5 mt-1.5">
                      <span className="chip-accent text-[10px]">{p.manifest.category}</span>
                      {inChain && !inChain.bypassed && <span className="chip-gold text-[10px]">En cadena</span>}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {inChain
                      ? <Toggle on={!inChain.bypassed} onChange={() => toggleBypass(inChain.instanceId)} />
                      : <button
                          onClick={() => addPluginById(p.manifest.id)}
                          className="inline-flex items-center gap-1 text-xs px-2 py-1 rounded-md border border-accent/40 text-accent hover:bg-accent/10"
                        >
                          <Play size={11} /> Usar
                        </button>
                    }
                    <button onClick={() => doUninstall(p.manifest.id)}
                      className="text-neutral-500 hover:text-danger p-1"
                      title="Desinstalar">
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>

                {inChain && (
                  <>
                    <div className="text-[10px] uppercase tracking-wider text-neutral-500 mb-2">Parámetros</div>
                    <div className="grid grid-cols-3 md:grid-cols-6 gap-2">
                      {p.manifest.params.map(param => (
                        <Knob
                          key={param.id}
                          value={inChain.params[param.id]}
                          min={param.min}
                          max={param.max}
                          default={param.default}
                          label={param.label}
                          unit={param.unit}
                          size={48}
                          onChange={(v) => setPluginParam(inChain.instanceId, param.id, v)}
                        />
                      ))}
                    </div>
                  </>
                )}

                {inChain && (
                  <div className="mt-3 flex items-center justify-end">
                    <button
                      onClick={() => removePlugin(inChain.instanceId)}
                      className="text-xs text-neutral-500 hover:text-danger inline-flex items-center gap-1"
                    >
                      Quitar de cadena
                    </button>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

const Stat = ({ label, value, accent, gold }: { label: string; value: number; accent?: boolean; gold?: boolean }) => (
  <div className="card p-4 text-center">
    <div className={clsx('text-2xl font-semibold tabular-nums',
      accent ? 'text-accent' : gold ? 'text-gold' : 'text-neutral-100')}>
      {value}
    </div>
    <div className="text-[11px] text-neutral-500 mt-1">{label}</div>
  </div>
)
