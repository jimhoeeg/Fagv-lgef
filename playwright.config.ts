import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/a11y',
  timeout: 60_000,
  use: { baseURL: 'http://localhost:4174', trace: 'off' },
  webServer: {
    command: 'node scripts/serve.mjs dist 4174',
    url: 'http://localhost:4174/index.html',
    reuseExistingServer: true,
  },
  projects: [
    { name: 'mobil-320', use: { viewport: { width: 320, height: 800 } } },
    { name: 'desktop-1280', use: { viewport: { width: 1280, height: 900 } } },
  ],
});
