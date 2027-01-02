import { defineConfig } from '@playwright/test'
import { launchOptions } from './scripts/browser.mts'

const port = 5290
export default defineConfig({
  testDir: 'tests/ui',
  outputDir: 'work/ui-tests',
  fullyParallel: true,
  workers: '100%',
  projects: [
    { name: 'pages', testIgnore: 'speed.spec.ts' },
    // It measures time, which needs some of the processor left free.
    { name: 'speed', testMatch: 'speed.spec.ts', workers: '50%' },
  ],
  timeout: 40_000,
  expect: { timeout: 8000 },
  use: {
    baseURL: `http://localhost:${port}`,
    contextOptions: { reducedMotion: 'reduce' },
    actionTimeout: 8000,
    launchOptions,
  },
  webServer: {
    command: `node node_modules/vite/bin/vite.js preview --port ${port} --strictPort`,
    port,
    reuseExistingServer: false,
  },
})
