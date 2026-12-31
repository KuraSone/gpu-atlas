import { defineConfig } from '@playwright/test'

const port = 5290
export default defineConfig({
  testDir: 'tests/ui',
  outputDir: 'work/ui-tests',
  fullyParallel: true,
  timeout: 40_000,
  expect: { timeout: 8000 },
  use: {
    baseURL: `http://localhost:${port}`,
    contextOptions: { reducedMotion: 'reduce' },
    actionTimeout: 8000,
  },
  webServer: {
    command: `node node_modules/vite/bin/vite.js preview --port ${port} --strictPort`,
    port,
    reuseExistingServer: false,
  },
})
