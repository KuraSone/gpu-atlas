import type { Page } from '@playwright/test'
import { expect, openPage, pause, still, test } from './site'
import { boxOf } from './steps'

const rowsOf = (page: Page) => page.locator('.ranking-row, tbody tr:not(.rest)')
const states = (page: Page, count: number) =>
  rowsOf(page).evaluateAll(
    (rows, count) =>
      rows
        .slice(0, count)
        .map((row) => (row.matches('.ticked') ? 1 : 0))
        .join(''),
    count,
  )
async function middleOf(page: Page, index: number, x?: number) {
  const box = await boxOf(rowsOf(page).nth(index))
  return [x ?? box.x + box.width / 2, box.y + box.height / 2] as const
}

for (const name of ['compute', 'games', 'library'] as const)
  test('a drag or Shift ticks many cards at once, ' + name, async ({ page }) => {
    await openPage(page, name)
    await page.setViewportSize({ width: 1280, height: 1100 })
    await page.locator('.tool.choose').click()
    await page.mouse.move(...(await middleOf(page, 1)))
    await page.mouse.down()
    await page.mouse.move(...(await middleOf(page, 5)))
    await expect.poll(() => states(page, 7)).toBe('0111110')
    // Going back takes them out again.
    await page.mouse.move(...(await middleOf(page, 3)))
    await expect.poll(() => states(page, 7)).toBe('0111000')
    await page.mouse.up()
    expect(await states(page, 7)).toBe('0111000')
    // A drag from a ticked card unticks.
    await page.mouse.move(...(await middleOf(page, 3)))
    await page.mouse.down()
    await page.mouse.move(...(await middleOf(page, 2)))
    await page.mouse.up()
    await expect.poll(() => states(page, 7)).toBe('0100000')
    await rowsOf(page).nth(2).locator('.name').click()
    await rowsOf(page)
      .nth(5)
      .locator('.name')
      .click({ modifiers: ['Shift'] })
    await expect.poll(() => states(page, 7)).toBe('0111110')
    await expect(page.locator('.select-bar')).toContainText('已选 5 款')
    expect(await page.evaluate(() => String(getSelection()))).toBe('')
    await expect(page.getByRole('dialog')).toHaveCount(0)
  })

test('a limited list follows a drag at its end', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 1100 })
  const names = rowsOf(page).locator('.name b')
  const before = await names.allInnerTexts()
  await page.locator('.tool.choose').click()
  await rowsOf(page).first().locator('.name').click()
  await page.locator('.select-actions').getByRole('button', { name: '不看' }).click()
  await expect(names.first()).toHaveText(before[1]!)
  await page.mouse.move(...(await middleOf(page, 0)))
  await page.mouse.down()
  await page.mouse.move(...(await middleOf(page, 2)))
  await expect.poll(() => states(page, 4)).toBe('1110')
  await expect(names.first()).toHaveText(before[1]!)
  await page.mouse.up()
  await expect(names.first()).toHaveText(before[4]!)
  await expect(page.locator('.select-bar')).toContainText('已选 4 款')
})

test('the list scrolls along with a drag at its edge', async ({ page }) => {
  await page.locator('.tool.choose').click()
  const [x, y] = await middleOf(page, 0)
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x, page.viewportSize()!.height - 5, { steps: 3 })
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(1500)
  await page.mouse.up()
  const count = await page.locator('article .ticked').count()
  expect(count).toBeGreaterThan(20)
  expect(await states(page, count)).toBe('1'.repeat(count))
})

test.describe('with a finger', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
  for (const name of ['compute', 'games', 'library'] as const)
    test('the boxes take a drag, and the rest of the list scrolls, ' + name, async ({ page }) => {
      await openPage(page, name)
      await page.locator('.tool.choose').click()
      await page.evaluate(() => scrollTo(0, 300))
      await still(page)
      const touch = await page.context().newCDPSession(page)
      const boxAt = async (index: number) => {
        const box = await boxOf(rowsOf(page).nth(index).locator('[data-slot=checkbox]'))
        return box.y + box.height / 2
      }
      const drag = async (x: number, from: number, to: number) => {
        const [top, bottom] = [await boxAt(from), await boxAt(to)]
        const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', y?: number) =>
          touch.send('Input.dispatchTouchEvent', { type, touchPoints: y === undefined ? [] : [{ x, y }] })
        await send('touchStart', top)
        for (let step = 1; step <= 8; step++) {
          await send('touchMove', top + ((bottom - top) * step) / 8)
          await pause(16)
        }
        await send('touchEnd')
      }
      const box = await boxOf(rowsOf(page).nth(1).locator('[data-slot=checkbox]'))
      const place = () => page.evaluate(() => scrollY)
      const before = await place()
      await drag(box.x + box.width / 2, 1, 2)
      await expect.poll(() => states(page, 5)).toBe('01100')
      expect(await place()).toBe(before)
      await drag(250, 2, 1)
      await expect.poll(place).not.toBe(before)
      expect(await states(page, 5)).toBe('01100')
      await expect(page.getByRole('dialog')).toHaveCount(0)
    })
})
