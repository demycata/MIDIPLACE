/**
 * Autotune — pitch correction por escala.
 *
 * DSP en AudioWorklet (processor.js): YIN para estimar F0 + pitch-shift
 * granular overlap-add con dos granos Hann.
 *
 * Params:
 *   key     → nota raíz (entero 0=C … 11=B). Renderizado como <select>.
 *   scale   → 0=cromática, 1=mayor, 2=menor. Renderizado como <select>.
 *   amount  → 0..1 mezcla dry/wet.
 *   speed   → 0.01..1 velocidad del retune (1 = rígido "T-Pain", bajo = natural).
 */

const WORKLET_URL = new URL('./processor.js', import.meta.url).href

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
    version: '1.1.0',
    type: 'effect',
    vendor: 'MIDIPLACE Core',
    category: 'Pitch',
    description: 'Corrige pitch hacia la nota seleccionada dentro de la escala (cromática/mayor/menor).',
    icon: 'Activity',
    tags: ['Pitch', 'Voz', 'Guitarra'],

    params: [
      {
        name: 'key',
        label: 'Nota',
        type: 'int',
        default: 0,
        min: 0,
        max: 11,
        options: ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'],
      },
      {
        name: 'scale',
        label: 'Escala',
        type: 'int',
        default: 1,
        min: 0,
        max: 2,
        options: ['Cromática', 'Mayor', 'Menor'],
      },
      { name: 'amount', label: 'Amount', type: 'float', default: 1.0, min: 0,    max: 1, unit: '%' },
      { name: 'speed',  label: 'Speed',  type: 'float', default: 0.8, min: 0.01, max: 1, unit: ''  },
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

      // Inicializa params en el worklet.
      const discrete = new Set(['key', 'scale'])
      for (const name of ['key', 'scale', 'amount', 'speed']) {
        const ap = node.parameters.get(name)
        if (ap && typeof params[name] === 'number') {
          ap.value = discrete.has(name) ? (params[name] | 0) : params[name]
        }
      }

      input.connect(node).connect(output)

      return {
        input,
        output,
        setParam(name, value) {
          const ap = node.parameters.get(name)
          if (!ap) return
          const t = audioContext.currentTime
          // key/scale son discretos → snap instantáneo (sin ramp).
          if (discrete.has(name)) {
            ap.setValueAtTime(value | 0, t)
          } else {
            ap.setTargetAtTime(value, t, 0.01)
          }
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
