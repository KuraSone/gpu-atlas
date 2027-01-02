import { useCallback, useEffect, useMemo, useState } from 'react'
import { routeOf } from '../lib/navigation'
import { byFigure } from '../lib/order'
import { load, save } from '../lib/stored'
import { useChoice } from '../lib/useChoice'
import { useFilters } from '../lib/useFilters'
import { without } from '../lib/utils'
import { gpus, type ListedGPU } from './data'
import { defaultMetric, visibleKeys, type Metric } from './fields'
import {
  cardOf,
  cardsOf,
  everyCard,
  filterCatalog,
  firstFilters,
  isListed,
  isOwn,
  ladderStart,
  vendorsRankedBy,
  type OwnFilters,
} from './filterCatalog'
import { emptyFilters, groups, options, type Group, type Ticked } from './filters'
import type { KindId } from './hardware'
import { mergeRows, sameFigure } from './sameFigure'
import { sections, tabs, type Page } from './sections'
import { chosenIds, everything, keepShown, restoreShown, type Shown } from './shown'

const initialScope = new URLSearchParams(globalThis.location?.search).get('scope') ?? ''
const libraryScope = Object.hasOwn(options.scope, initialScope) ? [initialScope as KindId] : []
const linkedPage = libraryScope.length || initialScope === 'mod' ? sections.library : undefined
const savedPage = load('tab', 'page')
export const initialPage =
  linkedPage ?? routeOf()?.page ?? tabs.find((page) => page === savedPage) ?? sections.compute
const catalogPages: Page[] = [sections.compute, sections.library]
function savedChoices(): Partial<Record<Page, Shown>> {
  const saved = (load('visits', 'shown') ?? {}) as Partial<Record<Page, unknown>>
  return Object.fromEntries(catalogPages.map((page) => [page, restoreShown(saved[page], isListed)]))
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
  const [shared, update] = useState(emptyFilters)
  // The ladder and the library each keep their own choice of cards.
  const [shownBy, setShownBy] = useState(savedChoices)
  useEffect(() => save('visits', 'shown', shownBy), [shownBy])
  const [ladder, setLadder] = useState(() => firstFilters(shownBy[sections.compute] ?? everything, key))
  const [library, setLibrary] = useState<OwnFilters>({
    ...everyCard,
    scope: libraryScope,
    version: initialScope === 'mod' ? ['mod'] : [],
  })
  const shown = shownBy[page] ?? everything
  const setShown = useCallback(
    (next: (prev: Shown) => Shown) =>
      setShownBy((prev) => ({ ...prev, [page]: next(prev[page] ?? everything) })),
    [page],
  )
  const own = ranking ? ladder : library
  const setOwn = ranking ? setLadder : setLibrary
  const filters = useMemo(() => ({ ...shared, ...own }), [shared, own])
  const ranked = useMemo(() => (ranking ? vendorsRankedBy(key) : undefined), [ranking, key])
  const search = (query: string) => update((prev) => ({ ...prev, query }))
  const alike = useMemo(() => sameFigure(ranking ? gpus : [], key), [ranking, key])
  const alikeIds = useCallback((id: string) => (alike.get(cardOf(id)!) ?? [{ id }]).map((g) => g.id), [alike])
  const choice = useChoice({ key: 'ticks', place: page, shown, setShown, exists: isListed, alike: alikeIds })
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
  const filterCount = groups.reduce((n, k) => n + filters[k].length, Number(!!filters.query.trim()))
  /** Ticks these options of a group, and no others. */
  function pick<G extends Group>(group: G, ids: Ticked[G]) {
    if (isOwn(group)) setOwn((prev) => ({ ...prev, [group]: ids }))
    else update((prev) => ({ ...prev, [group]: ids }))
  }
  /** Takes out one picked option of a group, or all of them. */
  const clear = (group: Group, index?: number) =>
    pick(group, without<Ticked[Group][number]>(filters[group], index) as Ticked[Group])
  const result = useMemo(
    () => (catalogPages.includes(page) ? filterCatalog(filters, key, ranking, alike) : null),
    [filters, key, page, ranking, alike],
  )
  /** The ladder leaves out what has no figure. The library puts it last. */
  const inOrder = useCallback(
    (cards: ListedGPU[]) =>
      cards.filter((g) => !ranking || g.values[key] != null).sort(byFigure((g) => g.values[key], asc)),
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
    pick,
    clear,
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
