// A finger that moves sideways turns the pages. Up and down stays with the browser, see `touch-action` in motion.css.
type Strip = {
  readonly moving: boolean
  readonly still: boolean
  grab: () => number
  drag: (x: number) => number
  release: (velocity: number) => void
}

// The browser goes back in its history when a finger comes in from the side.
const edge = 24
// A finger that scrolls is never quite straight.
const slack = 10

function scrollsSideways(target: Element, page: Element) {
  for (let e: Element | null = target; e && e !== page; e = e.parentElement)
    if (e.scrollWidth > e.clientWidth && /auto|scroll/.test(getComputedStyle(e).overflowX)) return true
  return false
}

/** `page` also holds the empty space below a short page. */
export function followFinger(page: HTMLElement, strip: Strip) {
  const gone = new AbortController()
  const { signal } = gone
  let finger: { id: number; x: number; y: number } | undefined
  /** Where the strip would be with the finger at the left edge. */
  let origin: number | undefined
  let trail: { x: number; time: number }[] = []
  let swallow = false

  const end = (event: PointerEvent) => {
    if (event.pointerId !== finger?.id) return
    finger = undefined
    if (origin === undefined) return
    origin = undefined
    // Only the last moments count. A finger that rests before it leaves throws nothing.
    const recent = trail.filter(({ time }) => event.timeStamp - time < 100)
    const [first, last] = [recent[0], recent.at(-1)]
    const time = last && first ? last.time - first.time : 0
    strip.release(time > 0 ? ((last!.x - first!.x) / time) * 1000 : 0)
  }

  page.addEventListener(
    'pointerdown',
    (event) => {
      swallow = false
      const { pointerType, isPrimary, clientX: x, clientY: y, pointerId: id, target } = event
      if (pointerType !== 'touch' || !isPrimary || strip.still) return
      if (x < edge || x > innerWidth - edge || scrollsSideways(target as Element, page)) return
      if ((target as Element).closest('header')) return
      finger = { id, x, y }
      trail = []
      if (!strip.moving) return
      // A touch stops a page on its way, and is meant for the page, not for what lies below.
      swallow = true
      origin = strip.grab() - x
      page.setPointerCapture(id)
    },
    { signal },
  )
  page.addEventListener(
    'pointermove',
    (event) => {
      if (event.pointerId !== finger?.id) return
      const { clientX: x, clientY: y } = event
      trail.push({ x, time: event.timeStamp })
      if (origin === undefined) {
        const [across, down] = [Math.abs(x - finger.x), Math.abs(y - finger.y)]
        if (Math.max(across, down) < slack) return
        if (across < down * 1.5) {
          finger = undefined
          return
        }
        swallow = true
        // The page that was touched will be gone, so the finger belongs to what stays.
        page.setPointerCapture(event.pointerId)
        origin = strip.grab() - x
      } else origin = strip.drag(origin + x) - x
    },
    { signal },
  )
  page.addEventListener('pointerup', end, { signal })
  page.addEventListener('pointercancel', end, { signal })
  page.addEventListener(
    'click',
    (event) => {
      if (!swallow) return
      swallow = false
      event.preventDefault()
      event.stopPropagation()
    },
    { signal, capture: true },
  )
  return () => gone.abort()
}
