// The cards a list keeps. The chosen ids are either the only ones shown or the ones left out.
export type Shown = { only: boolean; ids: string[] }
export const everything: Shown = { only: false, ids: [] }

export function keepShown<T>(rows: T[], { only, ids }: Shown, idOf: (row: T) => string): T[] {
  if (!ids.length) return rows
  const chosen = new Set(ids)
  return rows.filter((row) => chosen.has(idOf(row)) === only)
}
// Taking a card off the list means dropping it from the chosen ones, or adding it to the hidden ones.
export function hideFrom(shown: Shown, id: string): Shown {
  if (shown.only) return unchoose(shown, id)
  return shown.ids.includes(id) ? shown : { only: false, ids: [...shown.ids, id] }
}
export function unchoose({ only, ids }: Shown, id: string): Shown {
  const rest = ids.filter((x) => x !== id)
  return rest.length ? { only, ids: rest } : everything
}
// Hiding adds to the cards hidden before. Showing only some cards starts over.
export const choose = (shown: Shown, only: boolean, ids: string[]): Shown =>
  only || shown.only ? { only, ids } : { only, ids: [...new Set([...shown.ids, ...ids])] }
// A saved choice can name cards the site no longer lists.
export function restoreShown(saved: unknown, exists: (id: string) => boolean): Shown {
  const { only, ids } = (saved ?? {}) as Partial<Shown>
  const known = Array.isArray(ids) ? ids.filter(exists) : []
  return known.length ? { only: only === true, ids: known } : everything
}
