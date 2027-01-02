import display from '../../data/catalog/display.json'
import { matchesQuery } from './catalogSearch'
import { gpus, type ListedGPU } from './data'
import type { Metric } from './fields'
import {
  groups,
  matchesOption,
  optionsOf,
  type Group,
  type OptionId,
  type OptionIds,
  type Ticked,
} from './filters'
import { inComputeLadder } from './ladders'
import type { sameFigure } from './sameFigure'
import { compactText } from './search'
import type { Shown } from './shown'
import { vendorOf } from './vendors'

const byId = new Map(gpus.map((g) => [g.id, g]))
export const isListed = (id: string) => byId.has(id)
export const cardOf = (id: string) => byId.get(id)
export const cardsOf = (ids: string[]) => ids.flatMap((id) => byId.get(id) ?? [])

/** With `alike`, a facet counts the rows that cards share. */
export function filterCatalog(
  filters: Ticked & { query: string },
  key: Metric,
  ranking: boolean,
  alike?: ReturnType<typeof sameFigure>,
) {
  const query = compactText(filters.query)
  const rows: ListedGPU[] = []
  const pools = new Map<Group, ListedGPU[]>(groups.map((group) => [group, []]))
  let hasMatches = false
  const active = groups.filter((k) => filters[k].length)
  for (const g of gpus) {
    if (!matchesQuery(g, query)) continue
    // A facet counts matches under every other filter. Two misses exclude all facets.
    const [miss, another] = active.filter((k) => !filters[k].some((id) => matchesOption(g, k, id)))
    if (!miss) hasMatches = true
    if (ranking && (!inComputeLadder(g) || g.values[key] == null)) continue
    if (!miss) {
      rows.push(g)
      for (const pool of pools.values()) pool.push(g)
    } else if (!another) pools.get(miss)!.push(g)
  }
  const countRows = (cards: ListedGPU[]) =>
    alike?.size ? new Set(cards.map((g) => alike.get(g)?.[0] ?? g)).size : cards.length
  const counts = new Map(
    groups.map((group) => [
      group,
      optionsOf(group).map(([id, title]) => ({
        id,
        title,
        count: countRows(pools.get(group)!.filter((g) => matchesOption(g, group, id))),
      })),
    ]),
  )
  return { rows, counts, hasMatches }
}

/** The vendors with figures for a metric of the ladder. Filters do not count, so ticking one never changes the list. */
export const vendorsRankedBy = (key: Metric) =>
  new Set<OptionIds['vendor']>(gpus.filter((g) => inComputeLadder(g) && g.values[key] != null).map(vendorOf))

// The ladder and the library open on different cards, so each keeps these filters to itself.
const ownGroups = ['scope', 'vendor', 'version'] as const
export type OwnFilters = Pick<Ticked, (typeof ownGroups)[number]>
export const isOwn = (group: Group): group is keyof OwnFilters => ownGroups.some((own) => own === group)

export const everyCard: OwnFilters = { scope: [], vendor: [], version: [] }
/** The ladder starts with every vendor it ranks. */
export const ladderStart = (key: Metric): OwnFilters => ({
  ...(display.ladders.compute.start as Pick<OwnFilters, 'scope' | 'version'>),
  vendor: [...vendorsRankedBy(key)],
})
// Widen the start of the ladder when a saved choice needs more.
export function firstFilters(shown: Shown, key: Metric): OwnFilters {
  const cards = shown.mode === 'only' ? cardsOf(shown.ids) : []
  const fits = (group: Group, ids: OptionId[]) =>
    cards.every((g) => ids.some((id) => matchesOption(g, group, id)))
  const { scope, vendor, version } = ladderStart(key)
  return {
    scope: fits('scope', scope) ? scope : [],
    vendor: fits('vendor', vendor) ? vendor : [],
    version: fits('version', version) ? version : [],
  }
}
