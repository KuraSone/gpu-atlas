import type { Page } from '@playwright/test'
import { expect, openPage, test } from './site'
import { named } from './steps'

const search = (page: Page, text: string) => page.locator('aside [data-slot=input]').fill(text)
const rows = (page: Page) => page.locator('.ranking-row .name')
const metric = (page: Page, name: string) =>
  page.locator('.metrics').getByRole('button', { name, exact: true }).click()

test('the ladder opens with every vendor and the cards for a desk', async ({ page }) => {
  await expect(page.getByRole('checkbox', { name: '全选' }).first()).toBeChecked()
  await page.getByRole('button', { name: /^数据中心 \/ AI 算力 · / }).click()
  for (const [name, on] of [
    ['桌面独立显卡', true],
    ['笔记本显卡', false],
    ['APU', false],
    ['桌面工作站显卡', true],
    ['移动工作站显卡', false],
    ['APU / 超级芯片', false],
    ['PCIe 加速卡', false],
  ] as const)
    await expect(page.getByRole('checkbox', { name, exact: true })).toBeChecked({ checked: on })
  // What is ticked without any result steps back: no number, and no filled box. Its name is not faded.
  const empty = page.locator('.facet .option.none.active').first()
  await expect(empty.locator('small')).toHaveText('')
  const look = (option: typeof empty) =>
    option.evaluate((e) => {
      const [box, name] = [e.querySelector('[role=checkbox]')!, e.querySelector(':scope > span')!].map((x) =>
        getComputedStyle(x),
      )
      return {
        box: box!.backgroundColor,
        mark: box!.color,
        name: name!.color,
        opacity: [box!.opacity, name!.opacity].join(),
      }
    })
  const grey = await look(empty)
  const ticked = await look(page.locator('.facet .option.active:not(.none)').first())
  expect(grey.opacity).toBe('1,1')
  expect(grey.mark).toBe(grey.name)
  expect(grey.box).not.toBe(grey.mark)
  expect(grey.box).not.toBe(ticked.box)
})

test('cards of one figure share a row, and its dialog turns between them', async ({ page }) => {
  await search(page, 'RTX 3060')
  await expect(rows(page)).toHaveText([/^RTX 3060 Ti8.GB$/, /^RTX 3060 OEM6.GB$/, /^RTX 30608 \/ 12.GB$/])
  await expect(page.locator('.facet .option', { hasText: 'NVIDIA' }).first()).toContainText('3')
  await rows(page).last().click()
  const versions = page.locator('.versions button')
  await expect(versions).toHaveText([/^8.GB$/, /^12.GB$/])
  const size = page.locator('.dialog .comparison tr', { hasText: /^显存容量/ })
  await expect(size).toContainText('12')
  await versions.first().click()
  await expect(size).toContainText('8')
  await expect(page).toHaveURL(/3060-desktop-8gb/)
  await page.goBack()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await metric(page, '显存容量')
  await expect(rows(page)).toHaveCount(5)
})

test('a tick on a shared row counts for all of its cards', async ({ page }) => {
  await search(page, 'RTX 3060')
  await page.locator('.tool.choose').click()
  await rows(page).nth(0).click()
  await rows(page).nth(2).click()
  const bar = page.locator('.select-bar')
  await expect(bar).toContainText('已选 2 款')
  await bar.getByRole('button', { name: '不看' }).click()
  await expect(rows(page)).toHaveText([/3060 OEM/])
  await metric(page, '显存容量')
  await expect(rows(page)).toHaveText([/3060 OEM/])
  await metric(page, 'TF32')
  await bar.getByRole('button', { name: '不看' }).click()
  await expect(rows(page)).toHaveCount(3)
})

test.describe('with the comparison', () => {
  test.use({ comparing: true })
  test('a shared row is compared as one card', async ({ page }) => {
    await search(page, 'RTX 3060')
    await page.locator('.tool.choose').click()
    await rows(page).nth(0).click()
    await rows(page).nth(2).click()
    await page.locator('.select-bar').getByRole('button', { name: '对比' }).click()
    await expect(page.locator('.picked-card')).toHaveCount(2)
    await page.goBack()
    await expect(named(page, 'RTX 3060 Ti').locator('.in-comparison')).toBeVisible()
  })
})

test('readers find no comparison for now, also by its old address', async ({ page }) => {
  await page.evaluate(() => {
    localStorage.setItem('gpu-atlas.compare', '["geforce-rtx-4090-24gb-gddr6x"]')
    sessionStorage.setItem('gpu-atlas.page', '2')
  })
  await page.goto('/#compare')
  await page.reload()
  await expect(page.locator('h1')).toHaveText('显卡算力天梯')
  await expect(page.locator('nav button')).toHaveText(['算力天梯', '游戏天梯', '规格库', 'GPU 核心'])
  await page.locator('.tool.choose').click()
  await expect(page.locator('.select-actions button')).toHaveText(['只看', '不看', '分享'])
  await page.locator('.select-close').click()
  await rows(page).first().click()
  await expect(page.locator('.card-actions button')).toHaveText(['隐藏', '设为基准'])
  await expect(page.locator('header .clear-picked')).toHaveCount(0)
})

test('a card without specifications shows every score a chart gives it', async ({ page }) => {
  await openPage(page, 'games')
  await page.locator('.metrics button', { hasText: 'Wild Life' }).click()
  await search(page, 'Dimensity 720')
  await expect(rows(page)).toHaveCount(1)
  await rows(page).click()
  await expect(page.locator('.dialog')).toContainText('Wild Life Extreme · 363 / 349')
})

test('the gaming ladder ranks the memory versions of a card once, and its dialog has every score', async ({
  page,
}) => {
  await openPage(page, 'games')
  await page.locator('.metrics button', { hasText: 'Speed Way' }).click()
  await search(page, 'RTX 4060 Ti 16GB')
  await expect(rows(page)).toHaveText([/^RTX 4060 Ti8 \/ 16.GB$/])
  await rows(page).click()
  await expect(page.locator('.dialog')).toContainText('Speed Way · 8 GB 3,275 / 16 GB 3,253')
  const versions = page.locator('.versions button')
  await expect(versions).toHaveText([/^8.GB$/, /^16.GB$/])
  await versions.last().click()
  await expect(page.locator('.dialog .comparison tr', { hasText: /^显存容量/ })).toContainText('16')
  await expect(page.locator('.dialog')).toContainText('Speed Way · ')
})
