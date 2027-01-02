import { sections, tabs, type Page } from '../catalog/sections'

// Pages, and whatever opens above them, are steps in the browser's history. So the back button closes what is on top,
// then returns to the page before, and every page and card has an address: `#games`, `#library/<card>`.
type Step = { page: Page; depth: number }
export type Layer = { close: () => void; route?: string | undefined }
type Route = { page: Page; detail?: string | undefined }

const slugs = Object.keys(sections) as (keyof typeof sections)[]
const slugOf = (page: Page) => slugs.find((slug) => sections[slug] === page)!

/** An address typed by hand, or cut short on its way, need not be one. */
function decoded(text: string) {
  try {
    return decodeURIComponent(text)
  } catch {
    return ''
  }
}
/** What the address names, if it names a page. */
export function routeOf(hash = globalThis.location?.hash ?? ''): Route | undefined {
  const [slug, ...detail] = decoded(hash.slice(1)).split('/')
  const page: Page | undefined = Object.hasOwn(sections, slug!)
    ? sections[slug as keyof typeof sections]
    : undefined
  return page === undefined || !tabs.includes(page)
    ? undefined
    : { page, detail: detail.join('/') || undefined }
}

const layers: Layer[] = []
// Where the history stands. It follows `layers` and `page` a moment later, see settle.
let step: Step = { page: sections.compute, depth: 0 }
let page: Page = sections.compute
// `scheduled` waits for the end of this step, `returning` for the browser, which goes back in its own time.
let state: 'resting' | 'scheduled' | 'returning' = 'resting'

function push(next: Step, route?: string) {
  step = next
  history.pushState(next, '', addressOf(next.page, route))
}
const addressOf = (page: Page, route?: string) =>
  '#' + slugOf(page) + (route ? '/' + encodeURIComponent(route) : '')
function settle() {
  state = 'resting'
  const depth = page === step.page ? layers.length : 0
  if (step.depth > depth) {
    state = 'returning'
    return history.go(depth - step.depth)
  }
  if (page !== step.page) push({ page, depth: 0 })
  while (step.depth < layers.length) {
    // The list may scroll below a layer. Without this, closing it would bring back the place from before.
    history.scrollRestoration = 'manual'
    push({ page, depth: step.depth + 1 }, layers[step.depth]!.route)
  }
  // A dialog can turn to another card.
  const address = addressOf(page, layers.at(-1)?.route)
  if (layers.length && location.hash !== address) history.replaceState(step, '', address)
}
// One dialog may replace another in the same step.
export function schedule() {
  // On the way back, everything is settled on arrival.
  if (state !== 'resting') return
  state = 'scheduled'
  queueMicrotask(settle)
}

/** Something that covers the page. The back button calls `close`. */
export function addLayer(layer: Layer) {
  layers.push(layer)
  schedule()
  return () => {
    const place = layers.indexOf(layer)
    if (place < 0) return
    layers.splice(place, 1)
    schedule()
  }
}

export function openPage(next: Page) {
  page = next
  schedule()
}

/** Starts at `first`. `follow` opens what the reader returns to. */
export function startNavigation(first: Page, follow: (route: Route) => void) {
  page = first
  // After a reload the steps below this one are still there.
  step = { page, depth: (history.state as Step | null)?.depth ?? 0 }
  const opened = routeOf()
  // A link to a card gets its page as the step below.
  history.replaceState(step, '', opened && !step.depth ? '#' + slugOf(first) : undefined)
  if (opened?.detail) follow(opened)
  else schedule()
  const onPopState = ({ state: saved }: PopStateEvent) => {
    const route = routeOf()
    // An address typed by hand has no state. Its card becomes a step above the page, as at the start.
    step = (saved as Step | null) ?? { page: route?.page ?? page, depth: 0 }
    if (!saved) history.replaceState(step, '', '#' + slugOf(step.page))
    if (state === 'returning') return settle()
    for (const layer of layers.slice(step.depth).toReversed()) layer.close()
    if (step.page !== page || (route?.detail && step.depth > layers.length) || (!saved && route?.detail)) {
      page = step.page
      follow({ page, detail: route?.detail })
    }
    // A dialog that closes in two steps is still there, and gets its place in the history back.
    setTimeout(schedule)
  }
  addEventListener('popstate', onPopState)
  return () => removeEventListener('popstate', onPopState)
}
