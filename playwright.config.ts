import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 30_000,
  retries: process.env.CI ? 1 : 0,
  use: {
    baseURL: 'http://localhost:3000',
    // Set only where Playwright's own browser can't run, such as Firebase Studio.
    launchOptions: {
      executablePath: process.env.CHROMIUM_PATH || undefined,
      args: ['--disable-gpu', '--disable-software-rasterizer', '--no-zygote'],
    },
  },
  webServer: [
    { command: 'node tests/e2e/mock-groq.mjs', url: 'http://127.0.0.1:8999', timeout: 30_000 },
    {
      command: 'npm run start',
      url: 'http://localhost:3000',
      // Never reuse a running server: it might call the real AI with your key.
      reuseExistingServer: false,
      timeout: 120_000,
      env: { GROQ_BASE_URL: 'http://127.0.0.1:8999', GROQ_API_KEY: 'dummy-key-for-tests' },
    },
  ],
});