import type { PluginModule, PluginInstance, PluginManifest } from '../../types/plugin'
import { makeInstanceId } from '../../types/plugin'

/**
 * Tube Screamer TS-9 — overdrive clásico usando nuestro AudioWorklet.
 * Cadena interna: input → preGain → AudioWorkletNode(waveshaper) → postGain → output
 */
const manifest: PluginManifest = {
  id: 'synthstation.tube-screamer',
  name: 'Tube Screamer TS-9',
  vendor: 'SynthStation',
  version: '1.0.0',
  type: 'effect',
  category: 'Distortion',
  tags: ['Distortion', 'Guitarra', 'Bajo'],
  description: 'Overdrive tipo TS-9, medios recortados y mordida de válvula.',
  price: 0,
  rating: 4.7,
  downloads: 12400,
  icon: 'Zap',
  params: [
    { id: 'drive', label: 'Drive', min: 0, max: 1, default: 0.45, unit: '%' },
    { id: 'tone',  label: 'Tone',  min: 0, max: 1, default: 0.55, unit: '%' },
    { id: 'level', label: 'Level', min: 0, max: 2, default: 0.9,  unit: 'ratio' },
    { id: 'mix',   label: 'Mix',   min: 0, max: 1, default: 1.0,  unit: '%' },
  ],
}

const plugin: PluginModule = {
  manifest,
  async create(ctx, opts): Promise<PluginInstance> {
    const input = ctx.createGain()
    const output = ctx.createGain()
    const node = new AudioWorkletNode(ctx, 'waveshaper-processor', {
      numberOfInputs: 1,
      numberOfOutputs: 1,
      outputChannelCount: [2],
    })
    input.connect(node).connect(output)

    const params: Record<string, number> = {}
    manifest.params.forEach(p => (params[p.id] = p.default))

    const setParam = (id: string, v: number) => {
      params[id] = v
      const ap = node.parameters.get(id)
      if (ap) ap.setTargetAtTime(v, ctx.currentTime, 0.01)
    }
    manifest.params.forEach(p => setParam(p.id, p.default))

    return {
      instanceId: opts?.instanceId ?? makeInstanceId(manifest.id),
      manifest,
      input,
      output,
      params,
      bypassed: false,
      setParam,
      dispose: () => {
        try { input.disconnect(); node.disconnect(); output.disconnect() } catch {}
      },
    }
  },
}

export default plugin
