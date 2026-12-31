import { memo, useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react'

const step = 40

type Render<T> = (row: T, index: number) => ReactNode
// Adding a step leaves the rows already on the page untouched.
const Row = memo(function Row({
  row,
  index,
  render,
}: {
  row: unknown
  index: number
  render: Render<unknown>
}) {
  return render(row, index)
})

/** Gives the rest the height of the rows to come. Returns how many of them would be on the screen by now. */
function measureRest(rest: HTMLElement, shown: number, left: number) {
  const siblings = rest.parentElement!.children
  const first = siblings[[...siblings].indexOf(rest) - shown] as HTMLElement
  const height = (rest.offsetTop - first.offsetTop) / shown
  rest.style.height = left * height + 'px'
  return Math.max(0, Math.ceil((innerHeight - rest.getBoundingClientRect().top) / height))
}

/**
 * The first rows fill the screen at once, and the rest follow in small steps. In a long list, `rest` names
 * the element that stands in for the rows further down until they come near. A thousand rows out of sight would
 * have to be removed, coloured or translated with every click.
 */
export default function GradualRows<T>({
  rows,
  rowKey,
  render,
  view,
  rest: Rest,
}: {
  rows: T[]
  rowKey: (row: T) => string
  render: Render<T>
  // A new metric, order or filter starts again with the first rows. Hiding one row does not.
  view: string
  rest?: 'div' | 'tr'
}) {
  const [shown, setShown] = useState(step)
  const [current, setCurrent] = useState(view)
  if (current !== view) {
    setCurrent(view)
    setShown(step)
  }
  const rest = useRef<HTMLElement>(null)
  const left = rows.length - shown
  useLayoutEffect(() => {
    if (!rest.current || left <= 0) return
    // A reader far down keeps their place when the list changes. Beyond this many, the rows follow in steps.
    const visible = Math.min(200, measureRest(rest.current, shown, left))
    // A few more, because rows off screen only have an estimated height yet.
    if (visible) setShown(shown + visible + 5)
  }, [shown, left, view])
  useEffect(() => {
    if (left <= 0) return
    const more = () => setShown(shown + step)
    if (!rest.current) {
      const timer = setTimeout(more, 16)
      return () => clearTimeout(timer)
    }
    // A list in a dialog scrolls by itself.
    const parent = rest.current.parentElement!
    const root = getComputedStyle(parent).overflowY === 'auto' ? parent : null
    const near = new IntersectionObserver((entries) => entries.some((e) => e.isIntersecting) && more(), {
      root,
      rootMargin: '0px 0px 200% 0px',
    })
    near.observe(rest.current)
    return () => near.disconnect()
  }, [left, shown, view])
  return (
    <>
      {rows.slice(0, shown).map((row, index) => (
        <Row key={rowKey(row)} row={row} index={index} render={render as Render<unknown>} />
      ))}
      {Rest && left > 0 && (
        <Rest
          ref={rest as RefObject<HTMLDivElement & HTMLTableRowElement>}
          className="rest"
          aria-hidden="true"
        />
      )}
    </>
  )
}
