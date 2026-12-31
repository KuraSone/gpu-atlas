import { useCallback, useEffect, useState } from 'react'
import type { ListedGPU } from './data'
import { cardsOf } from './useCatalog'
import { load, save } from '../lib/stored'

export const maxPicked = 4

/** The cards of the comparison page. They last between visits. */
export function usePicked() {
  const [picked, setPicked] = useState<ListedGPU[]>(() => {
    const saved = load('visits', 'compare')
    return Array.isArray(saved) ? cardsOf(saved).slice(0, maxPicked) : []
  })
  useEffect(() => {
    const ids = picked.map((g) => g.id)
    save('visits', 'compare', ids)
  }, [picked])
  // Stable, because every memoized row receives it.
  const toggle = useCallback(
    (g: ListedGPU) => setPicked((prev) => (prev.includes(g) ? prev.filter((x) => x !== g) : [...prev, g])),
    [],
  )
  const clear = () => setPicked([])
  return { picked, toggle, clear }
}
