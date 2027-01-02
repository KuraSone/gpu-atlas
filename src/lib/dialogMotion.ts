// How dialogs come and go. A wide screen swells them up in its middle, whatever was clicked, so the eye has one place to look at.
// A phone slides them up from the bottom edge, where they can be pulled down again. dialogs.css draws both shapes.
import { addLayer } from './navigation'
import { spring } from './spring'
import { startMoving, stopMoving } from './stillness'

const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const sheet = matchMedia('(width <= 47.5rem)')

// A dialog swings in a little. A sheet must not, because the page would show below it.
const opening = () => (sheet.matches ? spring(0.42) : spring(0.4, 0.8))
const closing = (velocity = 0) => spring(sheet.matches ? 0.38 : 0.32, 1, velocity)

const resting = 'none'
const below = 'translateY(100%)'
const faint = 'scale(0.92)'
/** Where a dialog comes from and goes to. */
const away = () => (sheet.matches ? below : faint)

// How fast a finger threw the sheet down, in sheets per second.
let thrown = 0

/** React takes a closed dialog away at once, so a copy of it leaves the screen. */
function leave(dialog: HTMLElement, overlay: Element | null) {
  const parent = dialog.parentElement
  if (!parent) return
  const end = away()
  // It may close while it still opens, or below a finger, and goes on from there.
  const { transform: start, opacity } = getComputedStyle(dialog)
  const timing = { ...closing(thrown), fill: 'forwards' } as const
  thrown = 0
  const scrolled = [...dialog.querySelectorAll('*')].map((e) => e.scrollTop)
  const copies = [overlay, dialog].flatMap((node) => (node ? [node.cloneNode(true) as HTMLElement] : []))
  // Another dialog may take its place in the same step, such as the details after their loading notice.
  queueMicrotask(() => {
    if (dialog.isConnected || document.querySelector('[data-slot="dialog-content"]')) return
    for (const copy of copies) {
      copy.inert = true
      copy.removeAttribute('role')
      copy.removeAttribute('data-slot')
      copy.classList.add('leaving')
      parent.append(copy)
    }
    const last = copies.at(-1)!
    ;[...last.querySelectorAll('*')].forEach((e, i) => {
      if (scrolled[i]) e.scrollTop = scrolled[i]
    })
    last.style.transform = ''
    const fade = { duration: timing.duration * 0.6, easing: 'ease-out', fill: 'forwards' } as const
    if (copies.length > 1) copies[0]!.animate([{ opacity: 1 }, { opacity: 0 }], fade)
    if (!sheet.matches) last.animate([{ opacity }, { opacity: 0 }], { ...fade, easing: 'ease-in' })
    last.animate([{ transform: start }, { transform: end }], timing).onfinish = () =>
      copies.forEach((copy) => copy.remove())
  })
}

/** Lets a finger pull the sheet down, from its top or from content that is scrolled to its start. */
function pull(dialog: HTMLElement, signal: AbortSignal) {
  // The finger that may pull the sheet. `way` is how far it did.
  let finger: { x: number; y: number; at: number; way: number } | undefined
  const settle = () => {
    const from = dialog.style.transform
    finger = undefined
    dialog.style.transform = ''
    if (from && !reduced.matches) dialog.animate([{ transform: from }, { transform: resting }], spring(0.35))
  }
  const on = <K extends 'touchstart' | 'touchmove' | 'touchend' | 'touchcancel'>(
    type: K,
    run: (e: TouchEvent) => void,
  ) => dialog.addEventListener(type, run, { signal, passive: true })
  on('touchstart', ({ touches, target }) => {
    settle()
    if (!sheet.matches || touches.length > 1) return
    for (let e = target as Element | null; e && e !== dialog; e = e.parentElement) if (e.scrollTop > 0) return
    finger = { x: touches[0]!.clientX, y: touches[0]!.clientY, at: performance.now(), way: 0 }
  })
  on('touchmove', ({ touches }) => {
    if (!finger) return
    const x = Math.abs(touches[0]!.clientX - finger.x)
    const y = touches[0]!.clientY - finger.y
    // Upwards or sideways is a scroll, and stays one until the finger lifts.
    if (!finger.way && (y < 0 || x > Math.abs(y))) finger = undefined
    else if (finger.way || y > 8) {
      finger.way = Math.max(0, y)
      dialog.style.transform = `translateY(${finger.way}px)`
    }
  })
  on('touchend', () => {
    if (!finger?.way) return settle()
    const { way, at } = finger
    const speed = way / (performance.now() - at)
    finger = undefined
    if (way < dialog.offsetHeight / 4 && !(way > 40 && speed > 0.5)) return settle()
    thrown = Math.min(12, (speed * 1000) / Math.max(1, dialog.offsetHeight - way))
    dialog.querySelector<HTMLElement>('[data-slot="dialog-close"]')?.click()
    // React has closed the dialog by then, and the next closing is not part of the throw.
    queueMicrotask(() => (thrown = 0))
    // Closing may only lead one step back, which keeps the dialog.
    setTimeout(() => dialog.isConnected && settle())
  })
  on('touchcancel', settle)
}

let replaced = false
/** The ref of every dialog. It also puts the dialog into the browser's history. */
export function dialogMotion(dialog: HTMLElement | null) {
  if (!dialog) return
  // By the time the dialog leaves, its overlay is gone.
  const overlay = dialog.previousElementSibling
  const close = () => dialog.querySelector<HTMLElement>('[data-slot="dialog-close"]')?.click()
  const removeLayer = addLayer({
    close,
    get route() {
      return dialog.dataset.route
    },
  })
  const listeners = new AbortController()
  pull(dialog, listeners.signal)
  if (!reduced.matches && !replaced) {
    // The details are usually there within a frame. Only a slow download shows that it is loading.
    const delay = dialog.classList.contains('loading') ? 150 : 0
    startMoving(dialog)
    dialog.animate([{ transform: away() }, { transform: resting }], {
      ...opening(),
      delay,
      fill: 'backwards',
    }).onfinish = () => stopMoving(dialog)
    if (!sheet.matches) dialog.animate([{ opacity: 0 }, {}], { duration: 140, delay, fill: 'backwards' })
  }
  return () => {
    listeners.abort()
    removeLayer()
    stopMoving(dialog)
    replaced = true
    queueMicrotask(() => (replaced = false))
    if (!reduced.matches && !dialog.classList.contains('loading')) leave(dialog, overlay)
  }
}
