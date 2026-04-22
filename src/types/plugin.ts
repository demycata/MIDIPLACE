// Formato del plugin — estable, versionado.
// Un plugin = módulo ESM que exporta un default con { manifest, create }.
// Esto permite carga dinámica desde el marketplace (import(url)) y
// aislamiento por módulo. En el futuro podemos correr la UI del plugin
// en un <iframe sandbox> y el DSP en AudioWorklet para aislamiento real.

export type PluginType = 'effect' | 'instrument' | 'amp' | 'eq' | 'dynamics'
export type PluginCategory =
  | 'Distortion'
  | 'Delay'
  | 'Reverb'
  | 'Compressor'
  | 'EQ'
  | 'Chorus'
  | 'Flanger'
  | 'Phaser'
  | 'Amplificador'

export type ParamUnit = 'db' | 'hz' | 'ms' | '%' | 'ratio' | 'semitones' | ''

export interface ParamDef {
  id: string
  label: string
  min: number
  max: number
  default: number
  unit?: ParamUnit
  // 'lin' | 'log' — controla la curva del knob/slider hacia el valor real
  taper?: 'lin' | 'log'
  // Si está presente, el param se renderiza como <select>. Cada índice i
  // mapea al valor min+i (sólo tiene sentido para params discretos/int).
  options?: string[]
}

export interface PluginManifest {
  id: string              // p.ej. "synthstation.british-stack"
  name: string
  vendor: string
  version: string         // semver
  type: PluginType
  category: PluginCategory
  tags: string[]          // ["Guitarra", "Bajo", ...]
  description: string
  price: number           // 0 = Gratis
  rating?: number
  downloads?: number
  icon?: string           // emoji o nombre de icono lucide
  params: ParamDef[]
}

export interface PluginInstance {
  instanceId: string
  manifest: PluginManifest
  input: AudioNode        // nodo de entrada al que se conecta la señal anterior
  output: AudioNode       // nodo de salida que pasa al siguiente plugin
  params: Record<string, number>
  bypassed: boolean
  setParam: (id: string, value: number) => void
  dispose: () => void
}

// Lo que debe exportar un plugin module (default export)
export interface PluginModule {
  manifest: PluginManifest
  create: (ctx: AudioContext, opts?: { instanceId?: string }) => Promise<PluginInstance>
}

// Utilidad — genera un instanceId único
export const makeInstanceId = (pluginId: string) =>
  `${pluginId}#${Math.random().toString(36).slice(2, 9)}`

// Helper: aplica taper para convertir valor normalizado [0..1] → unidad real
export const applyTaper = (p: ParamDef, norm: number): number => {
  const clamped = Math.min(1, Math.max(0, norm))
  if (p.taper === 'log') {
    const min = Math.max(p.min, 1e-6)
    return min * Math.pow(p.max / min, clamped)
  }
  return p.min + (p.max - p.min) * clamped
}
