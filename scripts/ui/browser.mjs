import { createRequire } from 'node:module'
import { preview } from 'vite'

// Playwright is not a dependency: it would download a browser on every install.
function findPlaywright() {
  try {
    return createRequire(import.meta.url)('playwright')
  } catch {
    return null
  }
}

/** Serves dist/ and opens a browser. Returns false when Playwright is missing. */
export async function withBrowser(task) {
  const playwright = findPlaywright()
  if (!playwright) return false
  const server = await preview({ preview: { port: 5290 }, logLevel: 'error' })
  const browser = await playwright.chromium.launch()
  try {
    await task(browser, server.resolvedUrls.local[0])
  } finally {
    await browser.close()
    await server.close()
  }
  return true
}

export const pages = { compute: 0, games: 1, library: 2, dies: 3, compare: 4 }
export const openPage = async (page, name) => {
  const tab = page.locator('nav button').nth(pages[name])
  await tab.click()
  // The previous page has a toolbar too, so wait until it is gone.
  await tab.and(page.locator('[aria-current=page]')).waitFor()
  await page.locator('.toolbar').waitFor()
}
