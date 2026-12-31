// Shows every `title` of the site in one bubble of our own, because browsers do not let a page style theirs.
const wait = 350
const gap = 8

const bubble = document.createElement('div')
bubble.className = 'hint'
bubble.popover = 'manual'
// Screen readers read the description of the element itself.
bubble.ariaHidden = 'true'

let target: HTMLElement | undefined
// Follows the pointer until the bubble shows. Ends with `hide`.
let waiting: AbortController | undefined
let hiddenAt = -Infinity

const isOpen = () => bubble.matches(':popover-open')

/** Takes the title away for as long as the pointer is there, so that the browser does not show it as well. */
function take(e: HTMLElement) {
  if (!e.title) return
  e.ariaDescription = e.title
  e.removeAttribute('title')
}
function giveBack(e: HTMLElement) {
  if (!e.title && e.ariaDescription) e.title = e.ariaDescription
  e.ariaDescription = null
}
function around(e: Element | undefined) {
  const all: HTMLElement[] = []
  for (let at = e; at; at = at.parentElement ?? undefined)
    if (at instanceof HTMLElement && (at.title || held.has(at))) all.push(at)
  return all
}
let held = new Set<HTMLElement>()

// A click can change the title below the pointer, as the order and the theme do.
const changes = new MutationObserver((list) => {
  for (const { target: e } of list) if (e instanceof HTMLElement) take(e)
  if (isOpen()) show(0)
})

function hide() {
  waiting?.abort()
  if (!isOpen()) return
  bubble.hidePopover()
  hiddenAt = performance.now()
}

function show(pointer: number) {
  const text = target?.ariaDescription
  // A label that is in view in full needs no hint that repeats it.
  if (!target?.isConnected || !text || (target.innerText.trim() === text && !isCut(target))) return hide()
  bubble.textContent = text
  if (!isOpen()) bubble.showPopover()
  const [box, own] = [target.getBoundingClientRect(), bubble.getBoundingClientRect()]
  // Below a wide row the middle can be far from the pointer.
  const middle = box.width > own.width * 3 && pointer ? pointer : box.left + box.width / 2
  const left = Math.min(Math.max(middle - own.width / 2, gap), document.body.clientWidth - own.width - gap)
  const below = box.bottom + gap + own.height <= innerHeight
  bubble.style.left = left + 'px'
  bubble.style.top = (below ? box.bottom + gap : Math.max(gap, box.top - gap - own.height)) + 'px'
}
const isCut = (e: HTMLElement) =>
  [e, ...e.querySelectorAll<HTMLElement>('*')].some(
    (part) => part.scrollWidth > part.clientWidth + 1 && part.clientWidth,
  )

export function showHints() {
  document.body.append(bubble)
  document.addEventListener('pointerover', (event) => {
    // A finger has no hover. The data notes and dialogs tell the same there.
    if (event.pointerType === 'touch' || !(event.target instanceof Element)) return
    const next = around(event.target)
    if (next[0] === target && next.length === held.size) return
    hide()
    changes.disconnect()
    for (const e of held) if (!next.includes(e)) giveBack(e)
    next.forEach(take)
    held = new Set(next)
    target = next[0]
    if (!target) return
    for (const e of next) changes.observe(e, { attributeFilter: ['title'] })
    // Going from one hint to the next shows it at once.
    const soon = performance.now() - hiddenAt < 300
    let x = event.clientX
    const { signal } = (waiting = new AbortController())
    target.addEventListener('pointermove', (move) => (x = move.clientX), { signal })
    const timer = setTimeout(
      () => {
        waiting?.abort()
        show(x)
      },
      soon ? 0 : wait,
    )
    signal.addEventListener('abort', () => clearTimeout(timer))
  })
  document.documentElement.addEventListener('pointerleave', () => {
    hide()
    changes.disconnect()
    held.forEach(giveBack)
    held.clear()
    target = undefined
  })
  for (const type of ['pointerdown', 'keydown', 'scroll', 'wheel'])
    document.addEventListener(type, hide, { capture: true, passive: true })
}
