import { expect, openPage, test } from './site'
import { share, boxOf } from './steps'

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
    // The ladder looks the same as in a shorter picture. Only a far longer list gets compact rows.
    if (name === 'compute') expect(width).toBe(1200)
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
