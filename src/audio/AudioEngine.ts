import type { PluginInstance } from '../types/plugin'

/**
 * AudioEngine — construye un graph dinámico reconfigurable en tiempo real.
 *
 * Topología:
 *   MediaStream(mic) ─▶ inputGain ─▶ inputAnalyser
 *        └─▶ [plugin₁ ─▶ plugin₂ ─▶ ... ─▶ pluginN] ─▶ eq5Band ─▶ masterGain ─▶ outputAnalyser ─▶ destination
 *
 * Notas reales de implementación:
 *  - latencyHint:'interactive' pide al navegador el buffer más chico posible.
 *    En Chrome/Edge da típicamente ~128-256 samples @ 48kHz → ~2.6-5.3 ms
 *    (coincide con el "-5.3 ms" del mockup).
 *  - NUNCA usamos ScriptProcessorNode (deprecado, corre en main thread).
 *    Todo DSP custom va en AudioWorkletProcessor.
 *  - getUserMedia con echoCancellation/noiseSuppression/AGC apagados —
 *    para instrumentos esos procesos destruyen la señal.
 */
export class AudioEngine {
  readonly ctx: AudioContext

  // Nodos principales
  readonly inputGain: GainNode
  readonly masterGain: GainNode
  readonly inputAnalyser: AnalyserNode
  readonly outputAnalyser: AnalyserNode
  readonly eqBands: BiquadFilterNode[]

  private source: MediaStreamAudioSourceNode | null = null
  private stream: MediaStream | null = null
  private chain: PluginInstance[] = []
  private started = false
  private testOsc: OscillatorNode | null = null

  constructor(sampleRate = 48000) {
    // Algunos navegadores ignoran sampleRate si el device no lo soporta.
    // AudioContext hará resample internamente si hay mismatch.
    this.ctx = new AudioContext({ latencyHint: 'interactive', sampleRate })

    this.inputGain = this.ctx.createGain()
    this.inputGain.gain.value = 0.9
    this.masterGain = this.ctx.createGain()
    this.masterGain.gain.value = 0.8

    this.inputAnalyser = this.ctx.createAnalyser()
    this.outputAnalyser = this.ctx.createAnalyser()
    this.inputAnalyser.fftSize = 1024
    this.outputAnalyser.fftSize = 1024
    this.inputAnalyser.smoothingTimeConstant = 0.6
    this.outputAnalyser.smoothingTimeConstant = 0.6

    // EQ paramétrico 5 bandas — low-shelf / peaking×3 / high-shelf
    const freqs = [60, 250, 1000, 4000, 12000]
    const types: BiquadFilterType[] = ['lowshelf', 'peaking', 'peaking', 'peaking', 'highshelf']
    this.eqBands = freqs.map((f, i) => {
      const b = this.ctx.createBiquadFilter()
      b.type = types[i]
      b.frequency.value = f
      b.Q.value = i === 0 || i === 4 ? 0.707 : 1
      b.gain.value = 0
      return b
    })

    this.inputGain.connect(this.inputAnalyser)
    this.rebuildChain()
  }

  /** Carga el AudioWorklet module. Llamar una sola vez antes de usar plugins custom. */
  async loadWorklets(urls: string[]) {
    for (const url of urls) {
      try {
        await this.ctx.audioWorklet.addModule(url)
      } catch (e) {
        console.warn('[AudioEngine] failed to load worklet', url, e)
      }
    }
  }

  /**
   * Arranca el engine. Pide permiso de micrófono con flags para audio limpio.
   * Si el usuario rechaza mic, se puede usar un oscilador de prueba.
   */
  async start(opts: { useTestTone?: boolean } = {}) {
    if (this.started) return
    await this.ctx.resume()

    if (opts.useTestTone) {
      this.enableTestTone()
    } else {
      try {
        this.stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: false,
            noiseSuppression: false,
            autoGainControl: false,
            channelCount: 1,
          },
        })
        this.source = this.ctx.createMediaStreamSource(this.stream)
        this.source.connect(this.inputGain)
      } catch (e) {
        console.warn('[AudioEngine] mic denied, falling back to test tone', e)
        this.enableTestTone()
      }
    }
    this.started = true
  }

  async stop() {
    if (!this.started) return
    if (this.source) { try { this.source.disconnect() } catch {} ; this.source = null }
    if (this.stream) { this.stream.getTracks().forEach(t => t.stop()); this.stream = null }
    if (this.testOsc) { try { this.testOsc.stop(); this.testOsc.disconnect() } catch {}; this.testOsc = null }
    await this.ctx.suspend()
    this.started = false
  }

  get isStarted() { return this.started }
  get sampleRate() { return this.ctx.sampleRate }
  get baseLatencyMs() { return (this.ctx.baseLatency ?? 0) * 1000 }

  // === Cadena de efectos ===

  getChain() { return this.chain }

  addPlugin(plugin: PluginInstance, index?: number) {
    if (index === undefined || index >= this.chain.length) this.chain.push(plugin)
    else this.chain.splice(index, 0, plugin)
    this.rebuildChain()
  }

  removePlugin(instanceId: string) {
    const i = this.chain.findIndex(p => p.instanceId === instanceId)
    if (i < 0) return
    const [p] = this.chain.splice(i, 1)
    try { p.dispose() } catch {}
    this.rebuildChain()
  }

  movePlugin(instanceId: string, toIndex: number) {
    const i = this.chain.findIndex(p => p.instanceId === instanceId)
    if (i < 0) return
    const [p] = this.chain.splice(i, 1)
    this.chain.splice(Math.max(0, Math.min(this.chain.length, toIndex)), 0, p)
    this.rebuildChain()
  }

  toggleBypass(instanceId: string, bypassed?: boolean) {
    const p = this.chain.find(p => p.instanceId === instanceId)
    if (!p) return
    p.bypassed = bypassed !== undefined ? bypassed : !p.bypassed
    this.rebuildChain()
  }

  /**
   * Reconecta el graph completo. Es O(n) y ocurre solo al modificar la cadena.
   * El audio thread no se ve afectado durante una reconexión por diseño de
   * Web Audio (los cambios de topología son atómicos a nivel de processing block).
   */
  private rebuildChain() {
    // 1) Desconectar todas las salidas involucradas
    try { this.inputAnalyser.disconnect() } catch {}
    for (const p of this.chain) {
      try { p.output.disconnect() } catch {}
    }
    for (const b of this.eqBands) {
      try { b.disconnect() } catch {}
    }

    // 2) Reconectar: inputAnalyser → plugins activos → EQ → master → outputAnalyser → destination
    let tail: AudioNode = this.inputAnalyser
    for (const p of this.chain) {
      if (p.bypassed) continue
      tail.connect(p.input)
      tail = p.output
    }
    // EQ siempre al final (post-efectos, pre-master). Podés moverlo si preferís.
    for (const band of this.eqBands) {
      tail.connect(band)
      tail = band
    }
    tail.connect(this.masterGain)
    this.masterGain.connect(this.outputAnalyser)
    this.outputAnalyser.connect(this.ctx.destination)
  }

  // === EQ ===

  setEqGain(bandIndex: number, dB: number) {
    const b = this.eqBands[bandIndex]
    if (b) b.gain.setTargetAtTime(dB, this.ctx.currentTime, 0.01)
  }
  setEqQ(bandIndex: number, q: number) {
    const b = this.eqBands[bandIndex]
    if (b) b.Q.setTargetAtTime(q, this.ctx.currentTime, 0.01)
  }
  getEqState() {
    return this.eqBands.map(b => ({ freq: b.frequency.value, gain: b.gain.value, q: b.Q.value }))
  }
  resetEq() { this.eqBands.forEach(b => { b.gain.value = 0 }) }

  // === I/O ===

  setInputGain(v: number) { this.inputGain.gain.setTargetAtTime(v, this.ctx.currentTime, 0.01) }
  setMasterGain(v: number) { this.masterGain.gain.setTargetAtTime(v, this.ctx.currentTime, 0.01) }

  // === Helpers de nivel (RMS dBFS) ===

  readInputLevel() { return this.readLevelFrom(this.inputAnalyser) }
  readOutputLevel() { return this.readLevelFrom(this.outputAnalyser) }

  private levelBuf: Float32Array | null = null
  private readLevelFrom(a: AnalyserNode): number {
    if (!this.levelBuf || this.levelBuf.length !== a.fftSize) {
      this.levelBuf = new Float32Array(a.fftSize)
    }
    a.getFloatTimeDomainData(this.levelBuf)
    let sum = 0
    for (let i = 0; i < this.levelBuf.length; i++) sum += this.levelBuf[i] * this.levelBuf[i]
    const rms = Math.sqrt(sum / this.levelBuf.length)
    const db = 20 * Math.log10(rms + 1e-8)
    return Math.max(-60, Math.min(6, db))
  }

  // === Test tone (útil sin mic) ===
  private enableTestTone() {
    const osc = this.ctx.createOscillator()
    const g = this.ctx.createGain()
    g.gain.value = 0.15
    osc.type = 'sawtooth'
    osc.frequency.value = 220
    osc.connect(g).connect(this.inputGain)
    osc.start()
    this.testOsc = osc
  }
}
