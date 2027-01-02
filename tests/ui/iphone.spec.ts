import { devices, type Locator } from '@playwright/test'
import { withModules } from '../../scripts/server.mts'
import { expect, openPage, pageNames, still, test } from './site'
import { boxOf, switchLanguage } from './steps'

test('the name and memory of every card share one line on a phone', async ({ page }) => {
  await page.setViewportSize(devices['iPhone X'].viewport)
  const { cards, scored } = await withModules(async (load) => {
    const { gpus } = await load('/src/catalog/assemble.ts')
    const { scores } = await load('/src/catalog/games.ts')
    const { loadEnglish, modelName, translate } = await load('/src/i18n/index.ts')
    const { memoryOf } = await load('/src/catalog/gameMemory.ts')
    const both = (name: string, parts: string[]) => {
      const detail = parts.filter(Boolean)
      return [
        { name, detail: detail.join(' · ') },
        { name: modelName(name), detail: detail.map(translate).join(' · ') },
      ]
    }
    await loadEnglish()
    return {
      cards: gpus.flatMap((g) => both(g.name, [g.detail])),
      scored: scores.flatMap((s) => both(s.name, [memoryOf(s), s.detail, s.note])),
    }
  })
  expect(cards.length).toBeGreaterThan(0)
  const name = page.locator('.ranking-row .name').first()
  const wrapped = await name.evaluate(
    (row, rows) => {
      const [title, detail] = [row.querySelector('b')!, row.querySelector('small')!]
      const oneLine = parseFloat(getComputedStyle(row).lineHeight) * 1.5
      return rows
        .filter((card) => {
          title.textContent = card.name
          detail.textContent = card.detail
          return row.getBoundingClientRect().height > oneLine
        })
        .map((card) => card.name + ' ' + card.detail)
    },
    [...cards, ...scored],
  )
  expect(wrapped).toEqual([])
})

for (const model of ['iPhone X', 'iPhone X landscape'] as const)
  test.describe(model, () => {
    // The browser is the one of the other tests, with the screen and the touch of the phone.
    const { viewport, userAgent, deviceScaleFactor, isMobile, hasTouch } = devices[model]
    test.use({ viewport, userAgent, deviceScaleFactor, isMobile, hasTouch })

    const reachable = async (target: Locator) => {
      await expect(target).toBeVisible()
      await still(target.page())
      const { x, y, width, height } = await boxOf(target)
      expect(Math.min(x, y), String(target)).toBeGreaterThanOrEqual(-1)
      expect(x + width, String(target)).toBeLessThanOrEqual(viewport.width + 1)
      expect(y + height, String(target)).toBeLessThanOrEqual(viewport.height + 1)
    }

    for (const lang of ['zh-CN', 'en'] as const)
      for (const name of pageNames)
        test(`every control can be reached, ${name} in ${lang}`, async ({ page }) => {
          if (lang === 'en') await switchLanguage(page, lang)
          await openPage(page, name)
          const wide = () => page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
          expect(await wide()).toBeLessThanOrEqual(0)
          for (const button of await page.locator('header button').all()) await reachable(button)

          const filters = page.locator('.filter-open')
          if (await filters.count()) {
            await filters.tap()
            const sheet = page.locator('.filter-sheet')
            await reachable(sheet.locator('.reset'))
            await reachable(sheet.locator('.search-field'))
            await reachable(sheet.locator('.primary'))
            await sheet.locator('.primary').tap()
            await expect(sheet).toHaveCount(0)
          }

          await page.locator('article .name').first().tap()
          const dialog = page.getByRole('dialog')
          await reachable(dialog.locator('[data-slot="dialog-close"]'))
          for (const button of await dialog.locator('.card-actions button').all()) await reachable(button)
          await dialog.locator('[data-slot="dialog-close"]').tap()
          await expect(dialog).toHaveCount(0)

          const choosing = page.locator('.tool.choose')
          if (await choosing.count()) {
            await choosing.tap()
            await page.locator('article .name').first().tap()
            for (const button of await page.locator('.select-bar button').all()) await reachable(button)
            await page.locator('.select-close').tap()
            await expect(page.locator('.select-bar')).toBeHidden()
          }
          const expand = page.locator('.tool.expand')
          if (await expand.count()) {
            await expand.tap()
            await reachable(page.locator('.fs-exit'))
            expect(await wide()).toBeLessThanOrEqual(0)
          }
        })
  })
