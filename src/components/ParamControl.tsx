import type { ParamDef } from '../types/plugin'
import { Knob } from './Knob'

interface Props {
  param: ParamDef
  value: number
  size?: number
  onChange: (v: number) => void
}

export function ParamControl({ param, value, size, onChange }: Props) {
  if (param.options && param.options.length > 0) {
    const idx = Math.max(0, Math.min(param.options.length - 1, Math.round(value - param.min)))
    return (
      <div className="flex flex-col items-center gap-1 select-none">
        <select
          value={idx}
          onChange={(e) => onChange(param.min + Number(e.target.value))}
          className="w-full bg-surface-2 border border-border rounded-md px-2 py-1 text-xs text-neutral-200 focus:outline-none focus:ring-1 focus:ring-accent"
        >
          {param.options.map((label, i) => (
            <option key={i} value={i}>{label}</option>
          ))}
        </select>
        <div className="text-[10px] uppercase tracking-wider text-neutral-500 font-medium">
          {param.label}
        </div>
      </div>
    )
  }

  return (
    <Knob
      value={value}
      min={param.min}
      max={param.max}
      default={param.default}
      label={param.label}
      unit={param.unit}
      size={size}
      onChange={onChange}
    />
  )
}
