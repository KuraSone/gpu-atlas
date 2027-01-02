import type { Page } from '@playwright/test'
import { expect, openPage, test } from './site'
import { cards, onCard, boxOf, figure } from './steps'

test.use({ comparing: true })

const cardNames = (page: Page) => page.locator('article :is(.ranking-row, tbody tr) .name b')

for (const width of [320, 390, 1280])
  test('any card can count as 100%, and nothing moves, at ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    const values = page.locator('.ranking-row .chart strong')
    for (const name of ['compute', 'games'] as const) {
      await openPage(page, name)
      const places = () =>
        page.evaluate(() =>
          [...document.querySelectorAll('.toolbar button, .ranking-row')].slice(0, 12).map((e) => {
            const { x, y, width } = e.getBoundingClientRect()
            return [x, y + scrollY, width].map(Math.round)
          }),
        )
      const before = [
        await places(),
        await values.first().innerText(),
        await values.nth(4).innerText(),
      ] as const
      const ratio = figure(before[1]) / figure(before[2])
      const fifth = await cards(page).nth(4).innerText()
      await onCard(page, 4, '设为基准')
      const chip = page.locator('.base-chip')
      await expect(chip).toHaveText(fifth + ' = 100%')
      const [top, row] = [figure(await values.first().innerText()), figure(await values.nth(4).innerText())]
      expect(Math.abs(top / row / ratio - 1)).toBeLessThan(0.01)
      await expect(page.locator('.ranking-row .chart strong', { hasText: /^100%$/ }).first()).toBeVisible()
      expect(await places()).toEqual(before[0])
      // No name of a base is cut.
      expect(await chip.locator('span').evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0)
      await page.reload()
      await expect(chip).toHaveText(fifth + ' = 100%')
      await chip.click()
      await expect(values.first()).toHaveText(before[1])
      expect(await places()).toEqual(before[0])
    }
  })

test('a base without a figure for the metric leaves the figures as they are', async ({ page }) => {
  const values = page.locator('.ranking-row .chart strong')
  const before = await values.first().innerText()
  await page.locator('.metrics button', { hasText: 'FP32' }).click()
  // Turing has no TF32.
  const search = page.locator('.search-field input')
  await search.fill('RTX 2080 Ti')
  await onCard(page, 0, '设为基准')
  await search.fill('')
  await expect(values.first()).toHaveText(/%$/)
  await expect(page.locator('.units [aria-pressed=true]')).toHaveCount(0)
  await page.locator('.metrics button', { hasText: 'TF32' }).click()
  await expect(values.first()).toHaveText(before)
  await expect(page.locator('.base-chip')).toContainText('无此项数据')
  await expect(page.locator('.units [aria-pressed=true]')).toHaveText('TFLOPS')
  // A unit brings the figures back.
  await page.locator('.metrics button', { hasText: 'FP32' }).click()
  await page.locator('.units button', { hasText: 'TFLOPS' }).click()
  await expect(page.locator('.base-chip')).toHaveCount(0)
  await expect(values.first()).not.toHaveText(/%/)
})

test('the base counts in the comparison and in fullscreen, but not in the library', async ({ page }) => {
  for (const i of [0, 3]) await onCard(page, i, '加入对比')
  await onCard(page, 3, '设为基准')
  await page.locator('.tool.expand').click()
  await expect(page.locator('.fs-head h2')).toContainText('= 100%')
  await expect(page.locator('.fs-bar strong').first()).toHaveText(/%$/)
  await page.locator('.fs-exit').click()
  await openPage(page, 'compare')
  await expect(page.locator('.ladder').first().locator('.chart strong').last()).toHaveText('100%')
  await openPage(page, 'library')
  await expect(page.locator('.specs tbody')).not.toContainText('%')
})

for (const width of [390, 1280])
  test(
    'a row has no buttons of its own, and its dialog hides, compares and sets the base, at ' + width,
    async ({ page }) => {
      await page.setViewportSize({ width, height: 844 })
      const actions = page.locator('.card-actions button')
      for (const name of ['compute', 'games', 'library'] as const) {
        await openPage(page, name)
        const row = page.locator(':is(.ranking-row, tbody tr)').first()
        await expect(row.locator('button:not(.name, .chart)')).toHaveCount(0)
        // Anywhere in the row will do, and it opens once.
        const box = await boxOf(row)
        await page.mouse.click(box.x + box.width - 4, box.y + box.height / 2)
        await expect(page.getByRole('dialog')).toHaveCount(1)
        await actions.first().waitFor()
        const labels = (await actions.allInnerTexts()).join()
        expect(labels).toContain('隐藏')
        expect(labels.includes('设为基准')).toBe(name !== 'library')
        await page.keyboard.press('Escape')
        const first = await cardNames(page).first().innerText()
        await onCard(page, 0, '隐藏')
        await expect(cardNames(page).first()).not.toHaveText(first)
        await page.locator('.hidden-chip', { hasText: first }).last().click()
        await expect(cardNames(page).first()).toHaveText(first)
      }
      await openPage(page, 'compute')
      for (const i of [0, 1, 2, 3]) await onCard(page, i, '加入对比')
      await expect(page.locator('.in-comparison')).toHaveCount(4)
      await cards(page).nth(4).click()
      await expect(actions.last()).toBeDisabled()
      await page.keyboard.press('Escape')
      await onCard(page, 0, '取消对比')
      await expect(page.locator('.in-comparison')).toHaveCount(3)
    },
  )

test('a game card without specifications can be hidden and count as 100% too', async ({ page }) => {
  await openPage(page, 'games')
  await page.locator('.metrics button', { hasText: 'Wild Life' }).click()
  const names = await page
    .locator('.ranking-row .name')
    .evaluateAll((all) => all.map((e) => (e as HTMLElement).title.includes('查看规格')))
  const index = names.indexOf(false)
  expect(index).toBeGreaterThanOrEqual(0)
  const name = await cards(page).nth(index).textContent()
  await onCard(page, index, '设为基准')
  await expect(page.locator('.base-chip')).toHaveText(name + ' = 100%')
  await onCard(page, index, '隐藏')
  await expect(page.locator('.hidden-bar')).toContainText(name!)
})
