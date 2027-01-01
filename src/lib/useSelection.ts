import { useCallback, useState } from 'react'
import { flip } from './utils'

/** Ticking cards in the list itself. Without `ids` the list is as usual, and a click opens a card. */
export type Selection = {
  ids: Set<string> | undefined
  start: () => void
  stop: () => void
  set: (ids: string[]) => void
  /** Stable, so that one tick does not draw the whole list again. */
  toggle: (id: string) => void
}

/** Starts with the cards in `first`. It ends when the reader goes to another `place`. */
export function useSelection(place: number, first: string[]): Selection {
  const [state, setState] = useState<{ place: number; ids: Set<string> }>()
  if (state && state.place !== place) setState(undefined)
  return {
    ids: state?.ids,
    start: () => setState({ place, ids: new Set(first) }),
    stop: useCallback(() => setState(undefined), []),
    set: (ids) => setState({ place, ids: new Set(ids) }),
    toggle: useCallback(
      (id) => setState((prev) => prev && { ...prev, ids: new Set(flip([...prev.ids], id)) }),
      [],
    ),
  }
}
