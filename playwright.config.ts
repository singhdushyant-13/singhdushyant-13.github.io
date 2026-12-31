import { defineConfig, devices } from '@playwright/test';

const chrome = { channel: 'chrome' } as const;
export default defineConfig({
  testDir: 'tests',
  testMatch: '*.spec.ts',
  fullyParallel: true,
  workers: process.env.CI ? 2 : 8,
  timeout: 20_000,
  expect: { timeout: 4_000 },
  use: { baseURL: 'http://127.0.0.1:4330', actionTimeout: 5_000 },
  webServer: { command: 'node tests/serve.mjs dist 4330', url: 'http://127.0.0.1:4330', reuseExistingServer: true },
  projects: [
    { name: 'windows-laptop', use: { ...devices['Desktop Chrome'], ...chrome, viewport: { width: 1366, height: 650 } } },
    { name: 'macbook-safari', use: { ...devices['Desktop Safari'], viewport: { width: 1440, height: 800 } } },
    { name: 'iphone', testIgnore: 'sizes.spec.ts', use: { ...devices['iPhone 15'] } },
    { name: 'android', testIgnore: 'sizes.spec.ts', use: { ...devices['Pixel 7'], ...chrome } },
    { name: 'ipad', testIgnore: 'sizes.spec.ts', use: { ...devices['iPad (gen 11)'] } },
  ],
});
