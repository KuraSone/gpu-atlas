import { useCallback } from 'react'
import { everything, hideFrom, unchoose, type Shown } from '../catalog/shown'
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

/** `setShown` has to be stable. `key` and `place` name the list whose ticks are kept. */
export function useChoice(
  key: string,
  place: number,
  shown: Shown,
  setShown: (next: (prev: Shown) => Shown) => void,
  exists: (id: string) => boolean,
): Choice {
  const selection = useSelection(key, place, shown, exists)
  const { toggle } = selection
  const hide = useCallback((id: string) => setShown((prev) => hideFrom(prev, id)), [setShown])
  return {
    shown,
    selection,
    hide,
    // A limited list follows every tick at once.
    tick: shown.ids.length ? hide : toggle,
    remove: (id) => setShown((prev) => unchoose(prev, id)),
    apply: (next) => setShown(() => next),
    showAll: () => setShown(() => everything),
  }
}
