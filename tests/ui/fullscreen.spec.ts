import { expect, test } from './site'
import { boxOf, figure } from './steps'

test('the scale of the fullscreen columns follows the unit', async ({ page }) => {
  await page.locator('.units').getByRole('button', { name: 'GFLOPS' }).click()
  const value = await page.locator('.ranking-row .chart strong').nth(1).innerText()
  await page.locator('.tool.expand').click()
  await page.getByRole('button', { name: '横向展示' }).click()
  const last = figure(await page.locator('.fs-grid span').last().innerText())
  // The first one reaches beyond the scale.
  expect(last).toBeGreaterThan(figure(value) / 2)
  expect(last).toBeLessThanOrEqual(figure(value))
})

test('the fullscreen rows have three widths, kept between visits', async ({ page }) => {
  await page.setViewportSize({ width: 1100, height: 800 })
  const rowWidth = async () => (await boxOf(page.locator('.fs-entry').first())).width
  await page.locator('.tool.expand').click()
  const choices = page.locator('.fs-widths button')
  await expect(choices).toHaveCount(3)
  await choices.first().click()
  const narrowest = await rowWidth()
  let narrower = 0
  for (const choice of await choices.all()) {
    await choice.click()
    const width = await rowWidth()
    expect(width - narrower).toBeGreaterThan(100)
    narrower = width
  }
  await choices.first().click()
  await page.reload()
  await page.locator('.tool.expand').click()
  await expect.poll(rowWidth).toBe(narrowest)
  await page.locator('.fs-switch button').last().click()
  await expect(choices).toHaveCount(0)
})

// Steps that end late, after the reader has moved on.
test('leaving fullscreen before the browser is in it leaves nothing behind', async ({ page }) => {
  await page.evaluate(() => {
    let full: Element | null = null
    const change = (next: Element | null) => {
      full = next
      document.dispatchEvent(new Event('fullscreenchange'))
    }
    Object.defineProperty(document, 'fullscreenElement', { get: () => full })
    document.exitFullscreen = () => Promise.resolve(change(null))
    document.documentElement.requestFullscreen = () =>
      new Promise((done) =>
        setTimeout(() => {
          change(document.documentElement)
          document.documentElement.dataset.granted = ''
          done()
        }, 400),
      )
  })
  await page.getByRole('button', { name: '全屏展示排行' }).click()
  await page.keyboard.press('Escape')
  await expect(page.locator('html[data-granted]')).toHaveCount(1)
  await expect(page.locator('.fullscreen-mode')).toHaveCount(0)
  await expect.poll(() => page.evaluate(() => document.fullscreenElement === null)).toBe(true)
})
