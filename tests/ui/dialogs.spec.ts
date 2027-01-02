import type { Page } from '@playwright/test'
import { expect, openPage, pageNames, pages, test, pause, still } from './site'
import { share, boxOf } from './steps'

test('the dialog of a card tells its FP8 and FP4 figures, and the names of their encodings, without explaining them', async ({
  page,
}) => {
  await openPage(page, 'library')
  const row = page.locator('.dialog .comparison tr', { hasText: /^FP8 TFLOPS/ })
  for (const [name, text] of [
    ['RTX 4090', /^FP8 TFLOPS\s*[\d,.]+[^一-龥]*E4M3 · E5M2$/],
    ['RTX 3090', /FP8 TFLOPS\s*不适用$/],
    ['RX 9070 XT', /FP8 TFLOPS\s*[\d,.]+/],
    ['RX 7900 XTX', /FP8 TFLOPS\s*不适用$/],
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
    /^FP4 TFLOPS\s*[\d,.]+[^一-龥]*NVFP4 · MXFP4$/,
  )
})

test('the table of a card holds values, not explanations', async ({ page }) => {
  await page.locator('aside [data-slot=input]').fill('RTX 3060')
  await page.locator('.ranking-row .name').last().click()
  const table = page.locator('.dialog .comparison')
  await expect(table).toContainText('GA106 / GA104')
  await expect(table.locator('td:last-child small')).toHaveCount(0)
})

test('the notes of a card say in which format its figures add up', async ({ page }) => {
  await openPage(page, 'library')
  // Right under the table. Nobody finds them below the folded sections.
  const notes = page.locator('.dialog .dialog-body > .legend:has(~ .source-audit)')
  for (const [name, ...lines] of [
    ['L40S', 'TF32 / BF16 / FP16 / FP32 / FP8：FP32 累加'],
    ['MTT S4000', 'FP32：FP32 累加', /BF16.*：累加精度未公布/],
  ] as const) {
    await page.locator('aside [data-slot=input]').fill(name)
    await page.locator('tbody .name', { hasText: name }).first().click()
    for (const line of lines) await expect(notes.filter({ hasText: line })).toHaveCount(1)
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)
  }
})

test('a card that comes in two forms has one row, and its dialog tells how each connects', async ({
  page,
}) => {
  await page.locator('.filter-bar').getByRole('button', { name: '桌面独立显卡' }).click()
  await page.locator('.filter-bar').getByRole('button', { name: '桌面工作站显卡' }).click()
  await page.locator('aside [data-slot=input]').fill('A100')
  const row = page.locator('.ranking-row').filter({ has: page.locator('.name', { hasText: /^A100/ }) })
  await expect(row).toHaveCount(1)
  await expect(row.locator('.name')).toContainText('40 / 80 GB')
  await row.locator('.name').click()
  const tags = page.locator('.dialog .comparison tr', { hasText: /^接口形态/ }).locator('.tags > *')
  for (const [version, shape] of [
    ['40 GB · SXM', 'SXM'],
    ['80 GB · PCIe', '插卡'],
  ] as const) {
    await page.locator('.versions button', { hasText: version }).click()
    await expect(tags).toHaveText([shape, 'PCIe 4.0', '×16'])
  }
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
  await pause(600)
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

/** Pulls the open sheet down with a finger. */
async function pull(page: Page, way: number) {
  const { x, y, width } = await boxOf(page.getByRole('dialog'))
  const touch = await page.context().newCDPSession(page)
  const at = (dy: number) => [{ x: x + width / 2, y: y + 30 + dy }]
  await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(0) })
  for (let step = 1; step <= 8; step++) {
    await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at((way * step) / 8) })
    await pause(30)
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
    await still(page)
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await still(page)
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

test('the shade fades out together with its dialog', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.locator('header .info').click()
  await still(page)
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

test.describe('with the comparison', () => {
  test.use({ comparing: true })
  test('every page has data notes of its own, short enough to read', async ({ page }) => {
    const own = {
      compute: '理论峰值',
      games: '3DMark 跑分',
      library: '改装版和解锁版',
      dies: '完整核心',
      compare: '设为基准',
    }
    for (const name of [...pageNames, 'compare'] as const) {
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
})

test('the page behind a dialog is not drawn again', async ({ page }) => {
  await openPage(page, 'library')
  // The rows come in steps.
  await still(page)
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

test('the page behind a dialog is not styled again', async ({ page, browser }) => {
  type Event = { name: string; args: { elementCount?: number } }
  await openPage(page, 'library')
  await page.locator('tbody tr').nth(20).waitFor()
  await still(page)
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

test('a closed dialog leaves nothing behind', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.locator('.ranking-row .name').nth(2).click()
  await page.locator('.source-audit').first().waitFor()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.locator('.leaving')).toHaveCount(0)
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
