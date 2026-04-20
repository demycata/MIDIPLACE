import type { PluginModule, PluginInstance, PluginManifest } from '../../types/plugin'
import { makeInstanceId } from '../../types/plugin'

/**
 * Optical Compressor — wrapper sobre DynamicsCompressorNode con makeup gain.
 * Para compresión de bus/bajo. Soft-knee por defecto, attack/release ajustables.
 */
const manifest: PluginManifest = {
  id: 'synthstation.optical-comp',
  name: 'Optical Compressor',
  vendor: 'SynthStation',
  version: '1.0.0',
  type: 'dynamics',
  category: 'Compressor',
  tags: ['Compressor', 'Bajo', 'Guitarra'],
  description: 'Compresor óptico de bus. Agrega cuerpo y sostén.',
  price: 0,
  rating: 4.6,
  downloads: 9800,
  icon: 'Activity',
  params: [
    { id: 'threshold', label: 'THRESH',  min: -60, max: 0,  default: -20,  unit: 'db' },
    { id: 'ratio',     label: 'RATIO',   min: 1,   max: 20, default: 4,    unit: 'ratio' },
    { id: 'attack',    label: 'ATTACK',  min: 0,   max: 1,  default: 0.01, unit: '' },
    { id: 'release',   label: 'RELEASE', min: 0,   max: 1,  default: 0.25, unit: '' },
    { id: 'makeup',    label: 'MAKEUP',  min: -12, max: 24, default: 6,    unit: 'db' },
  ],
}

const dbToGain = (db: number) => Math.pow(10, db / 20)

const plugin: PluginModule = {
  manifest,
  async create(ctx, opts): Promise<PluginInstance> {
    const input = ctx.createGain()
    const comp = ctx.createDynamicsCompressor()
    comp.knee.value = 6
    const makeup = ctx.createGain()
    const output = ctx.createGain()

    input.connect(comp).connect(makeup).connect(output)

    const params: Record<string, number> = {}
    manifest.params.forEach(p => (params[p.id] = p.default))

    const setParam = (id: string, v: number) => {
      params[id] = v
      const now = ctx.currentTime
      switch (id) {
        case 'threshold': comp.threshold.setTargetAtTime(v, now, 0.01); break
        case 'ratio':     comp.ratio.setTargetAtTime(v, now, 0.01); break
        case 'attack':    comp.attack.setTargetAtTime(v, now, 0.01); break
        case 'release':   comp.release.setTargetAtTime(v, now, 0.01); break
        case 'makeup':    makeup.gain.setTargetAtTime(dbToGain(v), now, 0.02); break
      }
    }
    manifest.params.forEach(p => setParam(p.id, p.default))

    return {
      instanceId: opts?.instanceId ?? makeInstanceId(manifest.id),
      manifest, input, output, params, bypassed: false, setParam,
      dispose: () => { [input, comp, makeup, output].forEach(n => { try { n.disconnect() } catch {} }) },
    }
  },
}

export default plugin
