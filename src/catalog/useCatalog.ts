import { useCallback, useEffect, useMemo, useState } from 'react'
import display from '../../data/catalog/display.json'
import { gpus, type ListedGPU } from './data'
import { modelName, translate } from '../i18n'
import { groups, options, isSingle, isDisplayMode, emptyFilters, matchesOption, type Group } from './filters'
import { inComputeLadder } from './ladders'
import { brandedNames, compactText, modifiedSearch, searchAliases } from './search'
import { everything, hideFrom, keepShown, restoreShown, unchoose, type Shown } from './shown'
import { vendorLabels, vendorOf } from './vendors'
import { routeOf } from '../lib/navigation'
import { load, save } from '../lib/stored'
import { useSelection } from '../lib/useSelection'

const initialScope = new URLSearchParams(globalThis.location?.search).get('scope') ?? ''
const libraryScope = initialScope && Object.hasOwn(options.scope, initialScope) ? [initialScope] : []
const linkedPage = libraryScope.length || initialScope === 'mod' ? 1 : undefined
const savedPage = load('tab', 'page')
export const initialPage =
  linkedPage ??
  routeOf()?.page ??
  (typeof savedPage === 'number' && Object.hasOwn(display.names, savedPage) ? savedPage : 0)
function searchText(g: ListedGPU) {
  const mod = g.name.includes(modifiedSearch.desktop)
    ? modifiedSearch.mobileAliases
    : g.form === 'PCIe'
      ? modifiedSearch.adapter
      : modifiedSearch.memory
  const vendor = vendorOf(g)
  return compactText(
    [
      g.name,
      ...[g.name, modelName(g.name)].flatMap((name) => brandedNames(vendor, vendorLabels[vendor], name)),
      ...(searchAliases[g.id] ?? []),
      g.detail,
      ...g.codenames,
      modelName(g.name),
      translate(g.detail),
      g.modded
        ? g.name.replace(options.version.mod ?? '', modifiedSearch.legacy) +
          ' ' +
          modifiedSearch.alias +
          ' ' +
          mod
        : '',
    ].join(' '),
  )
}
// Built for the first search, which keeps it out of the way of the first view.
let index: Map<ListedGPU, string> | undefined
function matchesQuery(g: ListedGPU, query: string) {
  if (!query) return true
  index ??= new Map(gpus.map((g) => [g, searchText(g)]))
  return index.get(g)!.includes(query)
}

// The ladder and the library open on different cards, so each keeps these filters to itself.
type OwnFilters = { scope: string[]; vendor: string[]; version: string }
type SharedFilters = Omit<Record<Group, string[]>, keyof OwnFilters> & { query: string }
type Filters = Record<Group, string[]> & { query: string }

export function filterCatalog(filters: Filters, key: string, ranking: boolean) {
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
  const counts = new Map(
    groups.map((group) => [
      group,
      Object.entries(options[group]).map(([id, title]) => ({
        id,
        title,
        count: pools.get(group)!.filter((g) => matchesOption(g, group, id)).length,
      })),
    ]),
  )
  return { rows, counts, hasMatches }
}

/** The vendors with figures for a metric of the ladder. Filters do not count, so ticking one never changes the list. */
const vendorsRankedBy = (key: string) =>
  new Set<string>(gpus.filter((g) => inComputeLadder(g) && g.values[key] != null).map(vendorOf))

const byId = new Map(gpus.map((g) => [g.id, g]))
export const cardsOf = (ids: string[]) => ids.flatMap((id) => byId.get(id) ?? [])
// The choices of the ladder (0) and the library (1).
function savedChoices(): Record<number, Shown> {
  const saved = (load('visits', 'shown') ?? {}) as Record<number, unknown>
  return Object.fromEntries([0, 1].map((page) => [page, restoreShown(saved[page], (id) => byId.has(id))]))
}
const everyCard: OwnFilters = { scope: [], vendor: [], version: 'all' }
const ladderStart: OwnFilters = display.ladders.compute.start
// Widen the start of the ladder when a saved choice needs more.
function firstFilters({ only, ids }: Shown): OwnFilters {
  const cards = only ? cardsOf(ids) : []
  const fits = (group: Group, id: string) => cards.every((g) => matchesOption(g, group, id))
  const { scope, vendor, version } = ladderStart
  return {
    scope: scope.every((id) => fits('scope', id)) ? scope : [],
    vendor: vendor.every((id) => fits('vendor', id)) ? vendor : [],
    version: fits('version', version) ? version : 'all',
  }
}

export function useCatalog(page: number, key: string, asc: boolean) {
  const [shared, update] = useState<SharedFilters>(emptyFilters)
  // The ladder and the library each keep their own choice of cards.
  const [shownBy, setShownBy] = useState(savedChoices)
  useEffect(() => save('visits', 'shown', shownBy), [shownBy])
  const [ladder, setLadder] = useState(() => firstFilters(shownBy[0] ?? everything))
  const [library, setLibrary] = useState<OwnFilters>({
    ...everyCard,
    scope: libraryScope,
    version: initialScope === 'mod' ? 'mod' : 'all',
  })
  const shown = shownBy[page] ?? everything
  const setShown = useCallback(
    (next: (prev: Shown) => Shown) =>
      setShownBy((prev) => ({ ...prev, [page]: next(prev[page] ?? everything) })),
    [page],
  )
  const own = page === 0 ? ladder : library
  const setOwn = page === 0 ? setLadder : setLibrary
  const { version } = own
  const filters = useMemo(
    () => ({ ...shared, ...own, version: own.version === 'all' ? [] : [own.version] }),
    [shared, own],
  )
  const q = filters.query
  const search = (query: string) => update((prev) => ({ ...prev, query }))
  const hide = useCallback((id: string) => setShown((prev) => hideFrom(prev, id)), [setShown])
  const showAll = () => setShown(() => everything)
  const resetFilters = () => {
    update(emptyFilters)
    setOwn(page === 0 ? ladderStart : everyCard)
  }
  const reset = () => {
    resetFilters()
    showAll()
    selection.set([])
  }
  const filterCount = groups.reduce((n, k) => n + filters[k].length, Number(!!q.trim()))
  function select(group: Group, id: string) {
    if (group === 'version') return setOwn((prev) => ({ ...prev, version: id }))
    const toggleOption = (prev: string[]) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id)
      const parent = group === 'scope' ? 'single' : group === 'video' ? 'supported' : null
      const child = group === 'scope' ? isSingle : isDisplayMode
      const keep = parent
        ? prev.filter((x) => (id === parent ? !child(x) : !child(id) || x !== parent))
        : prev
      return [...keep, id]
    }
    if (group === 'scope' || group === 'vendor')
      return setOwn((prev) => ({ ...prev, [group]: toggleOption(prev[group]) }))
    update((prev) => ({ ...prev, [group]: toggleOption(prev[group]) }))
  }
  /** Takes out one picked option of a group, or all of them. */
  function clear(group: Group, index?: number) {
    const rest = index === undefined ? [] : filters[group].filter((_, i) => i !== index)
    if (group === 'version') setOwn((prev) => ({ ...prev, version: 'all' }))
    else if (group === 'scope' || group === 'vendor') setOwn((prev) => ({ ...prev, [group]: rest }))
    else update((prev) => ({ ...prev, [group]: rest }))
  }
  const result = useMemo(
    () => (page === 0 || page === 1 ? filterCatalog(filters, key, page === 0) : null),
    [filters, key, page],
  )
  const ranked = useMemo(() => (page === 0 ? vendorsRankedBy(key) : undefined), [page, key])
  /** The ladder leaves out what has no figure. The library puts it last. */
  const inOrder = useCallback(
    (cards: ListedGPU[]) =>
      cards
        .filter((g) => page !== 0 || g.values[key] != null)
        .sort((a, b) => {
          const x = a.values[key],
            y = b.values[key]
          return x == null ? Number(y != null) : y == null ? -1 : asc ? x - y : y - x
        }),
    [page, key, asc],
  )
  const allRows = useMemo(() => inOrder(result?.rows ?? []), [result, inOrder])
  const selection = useSelection('ticks', page, shown, (id) => byId.has(id))
  // Every card can be ticked, so all of them come back for that time.
  const limit = selection.ids ? everything : shown
  const rows = useMemo(() => keepShown(allRows, limit, (g) => g.id), [allRows, limit])
  const chosen = useMemo(() => cardsOf(shown.ids), [shown])
  const max = page === 0 ? (rows[asc ? rows.length - 1 : 0]?.values[key] ?? 0) : 0
  return {
    filters,
    search,
    reset,
    filterCount,
    select,
    clear,
    version,
    update,
    rows,
    allRows,
    inOrder,
    shown,
    selection,
    chosen,
    hide,
    remove: (id: string) => setShown((prev) => unchoose(prev, id)),
    apply: (only: boolean, ids: string[]) => setShown(() => ({ only, ids })),
    showAll,
    max,
    counts: result?.counts,
    ranked,
    hasMatches: result?.hasMatches,
    resetHome: () => {
      resetFilters()
      setLadder(firstFilters(shownBy[0] ?? everything))
    },
  }
}
