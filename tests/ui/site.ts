import { expect, test as base, type Page } from '@playwright/test'

export const pages = { compute: 0, games: 1, library: 2, dies: 3, compare: 4 }
export type PageName = keyof typeof pages
export const pageNames = ['compute', 'games', 'library', 'dies'] as const

export async function openPage(page: Page, name: PageName) {
  const tab = page.locator('nav button').nth(pages[name])
  await tab.click()
  // The previous page has a toolbar too, so wait until it is gone.
  await expect(tab).toHaveAttribute('aria-current', 'page')
  // The previous page is still on its way out. Waiting for it would take long.
  await page.evaluate(() =>
    document
      .querySelector('main')!
      .getAnimations()
      .forEach((a) => a.finish()),
  )
  await expect(page.locator('.last-page')).toHaveCount(0)
  await page.locator('.toolbar').waitFor()
}

/** Waits until nothing is moving and nothing was added or changed for a moment. What spins for ever does not count. */
export const still = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<void>((done) => {
        let since = performance.now()
        const restart = () => (since = performance.now())
        const changes = new MutationObserver(restart)
        changes.observe(document, { subtree: true, childList: true, attributes: true, characterData: true })
        const moves = (a: Animation) =>
          a.playState === 'running' && a.effect?.getComputedTiming().endTime !== Infinity
        const look = () => {
          if (document.getAnimations().some(moves)) restart()
          if (performance.now() - since < 100) return requestAnimationFrame(look)
          changes.disconnect()
          done()
        }
        look()
      }),
  )
/** For a test about time itself: the pace of a finger, or something that must not come later. */
export const pause = (ms: number) => new Promise((done) => setTimeout(done, ms))

/** Opens the site before every test, and fails the test on any error of the page. */
export const test = base.extend<{ comparing: boolean }>({
  /** Shows the comparison, which readers do not see for now. */
  comparing: [false, { option: true }],
  page: async ({ page, comparing }, use) => {
    if (comparing)
      await page.addInitScript(() => {
        // An empty page has no storage.
        if (location.protocol !== 'about:') localStorage.setItem('gpu-atlas.hidden', 'true')
      })
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    // The page moves its filters between a column and a sheet a moment after the window has changed.
    const resize = page.setViewportSize.bind(page)
    page.setViewportSize = async (size) => {
      await resize(size)
      await page.evaluate(
        () =>
          new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(done)))),
      )
    }
    await page.goto('/')
    await page.locator('.toolbar').waitFor()
    await use(page)
    expect(errors).toEqual([])
  },
})
export { expect }
