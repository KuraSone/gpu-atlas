import architecture from '../../data/gaming/architecture.json'
import benchmarks from '../../data/gaming/benchmarks.json'
import { architecture as registered, architectures } from './architectures'
import type { Score } from './games'

// Representative PC products by architecture, independent of benchmark coverage.
// A marketing series can span architectures. List the specific variants in that case.
// These descriptions must never be used to infer the architecture of a score.
export const pcSeries: Partial<Record<string, readonly string[]>> = architecture.pcSeries
// Series beyond PC graphics cards, such as datacenter, console and mobile parts, plus later additions.
const otherSeries: Partial<Record<string, readonly string[]>> = architecture.otherSeries
export const seriesOfArchitecture = (arch: string): readonly string[] => [
  ...(pcSeries[arch] ?? []),
  ...(otherSeries[arch] ?? []),
]

// Generations that the game ladder shows as one family.
const groups: Record<string, string> = architecture.groups

export const unverifiedArchitecture = '架构未核实'
export function architectureOf(s: Score) {
  const arch = s.gpu?.arch ?? s.model.arch
  return arch ? (groups[arch] ?? arch) : unverifiedArchitecture
}

// The designer of the GPU, which can differ from the brand of the chip. Samsung and MediaTek license theirs.
export const gameVendorLabels: Record<string, string> = Object.fromEntries(
  Object.keys(architecture.vendors).map((id) => [
    id,
    id === 'arm' ? 'Arm' : benchmarks.brands[id as keyof typeof benchmarks.brands],
  ]),
)
const vendorByArch = new Map<string, string>([
  ...architectures.map((arch) => [arch, registered(arch).vendor] as const),
  ...Object.entries(architecture.vendors).flatMap(([id, list]) => list.map((arch) => [arch, id] as const)),
])
// Undefined for scores without a verified architecture.
export const gameVendorOf = (arch: string) => vendorByArch.get(arch)
