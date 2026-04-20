import type { PluginModule, PluginInstance, PluginManifest } from '../../types/plugin'
import { makeInstanceId } from '../../types/plugin'

/**
 * British Stack — amp-sim tipo Marshall con 4×12.
 * Arquitectura: preamp gain → WaveShaper (tanh) → 4-band EQ → cabinet sim (lowpass+notch) → master.
 */
const manifest: PluginManifest = {
  id: 'synthstation.british-stack',
  name: 'British Stack',
  vendor: 'SynthStation',
  version: '1.0.0',
  type: 'amp',
  category: 'Amplificador',
  tags: ['Amplificador', 'Guitarra'],
  description: 'Amp Marshall-style con cab 4×12. Tono clásico de rock.',
  price: 0,
  rating: 4.9,
  downloads: 25600,
  icon: 'Amp',
  params: [
    { id: 'gain',     label: 'GAIN',     min: 0, max: 100, default: 60, unit: '%' },
    { id: 'bass',     label: 'BASS',     min: 0, max: 100, default: 50, unit: '%' },
    { id: 'mid',      label: 'MID',      min: 0, max: 100, default: 60, unit: '%' },
    { id: 'treble',   label: 'TREBLE',   min: 0, max: 100, default: 55, unit: '%' },
    { id: 'presence', label: 'PRESENCE', min: 0, max: 100, default: 50, unit: '%' },
    { id: 'master',   label: 'MASTER',   min: 0, max: 100, default: 70, unit: '%' },
  ],
}

// WaveShaper curve — tanh saturation
const makeCurve = (amount: number, n = 2048) => {
  const curve = new Float32Array(n)
  const k = amount * 10 + 1
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / n - 1
    curve[i] = Math.tanh(k * x) / Math.tanh(k)
  }
  return curve
}

const plugin: PluginModule = {
  manifest,
  async create(ctx, opts): Promise<PluginInstance> {
    const input = ctx.createGain()
    const preamp = ctx.createGain()
    const shaper = ctx.createWaveShaper()
    shaper.oversample = '4x' // clave anti-aliasing

    const bass = ctx.createBiquadFilter()
    bass.type = 'lowshelf'; bass.frequency.value = 120
    const mid = ctx.createBiquadFilter()
    mid.type = 'peaking'; mid.frequency.value = 700; mid.Q.value = 0.9
    const treble = ctx.createBiquadFilter()
    treble.type = 'highshelf'; treble.frequency.value = 3200
    const presence = ctx.createBiquadFilter()
    presence.type = 'peaking'; presence.frequency.value = 4500; presence.Q.value = 1.4

    // Cabinet sim: rolloff ~5kHz + notch 400Hz (caracter 4×12)
    const cabLP = ctx.createBiquadFilter()
    cabLP.type = 'lowpass'; cabLP.frequency.value = 5500; cabLP.Q.value = 0.5
    const cabNotch = ctx.createBiquadFilter()
    cabNotch.type = 'peaking'; cabNotch.frequency.value = 400; cabNotch.Q.value = 2; cabNotch.gain.value = -4

    const master = ctx.createGain()
    const output = ctx.createGain()

    input.connect(preamp)
         .connect(shaper)
         .connect(bass)
         .connect(mid)
         .connect(treble)
         .connect(presence)
         .connect(cabLP)
         .connect(cabNotch)
         .connect(master)
         .connect(output)

    const params: Record<string, number> = {}
    manifest.params.forEach(p => (params[p.id] = p.default))

    const setParam = (id: string, v: number) => {
      params[id] = v
      const now = ctx.currentTime
      switch (id) {
        case 'gain':
          preamp.gain.setTargetAtTime(0.5 + (v / 100) * 8, now, 0.01)
          shaper.curve = makeCurve(v / 100)
          break
        case 'bass':     bass.gain.setTargetAtTime((v - 50) * 0.3, now, 0.02); break
        case 'mid':      mid.gain.setTargetAtTime((v - 50) * 0.24, now, 0.02); break
        case 'treble':   treble.gain.setTargetAtTime((v - 50) * 0.3, now, 0.02); break
        case 'presence': presence.gain.setTargetAtTime((v - 50) * 0.2, now, 0.02); break
        case 'master':   master.gain.setTargetAtTime((v / 100) * 1.5, now, 0.02); break
      }
    }
    manifest.params.forEach(p => setParam(p.id, p.default))

    return {
      instanceId: opts?.instanceId ?? makeInstanceId(manifest.id),
      manifest, input, output, params, bypassed: false, setParam,
      dispose: () => {
        [input, preamp, shaper, bass, mid, treble, presence, cabLP, cabNotch, master, output]
          .forEach(n => { try { (n as AudioNode).disconnect() } catch {} })
      },
    }
  },
}

export default plugin
