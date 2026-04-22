/**
 * audioGraph — adapta plugins del estándar MIDIPLACE v1 a la interfaz
 * `PluginInstance` que consume AudioEngine. Así se integran sin tocar
 * el engine ni el reconnect logic.
 *
 * El flujo real de señal del proyecto ya es:
 *   input → [plugin.input → plugin.output]×N → EQ → master → output
 *
 * Este archivo se encarga solo de CONSTRUIR cada `PluginInstance` a partir
 * de un plugin externo (createPlugin/createNode). El AudioEngine es el que
 * conecta/desconecta y reconstruye la cadena.
 */

/** Contador local para instanceIds únicos. */
let counter = 0
const genInstanceId = (id) => `${id}#${Date.now().toString(36)}${(counter++).toString(36)}`

/**
 * Construye un PluginInstance a partir de un descriptor validado.
 * Acepta que `createNode` retorne (sincrónico o Promise):
 *   a) AudioNode plano (se usa como input y output — típico en BiquadFilter, etc.)
 *   b) { input: AudioNode, output: AudioNode, setParam?, dispose? }
 *
 * @param {AudioContext} ctx
 * @param {object} plugin  descriptor retornado por createPlugin()
 * @param {{ instanceId?: string }} [opts]
 * @returns {Promise<import('../types/plugin').PluginInstance>}
 */
export async function buildInstance(ctx, plugin, opts = {}) {
  const params = {}
  plugin.params.forEach(p => { params[p.name] = p.default })

  let created = plugin.createNode(ctx, params)
  if (created && typeof created.then === 'function') created = await created
  if (!created) throw new Error(`Plugin ${plugin.id} createNode devolvió vacío`)

  const isBareNode = created instanceof AudioNode
  const input = isBareNode ? created : created.input
  const output = isBareNode ? created : created.output

  if (!(input instanceof AudioNode) || !(output instanceof AudioNode)) {
    throw new Error(`Plugin ${plugin.id}: createNode debe devolver AudioNode o { input, output }`)
  }

  const externalSetParam = isBareNode ? null : created.setParam
  const externalDispose = isBareNode ? null : created.dispose

  const setParam = (id, value) => {
    params[id] = value
    if (typeof externalSetParam === 'function') {
      try { externalSetParam(id, value) } catch (e) { console.warn(`[${plugin.id}] setParam(${id}) falló`, e) }
    }
  }

  const dispose = () => {
    try {
      if (typeof externalDispose === 'function') externalDispose()
      else {
        try { input.disconnect() } catch {}
        if (output !== input) { try { output.disconnect() } catch {} }
      }
    } catch (e) { console.warn(`[${plugin.id}] dispose falló`, e) }
  }

  // Manifest "compatible" — el AudioEngine / UI esperan esta forma
  const manifest = {
    id: plugin.id,
    name: plugin.name,
    vendor: plugin.vendor ?? 'External',
    version: plugin.version,
    type: plugin.type,
    category: plugin.category ?? 'Effect',
    tags: plugin.tags ?? [],
    description: plugin.description ?? '',
    price: 0,
    icon: plugin.icon ?? 'Waves',
    params: plugin.params.map(p => ({
      id: p.name,
      label: p.label ?? p.name,
      min: typeof p.min === 'number' ? p.min : 0,
      max: typeof p.max === 'number' ? p.max : 1,
      default: typeof p.default === 'number' ? p.default : 0,
      unit: p.unit ?? '',
      ...(Array.isArray(p.options) ? { options: p.options.slice() } : {}),
    })),
  }

  return {
    instanceId: opts.instanceId ?? genInstanceId(plugin.id),
    manifest,
    input,
    output,
    params,
    bypassed: false,
    setParam,
    dispose,
  }
}
