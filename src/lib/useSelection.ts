import { useCallback, useEffect, useState } from 'react'
import { chosenIds, type Shown } from '../catalog/shown'
import { load, save } from './stored'

/** Ticking cards in the list itself. Without `ids` the list is as usual, and a click opens a card. */
export type Selection = {
  ids: Set<string> | undefined
  start: () => void
  stop: () => void
  set: (ids: string[]) => void
  /** Stable, so that one tick does not draw the whole list again. */
  toggle: (id: string) => void
  untick: (id: string) => void
}

type Ticks = Record<number, string[]>
// A saved choice can name cards the site no longer lists.
const restore = (key: string, exists: (id: string) => boolean): Ticks =>
  Object.fromEntries(
    Object.entries(load('tab', key) ?? {}).map(([place, ids]) => [
      place,
      Array.isArray(ids) ? (ids as string[]).filter(exists) : [],
    ]),
  )

/**
 * Ticking ends when the reader acts, closes the bar or goes to another `place`. The ticks last as long as the
 * visit, so that the reader can do something else with them. Later they would look like a choice of the site.
 */
export function useSelection(
  key: string,
  place: number,
  shown: Shown,
  exists: (id: string) => boolean,
  alike: (id: string) => string[],
): Selection {
  const [on, setOn] = useState<number>()
  const [ticks, setTicks] = useState(() => restore(key, exists))
  useEffect(() => save('tab', key, ticks), [key, ticks])
  const [seen, setSeen] = useState({ place, shown })
  if (seen.place !== place || seen.shown !== shown) {
    setSeen({ place, shown })
    if (seen.place !== place) setOn(undefined)
    // Cards hidden or dropped one by one.
    else if (shown.mode !== 'all') setTicks({ ...ticks, [place]: shown.ids })
  }
  const current = ticks[place] ?? chosenIds(shown)
  return {
    ids: on === place ? new Set(current) : undefined,
    start: () => {
      setTicks({ ...ticks, [place]: current })
      setOn(place)
    },
    stop: useCallback(() => setOn(undefined), []),
    set: (ids) => setTicks((prev) => ({ ...prev, [place]: ids })),
    toggle: useCallback(
      (id) =>
        setTicks((prev) => {
          const ids = prev[place] ?? []
          const row = alike(id)
          const rest = ids.filter((x) => !row.includes(x))
          return { ...prev, [place]: rest.length < ids.length ? rest : [...ids, ...row] }
        }),
      [place, alike],
    ),
    untick: useCallback(
      (id) =>
        setTicks((prev) => {
          const row = alike(id)
          return { ...prev, [place]: (prev[place] ?? []).filter((x) => !row.includes(x)) }
        }),
      [place, alike],
    ),
  }
}
