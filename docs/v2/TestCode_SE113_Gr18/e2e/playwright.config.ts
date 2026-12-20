// Playwright – kiểm thử hệ thống TaskFlow: project 'api' (REST API + Supabase thật) và 'ui' (Chromium).
// BE chạy cổng 3100, FE cổng 5180 (cổng 3000 trên máy kiểm thử bị chiếm – xem TestPlan_SE113_Gr18 mục Ràng buộc).
import path from 'node:path';
import { defineConfig, devices } from '@playwright/test';
import { BE_DIR, BE_URL, EVIDENCE_DIR, FE_DIR, FE_URL } from './support/env';

const bePort = new URL(BE_URL).port || '3100';
const fePort = new URL(FE_URL).port || '5180';

export default defineConfig({
  testDir: './tests',
  // Supabase giới hạn tần suất đăng nhập / ghi: chạy tuần tự.
  workers: 1,
  fullyParallel: false,
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  outputDir: path.join(EVIDENCE_DIR, 'test-results'),
  reporter: [
    ['list'],
    ['json', { outputFile: path.join(EVIDENCE_DIR, 'e2e-results.json') }],
    ['html', { outputFolder: path.join(EVIDENCE_DIR, 'playwright-report'), open: 'never' }],
  ],
  globalSetup: './support/global-setup.ts',
  globalTeardown: './support/global-teardown.ts',
  use: {
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'api',
      testDir: './tests/api',
    },
    {
      name: 'ui',
      testDir: './tests/ui',
      use: { ...devices['Desktop Chrome'], baseURL: FE_URL, viewport: { width: 1440, height: 900 }, locale: 'vi-VN', timezoneId: 'Asia/Ho_Chi_Minh' },
    },
  ],
  webServer: [
    {
      command: 'node src/server.js',
      cwd: BE_DIR,
      url: `${BE_URL}/health`,
      reuseExistingServer: true,
      timeout: 60_000,
      env: {
        PORT: bePort,
        BACKEND_URL: BE_URL,
        FRONTEND_URL: FE_URL,
        CORS_ORIGINS: FE_URL,
        DEADLINE_SCAN_MINUTES: '0',
      },
    },
    {
      command: `npx vite --port ${fePort} --strictPort`,
      cwd: FE_DIR,
      url: FE_URL,
      reuseExistingServer: true,
      timeout: 120_000,
      env: { VITE_API_URL: BE_URL },
    },
  ],
});
