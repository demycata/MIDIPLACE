/**
 * autotune-processor — pitch correction por autocorrelación + resampling granular.
 *
 * Pipeline por block (128 frames):
 *   1. Escribe input al ring buffer (8192 samples ≈ 170 ms @ 48 kHz).
 *   2. Cada N blocks, estima F0 con autocorrelación normalizada en un frame
 *      de análisis (2048 samples) tomado antes del writeHead.
 *   3. Cuantiza F0 a la escala seleccionada (cromática / mayor / menor) relativa a `key`.
 *   4. Calcula ratio = targetF0 / F0, suaviza con one-pole (τ = `speed`).
 *   5. Sintetiza output leyendo el ring buffer a readRate = ratio, con dos granos
 *      Hann-windowed desfasados para evitar clicks (PSOLA simplificado, sin F0 sync).
 *   6. Crossfade seco/húmedo por `amount`.
 *
 * Limitaciones asumidas:
 *   - Monofónico. En polifonía el pitch detector va a engancharse al fundamental
 *     más fuerte, lo cual en la práctica suena a "chorus raro".
 *   - Rango útil: 70–1200 Hz. Fuera de eso bypass automático.
 *   - La latencia percibida es ~grainSize/2 (~21 ms).
 */

const SCALES = {
  0: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],   // chromatic
  1: [0, 2, 4, 5, 7, 9, 11],                     // major
  2: [0, 2, 3, 5, 7, 8, 10],                     // minor
}

class AutotuneProcessor extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [
      { name: 'key',    defaultValue: 0, minValue: 0,     maxValue: 11,  automationRate: 'k-rate' },
      { name: 'scale',  defaultValue: 0, minValue: 0,     maxValue: 2,   automationRate: 'k-rate' },
      { name: 'amount', defaultValue: 1, minValue: 0,     maxValue: 1,   automationRate: 'k-rate' },
      { name: 'speed',  defaultValue: 0.2, minValue: 0.01, maxValue: 1,  automationRate: 'k-rate' },
    ]
  }

  constructor() {
    super()
    this.bufSize = 8192
    this.buf = new Float32Array(this.bufSize)
    this.writePos = 0

    this.frameSize = 2048
    this.frame = new Float32Array(this.frameSize)

    this.detectEvery = 4 // cada 4 blocks = ~11 ms @ 48 kHz
    this.blockCount = 0
    this.currentRatio = 1
    this.targetRatio = 1

    this.grainSize = 1024
    this.readPosA = 0
    this.readPosB = this.grainSize / 2
  }

  /**
   * Autocorrelación normalizada, busca el lag que maximiza la correlación
   * dentro del rango de pitch humano (~70–1200 Hz).
   */
  detectPitch(buf) {
    const sr = sampleRate
    const minLag = Math.floor(sr / 1200)
    const maxLag = Math.floor(sr / 70)

    // RMS gate — evita estimar pitch en silencio
    let rms = 0
    for (let i = 0; i < buf.length; i++) rms += buf[i] * buf[i]
    rms = Math.sqrt(rms / buf.length)
    if (rms < 0.01) return 0

    let bestLag = 0
    let bestCorr = 0
    let prevCorr = 0
    let rising = false

    for (let lag = minLag; lag < maxLag; lag++) {
      let sum = 0
      let normA = 0
      let normB = 0
      for (let i = 0; i < buf.length - lag; i++) {
        sum += buf[i] * buf[i + lag]
        normA += buf[i] * buf[i]
        normB += buf[i + lag] * buf[i + lag]
      }
      const corr = sum / (Math.sqrt(normA * normB) + 1e-9)

      // Primer peak local con corr > 0.5 gana (evita el pico trivial en lag=0)
      if (corr > 0.5 && corr < prevCorr && rising) {
        // pico en el lag anterior
        bestLag = lag - 1
        bestCorr = prevCorr
        break
      }
      if (corr > prevCorr) rising = true
      else rising = false
      prevCorr = corr
      if (corr > bestCorr) { bestCorr = corr; bestLag = lag }
    }

    if (bestCorr < 0.5) return 0
    return sr / bestLag
  }

  quantizeToScale(freq, key, scaleIdx) {
    const scale = SCALES[scaleIdx] ?? SCALES[0]
    const midi = 69 + 12 * Math.log2(freq / 440)
    const rel = ((midi - key) % 12 + 12) % 12
    let bestDeg = scale[0]
    let bestDist = 12
    for (const deg of scale) {
      let d = Math.abs(rel - deg)
      if (d > 6) d = 12 - d
      if (d < bestDist) { bestDist = d; bestDeg = deg }
    }
    const octaveFloor = Math.floor((midi - key) / 12) * 12
    const targetMidi = key + octaveFloor + bestDeg
    return 440 * Math.pow(2, (targetMidi - 69) / 12)
  }

  readAt(floatIdx) {
    const n = this.bufSize
    const i0 = Math.floor(floatIdx) % n
    const i1 = (i0 + 1) % n
    const frac = floatIdx - Math.floor(floatIdx)
    const a = this.buf[(i0 + n) % n]
    const b = this.buf[(i1 + n) % n]
    return a + (b - a) * frac
  }

  process(inputs, outputs, parameters) {
    const input = inputs[0]?.[0]
    const output = outputs[0]?.[0]
    if (!output) return true

    const blockSize = output.length

    // passthrough puro si no hay input
    if (!input) {
      output.fill(0)
      return true
    }

    // write to ring
    for (let i = 0; i < blockSize; i++) {
      this.buf[this.writePos] = input[i]
      this.writePos = (this.writePos + 1) % this.bufSize
    }

    // detección cada N blocks
    this.blockCount++
    if (this.blockCount >= this.detectEvery) {
      this.blockCount = 0
      // snapshot frame antes del writeHead
      const start = (this.writePos - this.frameSize + this.bufSize) % this.bufSize
      for (let i = 0; i < this.frameSize; i++) {
        this.frame[i] = this.buf[(start + i) % this.bufSize]
      }
      const f0 = this.detectPitch(this.frame)
      if (f0 > 0) {
        const target = this.quantizeToScale(
          f0,
          parameters.key[0] | 0,
          parameters.scale[0] | 0
        )
        this.targetRatio = target / f0
      } else {
        this.targetRatio = 1
      }
    }

    // one-pole hacia targetRatio según `speed` (0.01..1)
    const speed = parameters.speed[0]
    const tau = 1 - Math.exp(-1 / Math.max(1, (1 / speed) * (blockSize / 128)))
    this.currentRatio += (this.targetRatio - this.currentRatio) * tau

    // sanity clamp
    const rate = Math.max(0.5, Math.min(2.0, this.currentRatio))
    const amount = parameters.amount[0]

    // leer desde N samples atrás para tener headroom de resampling
    const latencySamples = this.grainSize
    const readOriginA = (this.writePos - latencySamples - this.readPosA + this.bufSize) % this.bufSize
    const readOriginB = (this.writePos - latencySamples - this.readPosB + this.bufSize) % this.bufSize

    for (let i = 0; i < blockSize; i++) {
      // windows Hann sincronizadas al grano
      const phaseA = (this.readPosA % this.grainSize) / this.grainSize
      const phaseB = (this.readPosB % this.grainSize) / this.grainSize
      const winA = 0.5 - 0.5 * Math.cos(2 * Math.PI * phaseA)
      const winB = 0.5 - 0.5 * Math.cos(2 * Math.PI * phaseB)

      const srcA = (readOriginA + this.readPosA + this.bufSize) % this.bufSize
      const srcB = (readOriginB + this.readPosB + this.bufSize) % this.bufSize

      const wet = this.readAt(srcA) * winA + this.readAt(srcB) * winB
      const dry = input[i]
      output[i] = dry * (1 - amount) + wet * amount

      this.readPosA += rate
      this.readPosB += rate
      if (this.readPosA >= this.grainSize) this.readPosA -= this.grainSize
      if (this.readPosB >= this.grainSize) this.readPosB -= this.grainSize
    }

    return true
  }
}

registerProcessor('autotune-processor', AutotuneProcessor)
