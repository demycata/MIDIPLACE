# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Repo layout

The Vite + React + TS project lives **at the repo root** — commands run from there, not from a `synthstation/` subdir. The `DISEÑO APP.pdf` and `INSTRUCCIONES.txt` at root are the product spec / UI reference (deep black bg, green `#22c55e` primary, amber `#eab308` secondary, `rounded-xl` cards, sidebar + dashboard split).

Additional docs at root:
- `PLUGIN_DEVELOPMENT.md` — SDK guide for third-party plugins (MIDIPLACE Plugin v1 standard).

The user communicates in Spanish (LatAm) and explicitly rejects generic/hedged answers. Commit to a technical choice and explain the tradeoff in one line, then move on.

## Commands (run from repo root)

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

### Plugin contract (internal)

`src/types/plugin.ts` defines the only shape the AudioEngine consumes:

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

Every built-in in `src/plugins/builtin/*.ts` follows this shape exactly. When adding a built-in:
1. Type the manifest as `const manifest: PluginManifest = {...}` — **do not** use `as const`, it makes `params` `readonly` which breaks assignability to `PluginInstance.params`.
2. Register the module in `src/plugins/registry.ts` `BUILTIN` map.
3. If the DSP needs custom sample-by-sample processing, add an `AudioWorkletProcessor` file under `public/worklets/` (served raw by Vite — do not put it under `src/` or the module syntax will get mangled by the bundler). Then add its path to `loadWorklets([...])` in `store.ts#boot`.

The shape is intentionally compatible with Web Audio Modules (WAM v2).

### External plugin SDK (MIDIPLACE Plugin v1)

In addition to the internal TS contract, third-party plugins load dynamically at runtime using a simpler JS standard. **Do not confuse the two.** See `PLUGIN_DEVELOPMENT.md` for the user-facing guide.

External shape (JS, ESM served from `/public/plugins/**` or any URL):
```js
export function createPlugin() {
  return {
    id, name, version, type,           // required
    params: [{ name, type, default, min, max }],
    createNode(audioContext, params)   // → AudioNode | { input, output, setParam?, dispose? }
  }
}
```

Pipeline: `fetchPlugins()` → `installPlugin(entry)` → `loadPlugin(url)` → `validatePluginModule` + `smokeTestCreateNode` (in `OfflineAudioContext`) → `registerExternal(id, toPluginModule(plugin))`. From there on, the external plugin is indistinguishable from a built-in — same `resolvePlugin(id)`, same `AudioEngine.addPlugin`.

SDK files (all JS with JSDoc, imported from the TS store):
- `src/core/pluginValidator.js` — shape + smoke-test.
- `src/core/pluginLoader.js` — dynamic `import()` with caching.
- `src/core/audioGraph.js` — `buildInstance(ctx, plugin)` returns a `PluginInstance`.
- `src/core/externalAdapter.js` — wraps a descriptor into a `PluginModule` for the registry.
- `src/services/marketplaceService.js` — `fetchPlugins`, `installPlugin`, `uninstallPlugin`, `restoreInstalled`.

Hard rules:
- Don't convert the core/* files to TS without keeping them standalone — the SDK must be loadable by plugin authors without the host's toolchain. `tsconfig.json` has `allowJs: true` for this reason.
- `createNode` may return either a bare `AudioNode` (bidirectional) or `{ input, output, setParam?, dispose? }`. `audioGraph.buildInstance` handles both — don't restrict the contract in new code.
- External plugins persist in `localStorage['midiplace.external']`. Built-ins persist in `localStorage['synthstation.installed']`. They are separate keys on purpose; don't merge them.
- `store.boot()` calls `restoreExternalInstalled()` in parallel (`Promise.allSettled`) so one broken plugin doesn't break boot. Keep this fault-tolerant.

### Marketplace (dual catalogs)

Two catalogs coexist:

1. **Built-in** (`src/marketplace/catalog.ts`) — `fetchCatalog()` simulates the API with `setTimeout`. "Installing" writes `{id, version, installedAt}[]` to `localStorage['synthstation.installed']`. When replacing with a real API, keep `fetchCatalog()` / `installPlugin()` / `uninstallPlugin()` signatures.
2. **External** (`src/services/marketplaceService.js`) — reads `/public/plugins.json`, dynamic-imports each entry's URL. Same mental model, different storage key and loader. When moving to a remote backend, replace `fetchPlugins()` with a `GET /v1/external-plugins` — the rest of the pipeline is reusable as-is.

Both are surfaced in `src/pages/Marketplace.tsx` (the "Plugins Externos" section sits below the built-in grid).

### MIDI model

`src/audio/MidiManager.ts` parses raw MIDI bytes (`0x90` noteon, `0x80` noteoff, `0xB0` CC, `0xE0` pitchbend) and emits typed events. Instrument kind is inferred twice: once from the device name (regex) and — if that fails — from the rolling average of played notes (`<48` → bass, `<64` → guitar, else piano). The UI reflects this via `detectedInstrument` in the store.

### State

`src/state/store.ts` is the only Zustand store and the only place that holds references to the `AudioEngine` and `MidiManager` instances. UI components **never** instantiate either — they go through the store's actions. The `boot()` action is idempotent but must run once before anything else (it `addModule`s the worklets, calls `midi.init()`, and restores external plugins via `restoreExternalInstalled`).

The store owns two parallel install states: `installedIds` (built-in) and `externalInstalledIds`. Actions are mirrored: `install`/`uninstall` for built-in, `installExternal`/`uninstallExternal`/`refreshExternalCatalog` for external. `addPluginById` is catalog-agnostic — it goes through `resolvePlugin(id)` which looks in both maps.

A `requestAnimationFrame` loop inside `boot()` polls RMS levels at ~60 fps — if you need more reactive audio state in the UI, attach to that loop rather than creating a new one.

## Conventions that are load-bearing

- Tailwind tokens `bg`, `surface`, `surface-2`, `surface-3`, `border`, `accent`, `gold` are defined in `tailwind.config.js`. Use them. Don't hard-code hex values in JSX — the design language is tokenized for a reason.
- `.card`, `.btn`, `.btn-solid`, `.btn-accent`, `.chip`, `.chip-accent`, `.chip-gold`, `.section-title` are defined in `src/index.css` as `@layer components`. Reuse them.
- All Spanish copy lives in JSX strings — no i18n layer yet. If you add one, don't sprinkle raw strings mid-refactor.
- The Knob component uses vertical pointer drag; double-click resets to default; shift-drag is 5× finer. Don't replace the interaction model without checking this still holds.
