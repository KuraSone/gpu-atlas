// The pages lie side by side like their tabs. A new one pushes the last one out of the window.
import { Component, type RefObject } from 'react'

// Over a whole window, a spring would leap away. This one sets off gently, and never covers a tenth of the way in a frame.
const timing = { duration: 520, easing: 'cubic-bezier(0.37, 0.1, 0.4, 1)' }
const shiftOf = (e: Element) => new DOMMatrix(getComputedStyle(e).transform).e

const reduced = matchMedia('(prefers-reduced-motion: reduce)')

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

type Props = { main: RefObject<HTMLElement | null>; tab: number }
type Last = { sheet: HTMLElement; shift: number }

/** A class, because only a class can look at the page right before it changes. */
export class PageTurn extends Component<Props> {
  // Every page that still shows, when a reader changes their mind half way.
  sheets: HTMLElement[] = []
  moves: Animation[] = []

  override getSnapshotBeforeUpdate(last: Props): Last | null {
    const main = this.props.main.current
    if (reduced.matches || last.tab === this.props.tab || !main || !main.matches('.wrap')) return null
    const box = main.getBoundingClientRect()
    // It may still be on its way.
    const copy = copyInView(main) as HTMLElement
    const shift = shiftOf(main)
    copy.style.cssText = `position: absolute; margin: 0; top: ${box.top}px; left: ${box.left - shift}px; width: ${box.width}px`
    const sheet = document.createElement('div')
    sheet.className = 'last-page'
    sheet.inert = true
    sheet.append(copy)
    return { sheet, shift }
  }

  override componentDidUpdate(last: Props, _state: unknown, before: Last | null) {
    const main = this.props.main.current
    const app = main?.parentElement
    if (!before || !main || !app) return
    const way = Math.sign(this.props.tab - last.tab) * innerWidth
    const start = before.shift + way
    // The new page takes the place of a sheet that lies there already.
    const sheets = this.sheets
      .map((sheet) => ({ sheet, shift: shiftOf(sheet) }))
      .filter(({ sheet, shift }) => Math.abs(shift - start) > 1 || sheet.remove())
    sheets.push(before)
    app.append(before.sheet)
    for (const move of this.moves) move.cancel()
    app.classList.add('turning')
    turning = true
    this.sheets = sheets.map(({ sheet }) => sheet)
    // All of them keep their distance, like one long strip.
    const slide = (e: Element, from: number) =>
      e.animate(
        [from, from - start].map((x) => ({ transform: `translateX(${x}px)` })),
        {
          ...timing,
          fill: 'both',
        },
      )
    const moves = [...sheets.map(({ sheet, shift }) => slide(sheet, shift)), slide(main, start)]
    this.moves = moves
    // Sets off once the new page is drawn. Otherwise the first steps would be lost.
    for (const move of moves) move.pause()
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        if (this.moves === moves) for (const move of moves) move.play()
      }),
    )
    moves.at(-1)!.onfinish = () => {
      for (const move of moves) move.cancel()
      for (const sheet of this.sheets) sheet.remove()
      this.sheets = []
      app.classList.remove('turning')
      arrived()
    }
    // A tick joins its box one step later, still before the page is drawn.
    queueMicrotask(() => {
      for (const mark of main.querySelectorAll<HTMLElement | SVGElement>(late)) mark.style.animation = 'none'
      for (const animation of main.lastElementChild!.getAnimations({ subtree: true })) animation.finish()
    })
  }

  override render() {
    return null
  }
}
