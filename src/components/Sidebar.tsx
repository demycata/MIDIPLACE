import { NavLink } from 'react-router-dom'
import { LayoutGrid, Store, Library, SlidersHorizontal, Music4 } from 'lucide-react'
import clsx from 'clsx'
import { useStore } from '../state/store'

const items = [
  { to: '/', label: 'Dashboard', icon: LayoutGrid },
  { to: '/marketplace', label: 'Marketplace', icon: Store },
  { to: '/library', label: 'Mi Biblioteca', icon: Library },
  { to: '/settings', label: 'Ajustes & EQ', icon: SlidersHorizontal },
]

export function Sidebar() {
  const devs = useStore(s => s.midiDevices)
  return (
    <aside className="w-60 shrink-0 border-r border-border bg-bg/60 backdrop-blur-sm flex flex-col">
      <div className="px-4 py-5 border-b border-border">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-accent/15 border border-accent/40 flex items-center justify-center">
            <div className="w-4 h-4 border-l-2 border-r-2 border-accent rounded-sm" />
          </div>
          <div>
            <div className="text-sm font-semibold tracking-tight">SynthStation</div>
            <div className="text-[10px] text-neutral-500">Audio Plugin Suite</div>
          </div>
        </div>
      </div>

      <nav className="flex-1 p-3 space-y-1">
        {items.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) => clsx(
              'flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-colors',
              isActive
                ? 'bg-accent/12 text-accent border border-accent/30'
                : 'text-neutral-400 hover:text-neutral-100 hover:bg-surface-2'
            )}
          >
            <Icon size={16} strokeWidth={1.8} />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="p-3 border-t border-border">
        <div className="card p-3">
          <div className="flex items-center gap-2 mb-1">
            <Music4 size={14} className="text-neutral-400" />
            <span className="text-xs font-medium">MIDI Status</span>
          </div>
          <div className="text-[11px] text-neutral-500 leading-snug">
            {devs.length === 0
              ? 'Conecta un dispositivo MIDI para comenzar'
              : `${devs.length} dispositivo${devs.length > 1 ? 's' : ''} conectado${devs.length > 1 ? 's' : ''}`}
          </div>
        </div>
      </div>
    </aside>
  )
}
