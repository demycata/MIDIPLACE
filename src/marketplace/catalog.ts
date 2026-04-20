import type { PluginManifest } from '../types/plugin'
import { getAllBuiltin } from '../plugins/registry'

/**
 * Marketplace catalog — MVP usa el mismo set que BUILTIN, simulando un registry remoto.
 * En producción: reemplazar fetchCatalog() por GET a https://api.synthstation.dev/v1/plugins
 *
 * Versionado: cada manifest tiene `version` (semver). El installer guarda
 * { pluginId, installedVersion, entryUrl } en localStorage.
 */

export interface MarketplaceEntry {
  manifest: PluginManifest
  featured?: boolean
}

export const fetchCatalog = async (): Promise<MarketplaceEntry[]> => {
  // Simulamos latencia de red
  await new Promise(r => setTimeout(r, 120))
  const builtin = getAllBuiltin()
  const featuredIds = new Set([
    'synthstation.british-stack',
    'synthstation.vintage-tape-echo',
    'synthstation.concert-hall',
    'synthstation.tube-screamer',
  ])
  return builtin.map(m => ({
    manifest: m.manifest,
    featured: featuredIds.has(m.manifest.id),
  }))
}

export const searchCatalog = async (q: string, category?: string, filter?: 'free' | 'premium'): Promise<MarketplaceEntry[]> => {
  const all = await fetchCatalog()
  return all.filter(e => {
    const m = e.manifest
    const hit = !q || (m.name + ' ' + m.description + ' ' + m.vendor).toLowerCase().includes(q.toLowerCase())
    const cat = !category || category === 'Todos' || m.category === category
    const pric = !filter || (filter === 'free' ? m.price === 0 : m.price > 0)
    return hit && cat && pric
  })
}

// === Installer ===
const LS_KEY = 'synthstation.installed'

export interface InstalledRecord {
  id: string
  version: string
  installedAt: number
  // entryUrl?: string — para cuando soportemos plugins remotos
}

export const getInstalled = (): InstalledRecord[] => {
  try { return JSON.parse(localStorage.getItem(LS_KEY) ?? '[]') } catch { return [] }
}

export const isInstalled = (id: string) => getInstalled().some(r => r.id === id)

export const installPlugin = async (manifest: PluginManifest): Promise<InstalledRecord> => {
  // Simulamos descarga
  await new Promise(r => setTimeout(r, 400))
  const current = getInstalled().filter(r => r.id !== manifest.id)
  const rec: InstalledRecord = { id: manifest.id, version: manifest.version, installedAt: Date.now() }
  current.push(rec)
  localStorage.setItem(LS_KEY, JSON.stringify(current))
  return rec
}

export const uninstallPlugin = (id: string) => {
  const filtered = getInstalled().filter(r => r.id !== id)
  localStorage.setItem(LS_KEY, JSON.stringify(filtered))
}

export const CATEGORIES = [
  'Todos', 'Distortion', 'Delay', 'Reverb', 'Compressor', 'EQ',
  'Chorus', 'Flanger', 'Phaser', 'Amplificador',
] as const
