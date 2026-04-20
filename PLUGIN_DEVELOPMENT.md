# MIDIPLACE Plugin SDK v1

Guía para crear plugins externos que se cargan dinámicamente en el host.

## 1. Forma mínima

Un plugin es un **módulo ESM** servido desde cualquier URL (local, CDN, blob). Debe exportar una función `createPlugin`:

```js
export function createPlugin() {
  return {
    id: 'tuvendor.plugin-id',     // único global
    name: 'Nombre Visible',
    version: '1.0.0',             // semver
    type: 'effect',               // 'effect' | 'instrument' | 'amp' | 'eq' | 'dynamics'

    // Metadatos opcionales para la UI
    vendor: 'Tu Nombre',
    category: 'Modulation',
    description: 'Una línea describiendo qué hace',
    icon: 'Waves',                // nombre de icono lucide-react
    tags: ['Guitarra', 'Voz'],

    params: [
      { name: 'rate',  label: 'Rate',  type: 'float', default: 5,     min: 0.1, max: 10,   unit: 'hz' },
      { name: 'depth', label: 'Depth', type: 'float', default: 0.003, min: 0,   max: 0.01, unit: 's'  },
    ],

    createNode(audioContext, params) {
      // construí tu grafo de Web Audio acá
      // y devolvé uno de estos dos formatos:
      //   a) un AudioNode plano (input === output)  → útil para filtros simples
      //   b) un objeto { input, output, setParam?, dispose? }
    },
  }
}
```

### Tipos de parámetro

| `type`  | `default` | `min`/`max` | Notas                                |
| ------- | --------- | ----------- | ------------------------------------ |
| `float` | number    | requeridos  | Rango continuo                       |
| `int`   | number    | requeridos  | Discreto, la UI redondea             |
| `bool`  | boolean   | —           | Toggle                               |
| `enum`  | string    | —           | Requiere `values: string[]`          |

## 2. `createNode(audioContext, params)`

Recibe:

- `audioContext`: el `AudioContext` del host (no crees uno propio).
- `params`: objeto `{ [name]: value }` con los valores iniciales (ya resueltos desde `default`).

Debe devolver **o** un `AudioNode` plano **o** un objeto con esta forma:

```js
{
  input:  AudioNode,          // el host conecta señal upstream acá
  output: AudioNode,          // el host lee señal downstream de acá
  setParam(name, value) {},   // el host llama esto cuando un knob cambia
  dispose() {},               // se llama al quitar el plugin — desconectá todo
}
```

**Reglas:**

- No uses `ScriptProcessorNode` (deprecado). Para DSP custom usá `AudioWorkletProcessor` y cargá el worklet vos mismo vía `audioContext.audioWorklet.addModule(url)` antes de devolver el nodo. `createNode` puede ser `async` — el loader hace `await`.
- `input` y `output` pueden ser el mismo nodo (pass-through).
- `setParam` debe usar `setTargetAtTime` / `linearRampToValueAtTime` para evitar clicks — nunca asignes `.value` directo durante playback.
- En `dispose`, desconectá **todos** los nodos y parad osciladores. El host no lo limpia por vos.

### Cargar un AudioWorklet propio

`createNode` puede ser async. Eso permite que el plugin cargue su worklet en el origen donde vive, sin que el host tenga que saberlo:

```js
const WORKLET_URL = new URL('./processor.js', import.meta.url).href
const loaded = new WeakSet()
async function ensureWorklet(ctx) {
  if (loaded.has(ctx)) return
  await ctx.audioWorklet.addModule(WORKLET_URL)
  loaded.add(ctx)
}

// dentro del descriptor:
async createNode(audioContext, params) {
  await ensureWorklet(audioContext)
  const node = new AudioWorkletNode(audioContext, 'mi-processor')
  // ...
}
```

`import.meta.url` resuelve a la URL real del módulo cargado — funciona igual si está en `/public/plugins/` o en un CDN. Ver `public/plugins/autotune/` como referencia completa.

## 3. Ejemplo completo — Vibrato

Archivo físico: `/public/plugins/vibrato/index.js` (ver en el repo).

```js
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
    createNode(ctx, params) {
      const input  = ctx.createGain()
      const output = ctx.createGain()
      const delay  = ctx.createDelay(0.1)
      delay.delayTime.value = 0.005

      const lfo = ctx.createOscillator()
      lfo.type = 'sine'
      lfo.frequency.value = params.rate

      const depth = ctx.createGain()
      depth.gain.value = params.depth

      lfo.connect(depth).connect(delay.delayTime)
      input.connect(delay).connect(output)
      lfo.start()

      return {
        input, output,
        setParam(name, v) {
          const t = ctx.currentTime
          if (name === 'rate')  lfo.frequency.setTargetAtTime(v, t, 0.01)
          if (name === 'depth') depth.gain.setTargetAtTime(v, t, 0.01)
        },
        dispose() {
          try { lfo.stop(); lfo.disconnect() } catch {}
          depth.disconnect(); delay.disconnect()
          input.disconnect(); output.disconnect()
        },
      }
    },
  }
}
```

## 4. Publicar un plugin

1. Serví tu `index.js` en una URL accesible (misma origin o con CORS habilitado).
2. Agregá una entrada a `/public/plugins.json`:

   ```json
   [
     {
       "id": "tuvendor.plugin-id",
       "name": "Nombre Visible",
       "version": "1.0.0",
       "description": "Qué hace",
       "author": "Tu Nombre",
       "category": "Modulation",
       "url": "/plugins/tu-plugin/index.js"
     }
   ]
   ```

3. El usuario abre **Marketplace → Plugins Externos**, hace **Instalar** y luego **Agregar a cadena**.

En producción, `plugins.json` sería un endpoint remoto (por ejemplo `https://api.midiplace.dev/v1/external-plugins`) — `marketplaceService.fetchPlugins()` tiene la misma firma.

## 5. Validación

El host corre estas validaciones **antes** de permitir instalar:

1. El módulo exporta `createPlugin`.
2. `createPlugin()` devuelve un objeto con `id`, `name`, `version` (semver), `type` válido, `params` array válido y `createNode` function.
3. **Smoke-test**: se instancia el plugin en un `OfflineAudioContext` y se verifica que `createNode` devuelve algo conectable sin lanzar.

Si falla, se rechaza la instalación con un mensaje claro. Ver `src/core/pluginValidator.js`.

## 6. Seguridad

- El host hace `import(url)` — el plugin corre en el **mismo origen** que la app. Está a un paso de poder leer `localStorage` o hacer fetch.
- Para MVP confiamos en el catálogo. En producción, el plan es:
  - Servir plugins desde un CDN firmado (Subresource Integrity + CSP).
  - Correr el DSP en un `AudioWorklet` aislado.
  - Correr la UI del plugin en un `<iframe sandbox>` con postMessage.
- **No metas plugins de fuentes no confiables**.

## 7. Archivos del SDK

| Archivo                               | Rol                                                       |
| ------------------------------------- | --------------------------------------------------------- |
| `src/core/pluginValidator.js`         | Valida la forma del módulo y corre el smoke-test.         |
| `src/core/pluginLoader.js`            | `loadPlugin(url)` → `import()` dinámico + validación.     |
| `src/core/audioGraph.js`              | `buildInstance()` — construye el PluginInstance a partir del descriptor. |
| `src/core/externalAdapter.js`         | Envuelve el plugin externo en el `PluginModule` del registry. |
| `src/services/marketplaceService.js`  | `fetchPlugins()`, `installPlugin()`, `uninstallPlugin()`. |
| `public/plugins.json`                 | Catálogo de plugins externos visibles en el marketplace.  |

## 8. Uso programático

```js
import { loadPlugin } from './src/core/pluginLoader.js'
import { buildInstance } from './src/core/audioGraph.js'

const { plugin } = await loadPlugin('/plugins/vibrato/index.js')
const instance = buildInstance(audioCtx, plugin)
// instance.input / instance.output ya se pueden conectar en tu graph
someUpstreamNode.connect(instance.input)
instance.output.connect(audioCtx.destination)
// y más tarde:
instance.setParam('rate', 7.5)
instance.dispose()
```

## 9. Roadmap

- v1.1 — Presets (`preset.json` con `{ params, meta }`).
- v1.2 — Custom UI via iframe sandbox.
- v1.3 — AudioWorklet manifest (paths de `.js` a cargar antes de `createNode`).
- v1.4 — Firma SRI en `plugins.json` (integridad verificable).
