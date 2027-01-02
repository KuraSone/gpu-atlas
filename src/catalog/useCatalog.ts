import { isModded } from './editions'
import { Form } from './forms'
import { scopeOf } from './cardDetail'
import { useCallback, useEffect, useMemo, useState } from 'react'
import display from '../../data/catalog/display.json'
import { defaultMetric, visibleKeys, type Metric } from './fields'
import { gpus, type ListedGPU } from './data'
import { modelName, translate } from '../i18n'
import {
  groups,
  options,
  optionsOf,
  isDisplayMode,
  emptyFilters,
  matchesOption,
  type Group,
  type OptionId,
  type OptionIds,
  type Ticked,
  type Version,
} from './filters'
import type { KindId } from './hardware'
import { inComputeLadder } from './ladders'
import { brandedNames, compactText, modifiedSearch, searchAliases } from './search'
import { mergeRows, sameFigure } from './sameFigure'
import { sections, tabs, type Page } from './sections'
import { chosenIds, everything, keepShown, restoreShown, type Shown } from './shown'
import { vendorLabels, vendorOf } from './vendors'
import { routeOf } from '../lib/navigation'
import { load, save } from '../lib/stored'
import { useChoice } from '../lib/useChoice'
import { useFilters } from '../lib/useFilters'

const initialScope = new URLSearchParams(globalThis.location?.search).get('scope') ?? ''
const libraryScope = Object.hasOwn(options.scope, initialScope) ? [initialScope as KindId] : []
const linkedPage = libraryScope.length || initialScope === 'mod' ? sections.library : undefined
const savedPage = load('tab', 'page')
export const initialPage =
  linkedPage ?? routeOf()?.page ?? tabs.find((page) => page === savedPage) ?? sections.compute
function searchText(g: ListedGPU) {
  const mod = g.name.includes(modifiedSearch.desktop)
    ? modifiedSearch.mobileAliases
    : g.form === Form.PCIe
      ? modifiedSearch.adapter
      : modifiedSearch.memory
  const vendor = vendorOf(g)
  const facts = [g.arch, g.mem, g.detail, scopeOf(g)]
  return compactText(
    [
      g.name,
      ...[g.name, modelName(g.name)].flatMap((name) => brandedNames(vendor, vendorLabels[vendor], name)),
      // With the size of the memory, where makers and shops put it.
      g.name.replace(/( 改装版)?$/, ' ' + g.detail + '$1'),
      ...(searchAliases[g.id] ?? []),
      ...facts,
      ...g.codenames,
      modelName(g.name),
      ...facts.map(translate),
      isModded(g)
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
type OwnFilters = Pick<Ticked, 'scope' | 'vendor'> & { version: Version }
type SharedFilters = typeof emptyFilters
type Filters = Ticked & { query: string }

/** With `alike`, a facet counts the rows that cards share. */
export function filterCatalog(
  filters: Filters,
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
const vendorsRankedBy = (key: Metric) =>
  new Set<OptionIds['vendor']>(gpus.filter((g) => inComputeLadder(g) && g.values[key] != null).map(vendorOf))

const byId = new Map(gpus.map((g) => [g.id, g]))
export const cardsOf = (ids: string[]) => ids.flatMap((id) => byId.get(id) ?? [])
const catalogPages: Page[] = [sections.compute, sections.library]
function savedChoices(): Partial<Record<Page, Shown>> {
  const saved = (load('visits', 'shown') ?? {}) as Partial<Record<Page, unknown>>
  return Object.fromEntries(
    catalogPages.map((page) => [page, restoreShown(saved[page], (id) => byId.has(id))]),
  )
}
const everyCard: OwnFilters = { scope: [], vendor: [], version: 'all' }
/** The ladder starts with every vendor it ranks. */
const ladderStart = (key: Metric): OwnFilters => ({
  ...(display.ladders.compute.start as Pick<OwnFilters, 'scope' | 'version'>),
  vendor: [...vendorsRankedBy(key)],
})
// Widen the start of the ladder when a saved choice needs more.
function firstFilters(shown: Shown, key: Metric): OwnFilters {
  const cards = shown.mode === 'only' ? cardsOf(shown.ids) : []
  const fits = (group: Group, ids: OptionId[]) =>
    cards.every((g) => ids.some((id) => matchesOption(g, group, id)))
  const { scope, vendor, version } = ladderStart(key)
  return {
    scope: fits('scope', scope) ? scope : [],
    vendor: fits('vendor', vendor) ? vendor : [],
    version: fits('version', [version]) ? version : 'all',
  }
}

function savedMetric() {
  const saved = load('tab', 'metric')
  return visibleKeys.find((key) => key === saved) ?? defaultMetric
}

/** The state of the compute ladder and the library. It outlives both, and other pages leave it alone. */
export function useCatalog(page: Page, compact: boolean) {
  const ranking = page === sections.compute
  const [key, setMetric] = useState(savedMetric)
  useEffect(() => save('tab', 'metric', key), [key])
  const [asc, sort] = useState(false)
  const [filtersOpen, expandFilters] = useFilters(compact)
  const [shared, update] = useState<SharedFilters>(emptyFilters)
  // The ladder and the library each keep their own choice of cards.
  const [shownBy, setShownBy] = useState(savedChoices)
  useEffect(() => save('visits', 'shown', shownBy), [shownBy])
  const [ladder, setLadder] = useState(() => firstFilters(shownBy[sections.compute] ?? everything, key))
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
  const own = ranking ? ladder : library
  const setOwn = ranking ? setLadder : setLibrary
  const { version } = own
  const filters = useMemo(
    () => ({ ...shared, ...own, version: own.version === 'all' ? [] : [own.version] }),
    [shared, own],
  )
  const q = filters.query
  const ranked = useMemo(() => (ranking ? vendorsRankedBy(key) : undefined), [ranking, key])
  const search = (query: string) => update((prev) => ({ ...prev, query }))
  const alike = useMemo(() => sameFigure(ranking ? gpus : [], key), [ranking, key])
  const alikeIds = useCallback(
    (id: string) => (alike.get(byId.get(id)!) ?? [{ id }]).map((g) => g.id),
    [alike],
  )
  const choice = useChoice('ticks', page, shown, setShown, (id) => byId.has(id), alikeIds)
  const resetFilters = () => {
    update(emptyFilters)
    setOwn(ranking ? ladderStart(key) : everyCard)
  }
  const reset = () => {
    resetFilters()
    choice.showAll()
    choice.selection.set([])
  }
  /** With every vendor ticked, the next metric starts with every vendor it ranks. */
  const pickMetric = (next: Metric) => {
    setMetric(next)
    if (ranked && [...ranked].every((id) => own.vendor.includes(id)))
      setLadder((prev) => ({ ...prev, vendor: [...vendorsRankedBy(next)] }))
  }
  const resetRanking = () => {
    setMetric(defaultMetric)
    setLadder(ladderStart(defaultMetric))
    sort(false)
  }
  const filterCount = groups.reduce((n, k) => n + filters[k].length, Number(!!q.trim()))
  function select(group: Group, id: OptionId) {
    if (group === 'version') return setOwn((prev) => ({ ...prev, version: id as Version }))
    const toggleOption = (prev: OptionId[]) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id)
      if (group !== 'video') return [...prev, id]
      // Any video output stands for all of its kinds.
      const fits = (x: OptionId) =>
        id === 'supported' ? !isDisplayMode(x) : !isDisplayMode(id) || x !== 'supported'
      return [...prev.filter(fits), id]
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
    () => (catalogPages.includes(page) ? filterCatalog(filters, key, ranking, alike) : null),
    [filters, key, page, ranking, alike],
  )
  /** The ladder leaves out what has no figure. The library puts it last. */
  const inOrder = useCallback(
    (cards: ListedGPU[]) =>
      cards
        .filter((g) => !ranking || g.values[key] != null)
        .sort((a, b) => {
          const x = a.values[key],
            y = b.values[key]
          return x == null ? Number(y != null) : y == null ? -1 : asc ? x - y : y - x
        }),
    [ranking, key, asc],
  )
  const allRows = useMemo(() => inOrder(result?.rows ?? []), [result, inOrder])
  const rows = useMemo(
    () =>
      mergeRows(
        keepShown(allRows, shown, (g) => g.id),
        alike,
      ),
    [allRows, shown, alike],
  )
  const chosen = useMemo(() => mergeRows(cardsOf(chosenIds(shown)), alike), [shown, alike])
  const max = ranking ? (rows[asc ? rows.length - 1 : 0]?.g.values[key] ?? 0) : 0
  /** The rows of the list, or those of ticked cards, which a filter may leave out now. */
  const rowsOf = (ids: string[]) => {
    const listed = new Set(rows.flatMap((row) => row.cards.map((g) => g.id)))
    const cards = ids.flatMap((id) => {
      const all = alikeIds(id)
      const ticked = all.filter((x) => choice.ticked?.has(x))
      return ticked.length ? ticked : all.filter((x) => listed.has(x))
    })
    return mergeRows(inOrder(cardsOf(cards)), alike)
  }
  return {
    metric: key,
    setMetric: pickMetric,
    asc,
    sort,
    resetRanking,
    filtersOpen,
    expandFilters,
    filters,
    search,
    reset,
    filterCount,
    select,
    clear,
    version,
    update,
    pick: <G extends 'scope' | 'vendor'>(group: G, ids: OptionIds[G][]) =>
      setOwn((prev) => ({ ...prev, [group]: ids })),
    rows,
    allRows,
    rowsOf,
    rowId: (g: ListedGPU) => alikeIds(g.id)[0]!,
    choice,
    chosen,
    max,
    counts: result?.counts,
    ranked,
    hasMatches: result?.hasMatches,
    resetHome: () => {
      resetRanking()
      resetFilters()
      setLadder(firstFilters(shownBy[sections.compute] ?? everything, defaultMetric))
    },
  }
}
