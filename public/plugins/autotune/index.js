/**
 * Autotune — pitch correction por escala.
 *
 * Usa un AudioWorklet para detección de pitch (autocorrelación) y resampling
 * granular. Ver processor.js para el DSP.
 *
 * Params:
 *   key     → nota raíz (0=C ... 11=B)
 *   scale   → 0=cromática, 1=mayor, 2=menor
 *   amount  → 0..1 (0 = dry, 1 = full corrected)
 *   speed   → 0..1 velocidad del retune (1 = rígido tipo T-Pain, 0.05 = natural)
 */

// URL del worklet relativa al propio módulo. `import.meta.url` resuelve la
// ubicación real del plugin en runtime → permite que este plugin viva en
// cualquier origen sin saberlo de antemano.
const WORKLET_URL = new URL('./processor.js', import.meta.url).href

// Caché por AudioContext — evita re-addModule si se instancia más de una vez.
const loadedFor = new WeakSet()

async function ensureWorklet(ctx) {
  if (loadedFor.has(ctx)) return
  await ctx.audioWorklet.addModule(WORKLET_URL)
  loadedFor.add(ctx)
}

export function createPlugin() {
  return {
    id: 'midiplace.autotune',
    name: 'Autotune',
    version: '1.0.0',
    type: 'effect',
    vendor: 'MIDIPLACE Core',
    category: 'Pitch',
    description: 'Corrige pitch hacia la escala seleccionada (cromática/mayor/menor).',
    icon: 'Activity',
    tags: ['Pitch', 'Voz', 'Guitarra'],

    params: [
      { name: 'key',    label: 'Key',    type: 'float', default: 0,   min: 0,    max: 11,   unit: '' },
      { name: 'scale',  label: 'Scale',  type: 'float', default: 1,   min: 0,    max: 2,    unit: '' },
      { name: 'amount', label: 'Amount', type: 'float', default: 1.0, min: 0,    max: 1,    unit: '%' },
      { name: 'speed',  label: 'Speed',  type: 'float', default: 0.8, min: 0.01, max: 1,    unit: '' },
    ],

    async createNode(audioContext, params) {
      await ensureWorklet(audioContext)

      const input  = audioContext.createGain()
      const output = audioContext.createGain()

      const node = new AudioWorkletNode(audioContext, 'autotune-processor', {
        numberOfInputs: 1,
        numberOfOutputs: 1,
        outputChannelCount: [1],
      })

      // inicializa params en el worklet
      for (const key of ['key', 'scale', 'amount', 'speed']) {
        const ap = node.parameters.get(key)
        if (ap && typeof params[key] === 'number') ap.value = params[key]
      }

      input.connect(node).connect(output)

      return {
        input,
        output,
        setParam(name, value) {
          const ap = node.parameters.get(name)
          if (ap) ap.setTargetAtTime(value, audioContext.currentTime, 0.01)
        },
        dispose() {
          try { input.disconnect() } catch {}
          try { node.disconnect() } catch {}
          try { output.disconnect() } catch {}
        },
      }
    },
  }
}
