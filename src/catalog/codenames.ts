import rawCodenames from '../../data/sources/gpu-codenames.json'
import { resolveSources } from './links'
import type { SourceCategory } from './sourceCategories'

export type CodenameEntry = {
  // Empty when the vendor has not named the chip. The entry then states the architecture itself.
  codes: string[]
  arch?: string
  status?: string
  sourceCategory?: SourceCategory
  sources: string[]
}

const codenameMap: Record<string, CodenameEntry> = Object.fromEntries(
  Object.entries(rawCodenames as unknown as Record<string, CodenameEntry>).map(([id, entry]) => [
    id,
    { ...entry, sources: resolveSources(entry.sources) },
  ]),
)

export function chipMapping(id: string): CodenameEntry {
  const entry = codenameMap[id]
  if (!entry) throw Error('缺少核心映射 ' + id)
  return entry
}
