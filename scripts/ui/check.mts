import { at } from '../../src/lib/at.ts'
import assert from 'node:assert/strict'
import type { Browser, BrowserContextOptions, Locator, Page } from 'playwright-core'
import { openPage, pages, withBrowser, type PageName } from './browser.mts'

const errors: string[] = []
async function open(browser: Browser, url: string, options?: BrowserContextOptions) {
  const page = await (await browser.newContext({ reducedMotion: 'reduce', ...options })).newPage()
  page.setDefaultTimeout(8000)
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(url)
  await page.locator('.toolbar').waitFor()
  return page
}
const cards = (page: Page) => page.locator('.ranking-row .name b').allTextContents()
const settle = (page: Page) => page.waitForTimeout(400)
const switchLanguage = async (page: Page, lang: string) => {
  await page.locator('.language').click()
  await page.waitForFunction((l) => document.documentElement.lang === l, lang)
  await settle(page)
}
async function choose(page: Page, queries: string[], action: string) {
  await page.locator('.tool.choose').click()
  for (const query of queries) {
    await page.locator('.share-panel input[type=search]').fill(query)
    await page.locator('.picker-list .option').first().click()
  }
  await page
    .locator('.picker-actions .' + action)
    .last()
    .click()
  await settle(page)
}

const controls = 'nav button, header .ml-auto > *, .hero, .tool, .metrics button, .item, aside .filter'
const positions = (page: Page) =>
  page.evaluate((selector) => {
    const visible = [...document.querySelectorAll(selector)].map(
      (e) => [e, e.getBoundingClientRect()] as const,
    )
    return visible
      .filter(([, r]) => r.width && r.top < innerHeight)
      .map(([e, r]) => [e.classList[0] ?? e.tagName, Math.round(r.x / 2), Math.round(r.y / 2)].join(' '))
  }, controls)

async function boxOf(target: Locator) {
  const box = await target.boundingBox()
  assert(box, 'nothing to measure')
  return box
}

const checks: Record<string, (browser: Browser, url: string) => Promise<void>> = {
  async 'the notice to AI crawlers is served but not shown'(browser, url) {
    const page = await open(browser, url)
    const notice = page.locator('#ai-notice')
    assert.match(await (await page.request.get(url)).text(), /爬取本网站维护的数据是不道德的/)
    assert.equal(await notice.count(), 1)
    assert.equal(await notice.isVisible(), false)
  },
  async 'switching the language moves no control'(browser, url) {
    const widths = [320, 360, 390, 430, 768, 800, 1000, 1300]
    await Promise.all(
      widths.map(async (width) => {
        const page = await open(browser, url, { viewport: { width, height: 800 } })
        for (const name of Object.keys(pages) as PageName[]) {
          await openPage(page, name)
          await settle(page)
          const before = await positions(page)
          await switchLanguage(page, 'en')
          assert.deepEqual(await positions(page), before, name + ' at ' + width)
          await switchLanguage(page, 'zh-CN')
        }
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
        assert(overflow <= 0, 'sideways scrolling at ' + width)
      }),
    )
  },
  async 'a choice of cards lasts until it is cleared'(browser, url) {
    const page = await open(browser, url, { viewport: { width: 1300, height: 900 } })
    await choose(page, ['H100', '4090'], 'primary')
    assert.equal((await cards(page)).length, 2)
    await page.locator('.metrics button').last().click()
    await page.reload()
    await page.locator('.ranking-row').first().waitFor()
    assert.equal((await cards(page)).length, 2)
    await page.locator('.hidden-restore').click()
    await settle(page)
    const first = at(await cards(page), 0)
    await choose(page, [first], 'tool')
    assert.notEqual((await cards(page))[0], first)
  },
  async 'variants sit by the title, and picking a test moves nothing'(browser, url) {
    await Promise.all(
      ['zh-CN', 'en'].map(async (lang) => {
        const page = await open(browser, url)
        await openPage(page, 'games')
        if (lang === 'en') await switchLanguage(page, lang)
        const tests = page.locator('.metrics.tests button')
        const box = (selector: string) => boxOf(page.locator('.game-panel ' + selector))
        const place = async () => [(await box('.toolbar')).height, (await box('.metrics')).height]
        for (const width of [320, 390, 502, 600, 768, 1000, 1300]) {
          await page.setViewportSize({ width, height: 800 })
          await tests.first().click()
          const before = await place()
          await tests.last().click()
          await page.waitForFunction(() => {
            const place = (s: string) => document.querySelector(s)!.getBoundingClientRect()
            const [bar, active] = [place('.tests'), place('.tests [aria-pressed=true]')]
            return active.left >= bar.left && active.right <= bar.right
          })
          for (const api of ['Vulkan', 'DX12']) {
            await page.locator('.variants button', { hasText: api }).click()
            assert.deepEqual(await place(), before, [api, lang, width].join(' '))
            assert.match(await page.locator('.game-row.headings').innerText(), new RegExp(api))
          }
          const [title, variants] = [await box('.toolbar h2'), await box('.variants')]
          const middle = (r: { y: number; height: number }) => r.y + r.height / 2
          assert(Math.abs(middle(title) - middle(variants)) < 3, 'variants left the title at ' + width)
        }
      }),
    )
  },
  async 'the metrics fill their rows'(browser, url) {
    const page = await open(browser, url)
    for (const name of ['compute', 'dies'] as const) {
      await openPage(page, name)
      for (const width of [320, 390, 768, 1000, 1300]) {
        await page.setViewportSize({ width, height: 800 })
        const { left, right } = await page.locator('.metrics').evaluate((bar) => {
          const box = bar.getBoundingClientRect()
          const first = bar.firstElementChild!.getBoundingClientRect()
          const last = bar.lastElementChild!.getBoundingClientRect()
          return { left: first.left - box.left, right: box.right - last.right }
        })
        assert(Math.abs(left - right) < 2, [name, width, left, right].join(' '))
      }
    }
  },
  async 'the highlight slides to the picked metric, unless motion is reduced'(browser, url) {
    for (const reducedMotion of ['no-preference', 'reduce'] as const) {
      const page = await open(browser, url, { reducedMotion })
      const slides = await page
        .locator('.metrics button')
        .last()
        .evaluate(async (button) => {
          button.dispatchEvent(new MouseEvent('click', { bubbles: true }))
          await new Promise(requestAnimationFrame)
          return button
            .getAnimations({ subtree: true })
            .filter((a) => (a.effect as KeyframeEffect).pseudoElement).length
        })
      assert.equal(slides, reducedMotion === 'reduce' ? 0 : 1, reducedMotion)
    }
  },
  async 'the page moves only for readers who have not asked for less motion'(browser, url) {
    for (const reducedMotion of ['no-preference', 'reduce'] as const) {
      const page = await open(browser, url, { reducedMotion })
      // Clicks and counts within the page. A busy machine could otherwise count after the end.
      const moving = (selector?: string, index = 0) =>
        page.evaluate(
          async ([selector, index]) => {
            if (selector) document.querySelectorAll<HTMLElement>(selector)[index]!.click()
            await new Promise(requestAnimationFrame)
            // Colours may still fade. Only movement is left out.
            const moves = document.getAnimations().filter((a) => !(a instanceof CSSTransition))
            const rows = moves.filter((a) => (a.effect as KeyframeEffect).target?.matches('.ranking-row'))
            return { all: moves.length, rows: rows.length }
          },
          [selector, index] as const,
        )
      await settle(page)
      const seen = [
        (await moving('.metrics button', 5)).all,
        (await moving('.facet .option', 1)).rows,
        (await moving('nav button', pages.library)).all,
        (await moving('.info')).all,
      ]
      assert(
        seen.every((count) => count > 0 === (reducedMotion !== 'reduce')),
        reducedMotion + ' ' + seen.join(' '),
      )
      // Nothing keeps running once the page is at rest.
      await page.waitForTimeout(2200)
      assert.equal((await moving()).all, 0, 'an animation does not end')
    }
  },
  async 'the fullscreen rows have three widths, kept between visits'(browser, url) {
    const page = await open(browser, url, { viewport: { width: 1100, height: 800 } })
    const rowWidth = async () => (await boxOf(page.locator('.fs-entry').first())).width
    await page.locator('.tool.expand').click()
    const choices = page.locator('.fs-widths button')
    assert.equal(await choices.count(), 3)
    await choices.first().click()
    const narrowest = await rowWidth()
    let narrower = 0
    for (const choice of await choices.all()) {
      await choice.click()
      const width = await rowWidth()
      assert(width - narrower > 100, narrower + ' ' + width)
      narrower = width
    }
    await choices.first().click()
    await page.reload()
    await page.locator('.tool.expand').click()
    assert.equal(await rowWidth(), narrowest)
    await page.locator('.fs-switch button').last().click()
    assert.equal(await choices.count(), 0)
  },
  async 'a gaming choice follows the test'(browser, url) {
    const page = await open(browser, url, { viewport: { width: 390, height: 664 }, hasTouch: true })
    await openPage(page, 'games')
    await choose(page, ['4090', '9070 XT'], 'primary')
    const chosen = await cards(page)
    await page.locator('.metrics button', { hasText: /^Time Spy$/ }).click()
    await settle(page)
    assert.deepEqual((await cards(page)).sort(), chosen.sort())
    await page.locator('.tool.expand').click()
    assert.equal(await page.locator('.fs-entry').count(), 2)
  },
  async 'the theme follows the system until it is picked'(browser, url) {
    const page = await open(browser, url, { colorScheme: 'dark' })
    const theme = (dark: boolean) =>
      page.waitForFunction((d) => document.documentElement.classList.contains('dark') === d, dark)
    await theme(true)
    await page.emulateMedia({ colorScheme: 'light' })
    await theme(false)
    await page.locator('.theme').click()
    await page.reload()
    await theme(true)
  },
  async 'explanations show as text in both languages'(browser, url) {
    const page = await open(browser, url)
    const explained = async (selector: string) => {
      const text = await page.locator(selector).first().innerText()
      assert.ok(text.length > 100, selector + ' is empty')
      assert.doesNotMatch(text, /\{[a-z]+\./)
      await page.keyboard.press('Escape')
      return text
    }
    for (const lang of ['zh-CN', 'en']) {
      if (lang === 'en') await switchLanguage(page, lang)
      await openPage(page, 'compute')
      await page.locator('.ranking-row .name').first().click()
      await page.locator('.source-audit').first().waitFor()
      await page
        .locator('.dialog details')
        .evaluateAll((all) => all.forEach((d) => d.setAttribute('open', '')))
      const card = await explained('.dialog')
      await openPage(page, 'dies')
      await page.locator('main .name').first().click()
      await page.locator('.dialog .legend').first().waitFor()
      const chip = await explained('.dialog')
      if (lang === 'en') assert.doesNotMatch(card + chip, /[，。]/)
    }
  },
  async 'dialogs and the share image open'(browser, url) {
    const page = await open(browser, url, { viewport: { width: 1300, height: 900 } })
    await page.locator('.ranking-row .name').first().click()
    await page.locator('.source-audit').first().waitFor()
    await page.keyboard.press('Escape')
    for (const name of ['compute', 'games', 'library', 'dies'] as const) {
      await openPage(page, name)
      await page.locator('.tool.share').click()
      await page.locator('.share-panel img').waitFor()
      await page.keyboard.press('Escape')
    }
  },
}

let failed = false
const ran = await withBrowser((browser, url) =>
  Promise.all(
    Object.entries(checks).map(async ([name, check]) => {
      try {
        await check(browser, url)
        console.log('✓ ' + name)
      } catch (e) {
        failed = true
        console.log('✗ ' + name + '\n' + (e as Error).message)
      }
    }),
  ),
)
if (!ran) console.log('Skipped the UI checks: Playwright is not available.')
for (const message of errors) console.log('✗ page error: ' + message)
if (failed || errors.length) process.exit(1)
