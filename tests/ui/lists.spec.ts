import { groupBy } from '../../src/lib/groupBy'
import { expect, openPage, test, still } from './site'
import { everyType, cards, switchLanguage, onCard, boxOf, figure, unfoldChina } from './steps'

test.use({ comparing: true })

test('the library opens on all cards', async ({ page }) => {
  await openPage(page, 'library')
  await expect(page.locator('aside').getByRole('checkbox', { checked: true })).toHaveCount(0)
})

test('the ladder lists only vendors with figures for the metric', async ({ page }) => {
  const vendor = (name: string) => page.locator('.facet').first().locator('.option', { hasText: name })
  const metric = (name: string) => page.locator('.metrics button', { hasText: name }).click()
  await expect(vendor('AMD')).toBeVisible()
  await expect(vendor('Cambricon')).toHaveCount(0)
  await expect(vendor('PlayStation')).toHaveCount(0)
  await everyType(page)
  await metric('BF16')
  await vendor('全选').click()
  await unfoldChina(page)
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
  await unfoldChina(page)
  await expect(vendor('Hygon')).toBeVisible()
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
  // Only the page rounds, to three digits for figures this small.
  const shown = (n: number) => String(Number(n.toPrecision(3)))
  const teraflops = Number((await value.innerText()).replace(',', ''))
  await pick('GFLOPS')
  await expect(value).toHaveText((teraflops * 1000).toLocaleString('en-US'))
  await pick('PFLOPS')
  await expect(value).toHaveText(shown(teraflops / 1000))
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
  await expect(value).toHaveText(shown(gigabytes / 1000))
  await expect(page.locator('.headings')).toContainText('TB/s')
  // Memory has no unit to choose.
  await page.locator('.metrics button').last().click()
  await expect(page.locator('.units')).toHaveCount(0)
})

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

test('the heading tells when PyTorch uses the metric, and what it counts', async ({ page }) => {
  const tip = page.locator('.metric-tip')
  const explains = async (metric: string, ...words: string[]) => {
    await page.locator('.metrics button', { hasText: metric }).first().click()
    await page.locator('.headings button, .specs th button').click()
    for (const word of words) await expect(tip).toContainText(word)
    await expect(tip.locator('code')).toHaveCount(0)
    await expect(tip).not.toContainText('未公布')
    await page.keyboard.press('Escape')
    await expect(tip).toHaveCount(0)
  }
  await explains('TF32', '卷积默认就用 TF32', '稠密 TF32 · FP32 累加')
  await explains('BF16', 'PyTorch 混合精度选 BF16 后', '稠密 BF16 · FP32 累加')
  await explains('FP32', 'PyTorch 默认的数据类型', 'FP32 向量运算')
  await explains('FP16', '不指定类型时用的就是它')
  // What some vendors leave open says nothing about the metric.
  await openPage(page, 'library')
  await explains('BF16', '稠密 BF16 · FP32 累加')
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
    // The name of the last one says it all.
    await page.locator('.metrics button').last().click()
    await expect(page.locator('.headings')).toContainText('显存容量')
    await expect(explain).toHaveCount(0)
    await page.locator('.metrics button', { hasText: '带宽' }).click()
    await page.locator('header .info').click()
    // Short enough to read: no section is longer than a few lines.
    const notes = page.locator('.dialog .note p')
    await expect(notes.first()).toBeVisible()
    for (const note of await notes.allInnerTexts()) expect(note.length).toBeLessThan(80)
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await page.locator('.tool.expand').click()
    await page.locator('.fs-head h2 button').click()
    await expect(tip).toContainText('大模型逐字生成')
    // On top of the fullscreen ladder, not behind it.
    const covered = await tip.evaluate((e) => {
      const { left, top, width, height } = e.getBoundingClientRect()
      return !e.contains(document.elementFromPoint(left + width / 2, top + height / 2))
    })
    expect(covered).toBe(false)
  })

test('every row of tests is centred', async ({ page }) => {
  await openPage(page, 'games')
  for (const width of [320, 360, 390, 430, 502, 768, 1000, 1300]) {
    await page.setViewportSize({ width, height: 800 })
    const { left, right, boxes } = await page.locator('.metrics.tests').evaluate((bar) => {
      const sidesOf = (e: Element) => e.getBoundingClientRect().toJSON() as DOMRect
      return { ...sidesOf(bar), boxes: [...bar.children].map(sidesOf) }
    })
    const rows = [...groupBy(boxes, ({ top }) => top).values()]
    const off = rows.map((row) => Math.abs(row[0]!.left - left - (right - row.at(-1)!.right)))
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
                e.getBoundingClientRect().top < e.closest('.row')!.getBoundingClientRect().top + 1 ||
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

for (const width of [390, 1280])
  test(
    'the name and its details stand above a slim bar with its value right behind it, at ' + width,
    async ({ page }) => {
      await page.setViewportSize({ width, height: 900 })
      for (const name of ['compute', 'games'] as const) {
        await openPage(page, name)
        const row = page.locator('.ranking-row').first()
        const box = async (part: string) => (await row.locator(part).boundingBox())!
        const [title, detail, bar, value] = [
          await box('.name b'),
          await box('.name small'),
          await box('.chart i'),
          await box('.chart strong'),
        ]
        const middle = ({ y, height }: typeof title) => y + height / 2
        expect(detail.x).toBeGreaterThan(title.x + title.width)
        expect(Math.abs(middle(detail) - middle(title))).toBeLessThan(3)
        expect(Math.abs(middle(value) - middle(bar))).toBeLessThan(2)
        expect(value.y).toBeGreaterThan(title.y + title.height - 1)
        for (const other of await page
          .locator('.ranking-row .chart')
          .all()
          .then((all) => all.slice(0, 12))) {
          const end = (await other.locator('i').boundingBox())!
          const figure = (await other.locator('strong').boundingBox())!
          expect(Math.abs(figure.x - end.x - end.width - 10)).toBeLessThan(1)
        }
        expect(Math.abs(bar.x - title.x)).toBeLessThan(1)
        expect(bar.y).toBeGreaterThan(title.y + title.height - 1)
        // Close to its own bar, clearly apart from the next card.
        const next = (await page.locator('.ranking-row .name b').nth(1).boundingBox())!
        const within = bar.y - title.y - title.height
        expect(next.y - bar.y - bar.height).toBeGreaterThan(1.5 * within)
        expect((await row.boundingBox())!.height).toBeLessThanOrEqual(52)
      }
    },
  )

test('a long list draws only the rows near the screen, and the others in time', async ({ page }) => {
  await openPage(page, 'library')
  const rows = page.locator('tbody tr:not(.rest)')
  const total = Number(await page.locator('article [data-slot="badge"]').first().innerText())
  expect(total).toBeGreaterThan(1000)
  await still(page)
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

test('every bar is as long as its figure says', async ({ page }) => {
  const rows = (await page.locator('.ranking-row .chart').all()).slice(0, 8)
  const lengths = await Promise.all(
    rows.map(async (row) => [
      (await boxOf(row.locator('i'))).width,
      figure(await row.locator('strong').innerText()),
    ]),
  )
  const [longest, highest] = lengths[0]!
  for (const [length, value] of lengths) expect(length! / longest!).toBeCloseTo(value! / highest!, 2)
})
