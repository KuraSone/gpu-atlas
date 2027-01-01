import { Component, useLayoutEffect, useRef, type RefObject } from 'react'
import { spring } from './spring'

const easing = 'cubic-bezier(0.3, 0.8, 0.3, 1)'
const reduced = matchMedia('(prefers-reduced-motion: reduce)')

// Only transforms and opacity, so it stays smooth while the page below is drawn. See motion.css for the rest.
function play(target: Element | null | undefined, frames: Keyframe[], options?: KeyframeAnimationOptions) {
  return reduced.matches ? undefined : target?.animate(frames, { duration: 260, easing, ...options })
}

export const scrollToTop = () => window.scrollTo({ top: 0, behavior: reduced.matches ? 'instant' : 'smooth' })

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
    play(to, [{ transform }, { transform: 'none' }], { pseudoElement: mark })
  }, [row, current, mark, value])
}

// The cards and the controls of two pages lie in the same places, so they stay there.
const contents = '.hero > :is(h1, p), article.panel > :not(.toolbar, .choices, .filter-bar)'

// The browser skips these until they are on the screen, so their entrances only start with the next frame.
const late = '.chart i, [data-slot=checkbox] svg'

/**
 * Brings in the title and the list of a new page from the side its tab is on, as the mark below the tabs moves. Bars
 * that grow and icons that pop are for changes within a page.
 */
export function usePageSlide(parent: RefObject<HTMLElement | null>, tab: number) {
  const last = useRef(tab)
  useLayoutEffect(() => {
    const way = Math.sign(tab - last.current)
    last.current = tab
    const view = parent.current?.lastElementChild
    if (!way || !view) return
    // A tick joins its box one step later, still before the page is drawn.
    queueMicrotask(() => {
      for (const mark of view.querySelectorAll<HTMLElement | SVGElement>(late)) mark.style.animation = 'none'
      for (const animation of view.getAnimations({ subtree: true })) animation.finish()
      const x = way * Math.min(48, innerWidth * 0.08)
      for (const part of view.parentElement?.querySelectorAll(contents) ?? []) {
        if (part.getBoundingClientRect().top > innerHeight) break
        // Never quite gone, because an empty card would flash.
        play(part, [{ transform: `translateX(${x}px)`, opacity: 0.3 }, {}], spring(0.42))
      }
    })
  }, [parent, tab])
}

// The copies that still fade from the last change are not part of the list, nor is the space for the rows to come.
const listed = ':is(.ranking-row, tbody tr):not(.gone, .rest)'

type Before = { places: Map<Element, number>; seen: Map<HTMLElement, DOMRect>; panel: DOMRect }
type SlideProps = { list: RefObject<HTMLElement | null>; rows: unknown[] }

/**
 * Leads the eye from one list to the next when a filter, the order or the metric changes. Rows that stay slide over
 * from where they were, the others fade. A class, because only a class can look at the page right before it changes.
 */
export class RowSlide extends Component<SlideProps> {
  override getSnapshotBeforeUpdate(last: SlideProps): Before | null {
    const panel = this.props.list.current
    if (reduced.matches || last.rows === this.props.rows || !panel) return null
    const rows = [...panel.querySelectorAll<HTMLElement>(listed)]
    const seen = new Map<HTMLElement, DOMRect>()
    for (const row of rows) {
      const box = row.getBoundingClientRect()
      if (box.top > innerHeight) break
      if (box.bottom > 0) seen.set(row, box)
    }
    return { places: new Map(rows.map((row, i) => [row, i])), seen, panel: panel.getBoundingClientRect() }
  }

  override componentDidUpdate(_props: SlideProps, _state: unknown, before: Before | null) {
    const panel = this.props.list.current
    // Another test brings a list of its own, which has its own entrance.
    if (!before || !panel || ![...before.places.keys()].some((row) => row.isConnected)) return
    const frame = panel.getBoundingClientRect()
    const now: [HTMLElement, DOMRect][] = []
    for (const row of panel.querySelectorAll<HTMLElement>(listed)) {
      // A row may still be on its way from the last change.
      for (const animation of row.getAnimations()) animation.cancel()
      // Bars grow when a page opens. A row that only moved up among the first ones has shown its bar before.
      if (before.places.has(row))
        for (const animation of row.getAnimations({ subtree: true }))
          if (animation instanceof CSSAnimation) animation.finish()
      const box = row.getBoundingClientRect()
      if (box.top > innerHeight) break
      if (box.bottom > 0) now.push([row, box])
    }
    const kept = now.flatMap(([row]) => before.places.get(row) ?? [])
    const sorted = kept.some((place, i) => i > 0 && place < kept[i - 1]!)
    now.forEach(([row, box], i) => {
      const from = before.seen.get(row)
      const place = before.places.get(row)
      if (sorted && place !== undefined) {
        // Rows that cross each other over the whole screen would be a blur. A short way shows the direction.
        const steps = Math.max(-2, Math.min(2, place - i))
        if (steps) play(row, [{ transform: `translateY(${steps * box.height}px)`, opacity: 0.3 }, {}])
      } else if (from) {
        const way = from.top - box.top
        if (Math.abs(way) > 1) play(row, [{ transform: `translateY(${way}px)` }, {}])
      } else {
        arrive(row)
      }
    })
    for (const [row, box] of before.seen) if (!row.isConnected) fadeOut(row, box, panel, before.panel)
    const foot = panel.querySelector('.foot, .score-source')
    if (foot && foot.getBoundingClientRect().top < innerHeight) arrive(foot)
    // The lower edge glides too, as far as it is in view.
    const start = Math.min(before.panel.height, innerHeight - frame.top)
    if (frame.bottom < innerHeight && start > frame.height)
      play(panel, [{ minHeight: start + 'px' }, { minHeight: frame.height + 'px' }])
  }

  override render() {
    return null
  }
}

// What stays makes room first.
const arrive = (target: Element) =>
  play(target, [{ transform: 'translateY(16px)', opacity: 0 }, {}], { delay: 60, fill: 'backwards' })

// React has taken the row away, so a copy of it fades where it was.
function fadeOut(row: HTMLElement, box: DOMRect, panel: HTMLElement, frame: DOMRect) {
  const home = panel.querySelector('tbody') ?? panel
  const copy = row.cloneNode(true) as HTMLElement
  copy.inert = true
  copy.classList.add('gone')
  Object.assign(copy.style, {
    top: box.top - frame.top - panel.clientTop + 'px',
    left: box.left - frame.left - panel.clientLeft + 'px',
    width: box.width + 'px',
    height: box.height + 'px',
  })
  // Outside its table a row forgets the widths of its columns.
  const columns = [...panel.querySelectorAll<HTMLElement>('thead th')].map((th) => th.offsetWidth)
  if (columns.some(Boolean)) copy.style.gridTemplateColumns = columns.map((width) => width + 'px').join(' ')
  home.append(copy)
  const fade = play(copy, [{ opacity: 1 }, { opacity: 0 }], { duration: 140, fill: 'forwards' })
  if (fade) fade.onfinish = fade.oncancel = () => copy.remove()
  else copy.remove()
}
