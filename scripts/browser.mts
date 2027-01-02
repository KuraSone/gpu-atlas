import { existsSync } from 'node:fs'
import { join } from 'node:path'

// A machine may come with a browser for another version of Playwright, and without a way to download one.
const installed = join(process.env.PLAYWRIGHT_BROWSERS_PATH ?? '', 'chromium_headless_shell')
/** The browser of this machine, or the one Playwright brings. */
export const launchOptions = existsSync(installed) ? { executablePath: installed } : {}
