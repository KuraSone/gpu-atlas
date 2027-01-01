import type { Locator, Page } from '@playwright/test'
import { expect, openPage, pageNames, pages, test, type PageName } from './site'

const cardNames = (page: Page) => page.locator('article :is(.ranking-row, tbody tr) .name b')
const cards = (page: Page) => page.locator('.ranking-row .name b')
async function switchLanguage(page: Page, lang: 'zh-CN' | 'en') {
  await page.locator('.language').click()
  await expect(page.locator('html')).toHaveAttribute('lang', lang)
}
/** Opens a row of the list and presses a button of its dialog. */
async function onCard(page: Page, index: number, action: string) {
  await page.locator('.item .name, tbody .name').nth(index).click()
  await page.locator('.card-actions').getByRole('button', { name: action }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
}
const named = (page: Page, name: string) => page.locator('.ranking-row .name', { hasText: name }).first()
/** Ticks cards in the list and presses a button of the bar. */
async function choose(page: Page, names: string[], action: '只看' | '不看') {
  await page.locator('.tool.choose').click()
  for (const name of names) await named(page, name).click()
  await page.locator('.select-bar').getByRole('button', { name: action }).click()
  await page.locator('.select-close').click()
  await expect(page.locator('.select-bar')).toBeHidden()
}
/** Opens the picture of the whole list. Where cards can be ticked, none is. */
async function share(page: Page) {
  const bar = page.locator('.select-bar')
  if ((await page.locator('.tool.choose').count()) && !(await bar.isVisible()))
    await page.locator('.tool.choose').click()
  await page.locator('.tool.share').click()
}
/** The checklist of the share image. */
async function openChecklist(page: Page) {
  await openPage(page, 'dies')
  await share(page)
  await page.locator('.pick-gpus').click()
}
async function boxOf(target: Locator) {
  const box = await target.boundingBox()
  if (!box) throw Error('nothing to measure')
  return box
}

test('the notice to AI crawlers is served but not shown', async ({ page, request }) => {
  expect(await (await request.get('/')).text()).toContain('爬取本网站维护的数据是不道德的')
  await expect(page.locator('#ai-notice')).toHaveCount(1)
  await expect(page.locator('#ai-notice')).toBeHidden()
})

async function loseFont(page: Page) {
  await page.route('**/*.woff2', (route) => route.abort())
  await page.reload()
  await page.locator('.toolbar').waitFor()
}
const hasFont = (page: Page) =>
  page.evaluate(() => [...document.fonts].some((f) => f.family.includes('Inter') && f.status === 'loaded'))

test('the font comes with the site', async ({ page }) => {
  await page.reload()
  await expect.poll(() => hasFont(page)).toBe(true)
  await loseFont(page)
  expect(await hasFont(page)).toBe(false)
})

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

test('the compute ladder opens on NVIDIA cards, the library on all', async ({ page }) => {
  const checked = page.locator('aside').getByRole('checkbox', { checked: true })
  const vendor = page.locator('.facet .option', { hasText: 'NVIDIA' }).first()
  const count = async () => Number(await page.locator('.toolbar h2 > :last-child').innerText())
  await expect(checked).toHaveCount(1)
  await expect(checked).toHaveAccessibleName('NVIDIA')
  const nvidia = await count()
  await vendor.click()
  await expect.poll(count).toBeGreaterThan(nvidia)
  await vendor.click()
  await expect.poll(count).toBe(nvidia)
  await openPage(page, 'library')
  await expect(checked).toHaveCount(0)
})

test('the ladder lists only vendors with figures for the metric', async ({ page }) => {
  const vendor = (name: string) => page.locator('.facet').first().locator('.option', { hasText: name })
  const metric = (name: string) => page.locator('.metrics button', { hasText: name }).click()
  await expect(vendor('AMD')).toBeVisible()
  await expect(vendor('Cambricon')).toHaveCount(0)
  await expect(vendor('PlayStation')).toHaveCount(0)
  await metric('BF16')
  await vendor('Cambricon').click()
  const search = page.locator('.search-field input')
  await search.fill('MLU370')
  await expect(cards(page).filter({ hasText: 'MLU370' }).first()).toBeVisible()
  await search.fill('')
  // A picked vendor stays, so that it can be taken out again.
  await metric('TF32')
  await expect(vendor('Cambricon')).toBeVisible()
  await vendor('Cambricon').click()
  await expect(vendor('Cambricon')).toHaveCount(0)
  await openPage(page, 'library')
  await expect(vendor('Hygon')).toBeVisible()
})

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

test('a choice of cards lasts until it is cleared', async ({ page }) => {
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

for (const lang of ['zh-CN', 'en'] as const)
  test('variants sit by the title, and picking a test moves nothing, ' + lang, async ({ page }) => {
    await openPage(page, 'games')
    if (lang === 'en') await switchLanguage(page, lang)
    const tests = page.locator('.metrics.tests button')
    const box = (selector: string) => boxOf(page.locator('.game-panel ' + selector))
    const heights = async () => [(await box('.toolbar')).height, (await box('.metrics')).height]
    const middle = (r: { y: number; height: number }) => r.y + r.height / 2
    for (const width of [320, 390, 502, 600, 768, 1000, 1300]) {
      await page.setViewportSize({ width, height: 800 })
      await tests.first().click()
      const before = await heights()
      await tests.last().click()
      await page.waitForFunction(() => {
        const place = (s: string) => document.querySelector(s)!.getBoundingClientRect()
        const [bar, active] = [place('.tests'), place('.tests [aria-pressed=true]')]
        return active.left >= bar.left && active.right <= bar.right
      })
      for (const api of ['Vulkan', 'DX12']) {
        await page.locator('.variants button', { hasText: api }).click()
        await expect(page.locator('.game-row.headings')).toContainText(api)
        expect(await heights(), api + ' at ' + width).toEqual(before)
      }
      const distance = middle(await box('.toolbar h2')) - middle(await box('.variants'))
      expect(Math.abs(distance), 'variants left the title at ' + width).toBeLessThan(3)
    }
  })

test('the units fit beside every title', async ({ page }) => {
  await onCard(page, 0, '加入对比')
  for (const lang of ['zh-CN', 'en'] as const) {
    if (lang === 'en') await switchLanguage(page, lang)
    for (const name of ['compute', 'library', 'compare'] as const) {
      await openPage(page, name)
      for (const width of [320, 360, 390, 502, 768, 1000, 1300]) {
        await page.setViewportSize({ width, height: 800 })
        const [bar, title, units] = [
          await boxOf(page.locator('.toolbar')),
          await boxOf(page.locator('.toolbar h2')),
          await boxOf(page.locator('.unit-choices')),
        ]
        const where = [lang, name, width].join(' ')
        expect(units.x + units.width, where).toBeLessThanOrEqual(bar.x + bar.width)
        // Buttons are easy to hit and show their whole name.
        const buttons = await page
          .locator('.units button')
          .evaluateAll((all) => all.map((b) => [b.clientHeight >= 28, b.scrollWidth <= b.clientWidth]))
        expect(new Set(buttons.flat()), where).toEqual(new Set([true]))
        const middle = (r: { y: number; height: number }) => r.y + r.height / 2
        if (name === 'compute') expect(Math.abs(middle(title) - middle(units)), where).toBeLessThan(4)
      }
    }
  }
})

test('the chosen units apply everywhere and lasts', async ({ page }) => {
  const pick = (unit: string) => page.locator('.units').getByRole('button', { name: unit }).click()
  const value = page.locator('.ranking-row .chart strong').first()
  const teraflops = Number((await value.innerText()).replace(',', ''))
  await pick('GFLOPS')
  await expect(value).toHaveText((teraflops * 1000).toLocaleString('en-US'))
  await pick('PFLOPS')
  await expect(value).toHaveText(String(teraflops / 1000))
  await page.reload()
  await expect(page.locator('.headings')).toContainText('PFLOPS')
  await page.locator('.ranking-row .name').first().click()
  await expect(page.locator('.dialog .comparison')).toContainText('PFLOPS')
  await expect(page.locator('.dialog .comparison')).not.toContainText('TFLOPS')
  await page.keyboard.press('Escape')
  await onCard(page, 0, '加入对比')
  await openPage(page, 'library')
  await expect(page.locator('.specs thead')).toContainText('PFLOPS')
  await openPage(page, 'compare')
  await expect(page.locator('.ladder h3').first()).toContainText('PFLOPS')
  await openPage(page, 'compute')
  await page.locator('.metrics button', { hasText: '显存带宽' }).click()
  await expect(page.locator('.units button')).toHaveText(['GB/s', 'TB/s'])
  const gigabytes = Number((await value.innerText()).replace(',', ''))
  await pick('TB/s')
  await expect(value).toHaveText(String(gigabytes / 1000))
  await expect(page.locator('.headings')).toContainText('TB/s')
  // Memory has no unit to choose.
  await page.locator('.metrics button').last().click()
  await expect(page.locator('.units')).toHaveCount(0)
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
          ...wrong(
            seen('.facet > div > .option:not(.single-form) [role=checkbox], .arch-head [role=checkbox]'),
            'left',
          ),
          ...wrong(seen('.facet > div > .option small, .reset span'), 'right'),
        ]
      })
      expect(off, name).toEqual([])
    }
  })

const figure = (text: string) => Number(text.replace(/[,%]/g, ''))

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

for (const width of [320, 390, 1280])
  test('the longest bar and its value fill their row, at ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 })
    const full = async (where: string) => {
      const gaps = await page.evaluate(() => {
        document.getAnimations().forEach((a) => a.finish())
        const lists = [...document.querySelectorAll('.ladder, .game-panel, .fs-list, .layout > .panel')]
        return lists
          .filter((list) => list.querySelector('.chart, .fs-bar'))
          .map((list) =>
            Math.min(
              ...[...list.querySelectorAll('.chart, .fs-bar')].slice(0, 30).map((bar) => {
                const range = document.createRange()
                range.selectNodeContents(bar.querySelector('strong')!)
                return bar.getBoundingClientRect().right - range.getBoundingClientRect().right
              }),
            ),
          )
      })
      expect(gaps.length, where).toBeGreaterThan(0)
      for (const gap of gaps) {
        expect(gap, where).toBeGreaterThanOrEqual(-1)
        expect(gap, where).toBeLessThan(10)
      }
    }
    for (const unit of ['GFLOPS', 'TFLOPS', 'PFLOPS']) {
      await page.locator('.units button', { hasText: unit }).click()
      await full(unit)
    }
    await page.locator('.tool.expand').click()
    await full('fullscreen')
    await page.locator('.fs-exit').click()
    for (const i of [0, 3]) await onCard(page, i, '加入对比')
    await onCard(page, 3, '设为基准')
    await full('relative')
    await openPage(page, 'compare')
    await full('compare')
    await openPage(page, 'games')
    await full('games')
  })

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
      await page.waitForTimeout(300)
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

for (const name of ['compute', 'games', 'library'] as const)
  test(`with some cards left out, the rest is shared, ${name}`, async ({ page }) => {
    await openPage(page, name)
    const bar = page.locator('.select-bar')
    const count = Number(await page.locator('.toolbar h2 > :last-child').innerText())
    const shares = async (total: number) => {
      await page.locator('.tool.share').click()
      await expect(page.locator('.share-pages')).toContainText('1–20 / ' + total)
      await page.keyboard.press('Escape')
      await expect(page.getByRole('dialog')).toHaveCount(0)
    }
    const names = page.locator('.ranking-row .name, tbody .name')
    await page.locator('.tool.choose').click()
    for (const i of [1, 3]) await names.nth(i).click()
    await bar.getByRole('button', { name: '不看' }).click()
    await shares(count - 2)
    // One more leaves the list at once.
    await names.nth(0).click()
    await shares(count - 3)
    // And it is the same after coming back.
    await bar.getByRole('button', { name: '关闭' }).click()
    await page.locator('.tool.choose').click()
    await shares(count - 3)
    await bar.getByRole('button', { name: '清空' }).click()
    await shares(count)
  })

for (const name of ['compute', 'games', 'library'] as const)
  test(`without a tick the whole list is shared, ${name}`, async ({ page }) => {
    await openPage(page, name)
    const count = await page.locator('.toolbar h2 > :last-child').innerText()
    await page.locator('.tool.choose').click()
    await page.locator('.tool.share').click()
    await expect(page.locator('.share-pane img')).toBeVisible()
    await expect(page.locator('.share-pages')).toContainText('1–20 / ' + count)
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)
    // Nothing is left to share when a search finds nothing.
    await page.locator('aside [data-slot=input]').fill('no such card')
    await expect(page.locator('.tool.share')).toBeDisabled()
  })

for (const name of ['compute', 'games', 'library'] as const)
  test(`ticked cards are shared in one picture, ${name}`, async ({ page }) => {
    // The page draws it, where the test can read along.
    await page.addInitScript(() => {
      Reflect.deleteProperty(globalThis, 'Worker')
      const { fillText } = CanvasRenderingContext2D.prototype
      const drawn: string[] = []
      Object.assign(globalThis, { drawn })
      CanvasRenderingContext2D.prototype.fillText = function (text, x, y) {
        drawn.push(text)
        fillText.call(this, text, x, y)
      }
    })
    await page.reload()
    await openPage(page, name)
    const rows = page.locator('.ranking-row .name, tbody .name')
    const bar = page.locator('.select-bar')
    // One way to share on every page.
    await expect(page.locator('.tool.share')).toHaveCount(1)
    await expect(page.locator('.toolbar .share')).toHaveCount(0)
    await page.locator('.tool.choose').click()
    for (const i of [1, 3]) await rows.nth(i).click()
    const ticked = await Promise.all([1, 3].map((i) => rows.nth(i).locator('b').innerText()))
    const other = await rows.nth(2).locator('b').innerText()
    // A search for another card leaves them ticked.
    await page.locator('aside [data-slot=input]').fill(other)
    await bar.getByRole('button', { name: '分享' }).click()
    await expect(page.locator('.share-pane img')).toBeVisible()
    await expect(page.locator('.pick-gpus')).toHaveCount(0)
    // No larger than the picture needs, and no smaller.
    const spare = await page.locator('.share-pane').evaluate((pane) => {
      const image = pane.querySelector('img')!.getBoundingClientRect()
      return pane.getBoundingClientRect().height - image.height
    })
    expect(spare).toBeGreaterThanOrEqual(39)
    expect(spare).toBeLessThan(75)
    const drawn = await page.evaluate(() => Reflect.get(globalThis, 'drawn') as string[])
    expect(drawn).toEqual(expect.arrayContaining(ticked))
    expect(drawn).not.toContain(other)
    // The next step starts from the same ticks.
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(bar).toContainText('已选 2 款')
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

test('the scale of the fullscreen columns follows the unit', async ({ page }) => {
  await page.locator('.units').getByRole('button', { name: 'GFLOPS' }).click()
  const value = await page.locator('.ranking-row .chart strong').first().innerText()
  await page.locator('.tool.expand').click()
  await page.getByRole('button', { name: '横向展示' }).click()
  const last = figure(await page.locator('.fs-grid span').last().innerText())
  expect(last).toBeGreaterThan(figure(value) / 2)
  expect(last).toBeLessThanOrEqual(figure(value))
})

test('the heading tells what the metric is in PyTorch, and what it counts', async ({ page }) => {
  const tip = page.locator('.metric-tip')
  const explains = async (metric: string, ...words: string[]) => {
    await page.locator('.metrics button', { hasText: metric }).first().click()
    await page.locator('.headings button, .specs th button').click()
    for (const word of words) await expect(tip).toContainText(word)
    await page.keyboard.press('Escape')
    await expect(tip).toHaveCount(0)
  }
  await explains('TF32', "torch.set_float32_matmul_precision('high')", '稠密 TF32 · FP32 累加')
  await explains('BF16', 'torch.bfloat16', '稠密 BF16 · FP32 累加')
  await explains('FP32', 'torch.float32', 'FP32 向量运算')
  await explains('FP16', 'torch.float16')
  // Other vendors leave the accumulator open, and the explanation says so.
  await openPage(page, 'library')
  await explains('BF16', '稠密 BF16 · FP32 累加（部分未公布）')
  await openPage(page, 'compute')
  await switchLanguage(page, 'en')
  await explains('TF32', 'Dense TF32 with FP32 accum.')
})

test('a metric is explained in one place only', async ({ page }) => {
  for (const name of ['compute', 'library'] as const) {
    await openPage(page, name)
    await expect(page.locator('.metrics [title], .headings [title], .specs th [title]')).toHaveCount(0)
    for (const width of [320, 390, 800, 1000, 1280]) {
      await page.setViewportSize({ width, height: 800 })
      await expect(page.locator('.headings button, .specs th button')).toBeVisible()
    }
  }
})

for (const width of [390, 1280])
  test('the heading explains the metric, the header the site, at ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    const tip = page.locator('.metric-tip')
    const explain = page.locator('.headings button')
    await explain.click()
    await expect(tip).toContainText('计算密集型任务的主要指标')
    await expect(tip).toContainText('稠密 TF32 · FP32 累加')
    const box = await boxOf(tip)
    expect(box.x).toBeGreaterThanOrEqual(0)
    expect(box.x + box.width).toBeLessThanOrEqual(width)
    await page.keyboard.press('Escape')
    await expect(tip).toHaveCount(0)
    await page.locator('.metrics button').last().click()
    await explain.click()
    await expect(tip).toContainText('决定模型放不放得下')
    await page.keyboard.press('Escape')
    await page.locator('header .info').click()
    // Short enough to read: no section is longer than a few lines.
    const notes = page.locator('.dialog .note p')
    await expect(notes.first()).toBeVisible()
    for (const note of await notes.allInnerTexts()) expect(note.length).toBeLessThan(80)
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await page.locator('.tool.expand').click()
    await page.locator('.fs-head h2 button').click()
    await expect(tip).toContainText('决定模型放不放得下')
    // On top of the fullscreen ladder, not behind it.
    const covered = await tip.evaluate((e) => {
      const { left, top, width, height } = e.getBoundingClientRect()
      return !e.contains(document.elementFromPoint(left + width / 2, top + height / 2))
    })
    expect(covered).toBe(false)
  })

test('the dialog of a card tells its FP8 and FP4 figures, in which format, or why there are none', async ({
  page,
}) => {
  await openPage(page, 'library')
  const row = page.locator('.dialog .comparison tr', { hasText: /^FP8 TFLOPS/ })
  for (const [name, text] of [
    ['RTX 4090', /FP8 TFLOPS\s*[\d,.]+.*W8A8.*E4M3.*4 位指数、3 位尾数.*E5M2.*5 位指数、2 位尾数/],
    ['RTX 3090', /FP8 TFLOPS\s*不适用\s*该代早于 FP8/],
    ['RX 9070 XT', /FP8 TFLOPS\s*[\d,.]+/],
    ['RX 7900 XTX', /FP8 TFLOPS\s*不适用\s*该架构的 AI 加速器不支持 FP8/],
  ] as const) {
    await page.locator('aside [data-slot=input]').fill(name)
    await page.locator('tbody .name', { hasText: name }).first().click()
    await expect(row).toHaveCount(1)
    await expect(row).toHaveText(text)
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)
  }
  await page.locator('aside [data-slot=input]').fill('RTX 5090')
  await page.locator('tbody .name', { hasText: 'RTX 5090' }).first().click()
  await expect(page.locator('.dialog .comparison tr', { hasText: /^FP4 TFLOPS/ })).toHaveText(
    /W4A4.*NVFP4.*每 16 个值共用一个 E4M3 缩放系数.*MXFP4.*每 32 个值/,
  )
})

test('hints look like the rest of the site', async ({ page }) => {
  const name = page.locator('.ranking-row .name').first()
  const hint = page.locator('.hint')
  const title = (await name.getAttribute('title'))!
  await name.hover()
  await expect(hint).toHaveText(title)
  // The browser would show its own box for a title.
  await expect(name).not.toHaveAttribute('title')
  const [button, bubble] = [await boxOf(name), await boxOf(hint)]
  expect(bubble.y).toBeGreaterThan(button.y + button.height)
  expect(Math.abs(bubble.x + bubble.width / 2 - button.x - button.width / 2)).toBeLessThan(1)
  await page.locator('.metrics button').first().hover()
  await expect(hint).toBeHidden()
  await expect(name).toHaveAttribute('title', title)
  // The words are on the button already.
  await page.locator('.tool.sort').hover()
  await page.waitForTimeout(600)
  await expect(hint).toBeHidden()
  // At the edge of the window it stays in view.
  await page.setViewportSize({ width: 800, height: 700 })
  await page.locator('.theme').hover()
  await expect(hint).toBeVisible()
  const edge = await boxOf(hint)
  expect(edge.x + edge.width).toBeLessThanOrEqual(800)
  // Inside a dialog it lies on top.
  await page.locator('.ranking-row .name').first().click()
  await page.locator('.dialog .ref').first().hover()
  await expect(hint).toHaveText(/^https:/)
})

test('every row of tests is centred', async ({ page }) => {
  await openPage(page, 'games')
  for (const width of [320, 360, 390, 430, 502, 768, 1000, 1300]) {
    await page.setViewportSize({ width, height: 800 })
    const off = await page.locator('.metrics.tests').evaluate((bar) => {
      const { left, right } = bar.getBoundingClientRect()
      const rows = new Map<number, DOMRect[]>()
      for (const button of bar.children) {
        const box = button.getBoundingClientRect()
        rows.set(box.top, [...(rows.get(box.top) ?? []), box])
      }
      return [...rows.values()].map((row) => Math.abs(row[0]!.left - left - (right - row.at(-1)!.right)))
    })
    expect(Math.max(...off), 'at ' + width).toBeLessThan(2)
  }
})

test('every metric is in view, on one line each', async ({ page }) => {
  for (const lang of ['zh-CN', 'en'] as const) {
    if (lang === 'en') await switchLanguage(page, lang)
    for (const name of ['compute', 'games', 'dies'] as const) {
      await openPage(page, name)
      for (const width of [320, 360, 390, 502, 768, 800, 1000, 1300]) {
        await page.setViewportSize({ width, height: 800 })
        const layout = await page.locator('.metrics').evaluate((bar) => {
          const box = bar.getBoundingClientRect()
          const all = [...bar.children].map((c) => ({
            r: c.getBoundingClientRect(),
            cut: c.scrollWidth > c.clientWidth || c.scrollHeight > c.clientHeight,
          }))
          const tops = new Set(all.map(({ r }) => Math.round(r.top)))
          const row = all.filter(({ r }) => Math.round(r.top) === Math.min(...tops))
          const [left, right] = [row[0]!.r.left - box.left, box.right - row.at(-1)!.r.right]
          const filled = left >= 0 && right >= 0 && Math.abs(left - right) < 2
          const cramped = [...bar.children].some((c) => {
            const text = document.createRange()
            text.selectNodeContents(c)
            return c.clientWidth - text.getBoundingClientRect().width < 16
          })
          const wrapped = [...bar.children].some((c) => {
            const text = document.createRange()
            text.selectNodeContents(c)
            return text.getClientRects().length > 1
          })
          return { filled, few: tops.size <= 4, cut: all.some(({ cut }) => cut), wrapped, cramped }
        })
        expect(layout, [lang, name, width].join(' ')).toEqual({
          filled: true,
          few: true,
          cut: false,
          wrapped: false,
          cramped: false,
        })
      }
    }
  }
})

for (const reducedMotion of ['no-preference', 'reduce'] as const)
  test.describe('motion, ' + reducedMotion, () => {
    test.use({ contextOptions: { reducedMotion } })
    test('the page moves only for readers who have not asked for less', async ({ page }) => {
      // Clicks and counts within the page. A busy machine could otherwise count after the end.
      const moving = (selector?: string, index = 0) =>
        page.evaluate(
          async ([selector, index]) => {
            if (selector) document.querySelectorAll<HTMLElement>(selector)[index]!.click()
            // The first visit loads a page, so its tab can follow a little later.
            const target = selector ? document.querySelectorAll(selector)[index]! : undefined
            do await new Promise(requestAnimationFrame)
            while (target?.matches('nav *') && !target.matches('[aria-current=page]'))
            // Colours may still fade. Only movement is left out.
            const moves = document.getAnimations().filter((a) => !(a instanceof CSSTransition))
            const effects = moves.map((a) => a.effect as KeyframeEffect)
            return {
              all: moves.length,
              rows: effects.filter((e) => e.target?.matches('.ranking-row')).length,
              highlights: effects.filter((e) => e.target?.matches('.choices *') && e.pseudoElement).length,
            }
          },
          [selector, index] as const,
        )
      const atRest = () => expect.poll(async () => (await moving()).all).toBe(0)
      await atRest()
      const metric = await moving('.metrics button', 5)
      const seen = {
        highlight: metric.highlights,
        bars: metric.all - metric.highlights,
        filteredRows: (await moving('.facet .option', 1)).rows,
        dialog: (await moving('.info')).all,
      }
      await page.keyboard.press('Escape')
      for (const [what, count] of Object.entries(seen))
        if (reducedMotion === 'reduce') expect(count, what).toBe(0)
        else expect(count, what).toBeGreaterThan(0)
      // Nothing keeps running.
      await atRest()
    })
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

/** Pulls the open sheet down with a finger. */
async function pull(page: Page, way: number) {
  const { x, y, width } = await boxOf(page.getByRole('dialog'))
  const touch = await page.context().newCDPSession(page)
  const at = (dy: number) => [{ x: x + width / 2, y: y + 30 + dy }]
  await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(0) })
  for (let step = 1; step <= 8; step++) {
    await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at((way * step) / 8) })
    await page.waitForTimeout(30)
  }
  await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
}

test.describe('with a finger', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
  test('a dialog sits at the bottom edge and can be pulled down', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    const dialog = page.getByRole('dialog')
    const bottom = async () => {
      const { y, height } = await boxOf(dialog)
      return Math.round(y + height)
    }
    await page.locator('.ranking-row .name').first().click()
    await page.locator('.source-audit').first().waitFor()
    await expect.poll(bottom).toBe(844)
    await pull(page, 60)
    await expect.poll(bottom).toBe(844)
    await pull(page, 500)
    await expect(dialog).toHaveCount(0)
    await expect(page.locator('.leaving')).toHaveCount(0)
  })
  test('a throw that keeps the sheet does not speed up its next closing', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    const dialog = page.getByRole('dialog')
    const closing = async () => {
      const motion = await page.evaluate(() => {
        document.querySelector<HTMLElement>('[data-slot="dialog-close"]')!.click()
        return new Promise((done) =>
          setTimeout(() =>
            done(document.querySelector('.dialog.leaving')!.getAnimations()[0]!.effect!.getTiming().easing),
          ),
        )
      })
      await expect(page.locator('.leaving')).toHaveCount(0)
      return motion
    }
    await openPage(page, 'dies')
    await share(page)
    const usual = await closing()
    await share(page)
    await dialog.locator('.pick-gpus').click()
    await expect.poll(() => dialog.evaluate((e) => e.getAnimations().length)).toBe(0)
    // Leads back from the choice of cards to the picture.
    await pull(page, 400)
    await expect(dialog.locator('.pick-gpus')).toBeVisible()
    await expect.poll(() => dialog.evaluate((e) => e.getAnimations().length)).toBe(0)
    expect(await closing()).toBe(usual)
  })
  test('a click right after a throw closes at the usual speed', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    const dialog = page.getByRole('dialog')
    await openPage(page, 'dies')
    await share(page)
    await dialog.locator('.pick-gpus').click()
    await expect.poll(() => dialog.evaluate((e) => e.getAnimations().length)).toBe(0)
    // Two closings in one step: the throw leads back to the picture, and the click closes that.
    const closings = page.evaluate(
      () =>
        new Promise<string | undefined>((done) =>
          document.addEventListener('touchend', async () => {
            for (let i = 0; i < 20; i++) await Promise.resolve()
            document.querySelector<HTMLElement>('[data-slot="dialog-close"]')!.click()
            for (let i = 0; i < 20; i++) await Promise.resolve()
            done(document.querySelector('.dialog.leaving')!.getAnimations()[0]!.effect!.getTiming().easing)
          }),
        ),
    )
    await pull(page, 400)
    const quick = await closings
    await expect(page.locator('.leaving')).toHaveCount(0)
    await share(page)
    await expect.poll(() => dialog.evaluate((e) => e.getAnimations().length)).toBe(0)
    const usual = await page.evaluate(async () => {
      document.querySelector<HTMLElement>('[data-slot="dialog-close"]')!.click()
      for (let i = 0; i < 20; i++) await Promise.resolve()
      return document.querySelector('.dialog.leaving')!.getAnimations()[0]!.effect!.getTiming().easing
    })
    expect(quick).toBe(usual)
  })
  test('every button reacts within 44px, and the cards start high', async ({ page }) => {
    const missed = () =>
      page.evaluate(() => {
        const sheet = document.querySelector('[role=dialog]')
        const buttons = (sheet ?? document).querySelectorAll<HTMLElement>('button, summary, .option')
        return [...buttons].flatMap((button) => {
          // An option reacts as a whole, not only its box.
          if (button.matches('[role=checkbox]') || !button.checkVisibility({ visibilityProperty: true }))
            return []
          if (
            button.matches(
              '.brand, .name, .chart, .search-field button, .headings button, .option:has(button:not([role]))',
            )
          )
            return []
          if (
            button.closest('.row, tr') !== document.querySelector('.ranking-row, article tbody tr') &&
            button.closest('.row, tr')
          )
            return []
          button.scrollIntoView({ block: 'center' })
          const { x, y, width, height } = button.getBoundingClientRect()
          const [cx, cy] = [x + width / 2, y + height / 2]
          const reach = [
            [-20, 0],
            [20, 0],
            [0, -20],
            [0, 20],
          ] as const
          const hit = reach.every(([dx, dy]) => {
            // The edge of the screen ends the reach.
            const at = document.elementFromPoint(Math.min(innerWidth - 1, Math.max(1, cx + dx)), cy + dy)
            return !!at && button.contains(at)
          })
          return hit ? [] : [button.getAttribute('aria-label') || button.innerText || button.className]
        })
      })
    for (const name of ['compute', 'games', 'library', 'dies'] as const) {
      await openPage(page, name)
      const first = await boxOf(page.locator(':is(.ranking-row, article tbody tr)').first())
      expect(first.y, name).toBeLessThan(500)
      expect(await missed(), name).toEqual([])
      await page.locator('.filter-open').click()
      await page.locator('.filter-sheet').waitFor()
      expect(await missed(), name + ' filters').toEqual([])
      await page.goBack()
      await expect(page.getByRole('dialog')).toHaveCount(0)
    }
  })
})

test('the wishes set in the system are followed', async ({ page }) => {
  const header = page.locator('header')
  const styles = () =>
    header.evaluate((e) => {
      const canvas = document.createElement('canvas').getContext('2d')!
      const rgba = (color: string) => {
        canvas.clearRect(0, 0, 1, 1)
        canvas.fillStyle = color
        canvas.fillRect(0, 0, 1, 1)
        return [...canvas.getImageData(0, 0, 1, 1).data]
      }
      const light = (color: string) => {
        const [r, g, b] = rgba(color)
          .slice(0, 3)
          .map((c) => (c / 255 <= 0.04045 ? c / 3294.6 : ((c / 255 + 0.055) / 1.055) ** 2.4)) as [
          number,
          number,
          number,
        ]
        return 0.2126 * r + 0.7152 * g + 0.0722 * b
      }
      const [text, back] = ['.headings', '.panel'].map((s) => getComputedStyle(document.querySelector(s)!))
      const [a, b] = [light(text!.color), light(back!.backgroundColor)]
      const { backgroundColor, backdropFilter } = getComputedStyle(e)
      return {
        solid: rgba(backgroundColor)[3] === 255,
        blurred: backdropFilter !== 'none',
        contrast: (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05),
      }
    })
  const system = await page.context().newCDPSession(page)
  const wish = (name: string, value: string) =>
    system.send('Emulation.setEmulatedMedia', { features: [{ name, value }] })
  expect(await styles()).toMatchObject({ solid: false, blurred: true })
  await wish('prefers-reduced-transparency', 'reduce')
  await expect.poll(styles).toMatchObject({ solid: true, blurred: false })
  for (const scheme of ['light', 'dark']) {
    await system.send('Emulation.setEmulatedMedia', {
      features: [
        { name: 'prefers-contrast', value: 'more' },
        { name: 'prefers-color-scheme', value: scheme },
      ],
    })
    // The level that WCAG calls enhanced.
    await expect.poll(async () => (await styles()).contrast, scheme).toBeGreaterThan(7)
  }
})

for (const name of ['games', 'library', 'dies'] as const)
  test('a filter leads from one list to the next, ' + name, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await openPage(page, name)
    await page.evaluate(() => {
      for (const animation of document.getAnimations()) animation.finish()
      scrollTo(0, 150)
      // Holds every new animation at its first frame.
      const animate = Element.prototype.animate
      Element.prototype.animate = function (...args) {
        const animation = animate.apply(this, args)
        animation.pause()
        return animation
      }
    })
    // Where each row in view is seen, by name.
    const seen = (rows: string) =>
      page.evaluate((rows) => {
        const boxes = [...document.querySelectorAll(rows)].map((row) => {
          const { top, width } = row.getBoundingClientRect()
          return [row.querySelector('.name')!.textContent!, Math.round(top), Math.round(width)] as const
        })
        return boxes.filter(([, top]) => top > 0 && top < innerHeight)
      }, rows)
    const row = ':is(.ranking-row, article tbody tr:not(.rest))'
    const before = await seen(row)
    const amd = page.locator('aside .option', { hasText: 'AMD' }).first()
    await amd.click()
    await expect(page.locator('.gone').first()).toBeAttached()
    expect(await page.evaluate(() => scrollY)).toBe(150)
    // A row that goes does not play its entrance again.
    const replayed = await page.evaluate(
      () => [...document.querySelectorAll('.gone *')].filter((e) => e.getAnimations().length).length,
    )
    expect(replayed).toBe(0)
    // At first every row, also one that goes, is where it was.
    const places = new Map(before.map(([name, ...box]) => [name, box]))
    for (const [name, top, width] of await seen('.gone')) {
      // Half a pixel may be rounded either way.
      expect(Math.abs(top - places.get(name)![0]), name).toBeLessThanOrEqual(1)
      expect(width, name).toBe(places.get(name)![1])
    }
    for (const [name, top, width] of await seen(row + ':not(.gone)')) {
      if (!places.has(name)) continue
      expect(Math.abs(top - places.get(name)![0]), name).toBeLessThanOrEqual(1)
      expect(width, name).toBe(places.get(name)![1])
    }
    await page.evaluate(() => document.getAnimations().forEach((animation) => animation.finish()))
    await expect(page.locator('.gone')).toHaveCount(0)
  })

for (const name of ['compute', 'games', 'library', 'dies'] as const)
  test('a filter that changes again at once leaves no row behind, ' + name, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await openPage(page, name)
    // Held still, the rows of the first change are sure to fade yet when the second one comes.
    await page.evaluate(() => {
      const { animate } = Element.prototype
      Element.prototype.animate = function (...args) {
        const animation = animate.apply(this, args)
        animation.pause()
        return animation
      }
    })
    // The name of the second row, so that some rows stay and others go.
    const second = page.locator('article :is(.ranking-row, tbody tr) .name b').nth(1)
    const field = page.locator('.search-field input')
    await field.fill(await second.innerText())
    await expect(page.locator('.gone').first()).toBeAttached()
    await field.fill('no such card')
    await expect(page.locator('.empty')).toBeVisible()
    await page.evaluate(() => document.getAnimations().forEach((animation) => animation.finish()))
    await expect(page.locator('article :is(.ranking-row, tbody tr)')).toHaveCount(0, { timeout: 2000 })
  })

test('hover styles are for a mouse, because an iPhone may take a tap for a hover', async ({ page }) => {
  const forFingers = await page.evaluate(() => {
    const found: string[] = []
    const visit = (rules: CSSRuleList, mouse: boolean) => {
      for (const rule of rules) {
        const selector = rule instanceof CSSStyleRule ? rule.selectorText.replace(/:not\([^()]*\)/g, '') : ''
        if (!mouse && selector.includes(':hover')) found.push(selector)
        if (rule instanceof CSSGroupingRule)
          visit(
            rule.cssRules,
            mouse || (rule instanceof CSSMediaRule && rule.conditionText.includes('hover: hover')),
          )
      }
    }
    for (const sheet of document.styleSheets) visit(sheet.cssRules, false)
    return found
  })
  expect(forFingers).toEqual([])
})

for (const width of [390, 1280])
  test('a new page pushes the last one out from the side of its tab, at ' + width, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.setViewportSize({ width, height: 844 })
    // Every page is loaded before it counts.
    await page.locator('.slides').click()
    for (const name of pageNames) await openPage(page, name)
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
  for (const name of pageNames) await openPage(page, name)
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

for (const width of [320, 360, 390, 768, 800, 1000, 1280])
  for (const lang of ['zh', 'en'] as const)
    test(`the header keeps its rows and its buttons apart, ${lang}, at ${width}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 })
      if (lang === 'en') await page.locator('.language').click()
      // A button below the mouse looks different.
      await page.mouse.move(0, 400)
      await page.evaluate(() => document.getAnimations().forEach((a) => a.finish()))
      const boxes = await page.evaluate(() =>
        [...document.querySelectorAll('.brand strong, .header-tools > button')]
          .map((e) => e.getBoundingClientRect())
          .map(({ left, right, top, height }) => ({ left, right, middle: top + height / 2 })),
      )
      for (const [i, box] of boxes.entries()) {
        expect(Math.abs(box.middle - boxes[0]!.middle)).toBeLessThan(6)
        expect(box.right).toBeLessThanOrEqual(width)
        if (i) expect(box.left).toBeGreaterThanOrEqual(boxes[i - 1]!.right - 1)
      }
      // None of them stands out from the others.
      const looks = await page.evaluate(() =>
        [...document.querySelectorAll('.header-tools > button')].map((e) => {
          const { backgroundColor, color, height } = getComputedStyle(e)
          return [backgroundColor, color, height].join()
        }),
      )
      expect(new Set(looks).size).toBe(1)
      // The words or the icon have as much room around them as in the other buttons of the page.
      if (width > 760) {
        const room = await page.evaluate(() =>
          [...document.querySelectorAll('.header-tools > button')].map((e) => {
            const content = document.createRange()
            content.setStart(e, 0)
            // The words themselves, without the room their box may keep.
            const words = document.createTreeWalker(e, NodeFilter.SHOW_TEXT).nextNode()
            if (words) content.setEnd(words, words.textContent!.length)
            else content.setEnd(e, e.childNodes.length)
            const [outer, inner] = [e.getBoundingClientRect(), content.getBoundingClientRect()]
            return [inner.left - outer.left, outer.right - inner.right]
          }),
        )
        const sizes = await page.evaluate(() =>
          ['.language', '.slides', '.theme'].map((s) => document.querySelector(s)!.clientWidth),
        )
        expect(new Set(sizes).size).toBe(1)
        for (const [left, right] of room) {
          expect(left).toBeGreaterThanOrEqual(10)
          expect(Math.abs(left! - right!)).toBeLessThan(1.5)
        }
      }
      // As high as they are, too.
      expect(Number.parseFloat(looks[0]!.split(',').at(-1)!)).toBeGreaterThanOrEqual(34)
      const nav = await page.locator('header nav').boundingBox()
      if (width > 760) expect(nav!.x + nav!.width).toBeLessThanOrEqual(boxes[1]!.left + 1)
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
      await page.waitForTimeout(16)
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
    await page.waitForTimeout(300)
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
    for (const name of pageNames) await openPage(page, name)
    await page.evaluate(async (i) => {
      document.querySelectorAll<HTMLElement>('nav button')[i]!.click()
      while (document.querySelector('main')!.getBoundingClientRect().left < -200)
        await new Promise(requestAnimationFrame)
    }, pages.dies)
    const lift = await finger(page, [[195, 500]], true)
    const caught = await placeOf(page)
    await page.waitForTimeout(120)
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
  for (const name of pageNames) await openPage(page, name)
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

for (const width of [390, 1280])
  test('a new page is there at once, with no entrance of its own, at ' + width, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.setViewportSize({ width, height: 844 })
    // Every page is loaded before it counts.
    for (const name of pageNames) await openPage(page, name)
    for (const name of ['compute', 'games', 'library', 'dies', 'library', 'compute', 'compare'] as const) {
      await page.evaluate(() => scrollTo(0, 600))
      const seen = await page.evaluate(async (index) => {
        document.querySelectorAll<HTMLElement>('nav button')[index]!.click()
        await Promise.resolve()
        const rows = document.querySelectorAll('main :is(.item, tbody tr)').length
        // The browser skips what is not on the screen yet, so entrances may start some frames later.
        for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame)
        return {
          rows,
          top: scrollY,
          moving: document
            .getAnimations()
            .filter((a) => !(a instanceof CSSTransition))
            .map((a) => (a.effect as KeyframeEffect).target!)
            // The fans of a picture may spin, and rows that follow below the screen may still grow.
            .filter(
              (e) => e.closest('main') && !e.matches('.fan') && e.getBoundingClientRect().top < innerHeight,
            )
            .map((e) => e.outerHTML.slice(0, 80)),
        }
      }, pages[name])
      expect(seen, name).toMatchObject({ top: 0, moving: [] })
      // More rows than the screen holds would only delay the answer to the click.
      expect(seen.rows, name).toBeLessThan(30)
    }
  })

for (const name of pageNames)
  test('nothing plays its entrance when the page is loaded, ' + name, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    for (const i of [0, 1]) {
      await page.locator('.ranking-row .name').nth(i).click()
      await page.locator('.card-actions button').last().click()
      await expect(page.getByRole('dialog')).toHaveCount(0)
    }
    await openPage(page, name)
    await page.addInitScript(() => {
      const seen = new Set<string>()
      Object.assign(globalThis, { seen })
      const look = () => {
        for (const animation of document.getAnimations()) {
          const { target } = animation.effect as KeyframeEffect
          // The fans of a picture may spin.
          if (!(animation instanceof CSSAnimation) || animation.playState !== 'running') continue
          if (target!.matches('.fan') || target!.getBoundingClientRect().top > innerHeight) continue
          seen.add(animation.animationName + ' ' + target!.outerHTML.slice(0, 80))
        }
        requestAnimationFrame(look)
      }
      look()
    })
    await page.reload()
    await page.locator('.toolbar').waitFor()
    await page.waitForTimeout(400)
    const seen = () => page.evaluate(() => [...(Reflect.get(globalThis, 'seen') as Set<string>)])
    expect(await seen()).toEqual([])
    if (name === 'compare') return
    // A click still turns the arrow.
    await page.locator('.sort').click()
    await expect.poll(async () => (await seen()).join()).toContain('turn')
  })

test('a dialog opens in the middle, whatever is clicked', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.evaluate(() => {
    const starts: string[] = []
    Object.assign(globalThis, { starts })
    const { animate } = Element.prototype
    Element.prototype.animate = function (...args) {
      const start = (args[0] as Keyframe[])[0]!.transform
      // Another animation only fades it. The first time a notice may come before it.
      if (start && this.matches('[data-slot=dialog-content]:not(.loading)')) starts.push(String(start))
      return animate.apply(this, args)
    }
  })
  const row = (i: number, part: string) => page.locator('.ranking-row').nth(i).locator(part)
  for (const target of [row(0, '.name'), row(0, '.chart'), row(4, '.rank'), page.locator('header .info')]) {
    await target.click()
    await page.getByRole('dialog').waitFor()
    await page.waitForTimeout(500)
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await page.waitForTimeout(400)
  }
  const starts = await page.evaluate(() => Reflect.get(globalThis, 'starts') as string[])
  expect(starts.length).toBeGreaterThanOrEqual(3)
  for (const start of starts) expect(start).toMatch(/^scale\([\d.]+\)$/)
  expect(new Set(starts).size).toBe(1)
})

test('the list of cards grows only once its dialog has arrived', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await openPage(page, 'dies')
  const seen = await page.evaluate(async () => {
    document.querySelector<HTMLElement>('.share')!.click()
    while (!document.querySelector('.pick-gpus')) await new Promise(requestAnimationFrame)
    document.querySelector<HTMLElement>('.pick-gpus')!.click()
    const rows = () => document.querySelectorAll('.picker-list .option').length
    while (!rows()) await new Promise(requestAnimationFrame)
    const first = rows()
    let most = first
    const moves = () => document.querySelector('[data-slot=dialog-content]')!.getAnimations().length
    do {
      most = Math.max(most, rows())
      await new Promise(requestAnimationFrame)
    } while (moves())
    return { first, most }
  })
  expect(seen.first).toBeGreaterThan(8)
  expect(seen.most).toBe(seen.first)
  await expect.poll(() => page.locator('.picker-list .option').count()).toBeGreaterThan(seen.first)
})

test('the bars of a dialog are slim, and leave as much room on both sides', async ({
  playwright,
  baseURL,
}) => {
  // The browser of the tests hides them otherwise.
  const browser = await playwright.chromium.launch({ ignoreDefaultArgs: ['--hide-scrollbars'] })
  const page = await browser.newPage({ viewport: { width: 1280, height: 844 }, reducedMotion: 'reduce' })
  await page.goto(baseURL!)
  await share(page)
  await page.locator('.share-pane img').waitFor()
  const seen = await page.evaluate(() => {
    const pane = document.querySelector<HTMLElement>('.share-pane')!
    const [outer, inner] = [pane, pane.querySelector('img')!].map((e) => e.getBoundingClientRect())
    return {
      bar: pane.offsetWidth - pane.clientWidth,
      uneven: inner!.left - outer!.left - (outer!.right - inner!.right),
    }
  })
  expect(seen).toEqual({ bar: 10, uneven: 0 })
  await browser.close()
})

test('a tap opens a page even when the browser sends no click', async ({ page }) => {
  const tab = page.locator('nav button').nth(pages.dies)
  await tab.dispatchEvent('pointerup', { pointerType: 'touch', bubbles: true })
  await expect(tab).toHaveAttribute('aria-current', 'page')
})

for (const [name, file] of [
  ['games', 'GameLadder'],
  ['dies', 'ChipAtlas'],
] as const)
  test('a page opens at once while its code still loads, ' + name, async ({ page }) => {
    let arrive = () => {}
    const held = new Promise<void>((done) => (arrive = done))
    await page.route(`**/${file}-*.js`, async (route) => {
      await held
      await route.continue()
    })
    await page.reload()
    const tab = page.locator('nav button').nth(pages[name])
    await tab.click()
    await expect(tab).toHaveAttribute('aria-current', 'page', { timeout: 1000 })
    await expect(page.locator('.page-loading')).toBeVisible()
    arrive()
    await expect(page.locator('article .name').first()).toBeVisible()
    await expect(page.locator('.page-loading')).toHaveCount(0)
  })

test('a page that cannot be loaded says so, and loads again', async ({ page }) => {
  // The one automatic reload is used up.
  await page.evaluate(() => sessionStorage.setItem('reloaded', String(Date.now())))
  await page.route('**/ChipAtlas-*.js', (route) => route.abort())
  await page.reload()
  await page.locator('nav button').nth(pages.dies).click()
  const again = page.getByRole('button', { name: '重新加载' })
  await expect(again).toBeVisible()
  await page.unroute('**/ChipAtlas-*.js')
  await again.click()
  await expect(page.locator('article .name').first()).toBeVisible()
})

for (const width of [320, 390, 780, 1000, 1280])
  test('no text of a card in the ladders is cut, at ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    for (const lang of ['zh-CN', 'en'] as const) {
      if (lang === 'en') await switchLanguage(page, 'en')
      for (const name of ['compute', 'games'] as const) {
        await openPage(page, name)
        // Rows off screen skip layout, and then nothing in them looks cut.
        await page.addStyleTag({ content: '.row.ranking-row { content-visibility: visible }' })
        const cut = await page.evaluate(() =>
          [...document.querySelectorAll<HTMLElement>('.ranking-row .name')]
            .filter(
              (e) =>
                e.getBoundingClientRect().top <
                  e.closest('.row')!.getBoundingClientRect().top + (innerWidth < 760 ? 5 : 1) ||
                [...e.querySelectorAll('b, small')].some(
                  (text) =>
                    text.scrollWidth > text.clientWidth + 1 || text.scrollHeight > text.clientHeight + 2,
                ),
            )
            .map((e) => e.textContent),
        )
        expect(cut, name + ' ' + lang).toEqual([])
        const bar = await page.locator('.ranking-row .chart i').first().boundingBox()
        expect(bar!.width, 'longest bar, ' + name + ' ' + lang).toBeGreaterThan(60)
      }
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

test('the tick sits in the middle of its box', async ({ page }) => {
  const box = page.locator('aside [role=checkbox][data-state=checked]').first()
  const [outer, tick] = [await boxOf(box), await boxOf(box.locator('svg'))]
  expect(tick.width).toBeLessThan(outer.width)
  expect(Math.abs(tick.x + tick.width / 2 - outer.x - outer.width / 2)).toBeLessThan(0.6)
  expect(Math.abs(tick.y + tick.height / 2 - outer.y - outer.height / 2)).toBeLessThan(0.6)
})

test('the shade fades out together with its dialog', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.locator('header .info').click()
  await page.waitForTimeout(600)
  await page.evaluate(() => {
    const { animate } = Element.prototype
    Element.prototype.animate = function (...args) {
      const animation = animate.apply(this, args)
      animation.pause()
      return animation
    }
  })
  await page.keyboard.press('Escape')
  await expect(page.locator('.dialog.leaving')).toBeAttached()
  await expect(page.locator('.dialog-shade.leaving')).toHaveCSS('opacity', '1')
})

test('the data notes do not wait for the sources of every card', async ({ page }) => {
  await page.route('**/GpuDialog-*.js', () => {})
  await page.reload()
  await page.locator('header .info').click()
  await expect(page.locator('.dialog .note').first()).toBeVisible()
})

test('every page has data notes of its own, short enough to read', async ({ page }) => {
  const own = {
    compute: '理论峰值',
    games: '3DMark 跑分',
    library: '改装版和解锁版',
    dies: '完整核心',
    compare: '设为基准',
  }
  for (const name of pageNames) {
    await openPage(page, name)
    const tab = await page.locator('nav button').nth(pages[name]).innerText()
    await page.locator('header .info').click()
    const dialog = page.getByRole('dialog')
    await expect(dialog.getByRole('heading').first()).toHaveText(tab + ' · 数据说明')
    for (const [other, text] of Object.entries(own))
      await expect(dialog.locator('.note', { hasText: text })).toHaveCount(other === name ? 1 : 0)
    const notes = await dialog.locator('.note p').allInnerTexts()
    expect(notes.length, name).toBeGreaterThan(1)
    expect(notes.length, name).toBeLessThan(5)
    for (const note of notes) expect(note.length, note).toBeLessThan(80)
    await page.keyboard.press('Escape')
    await expect(dialog).toHaveCount(0)
  }
})

test('the page behind a dialog is not drawn again', async ({ page }) => {
  await openPage(page, 'library')
  // The rows come in steps.
  await page.waitForTimeout(500)
  await page.evaluate(() => {
    document.title = ''
    // React writes to every field it draws, even when nothing changed. The title keeps the list for the test.
    new MutationObserver((records) => {
      for (const { target, attributeName } of records)
        document.title += target.nodeName + ' ' + attributeName + '; '
    }).observe(document.querySelector('main')!, { subtree: true, childList: true, attributes: true })
  })
  await page.locator('header .info').click()
  await expect(page.locator('.dialog .note').first()).toBeVisible()
  expect(await page.title()).toBe('')
})

test('a long list draws only the rows near the screen, and the others in time', async ({ page }) => {
  await openPage(page, 'library')
  const rows = page.locator('tbody tr:not(.rest)')
  const total = Number(await page.locator('article [data-slot="badge"]').first().innerText())
  expect(total).toBeGreaterThan(1000)
  await page.waitForTimeout(1000)
  expect(await rows.count()).toBeLessThan(130)
  // The scroll bar has its final length from the start.
  const height = () => page.evaluate(() => document.documentElement.scrollHeight)
  const early = await height()
  await expect(async () => {
    await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight))
    await expect(rows).toHaveCount(total, { timeout: 200 })
  }).toPass()
  expect(Math.abs((await height()) / early - 1)).toBeLessThan(0.05)
  // Another order holds the place, and never shows a gap.
  const place = await page.evaluate(() => {
    scrollTo(0, 6000)
    return scrollY
  })
  await page.locator('.tool.sort').evaluate((button: HTMLElement) => button.click())
  const gap = await page.evaluate(
    () => document.querySelector('.rest')!.getBoundingClientRect().top - innerHeight,
  )
  expect(gap).toBeGreaterThanOrEqual(0)
  expect(await page.evaluate(() => scrollY)).toBe(place)
})

test('the page behind a dialog is not styled again', async ({ page, browser }) => {
  type Event = { name: string; args: { elementCount?: number } }
  await openPage(page, 'library')
  await page.locator('tbody tr').nth(20).waitFor()
  await page.waitForTimeout(500)
  await browser.startTracing(page, { categories: ['devtools.timeline'] })
  await page.locator('header .info').click()
  await expect(page.locator('.dialog .note').first()).toBeVisible()
  const trace = JSON.parse((await browser.stopTracing()).toString()) as { traceEvents: Event[] }
  const styled = trace.traceEvents
    .filter((e) => e.name === 'UpdateLayoutTree')
    .map((e) => e.args.elementCount ?? 0)
  expect(styled.length).toBeGreaterThan(0)
  expect(Math.max(...styled)).toBeLessThan(500)
})

for (const width of [390, 1280, 1600])
  test('a button leads back to the top, at ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    const button = page.getByRole('button', { name: '回到顶部' })
    for (const name of ['compute', 'games', 'library', 'dies'] as const) {
      await openPage(page, name)
      await expect(button).toHaveCount(0)
      const end = page.locator('main article').last()
      // The end of the list stays clear of the button.
      const clear = async () => {
        await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight))
        const [list, top] = [await boxOf(end), await boxOf(button)]
        return list.y + list.height <= top.y
      }
      await expect.poll(clear, name).toBe(true)
      await button.click()
      await expect.poll(() => page.evaluate(() => scrollY)).toBe(0)
      await expect(button).toHaveCount(0)
    }
  })

test('the back button closes what is on top, then returns to the last page', async ({ page }) => {
  const dialog = page.getByRole('dialog')
  const name = page.locator('.ranking-row .name').first()
  await name.click()
  await expect(page).toHaveURL(/#compute\/.+/)
  const card = page.url()
  await page.goBack()
  await expect(dialog).toHaveCount(0)
  await expect(page).not.toHaveURL(card)
  await page.goForward()
  await expect(dialog).toBeVisible()
  await expect(page).toHaveURL(card)
  // A reload keeps the card and adds no step.
  await page.reload()
  await expect(dialog).toBeVisible()
  await page.goBack()
  await expect(dialog).toHaveCount(0)
  await page.goForward()
  await expect(dialog).toBeVisible()
  // Closed by hand, a dialog leaves no step behind.
  await page.keyboard.press('Escape')
  await expect(page).not.toHaveURL(card)
  await openPage(page, 'games')
  await openPage(page, 'dies')
  await expect(page).toHaveURL(/#dies$/)
  await share(page)
  await page.locator('.pick-gpus').click()
  await expect(page.locator('.picker-list')).toBeVisible()
  await page.goBack()
  await expect(page.locator('.picker-list')).toHaveCount(0)
  await expect(dialog).toBeVisible()
  await page.goBack()
  await expect(dialog).toHaveCount(0)
  await page.goBack()
  await expect(page).toHaveURL(/#games$/)
  await expect(page.locator('.metrics.tests')).toBeVisible()
  await page.locator('.tool.expand').click()
  await expect(page.locator('.fs')).toBeVisible()
  await page.goBack()
  await expect(page.locator('.fs')).toHaveCount(0)
  // A reload under the filters or another cover returns to the page below.
  await share(page)
  await expect(dialog).toBeVisible()
  await page.reload()
  await expect(page.locator('.metrics.tests')).toBeVisible()
  await expect.poll(() => page.evaluate(() => (history.state as { depth: number }).depth)).toBe(0)
  await page.goBack()
  await expect(name).toBeVisible()
  await expect(page.locator('nav [aria-current]')).toHaveText('算力天梯')
  // The address of a card opens it, above its page.
  const other = await page.context().newPage()
  await other.goto(card)
  await expect(other.getByRole('dialog')).toBeVisible()
  await other.goBack()
  await expect(other.getByRole('dialog')).toHaveCount(0)
  await expect(other.locator('.ranking-row').first()).toBeVisible()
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
  const [first, second] = [sheet.locator('.facet .option').first(), sheet.locator('.facet .option').nth(1)]
  const [left, right] = [await boxOf(first), await boxOf(second)]
  expect(left.y).toBe(right.y)
  expect(Math.abs(left.width - right.width)).toBeLessThan(1)
  expect(Math.abs(left.x - title.x)).toBeLessThan(2)
  await expect(first).toHaveClass(/active/)
  await second.click()
  await expect(second).toHaveClass(/active/)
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

for (const width of [320, 390, 800, 1300])
  test('the text size of the browser is followed, at ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    const system = await page.context().newCDPSession(page)
    const size = () =>
      page
        .locator('.ranking-row .name b')
        .first()
        .evaluate((e) => parseFloat(getComputedStyle(e).fontSize))
    const before = await size()
    await system.send('Page.setFontSizes', { fontSizes: { standard: 20 } })
    await page.reload()
    await page.locator('.toolbar').waitFor()
    await expect.poll(size).toBeCloseTo(before * 1.25, 1)
    for (const name of pageNames) {
      await openPage(page, name)
      const clipped = await page.evaluate(() => [
        document.documentElement.scrollWidth - innerWidth,
        ...[...document.querySelectorAll('.choices button, .tool, nav button')]
          .filter((e) => e.scrollWidth > e.clientWidth + 1)
          .map((e) => e.textContent),
      ])
      expect(clipped, name).toEqual([expect.any(Number)])
      expect(clipped[0], name).toBeLessThanOrEqual(0)
    }
  })

test('a closed dialog leaves nothing behind', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.locator('.ranking-row .name').nth(2).click()
  await page.locator('.source-audit').first().waitFor()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.locator('.leaving')).toHaveCount(0)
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

test.describe('in a dark system', () => {
  test.use({ colorScheme: 'dark' })
  test('a new theme puts a new element at the top, for the status bar of Safari', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    const [before, during] = await page.evaluate(() => {
      const top = () => {
        const e = document.elementFromPoint(innerWidth / 2, 4)!.closest('.status-tint, header')!
        return { name: e.className, colour: getComputedStyle(e).backgroundColor }
      }
      const before = top()
      document.querySelector<HTMLElement>('.theme')!.click()
      return [before, top()]
    })
    expect(during!.name).toBe('status-tint')
    expect(during!.colour).not.toBe(before!.colour)
    await expect(page.locator('.status-tint')).toHaveCount(0)
    expect(await page.locator('header').evaluate((e) => getComputedStyle(e).backgroundColor)).toBe(
      during!.colour,
    )
  })
  test('the theme follows the system until it is picked', async ({ page }) => {
    const root = page.locator('html')
    await expect(root).toContainClass('dark')
    await page.emulateMedia({ colorScheme: 'light' })
    await expect(root).not.toContainClass('dark')
    await page.locator('.theme').click()
    await page.reload()
    await expect(root).toContainClass('dark')
    // The next choice is light, and the one after follows the system again.
    await page.locator('.theme').click()
    await expect(root).not.toContainClass('dark')
    await page.emulateMedia({ colorScheme: 'dark' })
    await expect(root).not.toContainClass('dark')
    await page.emulateMedia({ colorScheme: 'light' })
    await page.locator('.theme').click()
    await expect(page.locator('.theme')).toHaveAccessibleName('主题：跟随系统')
    await page.emulateMedia({ colorScheme: 'dark' })
    await expect(root).toContainClass('dark')
  })
})

for (const lang of ['zh-CN', 'en'] as const)
  test('explanations show as text, ' + lang, async ({ page }) => {
    const dialog = page.locator('.dialog')
    async function explained() {
      const text = await dialog.innerText()
      expect(text.length).toBeGreaterThan(100)
      expect(text).not.toMatch(/\{[a-z]+\./)
      if (lang === 'en') expect(text).not.toMatch(/[，。]/)
      await page.keyboard.press('Escape')
    }
    if (lang === 'en') await switchLanguage(page, lang)
    await page.locator('.ranking-row .name').first().click()
    await page.locator('.source-audit').first().waitFor()
    await dialog.locator('details').evaluateAll((all) => all.forEach((d) => d.setAttribute('open', '')))
    await explained()
    await openPage(page, 'dies')
    await page.locator('main .name').first().click()
    await dialog.locator('.legend').first().waitFor()
    await explained()
  })

test('the share image can be cut, paged and saved', async ({ page }) => {
  for (const name of ['compute', 'games', 'library', 'dies'] as const) {
    await openPage(page, name)
    await share(page)
    await expect(page.locator('.share-panel img')).toBeVisible()
    await page.keyboard.press('Escape')
  }
  await openPage(page, 'compute')
  await share(page)
  const pane = page.locator('.share-pane')
  await page.locator('.share-sizes button', { hasText: '20' }).click()
  await page.getByRole('button', { name: '下一页' }).click()
  await expect(page.locator('.share-pages')).toContainText('21–40')
  await expect(pane).toHaveAttribute('aria-busy', 'false')
  const [shown, room] = [await boxOf(pane.locator('img')), await boxOf(pane)]
  expect(shown.width, 'the preview fills the width').toBeGreaterThan(room.width * 0.85)
  await pane.hover()
  await page.mouse.wheel(0, 9999)
  await expect
    .poll(() => pane.evaluate((e) => e.scrollTop > 100 && e.scrollTop + e.clientHeight >= e.scrollHeight - 1))
    .toBe(true)
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: '保存图片' }).click()
  expect((await download).suggestedFilename()).toBe('GPU-Atlas-21-40.png')
  // Every card fits in one image that phones can still draw.
  for (const name of ['compute', 'library'] as const) {
    await page.keyboard.press('Escape')
    await openPage(page, name)
    const count = await page.locator('.toolbar h2 > :last-child').innerText()
    await share(page)
    await page.locator('.share-sizes button').last().click()
    await expect(page.locator('.share-pages')).toHaveCount(0)
    await expect(pane).toHaveAttribute('aria-busy', 'false', { timeout: 20_000 })
    const [width, height] = await pane
      .locator('img')
      .evaluate((img: HTMLImageElement) => [img.naturalWidth, img.naturalHeight] as const)
    expect(width * height).toBeLessThan(2 ** 24)
    expect(height).toBeLessThan(2 ** 14)
    expect(height, 'a list reads from top to bottom').toBeGreaterThan(width * 4)
    const all = page.waitForEvent('download')
    await page.getByRole('button', { name: '保存图片' }).click()
    expect((await all).suggestedFilename()).toBe(`GPU-Atlas-1-${count}.png`)
  }
})

test('the share image says no more than the list, and its bars reach the edge', async ({ page }) => {
  // Without another thread the page draws it, where the test can watch.
  await page.addInitScript(() => Reflect.deleteProperty(globalThis, 'Worker'))
  await page.reload()
  // Everything drawn into the image, with its distance from the right side.
  const drawn: { text: string; end: number }[] = []
  page.on('console', (message) => {
    const [, end, text] = /^drawn (\S+) (.*)/.exec(message.text()) ?? []
    if (text) drawn.push({ text, end: Number(end) })
  })
  await page.evaluate(() => {
    const { fillText } = CanvasRenderingContext2D.prototype
    CanvasRenderingContext2D.prototype.fillText = function (text, x, y) {
      const beyond = this.textAlign === 'right' ? 0 : this.measureText(text).width
      console.log('drawn', this.canvas.width - x - beyond, text)
      fillText.call(this, text, x, y)
    }
  })
  for (const unit of ['GFLOPS', 'PFLOPS']) {
    await page.locator('.units button', { hasText: unit }).click()
    const value = await page.locator('.ranking-row .chart strong').first().innerText()
    drawn.length = 0
    await share(page)
    await expect(page.locator('.share-panel img')).toBeVisible()
    await expect.poll(() => drawn.some(({ text }) => text === 'GPU Atlas')).toBe(true)
    // Which part of the ranking it is can be read from the ranks.
    expect(drawn.filter(({ text }) => /\d–\d/.test(text))).toEqual([])
    expect(drawn.filter(({ text }) => text.endsWith('…'))).toEqual([])
    // The margin of the image.
    expect(Math.abs(drawn.find(({ text }) => text === value)!.end - 56), unit).toBeLessThan(4)
    await page.keyboard.press('Escape')
  }
  await openPage(page, 'games')
  drawn.length = 0
  await share(page)
  await page.locator('.share-sizes button', { hasText: '50' }).click()
  await expect.poll(() => drawn.filter(({ text }) => text === 'GPU Atlas').length).toBe(2)
  expect(drawn.filter(({ text }) => text.endsWith('…'))).toEqual([])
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

test('the page never draws the share image itself, so the first click does not wait for it', async ({
  page,
}) => {
  await page.evaluate(() => {
    const { getContext } = HTMLCanvasElement.prototype
    HTMLCanvasElement.prototype.getContext = function (...args: [never]) {
      document.title = 'drawn here'
      return getContext.apply(this, args) as never
    }
  })
  await share(page)
  const image = page.locator('.share-pane img')
  await expect(image).toBeVisible()
  expect(await image.evaluate((e: HTMLImageElement) => e.naturalWidth)).toBe(1200)
  await expect(page).not.toHaveTitle('drawn here')
})

test('copying comes first when sharing, and no button appears later', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.canShare = () => true
    // The image is never finished, so the buttons are those of the first moment.
    Worker.prototype.postMessage = () => {}
  })
  await page.reload()
  await share(page)
  const buttons = page.locator('.share-buttons button')
  await expect(buttons).toHaveText(['复制图片', '分享', '保存图片'])
  await expect(buttons.first()).toHaveClass(/primary/)
})

test('a copied image does not mark the next one as copied', async ({ page }) => {
  await page.evaluate(() => {
    navigator.clipboard.write = () =>
      new Promise((done) =>
        setTimeout(() => {
          document.documentElement.dataset.copied = ''
          done()
        }, 400),
      )
  })
  await share(page)
  const copy = page.locator('.share-buttons button', { hasText: /复制/ })
  await expect(copy).toBeEnabled()
  await copy.click()
  await page.getByRole('button', { name: '下一页' }).click()
  await expect(page.locator('html[data-copied]')).toHaveCount(1)
  await expect(copy).toBeEnabled()
  await expect(copy).toHaveText('复制图片')
  await copy.click()
  await expect(copy).toHaveText('已复制')
})

test('passing over a hint leaves no listener behind', async ({ page }) => {
  await page.evaluate(() => {
    const count = (by: number) => {
      const { dataset } = document.documentElement
      dataset.listeners = String(Number(dataset.listeners ?? 0) + by)
    }
    const { addEventListener: add, removeEventListener: remove } = HTMLElement.prototype
    HTMLElement.prototype.addEventListener = function (
      this: HTMLElement,
      type: string,
      run: never,
      options?: AddEventListenerOptions,
    ) {
      if (type === 'pointermove') {
        count(1)
        options?.signal?.addEventListener('abort', () => count(-1))
      }
      add.call(this, type, run, options)
    } as never
    HTMLElement.prototype.removeEventListener = function (this: HTMLElement, type: string, run: never) {
      if (type === 'pointermove') count(-1)
      remove.call(this, type, run)
    } as never
  })
  for (let i = 0; i < 4; i++) {
    await page.locator('.theme').hover()
    await page.mouse.move(5, 400)
  }
  await expect(page.locator('html')).toHaveAttribute('data-listeners', '0')
})
