import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './tests',
  workers: 1,
  timeout: 45000,
  reporter: 'list',
  outputDir: `../logs/tests/playwright/${process.env.DEMO_PW_RUN ?? new Date().toISOString().replaceAll(':', '-')}`,
  use: {
    baseURL: process.env.DEMO_WEB_ORIGIN ?? 'http://127.0.0.1:5173',
    channel: 'chrome',
    viewport: { width: 1366, height: 768 },
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
})
