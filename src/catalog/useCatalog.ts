import { useCallback, useEffect, useMemo, useState } from 'react'
import display from '../../data/catalog/display.json'
import { gpus, type ListedGPU } from './data'
import { modelName, translate } from '../i18n'
import { groups, options, isSingle, isDisplayMode, emptyFilters, matchesOption, type Group } from './filters'
import { inComputeLadder } from './ladders'
import { brandedNames, compactText, modifiedSearch, searchAliases } from './search'
import { choose, everything, hideFrom, keepShown, restoreShown, unchoose, type Shown } from './shown'
import { vendorLabels, vendorOf } from './vendors'
import { load, save } from '../lib/stored'

const initialScope = new URLSearchParams(globalThis.location?.search).get('scope') ?? ''
const libraryScope = initialScope && Object.hasOwn(options.scope, initialScope) ? [initialScope] : []
const linkedPage = libraryScope.length || initialScope === 'mod' ? 1 : undefined
const savedPage = load('tab', 'page')
export const initialPage =
  linkedPage ?? (typeof savedPage === 'number' && Object.hasOwn(display.names, savedPage) ? savedPage : 0)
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

type SharedFilters = Omit<Record<Group, string[]>, 'scope' | 'version'> & { query: string }
type Filters = SharedFilters & { scope: string[]; version: string[] }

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

const byId = new Map(gpus.map((g) => [g.id, g]))
export const cardsOf = (ids: string[]) => ids.flatMap((id) => byId.get(id) ?? [])
// The choices of the ladder (0) and the library (1).
function savedChoices(): Record<number, Shown> {
  const saved = (load('visits', 'shown') ?? {}) as Record<number, unknown>
  return Object.fromEntries([0, 1].map((page) => [page, restoreShown(saved[page], (id) => byId.has(id))]))
}
// The ladder opens on original single cards. Widen that when a saved choice needs more.
function firstFilters({ only, ids }: Shown) {
  const cards = only ? cardsOf(ids) : []
  return {
    scope: cards.every((g) => matchesOption(g, 'scope', 'single')) ? ['single'] : [],
    version: cards.every((g) => matchesOption(g, 'version', 'standard')) ? 'standard' : 'all',
  }
}

export function useCatalog(page: number, key: string, asc: boolean) {
  const [shared, update] = useState<SharedFilters>(emptyFilters)
  // The ladder and the library each keep their own choice of cards.
  const [shownBy, setShownBy] = useState(savedChoices)
  useEffect(() => save('visits', 'shown', shownBy), [shownBy])
  const [first] = useState(() => firstFilters(shownBy[0] ?? everything))
  const [rankScope, setRankScope] = useState<string[]>(first.scope)
  const [specScope, setSpecScope] = useState<string[]>(libraryScope)
  const [rankVersion, setRankVersion] = useState(first.version)
  const [specVersion, setSpecVersion] = useState(initialScope === 'mod' ? 'mod' : 'all')
  const shown = shownBy[page] ?? everything
  const setShown = useCallback(
    (next: (prev: Shown) => Shown) =>
      setShownBy((prev) => ({ ...prev, [page]: next(prev[page] ?? everything) })),
    [page],
  )
  const version = page === 0 ? rankVersion : specVersion
  const setVersion = page === 0 ? setRankVersion : setSpecVersion
  const scope = page === 0 ? rankScope : specScope
  const filters = useMemo(
    () => ({ ...shared, scope, version: version === 'all' ? [] : [version] }),
    [shared, scope, version],
  )
  const q = filters.query
  const search = (query: string) => update((prev) => ({ ...prev, query }))
  const hide = useCallback((id: string) => setShown((prev) => hideFrom(prev, id)), [setShown])
  const showAll = () => setShown(() => everything)
  const resetFilters = () => {
    update(emptyFilters)
    setVersion(page === 0 ? 'standard' : 'all')
    if (page === 0) setRankScope(['single'])
    else setSpecScope([])
  }
  const reset = () => {
    resetFilters()
    showAll()
  }
  const filterCount = groups.reduce((n, k) => n + filters[k].length, Number(!!q.trim()))
  function select(group: Group, id: string) {
    if (group === 'version') return setVersion(id)
    const toggleOption = (prev: string[]) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id)
      const parent = group === 'scope' ? 'single' : group === 'video' ? 'supported' : null
      const child = group === 'scope' ? isSingle : isDisplayMode
      const keep = parent
        ? prev.filter((x) => (id === parent ? !child(x) : !child(id) || x !== parent))
        : prev
      return [...keep, id]
    }
    if (group === 'scope') return (page === 0 ? setRankScope : setSpecScope)(toggleOption)
    update((prev) => ({ ...prev, [group]: toggleOption(prev[group]) }))
  }
  const result = useMemo(
    () => (page === 0 || page === 1 ? filterCatalog(filters, key, page === 0) : null),
    [filters, key, page],
  )
  const allRows = useMemo(
    () =>
      result
        ? result.rows.toSorted((a, b) => {
            const x = a.values[key],
              y = b.values[key]
            return x == null ? Number(y != null) : y == null ? -1 : asc ? x - y : y - x
          })
        : [],
    [result, asc, key],
  )
  const rows = useMemo(() => keepShown(allRows, shown, (g) => g.id), [allRows, shown])
  const chosen = useMemo(() => cardsOf(shown.ids), [shown])
  const max = page === 0 ? (rows[asc ? rows.length - 1 : 0]?.values[key] ?? 0) : 0
  return {
    filters,
    search,
    reset,
    filterCount,
    select,
    version,
    update,
    rows,
    allRows,
    shown,
    chosen,
    hide,
    remove: (id: string) => setShown((prev) => unchoose(prev, id)),
    apply: (only: boolean, ids: string[]) => setShown((prev) => choose(prev, only, ids)),
    showAll,
    max,
    counts: result?.counts,
    hasMatches: result?.hasMatches,
    resetHome: () => {
      resetFilters()
      const needed = firstFilters(shownBy[0] ?? everything)
      setRankScope(needed.scope)
      setRankVersion(needed.version)
    },
  }
}
