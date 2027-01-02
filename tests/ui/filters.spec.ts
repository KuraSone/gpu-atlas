import { expect, openPage, test } from './site'
import { cards, switchLanguage, choose, boxOf, unfoldChina } from './steps'

test('the filters stay short, and say what is picked', async ({ page }) => {
  await openPage(page, 'library')
  const group = (title: string) =>
    page.locator('.facet', { has: page.locator('summary', { hasText: title }) })
  const [arch, memory] = [group('芯片架构'), group('显存容量')]
  const bar = page.locator('.filter-bar')
  // Ten vendors and three console brands are listed, one row each.
  expect((await boxOf(page.locator('aside'))).height).toBeLessThan(1700)
  await expect(arch).not.toHaveAttribute('open')
  await expect(bar).toHaveText('未加筛选条件')
  await group('厂商').locator('.option', { hasText: 'AMD' }).click()
  // Opened, the group shows the architectures of the picked vendor only.
  await arch.locator('summary').click()
  await expect(arch.locator('.option', { hasText: 'RDNA 4' })).toBeVisible()
  await expect(arch.locator('.option', { hasText: 'Blackwell' }).first()).toBeHidden()
  await arch.getByRole('button', { name: /^NVIDIA/ }).click()
  await expect(arch.locator('.option', { hasText: 'Blackwell' }).first()).toBeVisible()
  await arch.locator('.option', { hasText: 'RDNA 4' }).click()
  await arch.locator('summary').click()
  await expect(arch.locator('summary small')).toHaveText('RDNA 4')
  await memory.locator('summary').click()
  expect(await memory.locator('.option').count()).toBeLessThan(9)
  await expect(bar.getByRole('button')).toHaveCount(2)
  await bar.getByRole('button', { name: 'RDNA 4' }).click()
  await bar.getByRole('button', { name: 'AMD' }).click()
  await expect(bar).toHaveText('未加筛选条件')
  await expect(page.locator('aside').getByRole('checkbox', { checked: true })).toHaveCount(0)
})

for (const name of ['compute', 'games', 'library', 'dies'] as const)
  test(`a group of filters without a tick says that it takes everything, ${name}`, async ({ page }) => {
    await openPage(page, name)
    for (const group of await page.locator('aside .facet').all()) {
      const note = group.locator('summary small')
      if (!(await group.evaluate((e: HTMLDetailsElement) => e.open))) await group.locator('summary').click()
      const ticked = group.getByRole('checkbox', { checked: true })
      for (let left = await ticked.count(); left > 0; left = await ticked.count())
        await ticked.first().click()
      await expect(note).toHaveText('全部')
      await expect(note).toBeVisible()
      const height = (await boxOf(group)).height
      await group.getByRole('checkbox').first().click()
      await expect(group.getByText('全部', { exact: true })).toHaveCount(0)
      expect((await boxOf(group)).height).toBe(height)
      await ticked.first().click()
    }
  })

for (const width of [800, 1000, 1280])
  test('the filters line up with the search field, at ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    for (const name of ['compute', 'games', 'library', 'dies'] as const) {
      await openPage(page, name)
      const off = await page.evaluate(() => {
        const aside = document.querySelector('aside')!
        const field = aside.querySelector('.search-field input')!.getBoundingClientRect()
        // The edges of the text itself, without the room around it.
        const edges = (e: Element) => {
          const range = document.createRange()
          range.selectNodeContents(e)
          return e.getAttribute('role') ? e.getBoundingClientRect() : range.getBoundingClientRect()
        }
        const seen = (selector: string) =>
          [...aside.querySelectorAll(selector)].filter((e) => e.checkVisibility())
        const wrong = (elements: Element[], side: 'left' | 'right') =>
          elements
            .filter((e) => Math.abs(edges(e)[side] - field[side]) > 1)
            .map((e) => `${side} ${e.textContent} ${edges(e)[side] - field[side]}`)
        return [
          ...wrong(seen('summary > span:first-child'), 'left'),
          ...wrong(seen('.facet > div > .option [role=checkbox], .arch-head [role=checkbox]'), 'left'),
          ...wrong(seen('.facet > div > .option small:not(:empty), .reset span'), 'right'),
        ]
      })
      expect(off, name).toEqual([])
    }
  })

for (const width of [780, 1000, 1280])
  test('no name in the sidebar is cut, at ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    for (const lang of ['zh-CN', 'en'] as const) {
      if (lang === 'en') await switchLanguage(page, 'en')
      for (const name of ['compute', 'games', 'library', 'dies'] as const) {
        await openPage(page, name)
        await page.evaluate(() =>
          document.querySelectorAll('aside details').forEach((d) => d.setAttribute('open', '')),
        )
        const folded = page.locator('aside .arch-head [aria-expanded=false]')
        while (await folded.count()) await folded.first().click()
        const cut = await page.evaluate(() =>
          [...document.querySelectorAll<HTMLElement>('aside .option span')]
            .filter((e) => e.checkVisibility({ visibilityProperty: true }) && e.scrollWidth > e.clientWidth)
            .map((e) => e.textContent),
        )
        expect(cut, name + ' ' + lang).toEqual([])
      }
    }
  })

for (const width of [390, 1280])
  test('green marks what matters, and ticked filters are grey, at ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await openPage(page, 'compute')
    if (width === 390) await page.locator('.filter-open').click()
    const green = await page.locator('.options .option.active').evaluateAll((all) => {
      const pen = document.createElement('canvas').getContext('2d')!
      // Green stands out by more than the cool tint of the greys here.
      const isGreen = (colour: string) => {
        pen.clearRect(0, 0, 1, 1)
        pen.fillStyle = colour
        pen.fillRect(0, 0, 1, 1)
        const [red, green, blue, alpha] = pen.getImageData(0, 0, 1, 1).data
        return alpha! > 0 && green! > red! + 10 && green! > blue! + 5
      }
      return all.flatMap((option) =>
        [option, option.querySelector('[role=checkbox]')!].flatMap((e) => {
          const { backgroundColor, color, borderColor } = getComputedStyle(e)
          return [backgroundColor, color, borderColor].filter(isGreen)
        }),
      )
    })
    expect(green).toEqual([])
  })

test('on a phone the filters are even chips, two in a row', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  // The status bar has the colour of the page, and so has the header below it.
  const colour = (selector: string) =>
    page.locator(selector).evaluate((e) => getComputedStyle(e).backgroundColor)
  expect(await colour('header')).toBe(await colour('.app'))
  await page.locator('.filter-open').click()
  const sheet = page.locator('.filter-sheet')
  await sheet.waitFor()
  await expect.poll(() => sheet.evaluate((e) => e.getAnimations().length)).toBe(0)
  const [title, reset, close] = [
    await boxOf(sheet.locator('.filter')),
    await boxOf(sheet.locator('.reset')),
    await boxOf(sheet.getByRole('button', { name: '关闭' })),
  ]
  expect(reset.x + reset.width).toBeLessThanOrEqual(close.x + 1)
  expect(Math.abs(reset.y + reset.height / 2 - close.y - close.height / 2)).toBeLessThan(3)
  const chips = sheet.locator('.facet .option:not(.every-option)')
  const [first, second] = [chips.first(), chips.nth(1)]
  const [left, right] = [await boxOf(first), await boxOf(second)]
  expect(left.y).toBe(right.y)
  expect(Math.abs(left.width - right.width)).toBeLessThan(1)
  expect(Math.abs(left.x - title.x)).toBeLessThan(2)
  await expect(first).toHaveClass(/active/)
  await expect(second).toHaveClass(/active/)
  // A vendor without results steps back behind one with results, also when both are picked.
  const ink = (chip: typeof first) => chip.evaluate((e) => getComputedStyle(e).color)
  await expect(second).toHaveClass(/none/)
  expect(await ink(second)).not.toBe(await ink(first))
  await second.click()
  await expect(second).not.toHaveClass(/active/)
})

for (const width of [320, 360, 390])
  test('no name in the phone filters is cut, at ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 })
    for (const lang of ['zh-CN', 'en'] as const) {
      if (lang === 'en') await switchLanguage(page, lang)
      for (const name of ['compute', 'games', 'library', 'dies'] as const) {
        await openPage(page, name)
        // Every vendor has a memory size.
        if (name === 'compute') await page.locator('.metrics button').last().click()
        await page.locator('.filter-open').click()
        const sheet = page.locator('.filter-sheet')
        await sheet.waitFor()
        await sheet.locator('.facet:not([open]) summary').evaluateAll((all) => {
          for (const summary of all as HTMLElement[]) summary.click()
        })
        const closed = sheet.locator('.arch-head > [aria-expanded=false]')
        // One by one, because each click starts from what the one before it has opened.
        await expect(async () => {
          while (await closed.count()) await closed.first().evaluate((e: HTMLElement) => e.click())
        }).toPass({ timeout: 8000 })
        const cut = await sheet
          .locator('.option span')
          .evaluateAll((all) => all.filter((e) => e.scrollWidth > e.clientWidth).map((e) => e.textContent))
        expect(cut, [lang, name].join(' ')).toEqual([])
        await page.goBack()
        await expect(page.getByRole('dialog')).toHaveCount(0)
      }
    }
  })

test('the filters are never wider than their panel', async ({ page }) => {
  for (const lang of ['zh-CN', 'en'] as const) {
    if (lang === 'en') await switchLanguage(page, lang)
    for (const width of [320, 390, 761, 800, 1000, 1300]) {
      await page.setViewportSize({ width, height: 800 })
      if (width <= 760) await page.locator('.filter-open').click()
      const options = page.locator(width <= 760 ? '.filter-sheet .options' : 'aside .options')
      await options.waitFor()
      const outside = await options.evaluate((panel) => {
        const { left, right } = panel.getBoundingClientRect()
        return [...panel.querySelectorAll('button, .option')]
          .filter((e) => e.checkVisibility())
          .filter((e) => {
            const box = e.getBoundingClientRect()
            return box.left < left - 1 || box.right > right + 1 || e.scrollWidth > e.clientWidth + 1
          })
          .map((e) => e.textContent)
      })
      expect(outside, lang + ' ' + width).toEqual([])
      if (width <= 760) await page.goBack()
      await expect(page.getByRole('dialog')).toHaveCount(0)
    }
  }
})

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 664 }, hasTouch: true })
  test('a gaming choice follows the test', async ({ page }) => {
    await openPage(page, 'games')
    await choose(page, ['4090', '9070 XT'], '只看')
    await expect(cards(page)).toHaveCount(2)
    const chosen = await cards(page).allInnerTexts()
    await page.getByRole('button', { name: 'Time Spy', exact: true }).click()
    await expect.poll(async () => (await cards(page).allInnerTexts()).sort()).toEqual(chosen.sort())
    await page.locator('.tool.expand').click()
    await expect(page.locator('.fs-entry')).toHaveCount(2)
  })
})

for (const width of [1280, 390])
  test(`only groups with a part of their boxes ticked start unfolded, also after a reset, at ${width}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 })
    for (const [name, start] of [
      ['compute', { 中国: false, 消费级: true, '专业级 / 工作站': true, '数据中心 / AI 算力': false }],
      ['library', { 中国: false, 消费级: false, '专业级 / 工作站': false, '数据中心 / AI 算力': false }],
      ['dies', { 中国: false }],
    ] as const) {
      await openPage(page, name)
      if (width === 390) await page.locator('.filter-open').click()
      const panel = page.locator(width === 390 ? '.filter-sheet' : 'aside')
      const heads = panel.locator('.facet[open] .arch-head')
      const folds = () =>
        heads.evaluateAll((all) =>
          Object.fromEntries(
            all.map((e) => [
              e.querySelector('.option > span')!.textContent,
              e.querySelector('button[aria-expanded]')!.getAttribute('aria-expanded') === 'true',
            ]),
          ),
        )
      expect(await folds(), name).toEqual(start)
      for (const button of await heads.locator('> [aria-expanded]').all()) await button.click()
      await panel.locator('summary', { hasText: '芯片架构' }).click()
      await expect(panel.locator('.facet[open]', { hasText: '芯片架构' })).toHaveCount(1)
      await panel.locator('.reset').click()
      await expect(panel.locator('.facet[open]', { hasText: '芯片架构' })).toHaveCount(0)
      expect(await folds(), name).toEqual(start)
      if (width === 390) await page.keyboard.press('Escape')
    }
  })

test('the Chinese vendors share a heading, which ticks all of them', async ({ page }) => {
  for (const [name, some, other] of [
    ['compute', 'Huawei', 'NVIDIA'],
    ['library', 'Cambricon', 'PlayStation'],
    ['dies', 'Moore Threads', 'AMD'],
  ] as const) {
    await openPage(page, name)
    const box = (label: string) => page.locator('aside').getByRole('checkbox', { name: label, exact: true })
    await box('全选').click()
    if (name === 'compute') await expect(box('中国')).not.toBeChecked()
    else await box('全选').click()
    await box('中国').click()
    await unfoldChina(page)
    await expect(box(some)).toBeChecked()
    await expect(box(other)).not.toBeChecked()
    await box(some).click()
    await expect(box('中国')).toHaveAttribute('aria-checked', 'mixed')
  }
})

test('one box ticks every vendor, also for the next metric, and clears them again', async ({ page }) => {
  for (const name of ['compute', 'games', 'library', 'dies'] as const) {
    await openPage(page, name)
    const facet = page.locator('aside .facet').filter({ has: page.locator('.every-option') })
    const all = facet.getByRole('checkbox', { name: '全选' })
    const ticked = () =>
      facet
        .locator('.option:not(.every-option) [role=checkbox]')
        .evaluateAll((boxes) => [...new Set(boxes.map((e) => e.getAttribute('aria-checked')))])
    if (name === 'compute') {
      await expect(all).toBeChecked()
      await facet.locator('.option', { hasText: 'AMD' }).click()
      await expect(all).toHaveAttribute('aria-checked', 'mixed')
    }
    // Its whole row takes the click, like the others.
    await facet.locator('.every-option').click()
    expect(await ticked(), name).toEqual(['true'])
    if (name === 'compute')
      for (const metric of await page.locator('.metrics button').all()) {
        await metric.click()
        await expect(all).toBeChecked()
        expect(await ticked()).toEqual(['true'])
      }
    await all.click()
    await expect(all).not.toBeChecked()
    expect(await ticked(), name).toEqual(['false'])
  }
})
