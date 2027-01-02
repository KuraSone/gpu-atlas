import benchmarks from '../../data/gaming/benchmarks.json'
import display from '../../data/catalog/display.json'
import { gpus, type ListedGPU } from './data'
import type { Score } from './games'
import type { Arch } from './architectures'
import { architectureOf } from './gameArchitecture'
import { kindOf } from './hardware'
import { vendorOf } from './vendors'

const computeRule = display.ladders.compute
const rankedArchitectures = computeRule.architectures as Arch[]
const computeArchitectures = new Set<string>(rankedArchitectures)
const computeCategories = new Set(computeRule.categories)
const computeForms = new Set(computeRule.forms)
const excludedComputeChips = new Set(computeRule.excludeChips)

const gameRule = display.ladders.game
const gameTests = new Set(Object.keys(benchmarks.tests))
const gameDevices = new Set(gameRule.devices)
const excludedGameArchitectures = new Set(gameRule.excludeArchitectures)

// Explicit scope boundary for the Compute Ladder (算力天梯).
// Adding legacy architectures or embedded SoCs to products.json will not expose them here automatically.
export function inComputeLadder(g: Pick<ListedGPU, 'arch' | 'category' | 'form' | 'codenames'>) {
  if (!computeArchitectures.has(g.arch)) return false
  if (!computeCategories.has(g.category)) return false
  if (!computeForms.has(g.form)) return false
  if (g.codenames.some((code) => excludedComputeChips.has(code))) return false
  return true
}

// Filter options that the Compute Ladder can never match.
const ladderVendors = new Set<string>(rankedArchitectures.map((arch) => vendorOf({ arch })))
const ladderKinds = new Set<string>(gpus.filter(inComputeLadder).map(kindOf))
export function outsideComputeLadder(group: string, id: string) {
  if (group === 'arch') return !computeArchitectures.has(id)
  if (group === 'vendor') return !ladderVendors.has(id)
  if (group === 'scope') return !ladderKinds.has(id)
  return false
}

// Explicit scope boundary for the Gaming Ladder (游戏天梯).
export function inGameLadder(s: Score) {
  if (!gameTests.has(s.test)) return false
  if (!gameDevices.has(s.device)) return false
  if (excludedGameArchitectures.has(architectureOf(s))) return false
  return true
}
