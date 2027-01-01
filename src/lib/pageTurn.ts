// The pages lie side by side like their tabs. A new one pushes the last one out of the window.
import { Component, type RefObject } from 'react'
import { spring } from './spring'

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

type Props = { main: RefObject<HTMLElement | null>; tab: number }
type Last = { sheet: HTMLElement; shift: number }

/** A class, because only a class can look at the page right before it changes. */
export class PageTurn extends Component<Props> {
  stop = () => {}

  override getSnapshotBeforeUpdate(last: Props): Last | null {
    const main = this.props.main.current
    if (reduced.matches || last.tab === this.props.tab || !main || !main.matches('.wrap')) return null
    const box = main.getBoundingClientRect()
    // It may still be on its way.
    const copy = copyInView(main) as HTMLElement
    const shift = new DOMMatrix(getComputedStyle(main).transform).e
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
    this.stop()
    const { sheet, shift } = before
    const way = Math.sign(this.props.tab - last.tab) * innerWidth
    const timing = spring(0.55)
    app.append(sheet)
    app.classList.add('turning')
    const at = (x: number) => ({ transform: `translateX(${x}px)` })
    const moves = [
      sheet.animate([at(shift), at(-way)], { ...timing, fill: 'forwards' }),
      main.animate([at(shift + way), at(0)], timing),
    ]
    this.stop = () => {
      this.stop = () => {}
      for (const move of moves) move.cancel()
      sheet.remove()
      app.classList.remove('turning')
    }
    moves[1]!.onfinish = () => this.stop()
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
