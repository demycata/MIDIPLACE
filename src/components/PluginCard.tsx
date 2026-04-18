import { Download, Check, Star, Zap, Clock, Building, Waves, Activity, SlidersHorizontal } from 'lucide-react'
import type { PluginManifest } from '../types/plugin'
import clsx from 'clsx'

const ICONS: Record<string, any> = {
  Zap, Clock, Building, Waves, Activity, Amp: SlidersHorizontal,
}

interface Props {
  manifest: PluginManifest
  installed?: boolean
  installing?: boolean
  onInstall?: () => void
  featured?: boolean
  compact?: boolean
}

export function PluginCard({ manifest, installed, installing, onInstall, featured, compact }: Props) {
  const Icon = ICONS[manifest.icon ?? ''] ?? SlidersHorizontal

  if (compact) {
    return (
      <div className="card card-hover p-4 flex items-center gap-3">
        <div className={clsx(
          'w-10 h-10 rounded-lg flex items-center justify-center shrink-0',
          featured ? 'bg-gold/15 text-gold border border-gold/40' : 'bg-surface-3 border border-border text-neutral-300',
        )}>
          <Icon size={18} strokeWidth={1.8} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="text-sm font-medium truncate">{manifest.name}</div>
          <div className="text-[11px] text-neutral-500 truncate">{manifest.vendor}</div>
        </div>
        {manifest.price === 0
          ? <span className="chip-accent">Gratis</span>
          : <span className="chip-gold">Premium</span>}
      </div>
    )
  }

  return (
    <div className="card card-hover p-5 flex flex-col gap-3">
      <div className="flex items-start justify-between">
        <div className={clsx(
          'w-12 h-12 rounded-lg flex items-center justify-center',
          'bg-surface-3 border border-border text-neutral-300'
        )}>
          <Icon size={22} strokeWidth={1.6} />
        </div>
      </div>
      <div>
        <div className="text-sm font-semibold">{manifest.name}</div>
        <div className="text-[11px] text-neutral-500 mb-2">{manifest.vendor}</div>
        <div className="text-xs text-neutral-400 leading-relaxed line-clamp-2 min-h-[2.5em]">{manifest.description}</div>
      </div>
      <div className="flex flex-wrap gap-1.5">
        <span className="chip-accent text-[10px]">{manifest.category}</span>
        {manifest.tags.filter(t => t !== manifest.category).slice(0, 2).map(t => (
          <span key={t} className="chip text-[10px]">{t}</span>
        ))}
      </div>
      <div className="flex items-center justify-between text-[11px] text-neutral-500">
        <div className="flex items-center gap-1">
          <Star size={12} className="text-gold" fill="currentColor" />
          <span>{manifest.rating?.toFixed(1) ?? '—'}</span>
        </div>
        <div className="flex items-center gap-1">
          <Download size={12} />
          <span>{manifest.downloads ? (manifest.downloads >= 1000 ? `${(manifest.downloads/1000).toFixed(1)}k` : manifest.downloads) : '—'}</span>
        </div>
      </div>
      <button
        disabled={installed || installing}
        onClick={onInstall}
        className={clsx(
          'w-full py-2 rounded-lg text-sm font-medium flex items-center justify-center gap-2 transition-colors',
          installed
            ? 'bg-surface-3 border border-border text-neutral-400 cursor-default'
            : 'bg-accent text-black hover:bg-accent-dim'
        )}
      >
        {installed ? <><Check size={14} /> Instalado</>
         : installing ? 'Instalando…'
         : <><Download size={14} /> Instalar {manifest.price === 0 ? 'Gratis' : `$${manifest.price}`}</>}
      </button>
    </div>
  )
}
