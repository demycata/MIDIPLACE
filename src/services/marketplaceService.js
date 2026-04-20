/**
 * marketplaceService — capa de acceso al catálogo de plugins externos.
 *
 * Fuente: /public/plugins.json (servido por Vite).
 * Instalación: loadPlugin(url) valida y cachea el módulo. El registro de
 * plugins instalados se persiste en localStorage bajo "midiplace.external".
 *
 * Cuando exista un backend real, reemplazar fetchPlugins() por
 * GET https://api.midiplace.dev/v1/external-plugins — misma shape de respuesta.
 */

import { loadPlugin, clearPluginCache } from '../core/pluginLoader.js'

const CATALOG_URL = '/plugins.json'
const LS_KEY = 'midiplace.external'

/**
 * @typedef {{ id: string, name: string, version?: string, description?: string, author?: string, url: string }} ExternalEntry
 */

/**
 * @returns {Promise<ExternalEntry[]>}
 */
export async function fetchPlugins() {
  try {
    const res = await fetch(CATALOG_URL, { cache: 'no-cache' })
    if (!res.ok) throw new Error(`${res.status} ${res.statusText}`)
    const data = await res.json()
    if (!Array.isArray(data)) throw new Error('plugins.json debe ser un array')
    return data
  } catch (e) {
    console.warn('[marketplaceService] fetchPlugins falló', e)
    return []
  }
}

/**
 * Descarga, valida y registra un plugin externo.
 * @param {ExternalEntry} entry
 * @returns {Promise<{ entry: ExternalEntry, plugin: any }>}
 */
export async function installPlugin(entry) {
  if (!entry?.url) throw new Error('installPlugin: entry.url requerida')

  // Absoluta para soportar rutas /plugins/... en prod/dev
  const absUrl = new URL(entry.url, window.location.origin).toString()

  const { plugin } = await loadPlugin(absUrl)

  if (plugin.id !== entry.id) {
    console.warn(`[marketplaceService] id mismatch: catálogo dice "${entry.id}" pero plugin declara "${plugin.id}"`)
  }

  const installed = readInstalled()
  const next = installed.filter(r => r.id !== entry.id)
  next.push({
    id: entry.id,
    name: entry.name ?? plugin.name,
    version: plugin.version,
    url: absUrl,
    installedAt: Date.now(),
  })
  writeInstalled(next)
  return { entry, plugin }
}

export function uninstallPlugin(id) {
  const rec = readInstalled().find(r => r.id === id)
  writeInstalled(readInstalled().filter(r => r.id !== id))
  if (rec) clearPluginCache(rec.url)
}

export function getInstalledExternal() {
  return readInstalled()
}

export function isExternalInstalled(id) {
  return readInstalled().some(r => r.id === id)
}

/**
 * Restaura módulos instalados en un arranque — carga los bundles en paralelo.
 * @returns {Promise<Array<{ id:string, url:string, plugin:any }>>}
 */
export async function restoreInstalled() {
  const records = readInstalled()
  const results = await Promise.allSettled(records.map(r => loadPlugin(r.url)))
  const out = []
  results.forEach((res, i) => {
    if (res.status === 'fulfilled') {
      out.push({ id: records[i].id, url: records[i].url, plugin: res.value.plugin })
    } else {
      console.warn(`[marketplaceService] no se pudo restaurar ${records[i].id}`, res.reason)
    }
  })
  return out
}

function readInstalled() {
  try { return JSON.parse(localStorage.getItem(LS_KEY) ?? '[]') } catch { return [] }
}
function writeInstalled(list) {
  try { localStorage.setItem(LS_KEY, JSON.stringify(list)) } catch {}
}
