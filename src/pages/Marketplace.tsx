import { useEffect, useMemo, useState } from 'react'
import { Search, Filter, Sparkles, TrendingUp, Star } from 'lucide-react'
import clsx from 'clsx'
import type { MarketplaceEntry } from '../marketplace/catalog'
import { fetchCatalog, CATEGORIES } from '../marketplace/catalog'
import { PluginCard } from '../components/PluginCard'
import { useStore } from '../state/store'

export function Marketplace() {
  const [entries, setEntries] = useState<MarketplaceEntry[]>([])
  const [q, setQ] = useState('')
  const [cat, setCat] = useState<string>('Todos')
  const [filter, setFilter] = useState<'all' | 'free' | 'premium'>('all')
  const [sort, setSort] = useState<'popular' | 'rating'>('popular')
  const [installing, setInstalling] = useState<Record<string, boolean>>({})

  const installedIds = useStore(s => s.installedIds)
  const install = useStore(s => s.install)

  useEffect(() => {
    fetchCatalog().then(setEntries)
  }, [])

  const filtered = useMemo(() => entries.filter(e => {
    const m = e.manifest
    if (q && !(m.name + ' ' + m.description + ' ' + m.vendor).toLowerCase().includes(q.toLowerCase())) return false
    if (cat !== 'Todos' && m.category !== cat) return false
    if (filter === 'free' && m.price !== 0) return false
    if (filter === 'premium' && m.price === 0) return false
    return true
  }).sort((a, b) => {
    if (sort === 'rating') return (b.manifest.rating ?? 0) - (a.manifest.rating ?? 0)
    return (b.manifest.downloads ?? 0) - (a.manifest.downloads ?? 0)
  }), [entries, q, cat, filter, sort])

  const featured = entries.filter(e => e.featured).slice(0, 4)

  const onInstall = async (m: MarketplaceEntry['manifest']) => {
    setInstalling(s => ({ ...s, [m.id]: true }))
    try { await install(m) } finally {
      setInstalling(s => { const n = { ...s }; delete n[m.id]; return n })
    }
  }

  return (
    <div className="p-6 max-w-[1400px] mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-semibold">Marketplace</h1>
          <p className="text-sm text-neutral-500">Descubre y descarga plugins, efectos, simuladores de amplificadores</p>
        </div>
        <span className="chip-accent">{entries.length} plugins disponibles</span>
      </div>

      {/* Destacados */}
      {featured.length > 0 && (
        <div className="card p-5 mb-6 border-accent/20">
          <div className="section-title mb-4">
            <Sparkles size={14} className="text-gold" />
            Destacados
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
            {featured.map(f => (
              <PluginCard key={f.manifest.id} manifest={f.manifest} compact featured />
            ))}
          </div>
        </div>
      )}

      {/* Search + filters */}
      <div className="flex flex-wrap items-center gap-3 mb-4">
        <div className="relative flex-1 min-w-[220px]">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-500" />
          <input
            placeholder="Buscar plugins..."
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-sm rounded-lg bg-surface-2 border border-border focus:border-accent/60 focus:outline-none"
          />
        </div>
        <button className="btn"><Filter size={13} /> Todos</button>
        <div className="flex gap-1">
          {(['all', 'free', 'premium'] as const).map(f => (
            <button key={f}
              onClick={() => setFilter(f)}
              className={clsx(
                'px-3 py-1.5 text-xs rounded-lg border transition-colors',
                filter === f ? 'bg-accent/15 text-accent border-accent/40' : 'bg-surface-2 text-neutral-400 border-border'
              )}>
              {f === 'all' ? 'Todos' : f === 'free' ? 'Gratis' : 'Premium'}
            </button>
          ))}
        </div>
        <div className="flex gap-1 ml-auto">
          <button onClick={() => setSort('popular')}
            className={clsx('inline-flex items-center gap-1 px-3 py-1.5 text-xs rounded-lg border',
              sort === 'popular' ? 'bg-accent/15 text-accent border-accent/40' : 'bg-surface-2 text-neutral-400 border-border')}>
            <TrendingUp size={12} /> Popular
          </button>
          <button onClick={() => setSort('rating')}
            className={clsx('inline-flex items-center gap-1 px-3 py-1.5 text-xs rounded-lg border',
              sort === 'rating' ? 'bg-accent/15 text-accent border-accent/40' : 'bg-surface-2 text-neutral-400 border-border')}>
            <Star size={12} /> Rating
          </button>
        </div>
      </div>

      {/* Categorías */}
      <div className="flex flex-wrap gap-1.5 mb-5">
        {CATEGORIES.map(c => (
          <button key={c} onClick={() => setCat(c)}
            className={clsx('px-3 py-1.5 text-xs rounded-lg border transition-colors',
              cat === c ? 'bg-accent/15 text-accent border-accent/40' : 'bg-surface-2 text-neutral-400 border-border hover:text-neutral-200')}>
            {c}
          </button>
        ))}
      </div>

      <div className="text-[11px] text-neutral-500 mb-3">{filtered.length} resultados</div>

      {/* Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {filtered.map(e => (
          <PluginCard
            key={e.manifest.id}
            manifest={e.manifest}
            installed={installedIds.includes(e.manifest.id)}
            installing={!!installing[e.manifest.id]}
            onInstall={() => onInstall(e.manifest)}
          />
        ))}
      </div>
    </div>
  )
}
