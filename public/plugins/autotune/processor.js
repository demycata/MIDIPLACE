/**
 * autotune-processor — pitch correction por YIN + pitch-shift granular overlap-add.
 *
 * Pipeline por block (128 frames):
 *   1. Escribe input al ring buffer.
 *   2. Cada `detectInterval` muestras estima F0 sobre `frameSize` muestras
 *      usando la difference function de YIN + interpolación parabólica.
 *   3. Cuantiza a la escala seleccionada (cromática / mayor / menor) anclada en `key`.
 *   4. Calcula ratio = targetF0 / F0 y suaviza con one-pole (τ dependiente de `speed`).
 *   5. Sintetiza salida con dos granos Hann de `grainSize` muestras, desfasados 180º.
 *      Cada grano avanza su puntero de lectura en `ratio` por muestra de salida;
 *      al completar el grano se resetea a (writePos - grainSize), garantizando que
 *      siempre hay audio válido por leer.
 *   6. Crossfade dry/wet con `amount`.
 *
 * Limitaciones:
 *   - Monofónico. En polifonía el detector se engancha al fundamental más fuerte.
 *   - Rango útil ~70–1100 Hz.
 *   - Latencia percibida ≈ grainSize/2 ≈ 21 ms @ 48 kHz.
 */

const SCALES = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], // 0: cromática
  [0, 2, 4, 5, 7, 9, 11],                   // 1: mayor
  [0, 2, 3, 5, 7, 8, 10],                   // 2: menor
]

class AutotuneProcessor extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [
      { name: 'key',    defaultValue: 0,   minValue: 0,    maxValue: 11, automationRate: 'k-rate' },
      { name: 'scale',  defaultValue: 1,   minValue: 0,    maxValue: 2,  automationRate: 'k-rate' },
      { name: 'amount', defaultValue: 1.0, minValue: 0,    maxValue: 1,  automationRate: 'k-rate' },
      { name: 'speed',  defaultValue: 0.8, minValue: 0.01, maxValue: 1,  automationRate: 'k-rate' },
    ]
  }

  constructor() {
    super()

    // Ring buffer del input.
    this.bufSize = 8192
    this.buf = new Float32Array(this.bufSize)
    this.writePos = 0

    // Análisis de pitch.
    this.frameSize = 1024
    this.frame = new Float32Array(this.frameSize)

    this.minLag = Math.max(2, Math.floor(sampleRate / 1100))
    this.maxLag = Math.min(this.frameSize / 2 - 1, Math.floor(sampleRate / 70))
    // YIN scratch (preallocado — nada de new en audio thread).
    this.diff = new Float32Array(this.maxLag + 2)
    this.dNorm = new Float32Array(this.maxLag + 2)

    // Corremos YIN cada ~20 ms.
    this.detectInterval = Math.floor(sampleRate * 0.02)
    this.samplesSinceDetect = 0

    this.currentRatio = 1
    this.targetRatio = 1
    this.haveF0 = false

    // Pitch-shifter granular.
    this.grainSize = 1024
    this.phaseA = 0
    this.phaseB = 0.5
    this.readA = 0
    this.readB = 0
    this.invGrain = 1 / this.grainSize
  }

  /**
   * YIN difference function + cumulative mean normalized (paso 1–3 del paper),
   * + búsqueda del primer mínimo bajo umbral + interpolación parabólica.
   * Retorna F0 en Hz o 0 si no hay pitch confiable.
   */
  detectPitch() {
    const buf = this.frame
    const N = buf.length

    // Gate por energía — no estimamos pitch sobre silencio/ruido bajo.
    let energy = 0
    for (let i = 0; i < N; i++) energy += buf[i] * buf[i]
    if (energy / N < 1e-5) return 0

    const minLag = this.minLag
    const maxLag = this.maxLag
    const d = this.diff
    const dN = this.dNorm

    // Difference function.
    d[0] = 0
    for (let lag = 1; lag <= maxLag; lag++) {
      let sum = 0
      const limit = N - lag
      for (let i = 0; i < limit; i++) {
        const x = buf[i] - buf[i + lag]
        sum += x * x
      }
      d[lag] = sum
    }

    // Cumulative mean normalized difference.
    dN[0] = 1
    let running = 0
    for (let lag = 1; lag <= maxLag; lag++) {
      running += d[lag]
      dN[lag] = running > 0 ? d[lag] * lag / running : 1
    }

    // Primer mínimo local bajo umbral.
    const threshold = 0.15
    let tau = -1
    for (let lag = minLag; lag < maxLag; lag++) {
      if (dN[lag] < threshold) {
        while (lag + 1 < maxLag && dN[lag + 1] < dN[lag]) lag++
        tau = lag
        break
      }
    }

    // Fallback: mínimo global si nada cruzó el umbral (típico en notas ruidosas).
    if (tau < 0) {
      let minVal = Infinity
      for (let lag = minLag; lag < maxLag; lag++) {
        if (dN[lag] < minVal) { minVal = dN[lag]; tau = lag }
      }
      if (minVal > 0.5) return 0
    }

    // Interpolación parabólica para precisión sub-muestra.
    let refined = tau
    if (tau > minLag && tau < maxLag) {
      const a = dN[tau - 1]
      const b = dN[tau]
      const c = dN[tau + 1]
      const denom = 2 * (a - 2 * b + c)
      if (Math.abs(denom) > 1e-9) {
        const shift = (a - c) / denom
        if (shift > -1 && shift < 1) refined = tau + shift
      }
    }

    return sampleRate / refined
  }

  quantizeRatio(freq, key, scaleIdx) {
    const scale = SCALES[scaleIdx] ?? SCALES[0]
    const midi = 69 + 12 * Math.log2(freq / 440)
    const rel = ((midi - key) % 12 + 12) % 12

    let bestDeg = scale[0]
    let bestDist = 12
    for (let i = 0; i < scale.length; i++) {
      const deg = scale[i]
      let dist = Math.abs(rel - deg)
      if (dist > 6) dist = 12 - dist
      if (dist < bestDist) { bestDist = dist; bestDeg = deg }
    }

    // Elegir la octava más cercana: escoger entre bestDeg y bestDeg±12.
    const candidates = [bestDeg - 12, bestDeg, bestDeg + 12]
    let chosen = bestDeg
    let chosenDist = 12
    for (const c of candidates) {
      const dist = Math.abs(rel - c)
      if (dist < chosenDist) { chosenDist = dist; chosen = c }
    }

    // 2^(semitonos/12) — ratio de reproducción para alcanzar la nota objetivo.
    return Math.pow(2, (chosen - rel) / 12)
  }

  // Lectura interpolada desde ring buffer.
  readAt(floatIdx) {
    const n = this.bufSize
    let pos = floatIdx % n
    if (pos < 0) pos += n
    const i0 = Math.floor(pos)
    const i1 = (i0 + 1) % n
    const frac = pos - i0
    const a = this.buf[i0]
    const b = this.buf[i1]
    return a + (b - a) * frac
  }

  process(inputs, outputs, parameters) {
    const inCh = inputs[0]?.[0]
    const outCh = outputs[0]?.[0]
    if (!outCh) return true

    const blockSize = outCh.length

    // Si no hay input (canal silencio) rellenamos 0 y seguimos.
    if (!inCh) {
      outCh.fill(0)
      return true
    }

    const amount = parameters.amount[0]
    const speed = parameters.speed[0]

    // Tiempo de smoothing del ratio: τ entre ~1 ms (speed=1, T-Pain) y ~400 ms (speed≈0).
    const tauSamples = sampleRate * (0.001 + (1 - speed) * (1 - speed) * 0.4)
    const alpha = 1 - Math.exp(-1 / Math.max(1, tauSamples))

    for (let i = 0; i < blockSize; i++) {
      // 1. Escribir input.
      this.buf[this.writePos] = inCh[i]
      this.writePos = (this.writePos + 1) % this.bufSize

      // 2. Detección periódica.
      this.samplesSinceDetect++
      if (this.samplesSinceDetect >= this.detectInterval) {
        this.samplesSinceDetect = 0
        const start = (this.writePos - this.frameSize + this.bufSize) % this.bufSize
        for (let j = 0; j < this.frameSize; j++) {
          this.frame[j] = this.buf[(start + j) % this.bufSize]
        }
        const f0 = this.detectPitch()
        if (f0 > 0) {
          this.targetRatio = this.quantizeRatio(
            f0,
            parameters.key[0] | 0,
            parameters.scale[0] | 0,
          )
          this.haveF0 = true
        } else {
          this.targetRatio = 1
          this.haveF0 = false
        }
      }

      // 3. Smoothing del ratio.
      this.currentRatio += (this.targetRatio - this.currentRatio) * alpha
      const ratio = Math.max(0.5, Math.min(2.0, this.currentRatio))

      // 4. Avance de fases.
      this.phaseA += this.invGrain
      this.phaseB += this.invGrain

      if (this.phaseA >= 1) {
        this.phaseA -= 1
        // Reset: siempre grainSize muestras por detrás del writePos.
        this.readA = (this.writePos - this.grainSize + this.bufSize) % this.bufSize
      }
      if (this.phaseB >= 1) {
        this.phaseB -= 1
        this.readB = (this.writePos - this.grainSize + this.bufSize) % this.bufSize
      }

      // 5. Ventanas Hann (suman 1 cuando están desfasadas 180º).
      const winA = 0.5 - 0.5 * Math.cos(2 * Math.PI * this.phaseA)
      const winB = 0.5 - 0.5 * Math.cos(2 * Math.PI * this.phaseB)
      const wet = winA * this.readAt(this.readA) + winB * this.readAt(this.readB)

      // 6. Mezcla dry/wet. Si no hay pitch, dejamos pasar dry 100%.
      const dry = inCh[i]
      const effAmount = this.haveF0 ? amount : 0
      outCh[i] = dry * (1 - effAmount) + wet * effAmount

      this.readA += ratio
      this.readB += ratio
    }

    return true
  }
}

registerProcessor('autotune-processor', AutotuneProcessor)
