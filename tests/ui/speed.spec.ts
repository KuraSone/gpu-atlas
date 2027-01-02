import type { CDPSession, Page } from '@playwright/test'
import { expect, openPage, test, type PageName } from './site'

test.use({ comparing: true })

// Clicks one button of every kind, on every page and in whatever opens, on a processor four times slower than this one.
// Nobody has to list a new button here. The time runs until the next picture is on the screen.
const budget = 350
/** While a dialog is on the move, no picture may take longer. */
const stutter = 120
const slowdown = 4
/** What this fixed piece of work took, slowed down, on the machine the budget was set on. */
const usualWork = 87

type Kind = { key: string; name: string }
/** The top one of these holds the buttons that can be reached. */
const scopes = ['[role=dialog]:not(.leaving)', '.fs', '.select-bar.on', '.app']

const kinds = (page: Page) =>
  page.evaluate((scopes) => {
    const scope = scopes.map((s) => [...document.querySelectorAll(s)].at(-1)).find(Boolean)!
    const found = new Map<string, { key: string; name: string; all: Element[] }>()
    for (const e of scope.querySelectorAll<HTMLElement>('button, summary, input:not([type=hidden])')) {
      if (
        !e.checkVisibility({ visibilityProperty: true }) ||
        e.matches(':disabled, [data-slot=dialog-close]')
      )
        continue
      // Its own classes tell the kind. Those of Tailwind only tell the looks.
      const own = [...e.classList].filter(
        (c) => /^[a-z]+(-[a-z]+)?$/.test(c) && !/^(inline|flex|peer|on|active)/.test(c),
      )
      const region = e.closest(
        'header, aside, .toolbar, .item, tr, li, section, .facet, [class*=metric], [class*=choices]',
      )
      const key = [e.tagName, own.join('.'), region?.tagName, region?.classList[0]].join(' ')
      const name =
        e.getAttribute('aria-label') ||
        e.title ||
        e.innerText.trim() ||
        e.getAttribute('placeholder') ||
        own.join('.')
      const kind = found.get(key) ?? { key, name, all: [] }
      kind.all.push(e)
      // The first of a group is often the current one, which does nothing.
      if (kind.all.length <= 2) kind.name = name
      found.set(key, kind)
    }
    for (const e of document.querySelectorAll<HTMLElement>('[data-kind]')) delete e.dataset.kind
    for (const [key, { all }] of found) (all[1] ?? all[0]!).setAttribute('data-kind', key)
    return [...found.values()].map(({ key, name }) => ({ key, name: name.replace(/\s+/g, ' ').slice(0, 24) }))
  }, scopes) as Promise<Kind[]>

/** Pages and dialogs come in small steps, and move into their place. They are put there, because waiting would take long. */
const settle = (page: Page) =>
  page.evaluate(async () => {
    await new Promise((done) => setTimeout(done, 50))
    for (const animation of document.getAnimations())
      // Some turn for ever, and have no end to go to.
      if (animation.effect!.getComputedTiming().endTime !== Infinity) animation.finish()
    await new Promise((done) => requestIdleCallback(done, { timeout: 1000 }))
  })

const work = () => {
  const start = performance.now()
  let sum = 0
  for (let i = 0; i < 1e7; i++) sum += Math.sqrt(i)
  return sum && performance.now() - start
}

/** Milliseconds from the click to the picture that follows it, and the longest wait for one while a dialog moves. */
async function timeOf(page: Page, cpu: CDPSession, key: string, rate: number) {
  await cpu.send('Emulation.setCPUThrottlingRate', { rate })
  const time = await page.evaluate((key) => {
    const target = document.querySelector<HTMLElement>('[data-kind="' + key + '"]')!
    return new Promise<{ first: number; worst: number }>((done) => {
      const start = performance.now()
      if (target instanceof HTMLInputElement && target.type !== 'checkbox') {
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(target, '4')
        target.dispatchEvent(new Event('input', { bubbles: true }))
      } else target.click()
      const arrived = () => {
        const first = performance.now() - start
        let last = performance.now()
        let worst = 0
        const watch = () => {
          const moving = document
            .querySelector('[data-slot=dialog-content]:not(.loading)')
            ?.getAnimations()
            .some((a) => a.playState === 'running')
          worst = Math.max(worst, performance.now() - last)
          last = performance.now()
          if (moving) requestAnimationFrame(watch)
          else done({ first, worst })
        }
        watch()
      }
      requestAnimationFrame(() => requestAnimationFrame(arrived))
    })
  }, key)
  await cpu.send('Emulation.setCPUThrottlingRate', { rate: 1 })
  return time
}
const opened = (page: Page) =>
  page.evaluate((scopes) => scopes.findIndex((s) => document.querySelector(s)), scopes)

for (const width of [390, 1280])
  for (const name of ['compute', 'games', 'library', 'dies', 'compare'] as PageName[])
    test(`every button answers in time, ${name}, at ${width}`, async ({ page }) => {
      test.setTimeout(120_000)
      await page.emulateMedia({ reducedMotion: 'no-preference' })
      await page.setViewportSize({ width, height: 844 })
      const cpu = await page.context().newCDPSession(page)
      await cpu.send('Emulation.setCPUThrottlingRate', { rate: slowdown })
      const limit = budget * Math.max(1, (await page.evaluate(work)) / usualWork)
      await cpu.send('Emulation.setCPUThrottlingRate', { rate: 1 })

      // The cards of the comparison, once they are picked.
      let compared: string | null = null
      const fresh = async () => {
        await page.evaluate((compared) => {
          localStorage.clear()
          sessionStorage.clear()
          if (compared) localStorage.setItem('gpu-atlas.compare', compared)
        }, compared)
        await page.goto('about:blank')
        await page.goto('/')
        await page.locator('.toolbar').waitFor()
        if (name === 'compare' && !compared) {
          for (const i of [0, 1]) {
            await page.locator('.ranking-row .name').nth(i).click()
            await page.locator('.card-actions button').last().click()
          }
          compared = await page.evaluate(() => localStorage.getItem('gpu-atlas.compare'))
        }
        await openPage(page, name)
      }
      const slow: string[] = []
      let clicks = 0
      /** Reaches a button through the ones that lead to it, and times the last click. */
      const attempt = async (path: Kind[]) => {
        await fresh()
        let time = { first: 0, worst: 0 }
        for (const [i, { key }] of path.entries()) {
          await settle(page)
          if (!(await kinds(page)).some((k) => k.key === key)) return time
          time = await timeOf(page, cpu, key, i === path.length - 1 ? slowdown : 1)
        }
        return time
      }
      const check = async (path: Kind[]) => {
        clicks++
        // Something else may have kept the machine busy, so only a button that is slow every time counts.
        const times: { first: number; worst: number }[] = []
        const late = ({ first, worst }: { first: number; worst: number }) =>
          first > limit || worst > (stutter * limit) / budget
        do times.push(await attempt(path))
        while (late(times.at(-1)!) && times.length < 3)
        if (times.every(late))
          slow.push(path.map((kind) => kind.name).join(' → ') + ': ' + JSON.stringify(times))
      }
      await fresh()
      await settle(page)
      for (const kind of await kinds(page)) {
        await check([kind])
        await settle(page)
        // Every page has the same header, so its dialog is looked at once.
        if ((await opened(page)) === scopes.length - 1 || (kind.key.includes('HEADER') && name !== 'compute'))
          continue
        for (const inner of await kinds(page)) await check([kind, inner])
      }
      expect(clicks).toBeGreaterThan(5)
      expect(slow).toEqual([])
    })
