# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Repo layout

The root contains the product spec, not code:
- `INSTRUCCIONES.txt` — the original product brief for **SynthStation** (audio plugin suite). Treat it as source-of-truth for feature scope.
- `DISEÑO APP.pdf` — the UI reference. All screens must match this aesthetic: deep black background, green `#22c55e` primary accent, amber `#eab308` secondary, cards with `rounded-xl`, sidebar + dashboard split layout.
- `synthstation/` — the actual Vite + React + TS project. **All commands run from there.**

The user communicates in Spanish (LatAm) and explicitly rejects generic/hedged answers. Commit to a technical choice and explain the tradeoff in one line, then move on.

## Commands (run from `synthstation/`)

```bash
npm install            # first time
npm run dev            # Vite dev server on :5173
npm run build          # tsc -b && vite build (type-check + bundle)
npm run preview        # preview built bundle
npm run tauri:dev      # Tauri wrapper (not initialized yet — run `npx tauri init` first)
```

No test runner is configured yet. Don't claim tests pass if you haven't added one.

Web MIDI + `getUserMedia` require **Chrome or Edge** for zero-config. Firefox needs `dom.webmidi.enabled` in `about:config`. The audio graph only resumes after a user gesture — Chrome's autoplay policy blocks it otherwise. The Dashboard's **Iniciar Audio** button is that gesture; don't try to `ctx.resume()` on mount.

## Architecture — what you need to know before editing

### Audio pipeline (the spine of the product)

`src/audio/AudioEngine.ts` owns a single `AudioContext` and a mutable `chain: PluginInstance[]`. Every mutation (`addPlugin`, `removePlugin`, `toggleBypass`, `movePlugin`) calls `rebuildChain()`, which disconnects every source node and reconnects in order:

```
mic → inputGain → inputAnalyser → [plugin.input → plugin.output]× → eqBands[5] → masterGain → outputAnalyser → destination
```

This is O(n) and **atomic per processing block** in Web Audio — no pops, no glitches. Don't try to reconnect only the delta; the bookkeeping isn't worth it.

Hard rules for this file:
- Never add `ScriptProcessorNode` — it's deprecated and runs on the main thread. Use `AudioWorkletProcessor` instead.
- `getUserMedia` call has `echoCancellation: false, noiseSuppression: false, autoGainControl: false`. Do not re-enable these — they destroy instrument signal.
- `latencyHint: 'interactive'` is required for the latency numbers we show in the UI (`ctx.baseLatency * 1000` → displayed as `~5.3 ms`).

### Plugin contract

`src/types/plugin.ts` defines the only shape a plugin can take:

```ts
export interface PluginModule {
  manifest: PluginManifest
  create(ctx: AudioContext, opts?: { instanceId?: string }): Promise<PluginInstance>
}

export interface PluginInstance {
  instanceId: string
  manifest: PluginManifest
  input: AudioNode        // upstream connects here
  output: AudioNode       // downstream reads here
  params: Record<string, number>
  bypassed: boolean
  setParam: (id: string, value: number) => void
  dispose: () => void
}
```

Every built-in in `src/plugins/builtin/*.ts` follows this shape exactly. When adding a plugin:
1. Type the manifest as `const manifest: PluginManifest = {...}` — **do not** use `as const`, it makes `params` `readonly` which breaks assignability to `PluginInstance.params`.
2. Register the module in `src/plugins/registry.ts` `BUILTIN` map.
3. If the DSP needs custom sample-by-sample processing, add an `AudioWorkletProcessor` file under `public/worklets/` (served raw by Vite — do not put it under `src/` or the module syntax will get mangled by the bundler). Then add its path to `loadWorklets([...])` in `store.ts#boot`.

The shape is intentionally compatible with Web Audio Modules (WAM v2). When we later support third-party plugins, the loader will be `import(entryUrl).then(m => m.default)` — same contract.

### Marketplace

MVP has no real backend. `src/marketplace/catalog.ts` simulates the API with `setTimeout` and uses the same `BUILTIN` set as its catalog. "Installing" writes `{id, version, installedAt}[]` to `localStorage` under key `synthstation.installed`. When replacing with a real API, keep the `fetchCatalog()` / `installPlugin()` / `uninstallPlugin()` signatures — the store and UI call these directly.

### MIDI model

`src/audio/MidiManager.ts` parses raw MIDI bytes (`0x90` noteon, `0x80` noteoff, `0xB0` CC, `0xE0` pitchbend) and emits typed events. Instrument kind is inferred twice: once from the device name (regex) and — if that fails — from the rolling average of played notes (`<48` → bass, `<64` → guitar, else piano). The UI reflects this via `detectedInstrument` in the store.

### State

`src/state/store.ts` is the only Zustand store and the only place that holds references to the `AudioEngine` and `MidiManager` instances. UI components **never** instantiate either — they go through the store's actions. The `boot()` action is idempotent but must run once before anything else (it `addModule`s the worklets and calls `midi.init()`).

A `requestAnimationFrame` loop inside `boot()` polls RMS levels at ~60 fps — if you need more reactive audio state in the UI, attach to that loop rather than creating a new one.

## Conventions that are load-bearing

- Tailwind tokens `bg`, `surface`, `surface-2`, `surface-3`, `border`, `accent`, `gold` are defined in `tailwind.config.js`. Use them. Don't hard-code hex values in JSX — the design language is tokenized for a reason.
- `.card`, `.btn`, `.btn-solid`, `.btn-accent`, `.chip`, `.chip-accent`, `.chip-gold`, `.section-title` are defined in `src/index.css` as `@layer components`. Reuse them.
- All Spanish copy lives in JSX strings — no i18n layer yet. If you add one, don't sprinkle raw strings mid-refactor.
- The Knob component uses vertical pointer drag; double-click resets to default; shift-drag is 5× finer. Don't replace the interaction model without checking this still holds.
