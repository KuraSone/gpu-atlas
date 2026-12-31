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
