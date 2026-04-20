/**
 * Vibrato — plugin de ejemplo para el estándar MIDIPLACE Plugin v1.
 *
 * DSP: un DelayNode corto cuyo delayTime es modulado por un LFO
 *   (OscillatorNode seno) a través de un GainNode que fija la profundidad.
 *
 *   input ──► delay ──► output
 *               ▲
 *   LFO ──► depth ──┘   (LFO.connect(depth).connect(delay.delayTime))
 *
 *  - rate  → frecuencia del LFO en Hz (0.1 – 10)
 *  - depth → profundidad de modulación en segundos (0 – 0.01 = 0 – 10 ms)
 *
 * El plugin no agrega mix seco/húmedo a propósito: el pitch-shift periódico
 * característico del vibrato requiere 100% wet. Si querés chorus, mezclás
 * con el seco por fuera.
 */

export function createPlugin() {
  return {
    id: 'midiplace.vibrato',
    name: 'Vibrato',
    version: '1.0.0',
    type: 'effect',
    vendor: 'MIDIPLACE Core',
    category: 'Modulation',
    description: 'LFO modulando un delay corto — vibrato natural.',
    icon: 'Waves',
    tags: ['Modulation', 'Guitarra', 'Voz'],

    params: [
      { name: 'rate',  label: 'Rate',  type: 'float', default: 5.0,   min: 0.1, max: 10.0, unit: 'hz' },
      { name: 'depth', label: 'Depth', type: 'float', default: 0.003, min: 0,   max: 0.01, unit: 's'  },
    ],

    createNode(audioContext, params) {
      const input  = audioContext.createGain()
      const output = audioContext.createGain()

      // Delay base muy corto. El offset constante evita que delayTime sea 0 (click).
      const baseDelay = 0.005
      const delay = audioContext.createDelay(0.1)
      delay.delayTime.value = baseDelay

      // LFO + depth gain modulan delayTime alrededor de baseDelay.
      const lfo = audioContext.createOscillator()
      lfo.type = 'sine'
      lfo.frequency.value = params.rate

      const depthGain = audioContext.createGain()
      depthGain.gain.value = params.depth

      lfo.connect(depthGain).connect(delay.delayTime)
      input.connect(delay).connect(output)
      lfo.start()

      return {
        input,
        output,

        setParam(name, value) {
          const t = audioContext.currentTime
          if (name === 'rate')  lfo.frequency.setTargetAtTime(value, t, 0.01)
          if (name === 'depth') depthGain.gain.setTargetAtTime(value, t, 0.01)
        },

        dispose() {
          try { lfo.stop() } catch {}
          try { lfo.disconnect() } catch {}
          try { depthGain.disconnect() } catch {}
          try { delay.disconnect() } catch {}
          try { input.disconnect() } catch {}
          try { output.disconnect() } catch {}
        },
      }
    },
  }
}
