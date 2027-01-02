import type { Page } from '@playwright/test'
import { expect, openPage, pageNames, pages, test } from './site'
import { share, boxOf, loseFont, switchLanguage } from './steps'

test('the notice to AI crawlers is served but not shown', async ({ page, request }) => {
  expect(await (await request.get('/')).text()).toContain('爬取本网站维护的数据是不道德的')
  await expect(page.locator('#ai-notice')).toHaveCount(1)
  await expect(page.locator('#ai-notice')).toBeHidden()
})

const hasFont = (page: Page) =>
  page.evaluate(() => [...document.fonts].some((f) => f.family.includes('Inter') && f.status === 'loaded'))

test('the font comes with the site', async ({ page }) => {
  await page.reload()
  await expect.poll(() => hasFont(page)).toBe(true)
  await loseFont(page)
  expect(await hasFont(page)).toBe(false)
})

test('a wish for more contrast is followed', async ({ page }) => {
  const contrast = () =>
    page.evaluate(() => {
      const canvas = document.createElement('canvas').getContext('2d')!
      const rgb = (color: string) => {
        canvas.fillStyle = color
        canvas.fillRect(0, 0, 1, 1)
        return [...canvas.getImageData(0, 0, 1, 1).data]
      }
      const light = (color: string) => {
        const [r, g, b] = rgb(color)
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
      return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
    })
  const system = await page.context().newCDPSession(page)
  for (const scheme of ['light', 'dark']) {
    await system.send('Emulation.setEmulatedMedia', {
      features: [
        { name: 'prefers-contrast', value: 'more' },
        { name: 'prefers-color-scheme', value: scheme },
      ],
    })
    // The level that WCAG calls enhanced.
    await expect.poll(contrast, scheme).toBeGreaterThan(7)
  }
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

for (const width of [320, 390, 768, 1280])
  for (const lang of ['zh-CN', 'en'] as const)
    test(`the tabs share the row evenly, at ${width} in ${lang}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 })
      if (lang === 'en') await switchLanguage(page, lang)
      const { nav, tabs, labels } = await page.evaluate(() => {
        const sides = (e: Element) => {
          const { left, right } = e.getBoundingClientRect()
          return { left, right }
        }
        const all = [...document.querySelectorAll('header nav button')]
        return {
          nav: sides(document.querySelector('header nav')!),
          tabs: all.map(sides),
          labels: all.map((e) => sides(e.firstElementChild!)),
        }
      })
      // A tab that is hidden leaves no room behind.
      expect(Math.abs(nav.left - tabs[0]!.left)).toBeLessThan(1)
      expect(Math.abs(nav.right - tabs.at(-1)!.right)).toBeLessThan(1)
      if (width < 760) expect(nav.right - nav.left).toBeGreaterThan(width - 40)
      for (const { left, right } of tabs) expect(right - left).toBeGreaterThanOrEqual(56)
      const widths = tabs.map(({ left, right }) => right - left)
      expect(Math.max(...widths) - Math.min(...widths)).toBeLessThan(1)
      const gaps = labels.slice(1).map(({ left }, i) => left - labels[i]!.right)
      expect(Math.min(...gaps)).toBeGreaterThan(7)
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

test('a broken address opens the site all the same', async ({ page }) => {
  for (const hash of ['#%', '#games%E0%A4']) {
    await page.goto('about:blank')
    await page.goto('/' + hash)
    await expect(page.locator('.ranking-row').first()).toBeVisible()
  }
})

test('a card that was opened by its address leaves the address when it closes', async ({ page }) => {
  await page.evaluate(() => (location.hash = '#library/geforce-rtx-4090-desktop-24gb-gddr6x'))
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page).toHaveURL(/#library$/)
})
