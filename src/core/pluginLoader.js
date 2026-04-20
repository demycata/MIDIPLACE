/**
 * pluginLoader — carga dinámica de módulos ESM que cumplen el estándar
 * MIDIPLACE Plugin v1 (ver pluginValidator.js).
 *
 * Soporta:
 *  - URLs absolutas (https://cdn.example.com/plugin.js)
 *  - URLs relativas al origen (/plugins/vibrato/index.js)
 *  - blob: y data: URIs (útil para testing)
 *
 * Uso:
 *   const plugin = await loadPlugin('/plugins/vibrato/index.js')
 *   const node = plugin.createNode(ctx, { rate: 5, depth: 0.003 })
 */

import { validatePluginModule, smokeTestCreateNode } from './pluginValidator.js'

/** Caché en memoria de módulos ya cargados — evita re-fetchear. */
const moduleCache = new Map()

/** Caché de descriptores validados (resultado de createPlugin()). */
const pluginCache = new Map()

/**
 * Carga y valida un plugin desde una URL.
 * @param {string} url
 * @param {{ skipSmokeTest?: boolean, bypassCache?: boolean }} [opts]
 * @returns {Promise<{ url: string, module: any, plugin: any }>}
 */
export async function loadPlugin(url, opts = {}) {
  if (!url || typeof url !== 'string') throw new Error('loadPlugin: url requerida')

  if (!opts.bypassCache && pluginCache.has(url)) {
    return pluginCache.get(url)
  }

  let mod
  try {
    mod = moduleCache.get(url)
    if (!mod || opts.bypassCache) {
      mod = await import(/* @vite-ignore */ url)
      moduleCache.set(url, mod)
    }
  } catch (e) {
    throw new Error(`No se pudo importar plugin ${url}: ${e?.message ?? e}`)
  }

  const res = validatePluginModule(mod)
  if (!res.ok) {
    throw new Error(`Plugin inválido (${url}):\n  - ${res.errors.join('\n  - ')}`)
  }

  if (!opts.skipSmokeTest) {
    const smokeErrors = await smokeTestCreateNode(res.plugin)
    if (smokeErrors.length) {
      throw new Error(`Plugin falló smoke-test (${url}):\n  - ${smokeErrors.join('\n  - ')}`)
    }
  }

  const out = { url, module: mod, plugin: res.plugin }
  pluginCache.set(url, out)
  return out
}

/** Invalida caché — útil tras reinstalar o en hot-reload. */
export function clearPluginCache(url) {
  if (url) {
    moduleCache.delete(url)
    pluginCache.delete(url)
  } else {
    moduleCache.clear()
    pluginCache.clear()
  }
}

/** Devuelve el plugin cacheado si existe. No dispara fetch. */
export function getCachedPlugin(url) {
  return pluginCache.get(url) ?? null
}
