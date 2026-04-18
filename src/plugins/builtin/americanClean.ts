import type { PluginModule, PluginInstance, PluginManifest } from '../../types/plugin'
import { makeInstanceId } from '../../types/plugin'

/**
 * American Clean — amp limpio tipo Fender con "scooped mids" y headroom alto.
 */
const manifest: PluginManifest = {
  id: 'cleantone.american-clean',
  name: 'American Clean',
  vendor: 'CleanTone',
  version: '1.0.0',
  type: 'amp',
  category: 'Amplificador',
  tags: ['Amplificador', 'Guitarra'],
  description: 'Fender-style clean con brillo pristino. Jazz y country.',
  price: 0,
  rating: 4.8,
  downloads: 19300,
  icon: 'Waves',
  params: [
    { id: 'volume',   label: 'VOLUME',   min: 0, max: 100, default: 55, unit: '%' },
    { id: 'bass',     label: 'BASS',     min: 0, max: 100, default: 55, unit: '%' },
    { id: 'treble',   label: 'TREBLE',   min: 0, max: 100, default: 65, unit: '%' },
    { id: 'bright',   label: 'BRIGHT',   min: 0, max: 1,   default: 0.5, unit: '%' },
    { id: 'master',   label: 'MASTER',   min: 0, max: 100, default: 75, unit: '%' },
  ],
}

const softCurve = (amt: number, n = 1024) => {
  const c = new Float32Array(n)
  const k = 0.5 + amt * 3
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / n - 1
    c[i] = Math.tanh(k * x) / Math.tanh(k)
  }
  return c
}

const plugin: PluginModule = {
  manifest,
  async create(ctx, opts): Promise<PluginInstance> {
    const input = ctx.createGain()
    const vol = ctx.createGain()
    const shaper = ctx.createWaveShaper(); shaper.oversample = '2x'; shaper.curve = softCurve(0.1)
    const bass = ctx.createBiquadFilter(); bass.type = 'lowshelf'; bass.frequency.value = 150
    const treble = ctx.createBiquadFilter(); treble.type = 'highshelf'; treble.frequency.value = 3000
    const scoop = ctx.createBiquadFilter(); scoop.type = 'peaking'; scoop.frequency.value = 800; scoop.Q.value = 1; scoop.gain.value = -2
    const bright = ctx.createBiquadFilter(); bright.type = 'highshelf'; bright.frequency.value = 5000
    const cab = ctx.createBiquadFilter(); cab.type = 'lowpass'; cab.frequency.value = 7000
    const master = ctx.createGain()
    const output = ctx.createGain()

    input.connect(vol).connect(shaper).connect(bass).connect(treble)
         .connect(scoop).connect(bright).connect(cab).connect(master).connect(output)

    const params: Record<string, number> = {}
    manifest.params.forEach(p => (params[p.id] = p.default))

    const setParam = (id: string, v: number) => {
      params[id] = v
      const now = ctx.currentTime
      switch (id) {
        case 'volume': vol.gain.setTargetAtTime(0.5 + v / 50, now, 0.01); break
        case 'bass':   bass.gain.setTargetAtTime((v - 50) * 0.2, now, 0.02); break
        case 'treble': treble.gain.setTargetAtTime((v - 50) * 0.24, now, 0.02); break
        case 'bright': bright.gain.setTargetAtTime(v * 6, now, 0.02); break
        case 'master': master.gain.setTargetAtTime((v / 100) * 1.3, now, 0.02); break
      }
    }
    manifest.params.forEach(p => setParam(p.id, p.default))

    return {
      instanceId: opts?.instanceId ?? makeInstanceId(manifest.id),
      manifest, input, output, params, bypassed: false, setParam,
      dispose: () => {
        [input, vol, shaper, bass, treble, scoop, bright, cab, master, output]
          .forEach(n => { try { (n as AudioNode).disconnect() } catch {} })
      },
    }
  },
}

export default plugin
