# SynthStation — Audio Plugin Suite

MVP funcional de una app de escritorio-web para procesamiento de audio en tiempo real, con entrada MIDI, cadena de efectos tipo pedalboard, marketplace de plugins y EQ paramétrico de 5 bandas.

---

## Stack

| Capa | Decisión | Por qué |
|---|---|---|
| Frontend | React 18 + Vite + TypeScript | Iteración rápida, HMR, tipos fuertes |
| Estado | Zustand | Sin boilerplate de Redux, sin re-renders de Context |
| UI | Tailwind CSS + lucide-react | Dark-mode premium con tokens propios (`accent`, `gold`) |
| Audio | Web Audio API + AudioWorklet | DSP real en hilo de audio de alta prioridad |
| MIDI | Web MIDI API | Nativo, sin dependencias |
| Routing | React Router | 4 vistas SPA |
| Desktop (futuro) | Tauri | ~3 MB vs ~150 MB de Electron; Rust backend habilita CPAL para audio nativo sub-10 ms en el roadmap |

---

## Cómo correrla localmente

```bash
npm install
npm run dev
```

Abrí http://localhost:5173.

En el Dashboard, apretá **Iniciar Audio**. El navegador va a pedir permiso de micrófono (lo necesita para capturar la guitarra/bajo vía interfaz de audio o el mic de la laptop). Si rechazás, el engine cae a un oscilador de prueba para que puedas escuchar la cadena de efectos igual.

**Chrome/Edge** soportan Web MIDI nativo. En Firefox hay que habilitar `dom.webmidi.enabled` en `about:config`. Safari: solo vía extensión.

---

## Arquitectura del sistema

```
┌───────────────────────────────────────────────────────────┐
│                        React UI                           │
│  Dashboard · Marketplace · Library · Settings             │
└──────────────────────┬────────────────────────────────────┘
                       │ acciones
               ┌───────▼────────┐
               │ Zustand store  │  ←── estado global (chain, levels, EQ, MIDI)
               └───────┬────────┘
                       │
        ┌──────────────┼──────────────┐
        ▼              ▼              ▼
┌──────────────┐ ┌──────────────┐ ┌───────────────┐
│ AudioEngine  │ │ MidiManager  │ │  Marketplace  │
│ (Web Audio)  │ │ (Web MIDI)   │ │ (registry +   │
│              │ │              │ │  installer)   │
└──────┬───────┘ └──────────────┘ └───────────────┘
       │
       ▼
 [mic] → inputGain → analyser → [plugin1 → plugin2 → …] → EQ5 → master → destination
                                   ▲
                                   │
                         cada plugin = AudioNode subgraph
                         (Gain/WaveShaper/Biquad/Convolver/AudioWorkletNode)
```

### Estructura de carpetas

```
MIDIPLACE-master/
├── public/
│   ├── worklets/                 ← AudioWorkletProcessors (servidos raw por Vite)
│   │   └── waveshaper-processor.js
│   ├── plugins/                  ← plugins externos (ESM cargado dinámicamente)
│   │   └── vibrato/index.js      ← plugin de ejemplo estándar MIDIPLACE v1
│   └── plugins.json              ← catálogo de plugins externos
├── src/
│   ├── audio/
│   │   ├── AudioEngine.ts        ← construye y reconecta el graph
│   │   └── MidiManager.ts        ← Web MIDI + inferencia de instrumento
│   ├── core/                     ← SDK para plugins externos (JS + JSDoc)
│   │   ├── pluginValidator.js    ← valida shape + smoke-test en OfflineAudioContext
│   │   ├── pluginLoader.js       ← import() dinámico con caché + validación
│   │   ├── audioGraph.js         ← buildInstance(ctx, plugin) → PluginInstance
│   │   └── externalAdapter.js    ← descriptor → PluginModule del registry
│   ├── services/
│   │   └── marketplaceService.js ← fetchPlugins / installPlugin (externos)
│   ├── plugins/
│   │   ├── registry.ts           ← resolver por id (built-in + externos)
│   │   └── builtin/              ← 6 plugins con DSP real
│   │       ├── britishStack.ts   ← amp Marshall-style (WaveShaper + cab sim)
│   │       ├── americanClean.ts  ← amp Fender-style
│   │       ├── tubeScreamer.ts   ← overdrive (AudioWorklet custom)
│   │       ├── concertHall.ts    ← reverb por convolución con IR generada
│   │       ├── vintageTapeEcho.ts← delay con feedback + flutter LFO
│   │       └── opticalComp.ts    ← compresor bus
│   ├── marketplace/
│   │   └── catalog.ts            ← fetch + install + uninstall (built-in, localStorage)
│   ├── state/store.ts            ← Zustand — fuente única de verdad
│   ├── components/               ← Knob, Toggle, LevelMeter, Waveform, etc.
│   ├── pages/                    ← Dashboard, Marketplace, Library, Settings
│   └── types/plugin.ts           ← contrato interno del sistema de plugins
└── PLUGIN_DEVELOPMENT.md         ← guía para crear plugins externos
```

---

## Sistema de audio

### Por qué AudioWorklet y no ScriptProcessorNode

`ScriptProcessorNode` está **deprecado** y corre en el hilo principal de JS, por lo que cualquier hiccup de UI introduce glitches. `AudioWorklet` corre en el `AudioWorkletGlobalScope`, un contexto dedicado con prioridad de tiempo real, y `process()` es invocado cada 128 frames fijos.

### Cómo se construye el graph dinámico

`AudioEngine.rebuildChain()` se llama cada vez que la cadena cambia (agregar/remover/bypass/mover):

1. Desconecta `inputAnalyser` y la salida de cada plugin.
2. Recorre la cadena saltando los bypassed.
3. Conecta `inputAnalyser → plugin[0].input → plugin[0].output → plugin[1].input → …`.
4. Mete las 5 bandas de EQ antes del master.

Esto es barato (O(n)) y Web Audio garantiza que los cambios de topología son atómicos por processing block — no hay pops.

### Baja latencia

Pedimos `AudioContext({ latencyHint: 'interactive' })`, que en Chrome/Edge típicamente resuelve a 128–256 samples @ 48 kHz → **2.6–5.3 ms** de base latency (`ctx.baseLatency`). El mockup muestra "-5.3 ms" — exactamente en rango.

Si querés ir más bajo: el roadmap de Tauri incluye un backend nativo en Rust usando `cpal` + `rtrb` (lock-free ring buffer), que puede bajar a ~3 ms con ASIO/CoreAudio.

### Flags de `getUserMedia`

```ts
audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }
```

Para instrumentos esos tres procesos destruyen la señal (el AGC bombea, el NS come transientes). Apagados sí o sí.

---

## Sistema de plugins

### Formato

Un plugin es un **módulo ESM** con `default` de forma:

```ts
interface PluginModule {
  manifest: PluginManifest
  create(ctx: AudioContext, opts?: { instanceId?: string }): Promise<PluginInstance>
}

interface PluginInstance {
  instanceId: string
  manifest: PluginManifest
  input: AudioNode        // ← conectar la señal anterior acá
  output: AudioNode       // ← conectar al siguiente plugin acá
  params: Record<string, number>
  bypassed: boolean
  setParam: (id: string, value: number) => void
  dispose: () => void
}
```

### Por qué este shape

- `input`/`output` son `AudioNode`s, no nodos "mágicos". Cualquier plugin es integrable con el motor nativo de Web Audio sin adaptadores.
- `create()` es async → permite cargar IRs, samples o inicializar AudioWorklet.
- `dispose()` es explícito → evita leaks al remover de la cadena.

### Seguridad / sandbox

En este MVP los plugins built-in son código de primera parte. Para plugins de terceros:
- **UI del plugin**: `<iframe sandbox="allow-scripts">` con `postMessage` para pasar parámetros.
- **DSP**: `AudioWorkletProcessor` — ya corre en un contexto aislado del DOM.
- **Código del módulo**: `import()` con `integrity` check SHA-256 contra el manifest firmado por el marketplace.

### VST / limitaciones reales

**VST/VST3/AU nativos no son cargables en el navegador** — usan binarios del SO. Alternativas:

1. **Web Audio Modules (WAM)** — estándar abierto. Wrapper que compila ports de plugins nativos a WASM + Worklet. Hay una library madura (`webaudiomodules.com`).
2. **CLAP via WASM** — experimental, algunos hosts lo soportan.
3. **Tauri + Rust backend** — en ese modo podemos spawn un proceso host que cargue VSTs nativos y comunicar por IPC. Coste: pierde el "funciona en web puro".

El formato que definimos arriba **es compatible en shape con WAM v2**, así que incorporar WAM más adelante es un adapter, no un rewrite.

---

## SDK de plugins externos — MIDIPLACE Plugin v1

Además del contrato interno TS (`PluginModule` arriba), el proyecto expone un **SDK JS simplificado** para que terceros publiquen plugins cargables en runtime sin tocar el repo. Ver [`PLUGIN_DEVELOPMENT.md`](./PLUGIN_DEVELOPMENT.md) para la guía completa.

### Forma mínima de un plugin externo

```js
// /public/plugins/vibrato/index.js
export function createPlugin() {
  return {
    id: 'midiplace.vibrato',
    name: 'Vibrato',
    version: '1.0.0',
    type: 'effect',
    params: [
      { name: 'rate',  type: 'float', default: 5.0,   min: 0.1, max: 10.0 },
      { name: 'depth', type: 'float', default: 0.003, min: 0,   max: 0.01 },
    ],
    createNode(audioContext, params) {
      // construí el sub-graph y devolvé AudioNode | { input, output, setParam?, dispose? }
    },
  }
}
```

### Pipeline de instalación

```
plugins.json (catálogo)
      │
      ▼
fetchPlugins()                       src/services/marketplaceService.js
      │
      ▼
installPlugin(entry)
      │
      ├─► loadPlugin(url)            src/core/pluginLoader.js
      │     │
      │     ├─► import(url)          (ESM dinámico)
      │     ├─► validatePluginModule src/core/pluginValidator.js
      │     └─► smokeTestCreateNode  (OfflineAudioContext dummy)
      │
      ├─► localStorage['midiplace.external']
      └─► registerExternal(id, toPluginModule(plugin))
            │
            ▼
        AudioEngine.addPlugin(instance)  ← ya compatible, sin cambios
```

### Restauración al arranque

`store.boot()` llama `restoreExternalInstalled()` — recarga todos los plugins persistidos en paralelo (`Promise.allSettled`) y los registra. Si un plugin falla la validación (archivo borrado, shape inválido), se loggea y el resto sigue funcionando.

### Dónde vive cada responsabilidad

| Archivo                               | Responsabilidad                                                 |
| ------------------------------------- | --------------------------------------------------------------- |
| `src/core/pluginValidator.js`         | Valida shape del módulo + smoke-test real en `OfflineAudioContext`. |
| `src/core/pluginLoader.js`            | `loadPlugin(url)` → `import()` + cachea + valida.              |
| `src/core/audioGraph.js`              | `buildInstance()` — descriptor → `PluginInstance`.              |
| `src/core/externalAdapter.js`         | Envuelve descriptor en `PluginModule` para el registry.         |
| `src/services/marketplaceService.js`  | `fetchPlugins`, `installPlugin`, `uninstallPlugin`, `restoreInstalled`. |
| `public/plugins.json`                 | Catálogo externo (reemplazable por endpoint remoto).            |

### Por qué el SDK es JS y no TS

Los plugins externos **no se compilan con el host** — corren como ESM nativo en cualquier browser moderno. JS plano con JSDoc mantiene la barrera de entrada baja (un `index.js` y listo) y evita atarlos a la toolchain del host.

Internamente, `tsconfig.json` tiene `allowJs: true` para que TS pueda importar los `.js` del core.

---

## Marketplace

El proyecto tiene **dos catálogos** conviviendo:

1. **Built-in** (`src/marketplace/catalog.ts`) — los 6 plugins bundled con la app. `fetchCatalog()` simula latencia; `installPlugin(manifest)` persiste en `localStorage['synthstation.installed']`.
2. **Externos** (`src/services/marketplaceService.js`) — plugins ESM listados en `/public/plugins.json`. `fetchPlugins()` hace `fetch('/plugins.json')`; `installPlugin(entry)` hace `import(url)` dinámico, valida y persiste en `localStorage['midiplace.external']`.

Ambos se resuelven por `resolvePlugin(id)` en `src/plugins/registry.ts` — primero busca en `BUILTIN`, después en `EXTERNAL` (poblado al vuelo desde `installExternal` / `restoreExternalInstalled`).

Para producción:
```
GET  /v1/plugins                    → lista con paginación
GET  /v1/plugins/:id                → manifest + entryUrl firmado
POST /v1/plugins/:id/install        → registra descarga para analytics
```
`entryUrl` apunta a un CDN con el bundle ESM. El cliente hace `import(entryUrl)` dinámico (ya implementado en `pluginLoader.js`) y cachea en `navigator.storage` (OPFS) para modo offline.

**Versionado**: semver estricto. El manifest incluye `minHostVersion` para evitar cargar plugins incompatibles.

---

## MIDI

`MidiManager` hace `requestMIDIAccess({ sysex: false })` y parsea mensajes crudos:
- `0x90` → noteon (vel > 0)
- `0x80` / `0x90` con vel=0 → noteoff
- `0xB0` → CC (control change, para mappear knobs MIDI a parámetros de plugins)
- `0xE0` → pitchbend

**Detección de instrumento**: el protocolo MIDI no dice qué instrumento es. Usamos dos heurísticas:
1. Nombre del device (Fishman/Jamstik → guitarra, Nord/MPK → piano…).
2. Si falla, analizamos el rango medio de notas tocadas: <48 → bajo, <64 → guitarra, ≥64 → piano.

---

## EQ paramétrico

5 `BiquadFilterNode`s en serie: low-shelf (60 Hz) → 3× peaking (250, 1k, 4k) → high-shelf (12 kHz). La curva visual en el canvas es una aproximación con campanas gaussianas — suficientemente fiel para UI (si querés respuesta exacta, usar `getFrequencyResponse()` del biquad, con el coste de sumar 5 llamadas).

---

## Extras ya en el MVP

- **Drag & drop de plugins**: usar cualquier item de la cadena y soltarlo sobre otro → reordena.
- **Double-click en knob**: resetea al default.
- **Shift + drag en knob**: 5× más preciso.
- **Presets de EQ**: Flat / Rock / Jazz / Metal / Acústico / Bass Boost.
- **Auto-detección de instrumento**: por nombre MIDI + por notas tocadas.

## Extras pendientes (roadmap corto)

- Presets por plugin (serializar `params` y guardarlos en IndexedDB)
- Automación (curvas tiempo→param por track)
- Metrónomo + looper básico (paso hacia DAW)
- Tauri wrapper + IPC a backend Rust

---

## Limitaciones reales que vas a pegar

| Problema | Causa | Mitigación |
|---|---|---|
| Jitter de latencia > 10 ms en Windows con WDM | Driver de SO | Usar ASIO vía Tauri nativo |
| No podés cargar VST de terceros | Sandbox del navegador | WAM v2 o adapter Rust |
| Convolver con IRs largos pesa mucho CPU | FFT block size fijo | Partitioned convolution (futuro AudioWorklet custom) |
| `AudioContext.close()` tiene costo | Permiso de mic | Mantener el context vivo, solo `suspend()` |
| Inconsistencias entre navegadores | Implementaciones diferentes | Target Chromium (Tauri lo bundlea vía WebView2/WRY) |

---

## Probar el Vibrato (plugin externo de ejemplo)

El proyecto incluye un plugin demo cargado dinámicamente:

1. `npm run dev`
2. Dashboard → **Iniciar Audio** (con mic o test tone).
3. Marketplace → scroll a **Plugins Externos** → **Instalar** sobre *Vibrato*.
4. Click **Agregar a cadena**.
5. En Library, ajustá los knobs `rate` (0.1–10 Hz) y `depth` (0–0.01 s).

El módulo vive en `public/plugins/vibrato/index.js` — editalo, recargá el browser y el plugin se vuelve a validar en caliente.

---

## Bridge a Tauri (cuando quieras)

```bash
npm install -D @tauri-apps/cli
npm run tauri init
# Tauri va a wrappear el dist de Vite automáticamente
npm run tauri:dev
```

El `src-tauri/` queda listo para agregar comandos Rust para file I/O de presets, soporte eventual de VST vía `vst-rs`, o un engine nativo con `cpal`.
