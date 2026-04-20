import { NavLink } from 'react-router-dom'
import { LayoutGrid, Store, Library, SlidersHorizontal, Music4, Mic2, ChevronLeft, ChevronRight } from 'lucide-react'
import clsx from 'clsx'
import { useStore } from '../state/store'
import { useState } from 'react'

const items = [
  { to: '/', label: 'Dashboard', icon: LayoutGrid },
  { to: '/marketplace', label: 'Marketplace', icon: Store },
  { to: '/library', label: 'Mi Biblioteca', icon: Library },
  { to: '/settings', label: 'Ajustes & EQ', icon: SlidersHorizontal },
]

export function Sidebar() {
  const devs = useStore(s => s.midiDevices)
  const audioStarted = useStore(s => s.audioStarted)
  const [isCollapsed, setIsCollapsed] = useState(false)
  
  return (
    <aside className={clsx(
      'shrink-0 bg-black/40 backdrop-blur-sm flex flex-col border-r border-white/5 transition-all duration-300 relative',
      isCollapsed ? 'w-20' : 'w-64'
    )}>
      {/* Toggle Button */}
      <button
        onClick={() => setIsCollapsed(!isCollapsed)}
        className="absolute -right-3 top-6 w-6 h-6 rounded-full bg-surface border border-white/10 hover:border-gold/30 flex items-center justify-center transition-all duration-300 hover:bg-gold/10 z-10"
      >
        {isCollapsed ? (
          <ChevronRight size={14} className="text-text-secondary" />
        ) : (
          <ChevronLeft size={14} className="text-text-secondary" />
        )}
      </button>

      {/* Logo/Header */}
      <div className="px-5 py-6 border-b border-white/5">
        <div className={clsx("flex items-center gap-3", isCollapsed && "justify-center")}>
          <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-gold to-gold-dim flex items-center justify-center shadow-lg shrink-0">
            <Mic2 size={20} className="text-bg" strokeWidth={2.5} />
          </div>
          {!isCollapsed && (
            <div>
              <div className="text-base font-bold tracking-tight text-text-primary">SynthStation</div>
              <div className="text-[11px] text-text-muted uppercase tracking-wider">Audio Suite</div>
            </div>
          )}
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-4 space-y-1">
        {items.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) => clsx(
              'flex items-center gap-3 rounded-lg text-sm font-medium transition-all duration-200 group relative',
              isCollapsed ? 'px-3 py-3 justify-center' : 'px-4 py-2.5',
              isActive
                ? 'bg-gold/15 text-gold border border-gold/30 shadow-glow-accent'
                : 'text-text-secondary hover:text-text-primary hover:bg-white/5'
            )}
            title={isCollapsed ? label : undefined}
          >
            <Icon size={18} strokeWidth={2} />
            {!isCollapsed && <span>{label}</span>}
            {isCollapsed && (
              <span className="absolute left-full ml-2 px-2 py-1 bg-surface border border-white/10 rounded text-xs whitespace-nowrap opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity">
                {label}
              </span>
            )}
          </NavLink>
        ))}
      </nav>

      {/* Status Footer */}
      {!isCollapsed ? (
        <div className="p-4 space-y-3 border-t border-white/5">
          {/* Audio Status */}
          <div className="px-4 py-3 rounded-lg bg-surface/50 border border-white/5">
            <div className="flex items-center gap-2 mb-1.5">
              <div className={clsx(
                'w-2 h-2 rounded-full',
                audioStarted ? 'bg-gold animate-pulse-soft shadow-glow-gold' : 'bg-text-muted'
              )} />
              <span className="text-xs font-semibold text-text-primary uppercase tracking-wide">
                {audioStarted ? 'En vivo' : 'Detenido'}
              </span>
            </div>
            <div className="text-[11px] text-text-secondary leading-relaxed">
              Sistema de audio {audioStarted ? 'activo' : 'inactivo'}
            </div>
          </div>

          {/* MIDI Status */}
          <div className="px-4 py-3 rounded-lg bg-surface/50 border border-white/5">
            <div className="flex items-center gap-2 mb-1.5">
              <Music4 size={14} className="text-gold" />
              <span className="text-xs font-semibold text-text-primary">MIDI</span>
            </div>
            <div className="text-[11px] text-text-secondary leading-relaxed">
              {devs.length === 0
                ? 'Sin dispositivos'
                : `${devs.length} dispositivo${devs.length > 1 ? 's' : ''}`}
            </div>
          </div>
        </div>
      ) : (
        <div className="p-3 border-t border-white/5 flex flex-col items-center gap-3">
          {/* Audio indicator collapsed */}
          <div className={clsx(
            'w-8 h-8 rounded-lg bg-surface/50 border border-white/5 flex items-center justify-center',
            audioStarted && 'border-gold/30'
          )}>
            <div className={clsx(
              'w-2 h-2 rounded-full',
              audioStarted ? 'bg-gold animate-pulse-soft' : 'bg-text-muted'
            )} />
          </div>
          {/* MIDI indicator collapsed */}
          <div className="w-8 h-8 rounded-lg bg-surface/50 border border-white/5 flex items-center justify-center">
            <Music4 size={14} className={devs.length > 0 ? 'text-gold' : 'text-text-muted'} />
          </div>
        </div>
      )}
    </aside>
  )
}
