import { useCallback, useMemo } from 'react'
import { everything, hideFrom, limitTo, unchoose, type Shown } from '../catalog/shown'
import { useSelection, type Selection } from './useSelection'

/** Which cards a list is limited to or leaves out, and the ticks that lead to such a choice. */
export type Choice = {
  shown: Shown
  selection: Selection
  hide: (id: string) => void
  /** What a click on a row does while cards are ticked. Stable, as the rows are memoized. */
  tick: (id: string) => void
  /** Drops one card from the choice. */
  remove: (id: string) => void
  apply: (shown: Shown) => void
  showAll: () => void
}

/** The ids that one row stands for. Its first id names it. It has to be stable. */
type Alike = (id: string) => string[]
const alone: Alike = (id) => [id]

export function useChoice({
  key,
  place,
  shown,
  setShown,
  exists,
  alike = alone,
}: {
  /** With `place` the name of the list whose ticks are kept. */
  key: string
  place: number
  shown: Shown
  /** It has to be stable. */
  setShown: (next: (prev: Shown) => Shown) => void
  exists: (id: string) => boolean
  alike?: Alike
}): Choice & { ticked: Set<string> | undefined } {
  const ticks = useSelection(key, place, shown, exists, alike)
  const { ids, set, toggle, untick } = ticks
  const hide = useCallback(
    (id: string) => {
      untick(id)
      setShown((prev) => hideFrom(prev, alike(id)))
    },
    [setShown, alike, untick],
  )
  // Every card of a row is kept, as another list may show them apart. The list itself only knows its rows.
  const rowsOf = (ids: Iterable<string>) => new Set([...ids].map((id) => alike(id)[0]!))
  const cardsOf = (ids: string[]) => [...new Set(ids.flatMap(alike))]
  return {
    shown: useMemo(
      () =>
        shown.mode === 'all'
          ? shown
          : limitTo(shown.mode, [...new Set(shown.ids.map((id) => alike(id)[0]!))]),
      [shown, alike],
    ),
    selection: { ...ticks, ids: ids && rowsOf(ids), set: (ids) => set(cardsOf(ids)) },
    ticked: ids,
    hide,
    // A limited list follows every tick at once.
    tick: shown.mode === 'all' ? toggle : hide,
    remove: (id) => {
      untick(id)
      setShown((prev) => unchoose(prev, alike(id)))
    },
    apply: (next) => setShown(() => (next.mode === 'all' ? next : limitTo(next.mode, cardsOf(next.ids)))),
    showAll: () => setShown(() => everything),
  }
}
