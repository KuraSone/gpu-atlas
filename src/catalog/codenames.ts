import type { Arch } from './architectures'
import type { Status } from './status'
import rawCodenames from '../../data/sources/gpu-codenames.json'
import { resolveSources } from './links'

export type CodenameEntry = {
  // Empty when the vendor has not named the chip. The entry then states the architecture itself.
  codes: string[]
  arch?: Arch
  status?: Status
  sources: string[]
}

const codenameMap: Record<string, CodenameEntry> = Object.fromEntries(
  Object.entries(rawCodenames).map(([id, entry]) => [
    id,
    { ...(entry as CodenameEntry), sources: resolveSources(entry.sources) },
  ]),
)

export function chipMapping(id: string): CodenameEntry {
  const entry = codenameMap[id]
  if (!entry) throw Error('缺少核心映射 ' + id)
  return entry
}
