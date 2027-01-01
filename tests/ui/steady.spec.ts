import type { Page } from '@playwright/test'
import { expect, openPage, pageNames, test } from './site'
import { switchLanguage, loseFont } from './steps'

test.describe('nothing moves', () => {
  const controls =
    'nav button, header .ml-auto > :not(.clear-picked), .hero, .tool, .metrics button, aside .filter, .panel'
  const filters =
    ':is(.reset, .options :is(input, summary, .option, .choices button)), .toolbar .choices button'
  // Moving things are measured where they come to rest, without the wait.
  const positions = (page: Page, selector: string) =>
    page.evaluate((selector) => {
      scrollTo(0, 0)
      document.querySelector('.filter-sheet .options')?.scrollTo(0, 0)
      for (const animation of document.getAnimations()) animation.finish()
      return [...document.querySelectorAll<HTMLElement>(selector)]
        .filter((e) => e.checkVisibility({ visibilityProperty: true }))
        .map((e) => {
          const { x, y } = e.getBoundingClientRect()
          return { name: e.innerText.split('\n')[0] || e.className, x, y }
        })
    }, selector)
  /** Does something, and expects every control to stay within a pixel of its place. */
  async function stays(page: Page, selector: string, what: string, act: () => Promise<void>) {
    const before = await positions(page, selector)
    expect(before.length).toBeGreaterThan(5)
    await act()
    const moved = async () => {
      const after = await positions(page, selector)
      if (after.length !== before.length) return [before.length + ' controls became ' + after.length]
      return before.flatMap(({ name, x, y }, i) => {
        const [dx, dy] = [after[i]!.x - x, after[i]!.y - y]
        return Math.max(Math.abs(dx), Math.abs(dy)) > 1
          ? [`${name} by ${dx.toFixed(1)}, ${dy.toFixed(1)}`]
          : []
      })
    }
    await expect.poll(moved, what).toEqual([])
  }
  // Folded filters are laid out in one way with motion and in another without, so both are measured.
  // The second time the font is missing too, as on a first visit on a slow line.
  for (const reducedMotion of ['no-preference', 'reduce'] as const)
    for (const width of [320, 360, 390, 486, 768, 800, 1000, 1300]) {
      test(`when the language changes, at ${width}, ${reducedMotion}`, async ({ page }) => {
        await page.emulateMedia({ reducedMotion })
        if (reducedMotion === 'reduce') await loseFont(page)
        await page.setViewportSize({ width, height: 800 })
        for (const name of pageNames) {
          await openPage(page, name)
          await stays(page, controls, name, () => switchLanguage(page, 'en'))
          await switchLanguage(page, 'zh-CN')
        }
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
        expect(overflow).toBeLessThanOrEqual(0)
      })
      test(`when another metric is picked, at ${width}, ${reducedMotion}`, async ({ page }) => {
        await page.emulateMedia({ reducedMotion })
        if (reducedMotion === 'reduce') await loseFont(page)
        await page.setViewportSize({ width, height: 800 })
        for (const name of ['compute', 'games'] as const) {
          await openPage(page, name)
          for (const button of await page.locator('.metrics button').all())
            await stays(page, controls, await button.innerText(), async () => {
              await button.click()
              await expect(button).toHaveAttribute('aria-pressed', 'true')
            })
        }
      })
    }
  for (const width of [320, 390, 800, 1000, 1300])
    test(`when a button is pressed, at ${width}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 })
      for (const name of ['compute', 'games', 'library'] as const) {
        await openPage(page, name)
        if (name === 'games') await page.locator('.metrics button', { hasText: 'Steel Nomad' }).click()
        for (const selector of ['.sort', '.toolbar .choices button', '.version-switch button', '.theme'])
          for (const button of (await page.locator(selector).all()).slice(0, 6))
            if ((await button.isVisible()) && (await button.isEnabled()))
              await stays(page, controls + ', .toolbar .choices button', name + ' ' + selector, () =>
                button.click(),
              )
      }
    })
  for (const width of [320, 390, 800, 1000, 1300])
    for (const name of ['compute', 'games', 'library', 'dies'] as const)
      test(`when filters are ticked, ${name} at ${width}`, async ({ page }) => {
        await page.setViewportSize({ width, height: 800 })
        await openPage(page, name)
        if (width <= 760) await page.locator('.filter-open').click()
        await page.locator('.options .option').first().waitFor()
        for (const facet of await page.locator('.facet').all()) {
          await facet.evaluate((group: HTMLDetailsElement) => {
            if (!group.open) group.querySelector('summary')!.click()
          })
          const option = facet.locator('.option').first()
          // Ticked, and back.
          for (const step of ['first', 'second'])
            await stays(page, controls + ', ' + filters, `${step} click on ${await option.innerText()}`, () =>
              option.click(),
            )
        }
      })
})
