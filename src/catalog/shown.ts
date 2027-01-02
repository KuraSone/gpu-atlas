type Chosen = [string, ...string[]]
/** The cards a list keeps: all of them, only the chosen ones, or all but those. Without a card there is no choice. */
export type Shown = { mode: 'all' } | { mode: 'only' | 'hidden'; ids: Chosen }
export type Limit = Exclude<Shown['mode'], 'all'>
export const everything: Shown = { mode: 'all' }

export const limitTo = (mode: Limit, [first, ...rest]: string[]): Shown =>
  first === undefined ? everything : { mode, ids: [first, ...rest] }
export const chosenIds = (shown: Shown): string[] => (shown.mode === 'all' ? [] : shown.ids)

export function keepShown<T>(rows: T[], shown: Shown, idOf: (row: T) => string): T[] {
  if (shown.mode === 'all') return rows
  const chosen = new Set<string>(shown.ids)
  return rows.filter((row) => chosen.has(idOf(row)) === (shown.mode === 'only'))
}
// Taking a row off the list means dropping its cards from the chosen ones, or adding them to the hidden ones. All of
// them at once: without the last chosen card the limit is gone, and the next card would start another one.
export const hideFrom = (shown: Shown, row: string[]): Shown =>
  shown.mode === 'only'
    ? unchoose(shown, row)
    : limitTo('hidden', [...new Set([...chosenIds(shown), ...row])])
export const unchoose = (shown: Shown, row: string[]): Shown =>
  shown.mode === 'all'
    ? shown
    : limitTo(
        shown.mode,
        shown.ids.filter((id) => !row.includes(id)),
      )
// A saved choice can name cards the site no longer lists. Earlier visits saved `only` in place of the mode.
export function restoreShown(saved: unknown, exists: (id: string) => boolean): Shown {
  const { mode, only, ids } = (saved ?? {}) as { mode?: unknown; only?: unknown; ids?: unknown }
  const known = Array.isArray(ids) ? [...new Set(ids)].filter(exists) : []
  return limitTo(mode === 'only' || only === true ? 'only' : 'hidden', known)
}
