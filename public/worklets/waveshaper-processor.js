/**
 * WaveshaperProcessor — distorsión asimétrica "tube-like".
 * Corre en el AudioWorkletGlobalScope (hilo dedicado de audio, prioridad RT).
 * process() es llamado cada 128 frames (~2.6ms @ 48kHz).
 *
 * Implementa un softclip estilo Chebyshev + tilt para emular una válvula:
 *   y = (1 + k) * x / (1 + k * |x|)       con k = 2·drive / (1 - drive)
 * Esto es continuamente diferenciable → menos aliasing que hard-clip.
 */
class WaveshaperProcessor extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [
      { name: 'drive', defaultValue: 0.3, minValue: 0, maxValue: 0.98, automationRate: 'a-rate' },
      { name: 'tone',  defaultValue: 0.5, minValue: 0, maxValue: 1,    automationRate: 'k-rate' },
      { name: 'mix',   defaultValue: 1.0, minValue: 0, maxValue: 1,    automationRate: 'k-rate' },
      { name: 'level', defaultValue: 0.8, minValue: 0, maxValue: 2,    automationRate: 'k-rate' },
    ]
  }

  constructor() {
    super()
    // Filtro 1-pole lowpass por canal, usado como "tone" post-distorsión
    this._lpState = [0, 0]
  }

  process(inputs, outputs, params) {
    const input = inputs[0]
    const output = outputs[0]
    if (!input || input.length === 0) return true

    const driveArr = params.drive
    const tone = params.tone[0]
    const mix = params.mix[0]
    const level = params.level[0]

    // Tone: coeficiente de 1-pole LP. tone=1 → pasa todo (sin LP), tone=0 → muy filtrado.
    const cutoffNorm = 0.05 + 0.95 * tone
    const a = Math.exp(-2 * Math.PI * cutoffNorm * 0.25)

    for (let ch = 0; ch < output.length; ch++) {
      const inCh = input[ch] || input[0]
      const outCh = output[ch]
      if (!inCh) continue
      let lp = this._lpState[ch] || 0
      for (let i = 0; i < outCh.length; i++) {
        const drive = driveArr.length > 1 ? driveArr[i] : driveArr[0]
        const k = (2 * drive) / Math.max(1e-4, 1 - drive)
        const x = inCh[i]
        const shaped = ((1 + k) * x) / (1 + k * Math.abs(x))
        // Tone stage
        lp = (1 - a) * shaped + a * lp
        const y = shaped * 0.6 + lp * 0.4
        outCh[i] = level * (x * (1 - mix) + y * mix)
      }
      this._lpState[ch] = lp
    }
    return true
  }
}

registerProcessor('waveshaper-processor', WaveshaperProcessor)
