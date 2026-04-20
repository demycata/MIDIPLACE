import { create } from 'zustand'
import type { PluginInstance } from '../types/plugin'
import { AudioEngine } from '../audio/AudioEngine'
import { MidiManager, type MidiDevice, type MidiEvent } from '../audio/MidiManager'
import { resolvePlugin, registerExternal, unregisterExternal } from '../plugins/registry'
import { getInstalled, installPlugin, uninstallPlugin, isInstalled } from '../marketplace/catalog'
import type { PluginManifest } from '../types/plugin'
import {
  fetchPlugins as fetchExternalPlugins,
  installPlugin as installExternalPlugin,
  uninstallPlugin as uninstallExternalPlugin,
  restoreInstalled as restoreExternalInstalled,
  getInstalledExternal,
} from '../services/marketplaceService.js'
import { toPluginModule } from '../core/externalAdapter.js'

export type Instrument = 'piano' | 'guitar' | 'bass' | 'auto'

export interface ExternalCatalogEntry {
  id: string
  name: string
  version?: string
  description?: string
  author?: string
  category?: string
  url: string
}

interface AppState {
  // Engine singletons
  engine: AudioEngine | null
  midi: MidiManager | null

  // UI / session state
  audioStarted: boolean
  instrument: Instrument
  detectedInstrument: Instrument
  midiDevices: MidiDevice[]
  lastMidiEvent: MidiEvent | null
  chain: PluginInstance[]
  installedIds: string[]
  externalCatalog: ExternalCatalogEntry[]
  externalInstalledIds: string[]
  levels: { input: number; output: number }
  sampleRate: number
  latencyMs: number
  bufferSize: number
  inputGain: number
  masterGain: number
  eqState: { freq: number; gain: number; q: number }[]

  // Actions
  boot: () => Promise<void>
  startAudio: () => Promise<void>
  stopAudio: () => Promise<void>
  setInstrument: (i: Instrument) => void
  addPluginById: (id: string) => Promise<void>
  removePlugin: (instanceId: string) => void
  toggleBypass: (instanceId: string) => void
  setPluginParam: (instanceId: string, paramId: string, value: number) => void
  install: (m: PluginManifest) => Promise<void>
  uninstall: (id: string) => void
  refreshExternalCatalog: () => Promise<void>
  installExternal: (entry: ExternalCatalogEntry) => Promise<void>
  uninstallExternal: (id: string) => void
  setEqGain: (band: number, v: number) => void
  setEqQ: (band: number, v: number) => void
  resetEq: () => void
  setInputGain: (v: number) => void
  setMasterGain: (v: number) => void
}

export const useStore = create<AppState>((set, get) => ({
  engine: null,
  midi: null,
  audioStarted: false,
  instrument: 'auto',
  detectedInstrument: 'auto',
  midiDevices: [],
  lastMidiEvent: null,
  chain: [],
  installedIds: getInstalled().map(r => r.id),
  externalCatalog: [],
  externalInstalledIds: getInstalledExternal().map((r: any) => r.id),
  levels: { input: -60, output: -60 },
  sampleRate: 48000,
  latencyMs: 0,
  bufferSize: 256,
  inputGain: 0.9,
  masterGain: 0.8,
  eqState: [
    { freq: 60, gain: 0, q: 0.707 },
    { freq: 250, gain: 0, q: 1 },
    { freq: 1000, gain: 0, q: 1 },
    { freq: 4000, gain: 0, q: 1 },
    { freq: 12000, gain: 0, q: 0.707 },
  ],

  boot: async () => {
    if (get().engine) return
    const engine = new AudioEngine(48000)
    await engine.loadWorklets(['/worklets/waveshaper-processor.js'])
    const midi = new MidiManager()
    await midi.init()
    midi.onDevices(devs => set({ midiDevices: devs }))
    midi.on(ev => {
      set({ lastMidiEvent: ev })
      if (ev.type === 'noteon' && get().instrument === 'auto') {
        const kind = midi.inferKindFromPlayedNotes()
        if (kind !== 'unknown') set({ detectedInstrument: kind })
      }
    })
    // Restaura plugins externos instalados previamente (dynamic import + registra)
    try {
      const restored = await restoreExternalInstalled()
      for (const r of restored) registerExternal(r.id, toPluginModule(r.plugin))
    } catch (e) {
      console.warn('[store] restoreExternalInstalled falló', e)
    }

    set({
      engine,
      midi,
      sampleRate: engine.sampleRate,
      latencyMs: engine.baseLatencyMs,
      externalInstalledIds: getInstalledExternal().map((r: any) => r.id),
    })

    // Poll niveles @ ~30fps
    const loop = () => {
      const e = get().engine
      if (e) set({ levels: { input: e.readInputLevel(), output: e.readOutputLevel() } })
      requestAnimationFrame(loop)
    }
    requestAnimationFrame(loop)
  },

  startAudio: async () => {
    const e = get().engine
    if (!e) return
    await e.start()
    set({ audioStarted: true, latencyMs: e.baseLatencyMs, sampleRate: e.sampleRate })
  },

  stopAudio: async () => {
    const e = get().engine
    if (!e) return
    await e.stop()
    set({ audioStarted: false })
  },

  setInstrument: (i) => set({ instrument: i, detectedInstrument: i === 'auto' ? get().detectedInstrument : i }),

  addPluginById: async (id) => {
    const e = get().engine; if (!e) return
    const mod = await resolvePlugin(id); if (!mod) { console.warn('[store] unknown plugin', id); return }
    const inst = await mod.create(e.ctx)
    e.addPlugin(inst)
    set({ chain: [...e.getChain()] })
  },

  removePlugin: (instanceId) => {
    const e = get().engine; if (!e) return
    e.removePlugin(instanceId)
    set({ chain: [...e.getChain()] })
  },

  toggleBypass: (instanceId) => {
    const e = get().engine; if (!e) return
    e.toggleBypass(instanceId)
    set({ chain: [...e.getChain()] })
  },

  setPluginParam: (instanceId, paramId, value) => {
    const e = get().engine; if (!e) return
    const p = e.getChain().find(p => p.instanceId === instanceId); if (!p) return
    p.setParam(paramId, value)
    set({ chain: [...e.getChain()] })
  },

  install: async (m) => {
    await installPlugin(m)
    set({ installedIds: getInstalled().map(r => r.id) })
  },

  uninstall: (id) => {
    uninstallPlugin(id)
    // Remove any active instances of this plugin
    const e = get().engine
    if (e) {
      e.getChain()
       .filter(p => p.manifest.id === id)
       .forEach(p => e.removePlugin(p.instanceId))
    }
    set({
      installedIds: getInstalled().map(r => r.id),
      chain: e ? [...e.getChain()] : [],
    })
  },

  setEqGain: (band, v) => {
    const e = get().engine; if (!e) return
    e.setEqGain(band, v)
    const eq = [...get().eqState]
    eq[band] = { ...eq[band], gain: v }
    set({ eqState: eq })
  },
  setEqQ: (band, v) => {
    const e = get().engine; if (!e) return
    e.setEqQ(band, v)
    const eq = [...get().eqState]
    eq[band] = { ...eq[band], q: v }
    set({ eqState: eq })
  },
  resetEq: () => {
    const e = get().engine; if (!e) return
    e.resetEq()
    set({ eqState: get().eqState.map(b => ({ ...b, gain: 0 })) })
  },
  setInputGain: (v) => {
    const e = get().engine; if (!e) return
    e.setInputGain(v)
    set({ inputGain: v })
  },
  setMasterGain: (v) => {
    const e = get().engine; if (!e) return
    e.setMasterGain(v)
    set({ masterGain: v })
  },

  refreshExternalCatalog: async () => {
    const list = await fetchExternalPlugins()
    set({ externalCatalog: list })
  },

  installExternal: async (entry) => {
    const { plugin } = await installExternalPlugin(entry)
    registerExternal(plugin.id, toPluginModule(plugin))
    set({ externalInstalledIds: getInstalledExternal().map((r: any) => r.id) })
  },

  uninstallExternal: (id) => {
    uninstallExternalPlugin(id)
    unregisterExternal(id)
    const e = get().engine
    if (e) {
      e.getChain()
        .filter(p => p.manifest.id === id)
        .forEach(p => e.removePlugin(p.instanceId))
    }
    set({
      externalInstalledIds: getInstalledExternal().map((r: any) => r.id),
      chain: e ? [...e.getChain()] : [],
    })
  },
}))

export { isInstalled }
