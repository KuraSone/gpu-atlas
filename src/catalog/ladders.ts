import display from '../../data/catalog/display.json'
import { gpus, type ListedGPU } from './data'
import { kindOf } from './hardware'

const computeRule = display.ladders.compute
const computeArchitectures = new Set(computeRule.architectures)
const computeForms = new Set(computeRule.forms)
const excludedComputeChips = new Set(computeRule.excludeChips)

// Explicit scope boundary for the Compute Ladder (算力天梯).
// Adding legacy architectures or embedded SoCs to products.json will not expose them here automatically.
export function inComputeLadder(g: Pick<ListedGPU, 'arch' | 'form' | 'codenames'>) {
  if (!computeArchitectures.has(g.arch)) return false
  if (!computeForms.has(g.form)) return false
  return !g.codenames.some((code) => excludedComputeChips.has(code))
}

// Filter options that the Compute Ladder can never match.
const ladderKinds = new Set<string>(gpus.filter(inComputeLadder).map(kindOf))
export function outsideComputeLadder(group: string, id: string) {
  if (group === 'arch') return !computeArchitectures.has(id)
  if (group === 'scope') return !ladderKinds.has(id)
  return false
}
