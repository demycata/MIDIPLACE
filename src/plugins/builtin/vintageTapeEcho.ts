import type { PluginModule, PluginInstance, PluginManifest } from '../../types/plugin'
import { makeInstanceId } from '../../types/plugin'

/**
 * Vintage Tape Echo — DelayNode con feedback + filtro pasabajos en el loop
 * (emula pérdida de agudos por cada repetición, característico de cinta).
 * El "wow/flutter" se simula con LFO sumando a delayTime.
 */
const manifest: PluginManifest = {
  id: 'synthstation.vintage-tape-echo',
  name: 'Vintage Tape Echo',
  vendor: 'SynthStation',
  version: '1.0.0',
  type: 'effect',
  category: 'Delay',
  tags: ['Delay', 'Piano', 'Guitarra', 'Bajo'],
  description: 'Delay analógico con degradación de cinta y wow/flutter.',
  price: 0,
  rating: 4.9,
  downloads: 18400,
  icon: 'Clock',
  params: [
    { id: 'time',     label: 'Time',     min: 20,   max: 1200,  default: 420,  unit: 'ms' },
    { id: 'feedback', label: 'Feedback', min: 0,    max: 0.95,  default: 0.4,  unit: '%' },
    { id: 'tone',     label: 'Tone',     min: 1500, max: 10000, default: 4200, unit: 'hz', taper: 'log' },
    { id: 'flutter',  label: 'Flutter',  min: 0,    max: 1,     default: 0.2,  unit: '%' },
    { id: 'mix',      label: 'Mix',      min: 0,    max: 1,     default: 0.35, unit: '%' },
  ],
}

const plugin: PluginModule = {
  manifest,
  async create(ctx, opts): Promise<PluginInstance> {
    const input = ctx.createGain()
    const dry = ctx.createGain()
    const wet = ctx.createGain()
    const delay = ctx.createDelay(2.0)
    const fb = ctx.createGain()
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'
    const output = ctx.createGain()

    // Wow/flutter
    const lfo = ctx.createOscillator(); lfo.type = 'sine'; lfo.frequency.value = 4.5
    const lfoGain = ctx.createGain(); lfoGain.gain.value = 0 // controlado por flutter param
    lfo.connect(lfoGain).connect(delay.delayTime)
    lfo.start()

    input.connect(dry).connect(output)
    input.connect(delay)
    delay.connect(lp).connect(fb).connect(delay) // feedback loop post-filter
    lp.connect(wet).connect(output)

    const params: Record<string, number> = {}
    manifest.params.forEach(p => (params[p.id] = p.default))

    const setParam = (id: string, v: number) => {
      params[id] = v
      const now = ctx.currentTime
      switch (id) {
        case 'time':     delay.delayTime.setTargetAtTime(v / 1000, now, 0.05); break
        case 'feedback': fb.gain.setTargetAtTime(v, now, 0.02); break
        case 'tone':     lp.frequency.setTargetAtTime(v, now, 0.02); break
        case 'flutter':  lfoGain.gain.setTargetAtTime(v * 0.005, now, 0.05); break
        case 'mix':
          dry.gain.setTargetAtTime(1 - v, now, 0.02)
          wet.gain.setTargetAtTime(v, now, 0.02)
          break
      }
    }
    manifest.params.forEach(p => setParam(p.id, p.default))

    return {
      instanceId: opts?.instanceId ?? makeInstanceId(manifest.id),
      manifest, input, output, params, bypassed: false, setParam,
      dispose: () => {
        try { lfo.stop() } catch {}
        ;[input, dry, wet, delay, fb, lp, lfo, lfoGain, output]
          .forEach(n => { try { (n as AudioNode).disconnect() } catch {} })
      },
    }
  },
}

export default plugin
