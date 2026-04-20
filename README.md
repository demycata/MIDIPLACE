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
cd synthstation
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
synthstation/
├── public/worklets/              ← AudioWorkletProcessors (servidos como archivos)
│   └── waveshaper-processor.js
├── src/
│   ├── audio/
│   │   ├── AudioEngine.ts        ← construye y reconecta el graph
│   │   └── MidiManager.ts        ← Web MIDI + inferencia de instrumento
│   ├── plugins/
│   │   ├── registry.ts           ← resolver por id (built-in + futuros remotos)
│   │   └── builtin/              ← 6 plugins con DSP real
│   │       ├── britishStack.ts   ← amp Marshall-style (WaveShaper + cab sim)
│   │       ├── americanClean.ts  ← amp Fender-style
│   │       ├── tubeScreamer.ts   ← overdrive (AudioWorklet custom)
│   │       ├── concertHall.ts    ← reverb por convolución con IR generada
│   │       ├── vintageTapeEcho.ts← delay con feedback + flutter LFO
│   │       └── opticalComp.ts    ← compresor bus
│   ├── marketplace/
│   │   └── catalog.ts            ← fetch + install + uninstall (localStorage)
│   ├── state/store.ts            ← Zustand — fuente única de verdad
│   ├── components/               ← Knob, Toggle, LevelMeter, Waveform, etc.
│   ├── pages/                    ← Dashboard, Marketplace, Library, Settings
│   └── types/plugin.ts           ← contrato del sistema de plugins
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

## Marketplace

MVP: `fetchCatalog()` devuelve los built-in simulando latencia. `installPlugin()` persiste en `localStorage` un record `{ id, version, installedAt }`.

Para producción:
```
GET  /v1/plugins                    → lista con paginación
GET  /v1/plugins/:id                → manifest + entryUrl firmado
POST /v1/plugins/:id/install        → registra descarga para analytics
```
`entryUrl` apunta a un CDN con el bundle ESM. El cliente hace `import(entryUrl)` dinámico y cachea en `navigator.storage` (OPFS) para modo offline.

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

## Bridge a Tauri (cuando quieras)

```bash
npm install -D @tauri-apps/cli
npm run tauri init
# Tauri va a wrappear el dist de Vite automáticamente
npm run tauri:dev
```

El `src-tauri/` queda listo para agregar comandos Rust para file I/O de presets, soporte eventual de VST vía `vst-rs`, o un engine nativo con `cpal`.
