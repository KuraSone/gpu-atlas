// How dialogs come and go. A wide screen grows them out of the row or button that was clicked, and shrinks them back into it.
// A phone slides them up from the bottom edge, where they can be pulled down again. dialogs.css draws both shapes.
import { addLayer } from './navigation'

const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const sheet = matchMedia('(width <= 47.5rem)')
const easing = 'cubic-bezier(0.3, 0.8, 0.3, 1)'

// Safari does not focus a clicked button, so the focus cannot tell what opened a dialog.
let clicked: Element | undefined
addEventListener(
  'click',
  ({ target }) => {
    if (target instanceof Element) clicked = target.closest('.item, tr, li, button, a') ?? undefined
  },
  true,
)

const below: Keyframe = { transform: 'translateY(100%)' }
const faint: Keyframe = { transform: 'scale(0.96)' }

/** The dialog cut and moved to cover its origin, without squeezing its text. */
function placeOver(origin: Element | undefined, dialog: Element): Keyframe {
  const [from, to] = [origin?.getBoundingClientRect(), dialog.getBoundingClientRect()]
  if (!from?.width || from.bottom < 0 || from.top > innerHeight) return faint
  const scale = Math.min(1, Math.max(0.3, from.width / to.width))
  const x = from.left + from.width / 2 - (to.left + to.width / 2)
  const y = from.top + from.height / 2 - (to.top + to.height / 2)
  const cut = Math.max(0, (to.height - from.height / scale) / 2)
  return {
    transform: `translate(${x}px, ${y}px) scale(${scale})`,
    clipPath: `inset(${cut}px 0 round 24px)`,
  }
}
// The negative inset leaves room for the shadow.
const open: Keyframe = { transform: 'none', clipPath: 'inset(-60px round 60px)' }
// The dialog is solid for most of the way, so that its text never mixes with the page behind.
const appear: Keyframe[] = [
  { opacity: 0, offset: 0 },
  { opacity: 1, offset: 0.25 },
]
const vanish: Keyframe[] = [
  { opacity: 1, offset: 0.7 },
  { opacity: 0, offset: 1 },
]

/** React takes a closed dialog away at once, so a copy of it leaves the screen. */
function leave(dialog: HTMLElement, origin: Element | undefined) {
  const overlay = dialog.previousElementSibling
  const parent = dialog.parentElement
  if (!parent) return
  const end = sheet.matches ? below : placeOver(origin?.isConnected ? origin : undefined, dialog)
  const start = sheet.matches ? { transform: dialog.style.transform || 'none' } : open
  const scrolled = [...dialog.querySelectorAll('*')].map((e) => e.scrollTop)
  const timing = { duration: 240, easing, fill: 'forwards' } as const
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
    if (copies.length > 1) copies[0]!.animate([{ opacity: 1 }, { opacity: 0 }], timing)
    last.animate(sheet.matches ? [start, end] : [start, ...vanish, end], timing).onfinish = () =>
      copies.forEach((copy) => copy.remove())
  })
}

/** Lets a finger pull the sheet down, from its top or from content that is scrolled to its start. */
function pull(dialog: HTMLElement, signal: AbortSignal) {
  let start: { x: number; y: number; at: number } | undefined
  let way = 0
  const place = (y: number) => {
    way = y
    dialog.style.transform = y ? `translateY(${y}px)` : ''
  }
  const settle = () => {
    const from = dialog.style.transform
    place(0)
    if (from && !reduced.matches)
      dialog.animate([{ transform: from }, { transform: 'none' }], { duration: 220, easing })
  }
  const on = <K extends 'touchstart' | 'touchmove' | 'touchend' | 'touchcancel'>(
    type: K,
    run: (e: TouchEvent) => void,
  ) => dialog.addEventListener(type, run, { signal, passive: true })
  on('touchstart', ({ touches, target }) => {
    start = undefined
    if (way) settle()
    if (!sheet.matches || touches.length > 1) return
    for (let e = target as Element | null; e && e !== dialog; e = e.parentElement) if (e.scrollTop > 0) return
    start = { x: touches[0]!.clientX, y: touches[0]!.clientY, at: performance.now() }
  })
  on('touchmove', ({ touches }) => {
    if (!start) return
    const x = Math.abs(touches[0]!.clientX - start.x)
    const y = touches[0]!.clientY - start.y
    // Upwards or sideways is a scroll, and stays one until the finger lifts.
    if (!way && (y < 0 || x > Math.abs(y))) start = undefined
    else if (way || y > 8) place(Math.max(0, y))
  })
  on('touchend', () => {
    if (!start || !way) return
    const speed = way / (performance.now() - start.at)
    start = undefined
    if (way < dialog.offsetHeight / 4 && !(way > 40 && speed > 0.5)) return settle()
    dialog.querySelector<HTMLElement>('[data-slot="dialog-close"]')?.click()
    // Closing may only lead one step back, which keeps the dialog.
    setTimeout(() => dialog.isConnected && settle())
  })
  on('touchcancel', settle)
}

let replaced = false
/** The ref of every dialog. It also puts the dialog into the browser's history. */
export function dialogMotion(dialog: HTMLElement | null) {
  if (!dialog) return
  const origin = clicked
  const close = () => dialog.querySelector<HTMLElement>('[data-slot="dialog-close"]')?.click()
  const removeLayer = addLayer({ close, route: dialog.dataset.route })
  const listeners = new AbortController()
  pull(dialog, listeners.signal)
  if (!reduced.matches && !replaced) {
    const notice = dialog.classList.contains('loading')
    dialog.animate(sheet.matches ? [below, open] : [placeOver(origin, dialog), ...appear, open], {
      duration: sheet.matches ? 320 : 280,
      easing,
      // The details are usually there within a frame. Only a slow download shows that it is loading.
      delay: notice ? 150 : 0,
      fill: 'backwards',
    })
  }
  return () => {
    listeners.abort()
    removeLayer()
    replaced = true
    queueMicrotask(() => (replaced = false))
    if (!reduced.matches && !dialog.classList.contains('loading')) leave(dialog, origin)
  }
}
