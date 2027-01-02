import { useSyncExternalStore } from 'react'
import { Percent, type LucideIcon } from 'lucide-react'
import type { ListedGPU } from '../catalog/data'

// Which dialog is open. It lives outside the pages, because opening one must not draw the page behind it again.
/** What can be done with a card, besides reading about it. */
export type CardAction = {
  label: string
  title?: string
  icon: LucideIcon
  disabled?: boolean
  run: () => void
}
// `actions` come from the page that opened the card, when only that page knows them.
/** What a page knows about the row of a card: the cards that share it, and their scores. */
type Row = { cards: ListedGPU[]; scores: string[] }
type Shown = { target: ListedGPU | 'info'; actions: CardAction[]; row: Row | undefined } | null
let shown: Shown = null
const listeners = new Set<() => void>()

export function show(target: ListedGPU | 'info' | null, actions: CardAction[] = [], row?: Row) {
  shown = target && { target, actions, row }
  for (const listener of listeners) listener()
}
const current = () => shown
export const dialogOpen = () => shown !== null
function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
export const useShown = () => useSyncExternalStore(subscribe, current)

export const baseAction = (isBase: boolean, run: () => void): CardAction => ({
  label: isBase ? '取消基准' : '设为基准',
  title: isBase ? '恢复原来的数值' : '把这张卡当作 100%，其他显卡按它换算',
  icon: Percent,
  run,
})
