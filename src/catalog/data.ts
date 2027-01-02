import type { Field } from './fields'
import { gpus as catalog, sharedFp32Ids, dSeriesTf32Ids, type GPU } from './assemble'
import type { ListedGPU } from './snapshot'
import { isUnlockedPeak } from './derivedPeaks'
export type { GPU, ListedGPU }
// Sources and explanations are missing until details.ts has loaded.
export const gpus: ListedGPU[] = catalog
export { metrics, attributes, categories, architectures, unit } from './fields'

export const hideEstimateMarker = (g: GPU, k: Field) =>
  (k === 'fp32' && sharedFp32Ids.has(g.id)) ||
  (k === 'tf32' && dSeriesTf32Ids.has(g.id)) ||
  isUnlockedPeak(g, k)
