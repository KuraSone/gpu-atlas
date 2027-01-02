import type { Page } from '@playwright/test'
import { expect, openPage, test, still } from './site'
import { everyType, cards, switchLanguage, named, choose, share, boxOf } from './steps'

/** The checklist of the share image. */
async function openChecklist(page: Page) {
  await openPage(page, 'dies')
  await share(page)
  await page.locator('.pick-gpus').click()
}

test('a choice of cards lasts until it is cleared', async ({ page }) => {
  await everyType(page)
  await choose(page, ['H100', 'B200'], '只看')
  await expect(cards(page)).toHaveCount(2)
  await page.locator('.metrics button').last().click()
  await page.reload()
  await expect(cards(page)).toHaveCount(2)
  await page.locator('.hidden-restore').click()
  await expect(cards(page).nth(2)).toBeVisible()
  const first = await cards(page).first().innerText()
  await choose(page, [first], '不看')
  await expect(cards(page).first()).not.toHaveText(first)
})

test('no detail in the checklist is cut', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await openChecklist(page)
  const cut = await page.locator('.picker-list .option > span').evaluateAll((all) =>
    all
      .slice(0, 20)
      .filter((e) => [e, ...e.children].some((x) => x.scrollWidth > x.clientWidth && x.clientWidth))
      .map((e) => e.textContent),
  )
  expect(cut).toEqual([])
})

test.describe('with the comparison', () => {
  test.use({ comparing: true })
  test('ticked cards are compared at once, two to four of them', async ({ page }) => {
    await page.locator('.tool.choose').click()
    const compare = page.locator('.select-bar').getByRole('button', { name: '对比' })
    const names = page.locator('.ranking-row .name')
    for (const [i, ready] of [false, true, true, true, false].entries()) {
      await names.nth(i).click()
      await expect(compare).toBeEnabled({ enabled: ready })
    }
    await names.nth(4).click()
    await compare.click()
    await expect(page.locator('.picked-card')).toHaveCount(4)
    await expect(page).toHaveURL(/#compare$/)
    await page.goBack()
    await expect(cards(page).first()).toBeVisible()
    await expect(page.getByRole('dialog')).toHaveCount(0)
  })
})

for (const lang of ['zh-CN', 'en'] as const)
  test('the buttons below a card and a checklist are never cut, ' + lang, async ({ page }) => {
    if (lang === 'en') await switchLanguage(page, lang)
    for (const width of [320, 390, 1280]) {
      await page.setViewportSize({ width, height: 800 })
      for (const [open, foot] of [
        [cards(page).first(), '.card-actions'],
        [page.locator('.pick-gpus'), '.picker-actions'],
      ] as const) {
        if (foot === '.picker-actions') {
          await openPage(page, 'dies')
          await share(page)
        } else await openPage(page, 'compute')
        await open.click()
        const bad = await page.locator(foot).evaluate((foot) => {
          const { left, right } = foot.getBoundingClientRect()
          const buttons = [...foot.children].map((e) => [e, e.getBoundingClientRect()] as const)
          return buttons
            .filter(
              ([e, box]) =>
                e.scrollWidth > e.clientWidth ||
                box.left < left ||
                box.right > right ||
                box.top !== buttons[0]![1].top,
            )
            .map(([e]) => e.textContent)
        })
        expect(bad, foot + ' at ' + width).toEqual([])
        await page.keyboard.press('Escape')
        if (foot === '.picker-actions') await page.keyboard.press('Escape')
        await expect(page.getByRole('dialog')).toHaveCount(0)
      }
    }
  })

for (const name of ['compute', 'games', 'library'] as const)
  test(`cards are ticked in the list, and no control moves, ${name}`, async ({ page }) => {
    await openPage(page, name)
    const rows = page.locator('.ranking-row, tbody tr:not(.rest)')
    const ticks = page.locator('article [data-state=checked]')
    const bar = page.locator('.select-bar')
    for (const width of [1280, 390]) {
      await page.setViewportSize({ width, height: 800 })
      // The rows take their new height once they are drawn.
      await still(page)
      const places = () =>
        page.evaluate(() =>
          [...document.querySelectorAll('header button, .toolbar button, .metrics button, .ranking-row, tr')]
            .map((e) => e.getBoundingClientRect())
            // The height of a row further down is a guess until it is drawn.
            .filter(({ bottom }) => bottom < innerHeight)
            .map(({ x, y, width, height }) => [x, y + scrollY, width, height].map(Math.round).join()),
        )
      const before = await places()
      await page.locator('.tool.choose').click()
      expect(await places()).toEqual(before)
      // Anywhere in a row, and no card opens.
      await rows.nth(1).locator('.name').click()
      await rows.nth(2).click({ position: { x: 8, y: 30 } })
      await expect(ticks).toHaveCount(2)
      await expect(bar).toContainText('已选 2 款')
      await expect(page.getByRole('dialog')).toHaveCount(0)
      await rows.nth(1).locator('.name').click()
      await expect(ticks).toHaveCount(1)
      await bar.getByRole('button', { name: '清空' }).click()
      await expect(ticks).toHaveCount(0)
      expect(await page.evaluate(() => String(getSelection()))).toBe('')
      await (width > 760 ? page.keyboard.press('Escape') : page.goBack())
      await expect(bar).toBeHidden()
      await expect(ticks).toHaveCount(0)
      await expect(page.locator('nav .on')).toHaveCount(1)
    }
  })

test('ticks outlast a search, and a limited list can be changed', async ({ page }) => {
  const bar = page.locator('.select-bar')
  const search = page.locator('aside [data-slot=input]')
  await everyType(page)
  await page.locator('.tool.choose').click()
  await named(page, 'GB200').click()
  await search.fill('4090')
  await bar.getByRole('button', { name: '全选' }).click()
  const found = await cards(page).count()
  await expect(bar).toContainText(`已选 ${found + 1} 款`)
  await search.fill('')
  await bar.getByRole('button', { name: '只看' }).click()
  await expect(cards(page)).toHaveCount(found + 1)
  // A limited list follows every tick. Released, the button brings the others back.
  await named(page, 'GB200').click()
  await expect(cards(page)).toHaveCount(found)
  await bar.getByRole('button', { name: '只看' }).click()
  await named(page, 'B300').click()
  await expect(bar).toContainText(`已选 ${found + 1} 款`)
  await bar.getByRole('button', { name: '只看' }).click()
  await expect(cards(page)).toHaveCount(found + 1)
  // It ends with the page.
  await openPage(page, 'library')
  await expect(bar).toBeHidden()
  await openPage(page, 'compute')
  await expect(bar).toBeHidden()
})

test('the last card that leaves a limited list takes its tick and the limit along', async ({ page }) => {
  const bar = page.locator('.select-bar')
  const ticks = page.locator('article [data-state=checked]')
  const limit = page.locator('.hidden-bar')
  const metric = (name: string) => page.locator('.metrics button', { hasText: name }).click()
  const card = cards(page).filter({ hasText: /^RTX 3060$/ })
  const only = bar.getByRole('button', { name: '只看' })
  await page.locator('aside [data-slot=input]').fill('3060')
  // One of two cards that share a row in the next metric, which takes both away at once.
  await metric('显存容量')
  await expect(card).toHaveCount(2)
  await page.locator('.tool.choose').click()
  await card.first().click()
  await only.click()
  await expect(cards(page)).toHaveCount(1)
  await metric('TF32')
  await card.click()
  await expect(limit).toHaveCount(0)
  await expect(ticks).toHaveCount(0)
  await expect(card).toHaveCount(1)
  // The same from the bar above the list.
  await card.click()
  await only.click()
  await limit.locator('.hidden-chip').click()
  await expect(limit).toHaveCount(0)
  await expect(ticks).toHaveCount(0)
})

test.describe('with the comparison', () => {
  test.use({ comparing: true })
  for (const name of ['compute', 'games'] as const)
    test(`ticks stay, so that something else can be done with them, ${name}`, async ({ page }) => {
      await openPage(page, name)
      const bar = page.locator('.select-bar')
      const open = async () => {
        await page.locator('.tool.choose').click()
        await expect(bar).toContainText('已选 2 款')
        await expect(page.locator('article [data-state=checked]')).toHaveCount(2)
      }
      const act = (action: string) => bar.getByRole('button', { name: action }).click()
      await page.locator('.tool.choose').click()
      const names = [1, 3].map((i) => page.locator('.ranking-row .name').nth(i))
      for (const row of names) await row.click()
      const ticked = await Promise.all(names.map((row) => row.locator('b').innerText()))
      await act('关闭')
      await open()
      await act('不看')
      const shown = async () => (await cards(page).allInnerTexts()).filter((name) => ticked.includes(name))
      await expect.poll(shown).toEqual([])
      await expect(bar).toContainText('已选 2 款')
      await act('只看')
      await expect(cards(page)).toHaveText(ticked)
      await page.reload()
      await open()
      await act('对比')
      await expect(page.locator('.picked-card')).toHaveCount(2)
      await openPage(page, name)
      await open()
      // Starting over takes the ticks along.
      await page.locator('aside .reset').click()
      await expect(page.locator('article [data-state=checked]')).toHaveCount(0)
    })
})

for (const name of ['compute', 'games'] as const)
  test(`ticks end with the visit, and a limited list does not, ${name}`, async ({ page, context }) => {
    await openPage(page, name)
    const count = async (page: Page) => {
      await page.locator('.tool.choose').click()
      const ticked = await page.locator('article [data-state=checked]').count()
      await page.locator('.select-close').click()
      return ticked
    }
    const visit = async () => {
      const next = await context.newPage()
      await next.goto('/')
      await next.locator('.toolbar').waitFor()
      await openPage(next, name)
      return next
    }
    await page.locator('.tool.choose').click()
    for (const i of [0, 1]) await page.locator('.ranking-row .name').nth(i).click()
    await page.locator('.select-close').click()
    await page.reload()
    expect(await count(page)).toBe(2)
    expect(await count(await visit())).toBe(0)
    await page.locator('.tool.choose').click()
    await page.locator('.select-bar').getByRole('button', { name: '只看' }).click()
    await expect(cards(page)).toHaveCount(2)
    const next = await visit()
    await expect(cards(next)).toHaveCount(2)
    expect(await count(next)).toBe(2)
  })

for (const lang of ['zh-CN', 'en'] as const)
  test('nothing in the bar for ticked cards is cut, ' + lang, async ({ page }) => {
    if (lang === 'en') await switchLanguage(page, lang)
    await page.locator('.tool.choose').click()
    const bar = page.locator('.select-bar')
    for (const width of [320, 390, 768, 1280]) {
      await page.setViewportSize({ width, height: 800 })
      const bad = await bar.evaluate((bar) => {
        const { left, right } = bar.getBoundingClientRect()
        const boxes = [...bar.querySelectorAll('button, .select-count')]
        const tops = [...bar.querySelectorAll('.select-actions button')].map(
          (e) => e.getBoundingClientRect().top,
        )
        return [
          new Set(tops).size > 1 && 'uneven',
          ...boxes
            .filter((e) => {
              const box = e.getBoundingClientRect()
              return e.scrollWidth > e.clientWidth || box.left < left || box.right > right
            })
            .map((e) => e.textContent),
        ].filter(Boolean)
      })
      expect(bad, String(width)).toEqual([])
    }
  })

test('the tick sits in the middle of its box', async ({ page }) => {
  const box = page.locator('aside [role=checkbox][data-state=checked]').first()
  const [outer, tick] = [await boxOf(box), await boxOf(box.locator('svg'))]
  expect(tick.width).toBeLessThan(outer.width)
  expect(Math.abs(tick.x + tick.width / 2 - outer.x - outer.width / 2)).toBeLessThan(0.6)
  expect(Math.abs(tick.y + tick.height / 2 - outer.y - outer.height / 2)).toBeLessThan(0.6)
})

// An iPhone drew the blur of the page behind in parts only, and names showed through the words on top.
for (const theme of ['light', 'dark'] as const)
  test('what floats above the list hides it, ' + theme, async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme })
    await page.setViewportSize({ width: 390, height: 844 })
    await openPage(page, 'compute')
    await page.evaluate(() => scrollTo(0, 2000))
    await expect(page.locator('.to-top')).toBeVisible()
    const seeThrough = (selector: string) =>
      page.locator(selector).evaluate((e) => {
        const ctx = document.createElement('canvas').getContext('2d')!
        ctx.fillStyle = getComputedStyle(e).backgroundColor
        ctx.fillRect(0, 0, 1, 1)
        return ctx.getImageData(0, 0, 1, 1).data[3]
      })
    for (const selector of ['header', '.to-top']) expect(await seeThrough(selector), selector).toBe(255)
    await page.locator('.tool.choose').click()
    expect(await seeThrough('.select-bar')).toBe(255)
  })

for (const way of ['关闭', 'Escape', 'back'] as const)
  test('the list stays where it is when ticking ends, by ' + way, async ({ page }) => {
    await page.locator('.metrics button').last().click()
    await page.locator('.tool.choose').click()
    await expect(page).toHaveURL(/#compute$/)
    await page.evaluate(() => scrollTo(0, 2000))
    await still(page)
    const depth = () => page.evaluate(() => history.state.depth as number)
    expect(await depth()).toBe(1)
    if (way === 'back') await page.goBack()
    else if (way === 'Escape') await page.keyboard.press(way)
    else await page.locator('.select-close').click()
    await expect.poll(depth).toBe(0)
    await still(page)
    expect(await page.evaluate(() => scrollY)).toBe(2000)
  })
