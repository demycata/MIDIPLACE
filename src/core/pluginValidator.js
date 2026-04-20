/**
 * pluginValidator — valida que un módulo cumple el estándar MIDIPLACE Plugin v1.
 *
 * Forma esperada:
 *   export function createPlugin() {
 *     return {
 *       id: string,
 *       name: string,
 *       version: string,
 *       type: 'effect' | 'instrument' | ...,
 *       params: [{ name, type, default, min, max }],
 *       createNode(audioContext, params) => AudioNode | { input, output, setParam?, dispose? }
 *     }
 *   }
 */

const ALLOWED_TYPES = ['effect', 'instrument', 'amp', 'eq', 'dynamics']
const ALLOWED_PARAM_TYPES = ['float', 'int', 'bool', 'enum']

/**
 * @param {*} module  Objeto retornado por `import(url)`.
 * @returns {{ ok: true, plugin: any } | { ok: false, errors: string[] }}
 */
export function validatePluginModule(module) {
  const errors = []

  if (!module || typeof module !== 'object') {
    return { ok: false, errors: ['Módulo inválido (no es un objeto)'] }
  }

  const factory = module.createPlugin ?? module.default?.createPlugin ?? module.default
  if (typeof factory !== 'function') {
    return { ok: false, errors: ['Falta exportar `createPlugin` (function)'] }
  }

  let plugin
  try {
    plugin = factory()
  } catch (e) {
    return { ok: false, errors: [`createPlugin() lanzó: ${e?.message ?? e}`] }
  }

  const descErrors = validatePluginDescriptor(plugin)
  if (descErrors.length) return { ok: false, errors: descErrors }

  return { ok: true, plugin }
}

/**
 * @param {*} plugin  El objeto descriptor retornado por createPlugin().
 * @returns {string[]}  lista vacía si es válido
 */
export function validatePluginDescriptor(plugin) {
  const errors = []
  if (!plugin || typeof plugin !== 'object') {
    return ['createPlugin() no retornó un objeto']
  }
  if (typeof plugin.id !== 'string' || plugin.id.trim() === '') errors.push('`id` debe ser string no vacío')
  if (typeof plugin.name !== 'string' || plugin.name.trim() === '') errors.push('`name` debe ser string no vacío')
  if (typeof plugin.version !== 'string' || !/^\d+\.\d+\.\d+/.test(plugin.version)) errors.push('`version` debe ser semver (ej: "1.0.0")')
  if (typeof plugin.type !== 'string' || !ALLOWED_TYPES.includes(plugin.type)) {
    errors.push(`\`type\` debe ser uno de: ${ALLOWED_TYPES.join(', ')}`)
  }
  if (!Array.isArray(plugin.params)) {
    errors.push('`params` debe ser array')
  } else {
    plugin.params.forEach((p, i) => {
      if (!p || typeof p !== 'object') { errors.push(`params[${i}] inválido`); return }
      if (typeof p.name !== 'string' || !p.name) errors.push(`params[${i}].name faltante`)
      if (!ALLOWED_PARAM_TYPES.includes(p.type)) errors.push(`params[${i}].type debe ser ${ALLOWED_PARAM_TYPES.join('|')}`)
      if (typeof p.default !== 'number' && p.type !== 'bool' && p.type !== 'enum') errors.push(`params[${i}].default debe ser number`)
      if (p.type === 'float' || p.type === 'int') {
        if (typeof p.min !== 'number' || typeof p.max !== 'number') errors.push(`params[${i}] requiere min/max numéricos`)
        if (p.min >= p.max) errors.push(`params[${i}] min debe ser < max`)
      }
    })
  }
  if (typeof plugin.createNode !== 'function') {
    errors.push('`createNode(audioContext, params)` debe ser function')
  }
  return errors
}

/**
 * Smoke test real: construye el plugin en un AudioContext dummy y valida
 * que createNode devuelva algo conectable.
 *
 * @param {*} plugin  descriptor (output de createPlugin()).
 * @returns {Promise<string[]>}  errores (vacío = OK)
 */
export async function smokeTestCreateNode(plugin) {
  const errors = []
  let ctx
  try {
    const Ctor = typeof OfflineAudioContext !== 'undefined' ? OfflineAudioContext : null
    if (!Ctor) return ['No se pudo obtener OfflineAudioContext para smoke-test']
    ctx = new Ctor({ numberOfChannels: 1, length: 128, sampleRate: 48000 })

    const defaults = {}
    plugin.params.forEach(p => { defaults[p.name] = p.default })

    let node = plugin.createNode(ctx, defaults)
    if (node && typeof node.then === 'function') node = await node
    if (!node) {
      errors.push('createNode devolvió null/undefined')
    } else if (node instanceof AudioNode) {
      // Nodo plano: se usa como input y output al mismo tiempo. Válido.
    } else if (typeof node === 'object') {
      if (!(node.input instanceof AudioNode)) errors.push('createNode debe retornar AudioNode o { input:AudioNode, output:AudioNode, ... }')
      if (!(node.output instanceof AudioNode)) errors.push('createNode: `output` debe ser AudioNode')
    } else {
      errors.push('createNode devolvió valor no conectable')
    }
  } catch (e) {
    errors.push(`createNode lanzó: ${e?.message ?? e}`)
  }
  return errors
}
