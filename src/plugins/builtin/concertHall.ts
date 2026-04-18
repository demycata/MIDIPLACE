import type { PluginModule, PluginInstance, PluginManifest } from '../../types/plugin'
import { makeInstanceId } from '../../types/plugin'

/**
 * Concert Hall — reverb por ConvolverNode con IR generada sintéticamente.
 * Es un "algorithmic reverb" suficientemente convincente y barato.
 * En producción se cargaría un IR de archivo (.wav) vía fetch + decodeAudioData.
 */
const manifest: PluginManifest = {
  id: 'synthstation.concert-hall',
  name: 'Concert Hall',
  vendor: 'SynthStation',
  version: '1.0.0',
  type: 'effect',
  category: 'Reverb',
  tags: ['Reverb', 'Piano', 'Guitarra', 'Bajo'],
  description: 'Reverb de sala con reflexiones tempranas naturales.',
  price: 0,
  rating: 4.8,
  downloads: 22100,
  icon: 'Building',
  params: [
    { id: 'size',  label: 'Size',  min: 0.2, max: 6,     default: 2.4, unit: '' },
    { id: 'decay', label: 'Decay', min: 0.5, max: 8,     default: 3,   unit: '' },
    { id: 'mix',   label: 'Mix',   min: 0,   max: 1,     default: 0.35, unit: '%' },
    { id: 'damp',  label: 'Damp',  min: 500, max: 18000, default: 6000, unit: 'hz', taper: 'log' },
  ],
}

const buildImpulse = (ctx: AudioContext, size: number, decay: number): AudioBuffer => {
  const sr = ctx.sampleRate
  const length = Math.max(1, Math.floor(sr * size))
  const impulse = ctx.createBuffer(2, length, sr)
  for (let ch = 0; ch < 2; ch++) {
    const data = impulse.getChannelData(ch)
    for (let i = 0; i < length; i++) {
      const t = i / length
      // Ruido blanco decaído exponencialmente — IR básica pero musical
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, decay)
    }
  }
  return impulse
}

const plugin: PluginModule = {
  manifest,
  async create(ctx, opts): Promise<PluginInstance> {
    const input = ctx.createGain()
    const dry = ctx.createGain()
    const wet = ctx.createGain()
    const convolver = ctx.createConvolver()
    const damp = ctx.createBiquadFilter()
    damp.type = 'lowpass'
    const output = ctx.createGain()

    input.connect(dry).connect(output)
    input.connect(convolver).connect(damp).connect(wet).connect(output)

    const state = { size: 2.4, decay: 3 }
    const regenIR = () => { convolver.buffer = buildImpulse(ctx, state.size, state.decay) }
    regenIR()

    const params: Record<string, number> = {}
    manifest.params.forEach(p => (params[p.id] = p.default))

    const setParam = (id: string, v: number) => {
      params[id] = v
      const now = ctx.currentTime
      if (id === 'mix') {
        dry.gain.setTargetAtTime(1 - v, now, 0.02)
        wet.gain.setTargetAtTime(v, now, 0.02)
      } else if (id === 'damp') {
        damp.frequency.setTargetAtTime(v, now, 0.02)
      } else if (id === 'size') {
        state.size = v; regenIR()
      } else if (id === 'decay') {
        state.decay = v; regenIR()
      }
    }
    manifest.params.forEach(p => setParam(p.id, p.default))

    return {
      instanceId: opts?.instanceId ?? makeInstanceId(manifest.id),
      manifest, input, output, params, bypassed: false, setParam,
      dispose: () => {
        [input, dry, wet, convolver, damp, output].forEach(n => { try { n.disconnect() } catch {} })
      },
    }
  },
}

export default plugin
