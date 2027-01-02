import assert from 'node:assert/strict'
import { afterEach, test, vi } from 'vitest'
import type * as Navigation from '../src/lib/navigation'
import { tabs, sections, type Page } from '../src/catalog/sections'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.resetModules()
})

type Step = { page: Page; depth: number }
type Arrive = (event: { state: Step | null }) => void
/** The site in a browser that goes through its history in its own time, as real ones do. */
async function visit(hash: string) {
  const entries: { state: Step | null; hash: string }[] = [{ state: null, hash }]
  let here = 0
  const soon: (() => void)[] = []
  const timers: (() => void)[] = []
  const trips: number[] = []
  let arrive: Arrive = () => {}
  const entry = () => entries[here]!
  const addressOf = (url?: string) => url ?? entry().hash
  vi.stubGlobal('location', {
    get hash() {
      return entry().hash
    },
  })
  vi.stubGlobal('history', {
    get state() {
      return entry().state
    },
    pushState(state: Step, _: string, url?: string) {
      entries.splice(++here, Infinity, { state, hash: addressOf(url) })
    },
    replaceState: (state: Step, _: string, url?: string) => (entries[here] = { state, hash: addressOf(url) }),
    go: (way: number) => trips.push(way),
  })
  vi.stubGlobal('queueMicrotask', (run: () => void) => soon.push(run))
  vi.stubGlobal('setTimeout', (run: () => void) => timers.push(run))
  vi.stubGlobal('addEventListener', (_: string, run: Arrive) => (arrive = run))
  vi.resetModules()
  const nav: typeof Navigation = await import('../src/lib/navigation')
  const drain = () => {
    while (soon.length) soon.shift()!()
  }

  let page = nav.routeOf()?.page ?? sections.compute
  type Cover = { route?: string; leave: () => void }
  // A dialog has an address. The bar for ticked cards has none, and goes with its page.
  const covers: { dialog?: Cover; bar?: Cover } = {}
  const close = (kind: keyof typeof covers) => {
    const cover = covers[kind]
    delete covers[kind]
    cover?.leave()
  }
  const open = (kind: keyof typeof covers, route?: string) => {
    const known = covers[kind]
    if (known) {
      known.route = route!
      return nav.schedule()
    }
    const cover: Cover = { ...(route && { route }), leave: () => {} }
    covers[kind] = cover
    cover.leave = nav.addLayer({
      close: () => close(kind),
      get route() {
        return cover.route
      },
    })
  }
  const turn = (next: Page) => {
    if (next !== page) close('bar')
    page = next
  }
  const go = (next: Page) => () => {
    if (next === page) return false
    turn(next)
    nav.openPage(next)
    close('dialog')
  }
  const reach = (way: number) => () => {
    const end = trips.reduce((a, b) => a + b, here) + way
    if (!(end in entries)) return false
    trips.push(way)
  }
  // Each one returns false where a reader or the browser cannot do it.
  const actions = {
    compute: go(sections.compute),
    games: go(sections.games),
    dialog: () => (covers.dialog ? false : open('dialog', 'a')),
    another: () => (covers.dialog ? open('dialog', covers.dialog.route === 'a' ? 'b' : 'a') : false),
    bar: () => (covers.bar || covers.dialog ? false : open('bar')),
    closeDialog: () => (covers.dialog ? close('dialog') : false),
    closeBar: () => (covers.bar && !covers.dialog ? close('bar') : false),
    back: reach(-1),
    forward: reach(1),
    type: () => {
      if (trips.length || entry().hash === '#library/c') return false
      entries.splice(++here, Infinity, { state: null, hash: '#library/c' })
      arrive({ state: null })
    },
    arrive: () => {
      const way = trips.shift()
      if (way === undefined) return false
      if (!(here + way in entries)) return
      here += way
      arrive({ state: entry().state })
    },
    timer: () => (timers.length ? timers.shift()!() : false),
  }
  nav.startNavigation(page, ({ page, detail }) => {
    turn(page)
    if (detail) open('dialog', detail)
    else close('dialog')
  })
  drain()
  const act = (name: keyof typeof actions) => {
    const possible = actions[name]() !== false
    drain()
    return possible
  }
  /** What is wrong once everything has come to rest. */
  const wrong = () => {
    for (let n = 0; trips.length || timers.length; n++) {
      if (n > 50) return 'never rests'
      act(trips.length ? 'arrive' : 'timer')
    }
    const { state, hash } = entry()
    const depth = Object.keys(covers).length
    if (state?.page !== page || state.depth !== depth)
      return `page ${page}, depth ${depth}, but the history has ${JSON.stringify(state)}`
    const slug = Object.entries(sections).find(([, id]) => id === page)![0]
    const address = '#' + slug + (covers.dialog ? '/' + covers.dialog.route : '')
    return (hash || '#compute') === address ? '' : `${hash} should be ${address}`
  }
  return { names: Object.keys(actions) as (keyof typeof actions)[], act, wrong }
}

test(
  'whatever a reader does, and whenever, the history and the address follow',
  { timeout: 60_000 },
  async () => {
    let paths = 0
    async function explore(start: string, path: string[], left: number) {
      const { names } = await visit(start)
      for (const name of names) {
        const site = await visit(start)
        const steps = [...path, name] as typeof names
        if (!steps.every(site.act)) continue
        paths++
        assert.equal(site.wrong(), '', [start, ...steps].join(' '))
        if (left > 1) await explore(start, steps, left - 1)
      }
    }
    for (const start of ['', '#games/a']) await explore(start, [], 4)
    assert(paths > 1000, String(paths))
  },
)

test('an address that names no page opens the first one', async () => {
  const { routeOf }: typeof Navigation = await import('../src/lib/navigation')
  for (const hash of ['', '#', '#%', '#%E0%A4', '#games%', '#nothing', '#toString'])
    assert.equal(routeOf(hash), undefined, hash)
  for (const [slug, page] of Object.entries(sections))
    if (tabs.includes(page))
      assert.deepEqual(routeOf(`#${slug}/${encodeURIComponent('a/b %')}`), { page, detail: 'a/b %' })
})

test('a layer that leaves twice takes no other along', async () => {
  vi.stubGlobal('queueMicrotask', () => {})
  vi.resetModules()
  const { addLayer }: typeof Navigation = await import('../src/lib/navigation')
  const closed: string[] = []
  let arrive: Arrive = () => {}
  vi.stubGlobal('location', { hash: '' })
  vi.stubGlobal('history', { state: null, replaceState: () => {} })
  vi.stubGlobal('addEventListener', (_: string, run: Arrive) => (arrive = run))
  const { startNavigation }: typeof Navigation = await import('../src/lib/navigation')
  startNavigation(sections.compute, () => {})
  addLayer({ close: () => closed.push('below') })
  const leave = addLayer({ close: () => closed.push('above') })
  leave()
  leave()
  arrive({ state: { page: sections.compute, depth: 0 } })
  assert.deepEqual(closed, ['below'])
})
