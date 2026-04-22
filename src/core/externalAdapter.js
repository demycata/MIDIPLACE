/**
 * externalAdapter — convierte un plugin del estándar MIDIPLACE v1
 * (objeto retornado por createPlugin()) en un PluginModule con la forma
 * { manifest, create(ctx) } que espera el registry y el AudioEngine.
 *
 * Se apoya en audioGraph.buildInstance para armar el PluginInstance.
 */

import { buildInstance } from './audioGraph.js'

/**
 * @param {object} plugin  descriptor validado (id, name, version, params, createNode)
 * @returns {import('../types/plugin').PluginModule}
 */
export function toPluginModule(plugin) {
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
    rating: plugin.rating,
    downloads: plugin.downloads,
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
    manifest,
    async create(ctx, opts) {
      return buildInstance(ctx, plugin, opts)
    },
  }
}
