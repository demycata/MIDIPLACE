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
    <aside className="w-[76px] shrink-0 border-r border-border bg-[#080808]/80 backdrop-blur-md flex flex-col items-center">
      <div className="w-full px-3 py-4 border-b border-border">
        <div className="w-10 h-10 mx-auto rounded-xl bg-gold/15 border border-gold/35 flex items-center justify-center shadow-glow-gold">
          <div className="w-4 h-4 border-l-2 border-r-2 border-gold rounded-sm" />
        </div>
      </div>

      <nav className="flex-1 py-4 px-2 space-y-2 w-full">
        {items.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            title={label}
            className={({ isActive }) => clsx(
              'flex items-center justify-center w-11 h-11 mx-auto rounded-xl transition-colors border',
              isActive
                ? 'bg-gold/15 text-gold border-gold/35 shadow-glow-gold'
                : 'text-neutral-500 border-transparent hover:text-neutral-200 hover:bg-surface-2/80 hover:border-border'
            )}
          >
            <Icon size={16} strokeWidth={1.8} />
          </NavLink>
        ))}
      </nav>

      <div className="p-3 border-t border-border w-full">
        <div className="rounded-xl border border-border bg-surface/80 p-2.5">
          <div className="flex items-center justify-center mb-1.5">
            <Music4 size={14} className="text-neutral-300" />
          </div>
          <div className="text-[10px] text-neutral-500 leading-snug text-center">
            {devs.length}
            <br />
            MIDI
          </div>
        </div>
      </div>
    </aside>
  )
}
