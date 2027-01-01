import config from '../../data/catalog/rendering.json'
import overrides from '../../data/sources/rendering-overrides.json'
import type { GPU } from './data'
import { isIntegrated } from './handhelds'
import { vendorRendering } from './vendorRules'
import { isNvidia } from './vendors'

export const renderingLabels = config.labels
export type RenderingStatus = keyof typeof renderingLabels
type Evidence = { status: RenderingStatus; reason: string; source?: string }
export const graphicsApiGuide = config.graphicsApiGuide

const consumer = new RegExp(config.patterns.consumer)
const workstation = new RegExp(config.patterns.workstation)

// Rendering depends on graphics drivers, independently of the display connectors.
export function renderingEvidence(g: GPU): Evidence {
  let entry
  if (g.modded) entry = config.modified
  else if (g.form === 'console')
    entry = { ...config.console, source: g.evidence.fp32?.[0] ?? g.evidence.codename?.[0] }
  else if (isIntegrated(g)) entry = { ...config.handheld, source: g.evidence.codename?.[0] }
  else if (!isNvidia(g)) entry = vendorRendering(g) ?? config.amdConsumer
  else if (overrides.gridBoardsIds.includes(g.id)) entry = config.grid
  else if (config.earlyArchitectures.includes(g.arch) && g.category !== 'datacenter') entry = config.early
  else if (overrides.unsupportedIds.includes(g.id)) entry = config.compute
  else if (overrides.vgpuBoardsIds.includes(g.id)) entry = config.vgpu
  else if (g.category === 'consumer' && consumer.test(g.name)) entry = config.consumer
  else if (g.category === 'workstation' && workstation.test(g.name)) {
    entry = config.legacy.includes(g.arch)
      ? { ...config.workstation, source: config.legacySource }
      : config.workstation
  } else entry = config.unknown
  if (!Object.hasOwn(renderingLabels, entry.status)) throw Error('Invalid rendering status ' + entry.status)
  return entry as Evidence
}
