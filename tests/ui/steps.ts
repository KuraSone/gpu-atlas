import type { Locator, Page } from '@playwright/test'
import { expect } from './site'

// What a reader does in several tests.
export const cards = (page: Page) => page.locator('.ranking-row .name b')
export async function switchLanguage(page: Page, lang: 'zh-CN' | 'en') {
  await page.locator('.language').click()
  await expect(page.locator('html')).toHaveAttribute('lang', lang)
}
/** Takes the limit to some types of cards off the ladder. */
export async function everyType(page: Page) {
  for (const type of ['桌面独立显卡', '桌面工作站显卡'])
    await page.locator('.filter-bar').getByRole('button', { name: type }).click()
}
/** The Chinese vendors start folded under their heading. */
export const unfoldChina = (page: Page) =>
  page
    .locator('aside')
    .getByRole('button', { name: /^中国 · / })
    .click()
/** Opens a row of the list and presses a button of its dialog. */
export async function onCard(page: Page, index: number, action: string) {
  await page.locator('.item .name, tbody .name').nth(index).click()
  await page.locator('.card-actions').getByRole('button', { name: action }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
}
export const named = (page: Page, name: string) =>
  page.locator('.ranking-row .name', { hasText: name }).first()
/** Ticks cards in the list and presses a button of the bar. */
export async function choose(page: Page, names: string[], action: '只看' | '不看') {
  await page.locator('.tool.choose').click()
  for (const name of names) await named(page, name).click()
  await page.locator('.select-bar').getByRole('button', { name: action }).click()
  await page.locator('.select-close').click()
  await expect(page.locator('.select-bar')).toBeHidden()
}
/** Opens the picture of the whole list. Where cards can be ticked, none is. */
export async function share(page: Page) {
  const bar = page.locator('.select-bar')
  if ((await page.locator('.tool.choose').count()) && !(await bar.isVisible()))
    await page.locator('.tool.choose').click()
  await page.locator('.tool.share').click()
}
export async function boxOf(target: Locator) {
  const box = await target.boundingBox()
  if (!box) throw Error('nothing to measure')
  return box
}
export async function loseFont(page: Page) {
  await page.route('**/*.woff2', (route) => route.abort())
  await page.reload()
  await page.locator('.toolbar').waitFor()
}
export const figure = (text: string) => Number(text.replace(/[,%]/g, ''))
