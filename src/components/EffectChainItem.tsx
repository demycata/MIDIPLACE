import { GripVertical, ChevronDown, ChevronRight, X } from 'lucide-react'
import clsx from 'clsx'
import type { PluginInstance } from '../types/plugin'
import { Toggle } from './Toggle'
import { Knob } from './Knob'
import { useStore } from '../state/store'
import { useState } from 'react'

interface Props {
  plugin: PluginInstance
  index: number
  onDragStart: (i: number) => void
  onDropOn: (i: number) => void
}

export function EffectChainItem({ plugin, index, onDragStart, onDropOn }: Props) {
  const [open, setOpen] = useState(false)
  const toggleBypass = useStore(s => s.toggleBypass)
  const remove = useStore(s => s.removePlugin)
  const setParam = useStore(s => s.setPluginParam)

  return (
    <div
      draggable
      onDragStart={() => onDragStart(index)}
      onDragOver={(e) => e.preventDefault()}
      onDrop={() => onDropOn(index)}
      className={clsx(
        'card card-hover group',
        plugin.bypassed && 'opacity-60'
      )}
    >
      <div className="flex items-center gap-3 px-3 py-2.5">
        <GripVertical size={14} className="text-neutral-600 cursor-grab group-hover:text-neutral-400" />
        <button onClick={() => setOpen(o => !o)} className="text-neutral-400 hover:text-neutral-200">
          {open ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
        </button>
        <div className="w-7 h-7 rounded-md bg-surface-2 border border-border flex items-center justify-center text-xs">
          {plugin.manifest.icon?.slice(0, 1) ?? '·'}
        </div>
        <div className="flex-1 min-w-0">
          <div className="text-sm font-medium truncate">{plugin.manifest.name}</div>
          <div className="text-[10px] text-neutral-500 truncate">{plugin.manifest.category}</div>
        </div>
        <Toggle on={!plugin.bypassed} onChange={() => toggleBypass(plugin.instanceId)} />
        <button onClick={() => remove(plugin.instanceId)} className="text-neutral-500 hover:text-danger transition-colors">
          <X size={16} />
        </button>
      </div>

      {open && (
        <div className="px-4 pt-1 pb-4 border-t border-border">
          <div className="text-[11px] text-neutral-500 uppercase tracking-wider mb-3">Parámetros</div>
          <div className="grid grid-cols-3 md:grid-cols-6 gap-3">
            {plugin.manifest.params.map(p => (
              <Knob
                key={p.id}
                value={plugin.params[p.id]}
                min={p.min}
                max={p.max}
                default={p.default}
                label={p.label}
                unit={p.unit}
                onChange={(v) => setParam(plugin.instanceId, p.id, v)}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
