import type { PluginModule } from '../types/plugin'

/**
 * PluginRegistry — fuente única para resolver un plugin por id.
 *
 * Arquitectura:
 *  - Built-in: se bundlean con la app (import estático). Siempre disponibles offline.
 *  - Installed: el marketplace pone un registro con { id, entryUrl } en localStorage.
 *    Al resolver, hacemos dynamic import(entryUrl) del módulo ESM.
 *    Para MVP, el marketplace usa también módulos built-in (simula "descarga").
 *  - En producción, entryUrl sería un CDN firmado por SynthStation.
 */

import britishStack from './builtin/britishStack'
import concertHall from './builtin/concertHall'
import vintageTapeEcho from './builtin/vintageTapeEcho'
import americanClean from './builtin/americanClean'
import opticalComp from './builtin/opticalComp'
import tubeScreamer from './builtin/tubeScreamer'

// Mapa id → módulo (usado tanto para built-in como para "instalados" en MVP)
const BUILTIN: Record<string, PluginModule> = {
  [britishStack.manifest.id]: britishStack,
  [concertHall.manifest.id]: concertHall,
  [vintageTapeEcho.manifest.id]: vintageTapeEcho,
  [americanClean.manifest.id]: americanClean,
  [opticalComp.manifest.id]: opticalComp,
  [tubeScreamer.manifest.id]: tubeScreamer,
}

export const getAllBuiltin = (): PluginModule[] => Object.values(BUILTIN)

export const resolvePlugin = async (id: string): Promise<PluginModule | null> => {
  if (BUILTIN[id]) return BUILTIN[id]
  // Aquí iría el dynamic import de plugins instalados:
  // const record = loadInstalledRecord(id)
  // if (record) return (await import(/* @vite-ignore */ record.entryUrl)).default
  return null
}

export const getManifest = (id: string) => BUILTIN[id]?.manifest ?? null
