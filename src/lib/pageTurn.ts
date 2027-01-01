// The pages lie side by side like their tabs. A new one pushes the last one out of the window.
import { Component, type RefObject } from 'react'

import { followFinger } from './pageSwipe'
import { spring } from './spring'

const shiftOf = (e: Element) => new DOMMatrix(getComputedStyle(e).transform).e

// The browser skips these until they are on the screen, so their entrances only start with the next frame.
const late = '.chart i, [data-slot=checkbox] svg'
const row = '.item, tbody tr'

/** A copy of what is on the screen. A long list would take too long, so blank space stands in for its other rows. */
function copyInView(node: Element): Element {
  const copy = node.cloneNode() as Element
  let above = 0
  const space = () => {
    if (!above) return
    const blank = document.createElement(node.tagName === 'TBODY' ? 'tr' : 'div')
    blank.style.cssText = `display: block; height: ${above}px`
    copy.append(blank)
    above = 0
  }
  for (const child of node.childNodes) {
    if (!(child instanceof Element)) {
      copy.append(child.cloneNode())
      continue
    }
    if (child.matches(row)) {
      const box = child.getBoundingClientRect()
      if (box.top > innerHeight) break
      if (box.bottom < 0) {
        above += box.height
        continue
      }
    }
    space()
    copy.append(child.querySelector(row) ? copyInView(child) : child.cloneNode(true))
  }
  return copy
}

let turning = false
const waiting = new Set<() => void>()

/** Runs work that would make a moving page stutter: at once, or when the page has arrived. */
export function afterTurn(work: () => void) {
  if (!turning) work()
  else waiting.add(work)
  return () => void waiting.delete(work)
}
function arrived() {
  turning = false
  const works = [...waiting]
  waiting.clear()
  for (const work of works) work()
}

type Props = {
  main: RefObject<HTMLElement | null>
  tab: number
  tabs: number
  /** Whether the reader wants the pages to slide. Otherwise a new one is there at once. */
  slides: boolean
  /** Changes the page at once, within this call. */
  open: (tab: number) => void
  /** The reader has let go on this page. */
  settled: (tab: number) => void
}
/** A page that still shows. `at` is how far it lies from the current one. */
type Sheet = { element: HTMLElement; tab: number; scroll: number; at: number }
type Before = { element: HTMLElement; scroll: number; shift: number; velocity: number }

// Where the page just opened was scrolled to, if it was still on the screen.
let place: { scroll: number; covered: boolean } = { scroll: 0, covered: false }
/** To be called once a new page is there. Back on a page that never left, a reader finds their place again. */
export function scrollToPlace() {
  window.scrollTo(0, place.scroll)
  // A copy lies over the page until it arrives, so its rows may come already.
  if (place.covered) arrived()
}

/**
 * All pages in view are one strip, with one place and one speed. A tap, a finger and the spring all move the strip,
 * so each of them can take over from the others at any time. A class, because only a class can look at the page right
 * before it changes.
 */
export class PageTurn extends Component<Props> {
  sheets: Sheet[] = []
  moves: Animation[] = []
  /** How the strip moves, in pixels per second. */
  speed = () => 0
  held = false
  forget = () => {}

  get main() {
    return this.props.main.current!
  }

  /** Nothing slides in fullscreen either. */
  get still() {
    return !this.props.slides || !this.main.matches('.wrap')
  }

  override componentDidMount() {
    this.forget = followFinger(this.main.parentElement!, this)
  }
  override componentWillUnmount() {
    this.forget()
  }

  override getSnapshotBeforeUpdate(last: Props): Before | null {
    if (last.tab === this.props.tab) return null
    place = { scroll: 0, covered: false }
    if (this.still) return null
    const { main } = this
    const box = main.getBoundingClientRect()
    const copy = copyInView(main) as HTMLElement
    const shift = shiftOf(main)
    copy.style.cssText = `position: absolute; margin: 0; top: ${box.top}px; left: ${box.left - shift}px; width: ${box.width}px`
    const element = document.createElement('div')
    element.className = 'last-page'
    element.inert = true
    element.append(copy)
    return { element, scroll: scrollY, shift, velocity: this.speed() }
  }

  override componentDidUpdate(last: Props, _state: unknown, before: Before | null) {
    if (last.slides && !this.props.slides) this.arrive()
    if (last.tab === this.props.tab) return
    this.calm()
    if (!before) return
    const { main } = this
    const { shift, velocity, element, scroll } = before
    const known = this.sheets.find((sheet) => sheet.tab === this.props.tab)
    const way = known?.at ?? Math.sign(this.props.tab - last.tab) * innerWidth
    this.sheets = [...this.sheets, { element, scroll, tab: last.tab, at: 0 }]
      .map((sheet) => ({ ...sheet, at: sheet.at - way }))
      // Another page takes the place of the one that lies there.
      .filter((sheet) => sheet.at || sheet.tab === this.props.tab || sheet.element.remove())
    main.parentElement!.append(element)
    place = { scroll: known?.scroll ?? 0, covered: !!known }
    main.style.visibility = known ? 'hidden' : ''
    this.put(shift + way)
    if (!this.held) this.run(velocity, true)
  }

  /** Bars that grow, ticks that pop and marks that slide are for changes within a page. */
  calm() {
    // A tick joins its box one step later, still before the page is drawn.
    queueMicrotask(() => {
      const view = this.main.lastElementChild!
      for (const mark of view.querySelectorAll<HTMLElement | SVGElement>(late)) mark.style.animation = 'none'
      for (const animation of view.getAnimations({ subtree: true })) animation.finish()
    })
  }

  /** Every page of the strip, with its distance from the current one. */
  parts() {
    return [{ element: this.main, at: 0 }, ...this.sheets]
  }

  stop() {
    const { moves } = this
    this.moves = []
    this.speed = () => 0
    for (const move of moves) move.cancel()
  }

  put(x: number) {
    this.stop()
    turning = true
    this.main.parentElement!.classList.add('turning')
    for (const { element, at } of this.parts()) element.style.transform = `translateX(${x + at}px)`
  }

  /** Lets the spring bring the current page to its place. */
  run(velocity: number, isNew = false) {
    const x = shiftOf(this.main)
    if (Math.abs(x) < 1) return this.arrive()
    // A wider window is a longer way.
    const response = 0.38 + innerWidth / 8000
    // Any faster, and it would shoot past its place.
    const speed = Math.min((2 * Math.PI) / response, velocity / -x)
    const { speedAt, ...timing } = spring(response, 1, speed)
    const moves = this.parts().map(({ element, at }) =>
      element.animate(
        [x + at, at].map((to) => ({ transform: `translateX(${to}px)` })),
        { ...timing, fill: 'both' },
      ),
    )
    this.moves = moves
    this.speed = () => speedAt(Number(moves[0]!.currentTime) / 1000) * -x
    moves[0]!.onfinish = () => this.arrive()
    if (!isNew) return
    // Sets off once it is drawn. Otherwise the first steps would be lost.
    for (const move of moves) move.pause()
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        if (this.moves === moves) for (const move of moves) move.play()
      }),
    )
  }

  arrive() {
    this.main.style.transform = this.main.style.visibility = ''
    for (const { element } of this.sheets) element.remove()
    this.sheets = []
    this.stop()
    this.main.parentElement!.classList.remove('turning')
    arrived()
  }

  get moving() {
    return this.moves.length > 0
  }

  /** A finger takes hold of the strip where it is. */
  grab() {
    this.held = true
    const x = shiftOf(this.main)
    this.put(x)
    return x
  }

  /** Moves the strip below a finger. Returns where it is, which jumps by a page when the next one becomes the current. */
  drag(x: number): number {
    const places = this.parts().map(({ at }) => at)
    const [first, last] = [Math.min(...places), Math.max(...places)]
    const side = x + last < 0 ? 1 : x + first > 0 ? -1 : 0
    const edge = side > 0 ? last : first
    const next = this.props.tab + side
    if (side && !edge && next >= 0 && next < this.props.tabs) {
      this.put(x)
      this.props.open(next)
      return x + side * innerWidth
    }
    // Beyond the last page the strip follows only a little.
    const beyond = side && x + edge
    this.put(x - beyond * 0.7)
    return x
  }

  /** The finger is gone. The page that it was sent to comes, or the nearest one. */
  release(velocity: number) {
    const aim = shiftOf(this.main) + velocity * 0.25
    const sheet = this.sheets.find(({ at }) => Math.abs(aim + at) < Math.abs(aim))
    if (sheet) this.props.open(sheet.tab)
    this.held = false
    this.props.settled(this.props.tab)
    this.run(velocity)
  }

  override render() {
    return null
  }
}
