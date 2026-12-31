import assert from 'node:assert/strict'
import { openPage, pages, withBrowser } from './browser.mjs'

const errors = []
async function open(browser, url, options) {
  const page = await (await browser.newContext(options)).newPage()
  page.setDefaultTimeout(8000)
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(url)
  await page.locator('.toolbar').waitFor()
  return page
}
const cards = (page) => page.locator('.ranking-row .name b').allTextContents()
const settle = (page) => page.waitForTimeout(400)
const switchLanguage = async (page, lang) => {
  await page.locator('.language').click()
  await page.waitForFunction((l) => document.documentElement.lang === l, lang)
  await settle(page)
}
async function choose(page, queries, action) {
  await page.locator('.tool.choose').click()
  for (const query of queries) {
    await page.locator('.share-panel input[type=search]').fill(query)
    await page.locator('.picker-list .option').first().click()
  }
  await page
    .locator('.share-actions .' + action)
    .last()
    .click()
  await settle(page)
}

const controls = 'nav button, header .ml-auto > *, .hero, .tool, .metrics button, .item, aside .filter'
const positions = (page) =>
  page.evaluate((selector) => {
    const visible = [...document.querySelectorAll(selector)].map((e) => [e, e.getBoundingClientRect()])
    return visible
      .filter(([, r]) => r.width && r.top < innerHeight)
      .map(([e, r]) => [e.classList[0] ?? e.tagName, Math.round(r.x / 2), Math.round(r.y / 2)].join(' '))
  }, controls)

const checks = {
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
        for (const name of Object.keys(pages)) {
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
    const [first] = await cards(page)
    await choose(page, [first], 'tool')
    assert.notEqual((await cards(page))[0], first)
  },
  async 'the tests fill their rows, and picking a variant moves nothing'(browser, url) {
    await Promise.all(
      [320, 390, 768, 1000, 1300].map(async (width) => {
        const page = await open(browser, url, { viewport: { width, height: 800 } })
        await openPage(page, 'games')
        const bar = page.locator('.metrics.tests')
        const height = () => bar.evaluate((e) => e.offsetHeight)
        const before = await height()
        await bar.getByText('Steel Nomad').click()
        for (const api of ['Vulkan', 'DX12']) {
          await page.locator('.variants button:visible', { hasText: api }).click()
          assert.equal(await height(), before, api + ' at ' + width)
          assert.match(await page.locator('.game-row.headings').innerText(), new RegExp(api))
        }
        const last = await bar.evaluate(
          (e) =>
            e.getBoundingClientRect().right -
            Math.max(...[...e.children].map((c) => c.getBoundingClientRect().right)),
        )
        assert(last >= 0 && last <= 24, 'a ragged last row at ' + width)
      }),
    )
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
    const theme = (dark) =>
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
    const explained = async (selector) => {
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
      await page.locator('.dialog details').evaluateAll((all) => all.forEach((d) => (d.open = true)))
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
    for (const name of ['compute', 'games', 'library', 'dies']) {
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
        console.log('✗ ' + name + '\n' + e.message)
      }
    }),
  ),
)
if (!ran) console.log('Skipped the UI checks: Playwright is not available.')
for (const message of errors) console.log('✗ page error: ' + message)
if (failed || errors.length) process.exit(1)
