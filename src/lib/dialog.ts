import { useSyncExternalStore } from 'react'
import type { ListedGPU } from '../catalog/data'

// Which dialog is open. It lives outside the pages, because opening one must not draw the page behind it again.
type Shown = ListedGPU | 'info' | null
let shown: Shown = null
const listeners = new Set<() => void>()

export function show(next: Shown) {
  shown = next
  for (const listener of listeners) listener()
}
const current = () => shown
export const dialogOpen = () => shown !== null
function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
export const useShown = () => useSyncExternalStore(subscribe, current)
