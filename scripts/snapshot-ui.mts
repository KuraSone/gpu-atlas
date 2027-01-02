// Guards a refactoring. The first run saves the structure and computed styles of every page state.
// Later runs compare with it. `--reset` saves again.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { chromium, type Browser, type Page } from '@playwright/test'
import { launchOptions } from './browser.mts'
import { preview } from 'vite'
import { groupBy } from '../src/lib/groupBy.ts'
import { openPage, still } from '../tests/ui/site.ts'

type Style = Record<string, string>
// The end of the path to an element, its own text and its computed style.
type Row = [name: string, text: string | null, style: Style]
type View = [width: number, colorScheme: 'light' | 'dark', lang: string]

const file = 'work/ui-snapshot.json'
const views: View[] = [
  [1300, 'light', 'zh-CN'],
  [1020, 'dark', 'en'],
  [790, 'light', 'zh-CN'],
  [700, 'light', 'en'],
  [390, 'dark', 'zh-CN'],
  [320, 'light', 'en'],
]
// Sizes and positions follow from these. Skipped rows off screen make them vary between runs.
const properties =
  `display position margin padding border-top border-right border-bottom border-left border-radius
  background-color background-image color fill font line-height letter-spacing text-align text-overflow white-space
  text-wrap opacity box-shadow overflow flex order gap align-items align-self justify-content justify-self
  z-index cursor content content-visibility vertical-align pointer-events`.split(/\s+/)

const read = (page: Page) =>
  page.evaluate((keys) => {
    const style = (e: Element, pseudo?: string) => {
      const s = getComputedStyle(e, pseudo)
      return Object.fromEntries(keys.map((k) => [k, s.getPropertyValue(k)]))
    }
    const out: Row[] = []
    const walk = (e: Element, path: string) => {
      const name = path + '>' + [e.tagName.toLowerCase(), ...e.classList].join('.')
      out.push([name, e.childElementCount ? '' : e.textContent, style(e)])
      for (const pseudo of ['::before', '::after'])
        if (!/^(none|normal)$/.test(getComputedStyle(e, pseudo).content))
          out.push([name + pseudo, '', style(e, pseudo)])
      if (e.tagName === 'svg') return
      const long = e.matches('tbody, article, .picker-list, .fs-list, .arch-children')
      ;[...e.children].slice(0, long ? 7 : undefined).forEach((child) => walk(child, name))
    }
    walk(document.body, '')
    for (const row of out) row[0] = row[0].split('>').slice(-3).join('>')
    return out
  }, properties)

const result: Record<string, Row[]> = {}
async function visit(browser: Browser, url: string, [width, colorScheme, lang]: View) {
  const context = await browser.newContext({
    viewport: { width, height: 800 },
    colorScheme,
    reducedMotion: 'reduce',
  })
  await context.addInitScript((l) => {
    localStorage.setItem('gpu-atlas.language', l)
    // It covers hidden pages too.
    localStorage.setItem('gpu-atlas.hidden', 'true')
  }, lang)
  const page = await context.newPage()
  page.setDefaultTimeout(8000)
  const save = async (state: string) => {
    await page.mouse.move(0, 0)
    await still(page)
    result[width + ' ' + state] = await read(page)
  }
  const press = () => page.keyboard.press('Escape')
  await page.goto(url)
  await page.locator('.toolbar').waitFor()
  await save('compute')
  if (width <= 760) {
    await page.locator('.filter-open').click()
    await save('filters')
    await page.locator('.filter-sheet .picker-actions button').click()
  }
  await page.locator('.tool.choose').click()
  await page.locator('.ranking-row').nth(1).click()
  await save('selecting')
  await page.locator('.select-actions button').first().click()
  await save('chosen')
  await page.locator('.select-close').click()
  await page.locator('.hidden-restore').click()
  await page.locator('.ranking-row .name').first().click()
  await page.locator('.source-audit').first().waitFor()
  await save('details')
  await page.locator('.card-actions button').last().click()
  await page.locator('.tool.choose').click()
  await page.locator('.tick-all button').first().click()
  await page.locator('.select-bar .tool.share').click()
  await page.locator('.share-panel img').waitFor()
  await save('share')
  await press()
  await page.locator('.tool.expand').click()
  await save('fullscreen')
  await page.locator('.fs-switch button').last().click()
  await save('columns')
  await page.locator('.fs-exit').click()
  for (const name of ['games', 'library', 'dies', 'compare'] as const) {
    await openPage(page, name)
    await save(name)
  }
}

const server = await preview({ preview: { port: 5291 }, logLevel: 'error' })
const browser = await chromium.launch(launchOptions)
try {
  const url = server.resolvedUrls!.local[0]!
  await Promise.all(views.map((view) => visit(browser, url, view)))
} finally {
  await browser.close()
  await server.close()
}
if (!existsSync(file) || process.argv.includes('--reset')) {
  mkdirSync('work', { recursive: true })
  writeFileSync(file, JSON.stringify(result))
  console.log('Saved ' + Object.keys(result).length + ' states to ' + file)
} else {
  const before: typeof result = JSON.parse(readFileSync(file, 'utf8'))
  const changes: { text: string; state: string }[] = []
  const note = (text: string, state: string) => changes.push({ text, state })
  for (const [state, rows] of Object.entries(before)) {
    const now = result[state] ?? []
    if (now.length !== rows.length) note(rows.length + ' elements became ' + now.length, state)
    rows.forEach(([name, text, style], i) => {
      if (!now[i]) return
      if (now[i][0] !== name) return note(name + ' became ' + now[i][0], state)
      if (now[i][1] !== text) note(name + ' text "' + text + '" became "' + now[i][1] + '"', state)
      for (const key in style)
        if (now[i][2][key] !== style[key])
          note(name + ' ' + key + ': ' + style[key] + ' became ' + now[i][2][key], state)
    })
  }
  const kinds = [...groupBy(changes, ({ text }) => text)]
  for (const [text, found] of kinds.slice(0, 40))
    console.log(text + ' (' + found[0]!.state + ', ' + found.length + '×)')
  console.log(kinds.length + ' changes')
  if (kinds.length) process.exit(1)
}
