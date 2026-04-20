import { Download, Check, Star, Zap, Clock, Building, Waves, Activity, SlidersHorizontal, Play } from 'lucide-react'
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
      <div className="group bg-surface/60 backdrop-blur-sm border border-white/5 hover:border-gold/30 rounded-xl p-4 flex items-center gap-3 transition-all duration-300 hover:shadow-card-hover cursor-pointer">
        <div className={clsx(
          'w-11 h-11 rounded-lg flex items-center justify-center shrink-0 transition-all duration-300',
          featured 
            ? 'bg-gradient-to-br from-gold to-gold-dim text-bg shadow-glow-gold' 
            : 'bg-surface-2 border border-white/10 text-text-secondary group-hover:border-gold/20 group-hover:text-gold',
        )}>
          <Icon size={20} strokeWidth={2} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="text-sm font-semibold text-text-primary truncate group-hover:text-gold transition-colors">{manifest.name}</div>
          <div className="text-[11px] text-text-muted truncate">{manifest.vendor}</div>
        </div>
        {manifest.price === 0
          ? <span className="px-2 py-1 rounded-md bg-gold/10 border border-gold/20 text-gold text-[10px] font-semibold uppercase tracking-wide">Gratis</span>
          : <span className="px-2 py-1 rounded-md bg-surface-2 border border-white/10 text-text-secondary text-[10px] font-semibold uppercase tracking-wide">Premium</span>}
      </div>
    )
  }

  return (
    <div className="group bg-surface/60 backdrop-blur-sm border border-white/5 hover:border-gold/30 rounded-xl p-6 flex flex-col gap-4 transition-all duration-300 hover:shadow-card-hover">
      <div className="flex items-start justify-between">
        <div className={clsx(
          'w-14 h-14 rounded-xl flex items-center justify-center transition-all duration-300',
          featured
            ? 'bg-gradient-to-br from-gold to-gold-dim text-bg shadow-glow-gold'
            : 'bg-surface-2 border border-white/10 text-text-secondary group-hover:border-gold/20 group-hover:text-gold'
        )}>
          <Icon size={26} strokeWidth={2} />
        </div>
        {featured && (
          <div className="px-2 py-1 rounded-md bg-gold/10 border border-gold/30 text-gold text-[10px] font-bold uppercase tracking-wider shadow-glow-accent">
            Destacado
          </div>
        )}
      </div>
      
      <div>
        <div className="text-base font-bold text-text-primary mb-1 group-hover:text-gold transition-colors">
          {manifest.name}
        </div>
        <div className="text-[11px] text-text-muted mb-2.5 font-medium uppercase tracking-wide">
          {manifest.vendor}
        </div>
        <div className="text-sm text-text-secondary leading-relaxed line-clamp-2 min-h-[2.8em]">
          {manifest.description}
        </div>
      </div>
      
      <div className="flex flex-wrap gap-2">
        <span className="px-2.5 py-1 rounded-md bg-gold/10 border border-gold/20 text-gold text-[10px] font-semibold uppercase tracking-wide">
          {manifest.category}
        </span>
        {manifest.tags.filter(t => t !== manifest.category).slice(0, 2).map(t => (
          <span key={t} className="px-2.5 py-1 rounded-md bg-white/5 border border-white/10 text-text-secondary text-[10px] font-medium uppercase tracking-wide">
            {t}
          </span>
        ))}
      </div>
      
      <div className="flex items-center justify-between text-xs text-text-muted pt-2 border-t border-white/5">
        <div className="flex items-center gap-1.5">
          <Star size={13} className="text-gold" fill="currentColor" />
          <span className="font-semibold text-text-secondary">{manifest.rating?.toFixed(1) ?? '—'}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <Download size={13} className="text-text-muted" />
          <span className="font-semibold text-text-secondary">
            {manifest.downloads ? (manifest.downloads >= 1000 ? `${(manifest.downloads/1000).toFixed(1)}k` : manifest.downloads) : '—'}
          </span>
        </div>
      </div>
      
      <button
        disabled={installed || installing}
        onClick={onInstall}
        className={clsx(
          'w-full py-2.5 rounded-lg text-sm font-bold flex items-center justify-center gap-2 transition-all duration-300',
          installed
            ? 'bg-surface-2 border border-white/10 text-text-muted cursor-default'
            : 'bg-gradient-to-r from-gold to-gold-bright text-bg hover:shadow-glow-gold transform hover:scale-[1.02]'
        )}
      >
        {installed ? <><Check size={15} strokeWidth={2.5} /> Instalado</>
         : installing ? 'Instalando…'
         : <><Download size={15} strokeWidth={2.5} /> Instalar {manifest.price === 0 ? 'Gratis' : `$${manifest.price}`}</>}
      </button>
    </div>
  )
}
