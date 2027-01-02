import type { Page } from '@playwright/test'
import { expect, openPage, pageNames, pages, test, type PageName, pause, still } from './site'

test.use({ comparing: true })

for (const width of [390, 1280])
  test('a new page pushes the last one out from the side of its tab, at ' + width, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.setViewportSize({ width, height: 844 })
    // Every page is loaded before it counts.
    await page.locator('.slides').click()
    for (const name of [...pageNames, 'compare'] as const) await openPage(page, name)
    const turn = (name: PageName) =>
      page.evaluate(async (index) => {
        document.querySelectorAll<HTMLElement>('nav button')[index]!.click()
        // The browser skips what is not on the screen yet, so entrances may start some frames later.
        for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame)
        const main = document.querySelector('main')!
        const moved = (e: Element) => new DOMMatrix(getComputedStyle(e).transform).e
        const [sheet, shift] = [moved(document.querySelector('.last-page')!), moved(main)]
        return {
          side: Math.sign(shift),
          // Side by side, with neither a gap nor an overlap.
          apart: Math.abs(Math.round(Math.abs(shift - sheet) - innerWidth)),
          // Bars that grow again, and controls that move on their own.
          others: main
            .lastElementChild!.getAnimations({ subtree: true })
            .filter((a) => !(a instanceof CSSTransition))
            .map((a) => (a.effect as KeyframeEffect).target!.outerHTML.slice(0, 80)),
          lastPages: document.querySelectorAll('.last-page').length,
          top: scrollY,
          wide: document.documentElement.scrollWidth > innerWidth,
        }
      }, pages[name])
    const rest = () => expect(page.locator('.last-page, .turning')).toHaveCount(0)
    await rest()
    let from = pages.compare
    for (const name of ['compute', 'games', 'library', 'dies', 'games', 'library', 'compute'] as const) {
      await page.evaluate(() => scrollTo(0, 600))
      expect(await turn(name), name).toEqual({
        side: Math.sign(pages[name] - from),
        apart: 0,
        others: [],
        lastPages: 1,
        top: 0,
        wide: false,
      })
      await rest()
      from = pages[name]
    }
    // A reader who changes their mind half way sees every page go on from where it is. None vanishes.
    await turn('dies')
    const places = () =>
      page.evaluate(() =>
        [...document.querySelectorAll('.last-page'), document.querySelector('main')!].map((e) =>
          Math.round(new DOMMatrix(getComputedStyle(e).transform).e),
        ),
      )
    const hold = (at: number) =>
      page.evaluate((at) => {
        for (const e of document.querySelectorAll('.last-page, main'))
          for (const move of e.getAnimations()) {
            move.pause()
            move.currentTime = at
          }
      }, at)
    await hold(200)
    const before = await places()
    await page.evaluate(
      (i) => document.querySelectorAll<HTMLElement>('nav button')[i]!.click(),
      pages.compare,
    )
    await hold(0)
    const after = await places()
    expect(after.slice(0, 2)).toEqual(before)
    expect(after[2]).toBe(before[1]! + width)
    await page.evaluate(() =>
      document
        .querySelector('main')!
        .getAnimations()
        .forEach((a) => a.finish()),
    )
    await rest()
    await expect(page.locator('nav button').nth(pages.compare)).toHaveAttribute('aria-current', 'page')
  })

test('nothing is added or drawn anew while a page slides, and the rest follows', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.locator('.slides').click()
  for (const name of [...pageNames, 'compare'] as const) await openPage(page, name)
  for (const name of ['library', 'compute', 'games', 'dies'] as const) {
    const seen = await page.evaluate(async (index) => {
      const rows = () => document.querySelectorAll('main :is(.item, tbody tr)').length
      document.querySelectorAll<HTMLElement>('nav button')[index]!.click()
      const first = rows()
      const fan = document.querySelector('main .fan')
      const state = fan && getComputedStyle(fan).animationPlayState
      const [move] = document.querySelector('main')!.getAnimations()
      // The reader sees the page set off from its first place, however long it took to draw.
      const waits = move!.playState
      const added: number[] = []
      while (document.querySelector('.turning')) {
        added.push(rows() - first)
        await new Promise(requestAnimationFrame)
      }
      return { fan: state ?? 'paused', waits, added: Math.max(...added), first }
    }, pages[name])
    expect(seen, name).toMatchObject({ fan: 'paused', waits: 'paused', added: 0 })
    expect(seen.first, name).toBeLessThan(30)
    await expect.poll(() => page.locator('main :is(.item, tbody tr)').count(), name).toBeGreaterThan(40)
  }
})

test('the pages slide only for readers who switch it on, and that lasts', async ({ page }) => {
  const slides = async () => {
    const tabs = page.locator('nav button')
    await tabs.nth(1).click()
    const seen = await page.locator('.last-page').count()
    await tabs.nth(0).click()
    await expect(page.locator('.last-page')).toHaveCount(0)
    return seen > 0
  }
  const button = page.getByRole('button', { name: '滑动翻页' })
  expect(await slides()).toBe(false)
  await button.click()
  await expect(button).toHaveAttribute('aria-pressed', 'true')
  expect(await slides()).toBe(true)
  await page.reload()
  expect(await slides()).toBe(true)
  await button.click()
  expect(await slides()).toBe(false)
})

test.describe('a finger', () => {
  test.use({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    contextOptions: { reducedMotion: 'no-preference' },
  })
  test.beforeEach(({ page }) => page.locator('.slides').click())
  /** Moves a finger through these points, one every 16 ms, and lifts it unless told to stay. */
  async function finger(page: Page, points: [number, number][], stays = false) {
    const touch = await page.context().newCDPSession(page)
    // A busy machine sends them later, but they tell the time of a real finger.
    let timestamp = Date.now() / 1000
    const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', at?: [number, number]) =>
      touch.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: at ? [{ x: at[0], y: at[1] }] : [],
        timestamp: (timestamp += 0.016),
      })
    await send('touchStart', points[0])
    for (const point of points.slice(1)) {
      await send('touchMove', point)
      await pause(16)
    }
    if (!stays) await send('touchEnd')
    return () => send('touchEnd')
  }
  const line = (from: number, to: number, steps = 8): [number, number][] =>
    Array.from({ length: steps + 1 }, (_, i) => [from + ((to - from) * i) / steps, 500])
  const isOn = (page: Page, name: PageName) =>
    expect(page.locator('nav button').nth(pages[name])).toHaveAttribute('aria-current', 'page')
  const atRest = (page: Page) => expect(page.locator('.turning, .last-page')).toHaveCount(0)
  const placeOf = (page: Page) =>
    page.evaluate(() => new DOMMatrix(getComputedStyle(document.querySelector('main')!).transform).e)

  test('turns to the next page and back, and no card opens below it', async ({ page }) => {
    await finger(page, line(320, 120))
    await isOn(page, 'games')
    await atRest(page)
    expect(new URL(page.url()).hash).toBe('#games')
    await finger(page, line(80, 280))
    await isOn(page, 'compute')
    await atRest(page)
    await expect(page.getByRole('dialog')).toHaveCount(0)
  })

  test('that turns back leaves the reader where they were', async ({ page }) => {
    await openPage(page, 'library')
    await page.evaluate(() => scrollTo(0, 3000))
    await still(page)
    const before = await page.evaluate(() => [scrollY, history.length])
    const lift = await finger(page, [...line(320, 200), ...line(200, 290)], true)
    expect(await placeOf(page)).toBeGreaterThan(300)
    await lift()
    await isOn(page, 'library')
    await atRest(page)
    expect(await page.evaluate(() => [scrollY, history.length])).toEqual(before)
    // And their rows are there.
    await expect(page.locator('main tbody tr:not(.rest)').filter({ visible: true }).first()).toBeAttached()
    const covered = await page.evaluate(() =>
      document.elementFromPoint(195, 500)!.closest('tbody tr:not(.rest)'),
    )
    expect(covered).not.toBeNull()
  })

  test('finds nothing beyond the first and the last page', async ({ page }) => {
    for (const [name, points] of [
      ['compute', line(80, 320)],
      ['compare', line(320, 80)],
    ] as const) {
      await openPage(page, name)
      const lift = await finger(page, [...points], true)
      // The page follows a little, to show that the finger was felt.
      expect(Math.abs(await placeOf(page))).toBeGreaterThan(30)
      expect(Math.abs(await placeOf(page))).toBeLessThan(100)
      await lift()
      await atRest(page)
      await isOn(page, name)
    }
  })

  test('that scrolls, or comes in from the side, turns no page', async ({ page }) => {
    await finger(page, [
      [200, 700],
      [194, 640],
      [180, 560],
      [150, 460],
      [90, 380],
    ])
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(100)
    await openPage(page, 'games')
    await finger(page, line(8, 300))
    await isOn(page, 'games')
    await atRest(page)
  })

  test('catches a page on its way, and can send it back', async ({ page }) => {
    for (const name of [...pageNames, 'compare'] as const) await openPage(page, name)
    await page.evaluate(async (i) => {
      document.querySelectorAll<HTMLElement>('nav button')[i]!.click()
      while (document.querySelector('main')!.getBoundingClientRect().left < -200)
        await new Promise(requestAnimationFrame)
    }, pages.dies)
    const lift = await finger(page, [[195, 500]], true)
    const caught = await placeOf(page)
    await pause(120)
    // It stays below the finger.
    expect(await placeOf(page)).toBe(caught)
    await lift()
    await atRest(page)
    await isOn(page, 'dies')
    await expect(page.getByRole('dialog')).toHaveCount(0)
  })

  test('throws a page at its own speed', async ({ page }) => {
    await finger(page, line(300, 220, 4))
    // A short way, but fast enough.
    await isOn(page, 'games')
    await atRest(page)
  })
})

test('a page that is sent elsewhere on its way keeps its speed', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.setViewportSize({ width: 1280, height: 844 })
  await page.locator('.slides').click()
  for (const name of [...pageNames, 'compare'] as const) await openPage(page, name)
  await openPage(page, 'compute')
  const speeds = await page.evaluate(async () => {
    const main = document.querySelector('main')!
    const press = (i: number) => document.querySelectorAll<HTMLElement>('nav button')[i]!.click()
    const shift = () => new DOMMatrix(getComputedStyle(main).transform).e
    const speedAt = (time: number) => {
      const [move] = main.getAnimations()
      move!.pause()
      move!.currentTime = time + 4
      const after = shift()
      move!.currentTime = time
      return (after - shift()) / 4
    }
    const speeds: number[] = []
    press(1)
    speeds.push(speedAt(120))
    // On to a third page, then back against the motion.
    press(2)
    speeds.push(speedAt(0), speedAt(60))
    press(1)
    speeds.push(speedAt(0))
    return speeds
  })
  expect(speeds[0]).toBeLessThan(-1)
  expect(speeds[1]! / speeds[0]!).toBeCloseTo(1, 0)
  // It slows down before it turns.
  expect(speeds[3]! / speeds[2]!).toBeGreaterThan(0)
})
