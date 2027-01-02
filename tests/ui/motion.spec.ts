import { expect, openPage, pageNames, pages, test, still } from './site'

test.use({ comparing: true })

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

for (const width of [390, 1280])
  test('a new page is there at once, with no entrance of its own, at ' + width, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.setViewportSize({ width, height: 844 })
    // Every page is loaded before it counts.
    for (const name of [...pageNames, 'compare'] as const) await openPage(page, name)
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

for (const name of [...pageNames, 'compare'] as const)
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
    await still(page)
    const seen = () => page.evaluate(() => [...(Reflect.get(globalThis, 'seen') as Set<string>)])
    expect(await seen()).toEqual([])
    if (name === 'compare') return
    // A click still turns the arrow.
    await page.locator('.sort').click()
    await expect.poll(async () => (await seen()).join()).toContain('turn')
  })
