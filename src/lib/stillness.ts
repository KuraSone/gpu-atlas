// Work that would make a moving page or dialog stutter waits here until everything stands still.
const movers = new Set<object>()
const waiting = new Set<() => void>()

/** Something large begins to move. */
export const startMoving = (who: object) => void movers.add(who)

export function stopMoving(who: object) {
  if (!movers.delete(who) || movers.size) return
  const works = [...waiting]
  waiting.clear()
  for (const work of works) work()
}

/** Runs the work at once, or when everything has arrived. Returns how to call it off. */
export function whenStill(work: () => void) {
  if (movers.size) waiting.add(work)
  else work()
  return () => void waiting.delete(work)
}
