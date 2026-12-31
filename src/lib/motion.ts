import { useLayoutEffect, useRef, type RefObject } from 'react'

const easing = 'cubic-bezier(0.3, 0.8, 0.3, 1)'
const reduced = matchMedia('(prefers-reduced-motion: reduce)')

// Only transforms and opacity, so it stays smooth while the page below is drawn. See motion.css for the rest.
function play(target: Element | null | undefined, frames: Keyframe[], pseudoElement?: string) {
  if (!reduced.matches) target?.animate(frames, { duration: 260, easing, pseudoElement })
}

/** Slides the mark of the current item, a pseudo-element, over from the previous one. */
export function useSlidingMark(
  row: RefObject<HTMLElement | null>,
  current: string,
  mark: '::before' | '::after',
  value: string | number,
) {
  const last = useRef<Element>(null)
  useLayoutEffect(() => {
    const to = row.current?.querySelector(current) ?? null
    const from = last.current
    last.current = to
    if (!to || !from?.isConnected || from === to) return
    const [a, b] = [from.getBoundingClientRect(), to.getBoundingClientRect()]
    const x = a.left + a.width / 2 - (b.left + b.width / 2)
    const transform = `translate(${x}px, ${a.top - b.top}px) scaleX(${a.width / b.width})`
    play(to, [{ transform }, { transform: 'none' }], mark)
  }, [row, current, mark, value])
}

/** Lets the last child of an element rise into place when the value changes, but not on arrival. */
export function useRise(parent: RefObject<HTMLElement | null>, value: number) {
  const last = useRef(value)
  useLayoutEffect(() => {
    if (last.current === value) return
    last.current = value
    play(parent.current?.lastElementChild, [
      { opacity: 0, transform: 'translateY(10px)' },
      { opacity: 1, transform: 'none' },
    ])
  }, [parent, value])
}

// The rows that fill a screen. motion.css counts on the same number.
const watched = 24

/** Lets the rows of a list slide to their new places when a filter, the order or the metric changes. */
export function useRowSlide(list: RefObject<HTMLElement | null>, rows: unknown[]) {
  const places = useRef(new Map<Element, number>())
  useLayoutEffect(() => {
    const before = places.current
    const found = [...(list.current?.querySelectorAll('.ranking-row, tbody tr') ?? [])]
    places.current = new Map(found.map((row, place) => [row, place]))
    const visible = found.slice(0, watched)
    // Another page or test brings a list of its own, which has its own entrance.
    if (reduced.matches || !visible.some((row) => before.has(row))) return
    const height = visible[0]!.getBoundingClientRect().height
    visible.forEach((row, place) => {
      const old = before.get(row)
      if (old === place) return
      if (old === undefined) return play(row, [{ opacity: 0 }, { opacity: 1 }])
      // A short way is enough to show the direction. Rows that cross the screen would only blur it.
      const steps = Math.max(-2, Math.min(2, old - place))
      const opacity = steps === old - place ? 1 : 0.3
      play(row, [
        { transform: `translateY(${steps * height}px)`, opacity },
        { transform: 'none', opacity: 1 },
      ])
    })
  }, [list, rows])
}
