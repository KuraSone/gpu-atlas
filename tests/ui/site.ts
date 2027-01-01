import { expect, test as base, type Page } from '@playwright/test'

export const pages = { compute: 0, games: 1, library: 2, dies: 3, compare: 4 }
export type PageName = keyof typeof pages
export const pageNames = Object.keys(pages) as PageName[]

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

/** Opens the site before every test, and fails the test on any error of the page. */
export const test = base.extend({
  page: async ({ page }, use) => {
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
