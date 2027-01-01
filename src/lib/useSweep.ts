import { useEffect, useRef, type MouseEvent, type PointerEvent, type RefObject } from 'react'
import { everything } from '../catalog/shown'
import { cardRows } from './motion'
import type { Choice } from './useChoice'

// This close to an edge of the window, the list scrolls along. The bar for ticked cards covers the lower one.
const edges = { top: 72, bottom: 128 }
const fastest = 1.4

/** The row at this height, or the nearest one. Only a few are measured, as a list can be very long. */
function rowAt(rows: NodeListOf<Element>, y: number) {
  let from = 0
  let to = rows.length - 1
  while (from < to) {
    const middle = (from + to) >> 1
    if (rows[middle]!.getBoundingClientRect().bottom > y) to = middle
    else from = middle + 1
  }
  return from
}

/**
 * Ticks many cards at once: press on one and drag over the others, or click one and then another with Shift.
 * They all become what the first one of a drag, or the last one clicked, becomes. A finger drags along the boxes,
 * because elsewhere it scrolls.
 */
export function useSweep(list: RefObject<HTMLElement | null>, listed: string[], choice: Choice) {
  const { shown, selection, apply } = choice
  const { ids, set } = selection
  const last = useRef<string>(undefined)
  const swallow = useRef(false)
  const gone = useRef<AbortController>(undefined)
  useEffect(() => () => gone.current?.abort(), [])

  const range = (a: number, b: number, on: boolean) => {
    const cards = listed.slice(Math.min(a, b), Math.max(a, b) + 1)
    return on ? [...new Set([...ids!, ...cards])] : [...ids!].filter((id) => !cards.includes(id))
  }
  // A limited list follows the ticks. It waits for the end of a drag, or the rows would move below the pointer.
  const finish = (ticks: string[]) => {
    if (shown.ids.length) apply(ticks.length ? { only: shown.only, ids: ticks } : everything)
  }
  const rowsOf = () => list.current!.querySelectorAll(cardRows)
  const indexOf = (target: EventTarget) => {
    const row = (target as Element).closest(cardRows)
    return row ? [...rowsOf()].indexOf(row) : -1
  }

  const onPointerDown = (event: PointerEvent) => {
    swallow.current = false
    if (!ids || !event.isPrimary || event.button) return
    const target = event.target as Element
    if (event.pointerType === 'touch' && !target.closest('[data-slot=checkbox]')) return
    const first = indexOf(target)
    if (first < 0) return
    const on = !ids.has(listed[first]!)
    let end = first
    let ticks: string[] | undefined
    let y = event.clientY
    const reach = () => {
      const next = rowAt(rowsOf(), y)
      if (next === end) return
      end = next
      ticks = range(first, end, on)
      set(ticks)
    }
    let before = performance.now()
    const scroll = (now: number) => {
      if (signal.aborted) return
      const beyond = Math.min(0, y - edges.top) + Math.max(0, y - innerHeight + edges.bottom)
      if (ticks && beyond) {
        const speed = Math.max(-1, Math.min(1, beyond / 72)) * fastest
        window.scrollBy(0, speed * Math.min(50, now - before))
        reach()
      }
      before = now
      requestAnimationFrame(scroll)
    }
    const drag = (gone.current = new AbortController())
    const { signal } = drag
    const mine = (run: (e: globalThis.PointerEvent) => void) => (e: globalThis.PointerEvent) => {
      if (e.pointerId === event.pointerId) run(e)
    }
    const stop = mine(() => {
      drag.abort()
      if (!ticks) return
      last.current = listed[end]
      finish(ticks)
      // The click that ends a drag is none.
      swallow.current = true
      setTimeout(() => (swallow.current = false))
    })
    addEventListener(
      'pointermove',
      mine((e) => {
        y = e.clientY
        reach()
      }),
      { signal },
    )
    addEventListener('pointerup', stop, { signal })
    addEventListener('pointercancel', stop, { signal })
    requestAnimationFrame(scroll)
  }

  const onClickCapture = (event: MouseEvent) => {
    if (swallow.current) {
      swallow.current = false
      event.stopPropagation()
      return
    }
    const index = ids ? indexOf(event.target) : -1
    if (index < 0) return
    const from = last.current === undefined ? -1 : listed.indexOf(last.current)
    last.current = listed[index]
    if (!event.shiftKey || from < 0) return
    event.stopPropagation()
    const ticks = range(from, index, !ids!.has(listed[index]!))
    set(ticks)
    finish(ticks)
  }
  return { onPointerDown, onClickCapture }
}
