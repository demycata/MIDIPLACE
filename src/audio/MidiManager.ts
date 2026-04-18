/**
 * MidiManager — Web MIDI API.
 * Detecta devices, clasifica por nombre, emite eventos unificados.
 *
 * Web MIDI API no te dice QUÉ instrumento es (piano/guitarra/bajo).
 * El mensaje MIDI es igual para todos. Heurística:
 *  - nombre del device contiene "piano"/"keyboard" → piano
 *  - nombre contiene "guitar" → guitarra
 *  - nombre contiene "bass" → bajo
 *  - sino → "auto-detected" por rango de notas recibido
 */

export type MidiDeviceKind = 'piano' | 'guitar' | 'bass' | 'unknown'

export interface MidiDevice {
  id: string
  name: string
  manufacturer: string
  kind: MidiDeviceKind
  state: 'connected' | 'disconnected'
}

export type MidiEvent =
  | { type: 'noteon'; note: number; velocity: number; channel: number; deviceId: string }
  | { type: 'noteoff'; note: number; velocity: number; channel: number; deviceId: string }
  | { type: 'cc'; controller: number; value: number; channel: number; deviceId: string }
  | { type: 'pitchbend'; value: number; channel: number; deviceId: string }

type Listener = (e: MidiEvent) => void
type DeviceListener = (devices: MidiDevice[]) => void

export class MidiManager {
  private access: MIDIAccess | null = null
  private listeners = new Set<Listener>()
  private devListeners = new Set<DeviceListener>()
  private devicesMap = new Map<string, MidiDevice>()
  private noteHistory: number[] = []

  async init(): Promise<boolean> {
    if (!('requestMIDIAccess' in navigator)) {
      console.warn('[MIDI] Web MIDI API no disponible en este navegador')
      return false
    }
    try {
      this.access = await navigator.requestMIDIAccess({ sysex: false })
      this.access.onstatechange = () => this.refreshDevices()
      this.refreshDevices()
      return true
    } catch (e) {
      console.error('[MIDI] requestMIDIAccess failed', e)
      return false
    }
  }

  private refreshDevices() {
    if (!this.access) return
    this.devicesMap.clear()
    for (const input of this.access.inputs.values()) {
      const dev: MidiDevice = {
        id: input.id,
        name: input.name ?? 'Unknown',
        manufacturer: input.manufacturer ?? '',
        kind: this.inferKind(input.name ?? ''),
        state: input.state === 'connected' ? 'connected' : 'disconnected',
      }
      this.devicesMap.set(dev.id, dev)
      input.onmidimessage = (ev) => this.handleMessage(input.id, ev)
    }
    this.emitDevices()
  }

  private inferKind(name: string): MidiDeviceKind {
    const n = name.toLowerCase()
    if (/piano|keyboard|keys|key.?lab|mpk|yamaha|nord/.test(n)) return 'piano'
    if (/guitar|fishman|jamstik/.test(n)) return 'guitar'
    if (/bass/.test(n)) return 'bass'
    return 'unknown'
  }

  /** Heurística post-facto: detecta instrumento por rango de notas tocadas */
  inferKindFromPlayedNotes(): MidiDeviceKind {
    if (this.noteHistory.length < 8) return 'unknown'
    const avg = this.noteHistory.reduce((a, b) => a + b, 0) / this.noteHistory.length
    // Bajo ~28-55 (E1-G3), Guitarra ~40-88 (E2-E6), Piano rango completo 21-108
    if (avg < 48) return 'bass'
    if (avg < 64) return 'guitar'
    return 'piano'
  }

  private handleMessage(deviceId: string, ev: MIDIMessageEvent) {
    const data = ev.data
    if (!data || data.length < 1) return
    const status = data[0]
    const type = status & 0xf0
    const channel = status & 0x0f
    if (type === 0x90 && data[2] > 0) {
      this.noteHistory.push(data[1])
      if (this.noteHistory.length > 32) this.noteHistory.shift()
      this.emit({ type: 'noteon', note: data[1], velocity: data[2] / 127, channel, deviceId })
    } else if (type === 0x80 || (type === 0x90 && data[2] === 0)) {
      this.emit({ type: 'noteoff', note: data[1], velocity: (data[2] ?? 0) / 127, channel, deviceId })
    } else if (type === 0xb0) {
      this.emit({ type: 'cc', controller: data[1], value: data[2] / 127, channel, deviceId })
    } else if (type === 0xe0) {
      const raw = (data[2] << 7) | data[1]
      this.emit({ type: 'pitchbend', value: (raw - 8192) / 8192, channel, deviceId })
    }
  }

  on(fn: Listener) { this.listeners.add(fn); return () => this.listeners.delete(fn) }
  onDevices(fn: DeviceListener) {
    this.devListeners.add(fn)
    fn(this.devices)
    return () => this.devListeners.delete(fn)
  }
  get devices(): MidiDevice[] { return [...this.devicesMap.values()] }
  private emit(e: MidiEvent) { this.listeners.forEach(fn => fn(e)) }
  private emitDevices() {
    const arr = this.devices
    this.devListeners.forEach(fn => fn(arr))
  }

  /** Helper: nota MIDI → frecuencia Hz */
  static noteToFreq(note: number): number {
    return 440 * Math.pow(2, (note - 69) / 12)
  }
}
