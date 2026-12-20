// Cấu hình riêng để chụp ảnh màn hình minh họa cho SRS (không thuộc bộ test case).
import base from './playwright.config';
import { defineConfig, devices } from '@playwright/test';
import { FE_URL } from './support/env';

export default defineConfig({
  ...base,
  testDir: './screens',
  reporter: [['list']],
  projects: [
    {
      name: 'screens',
      testDir: './screens',
      use: { ...devices['Desktop Chrome'], baseURL: FE_URL, viewport: { width: 1440, height: 900 }, locale: 'vi-VN', timezoneId: 'Asia/Ho_Chi_Minh' },
    },
  ],
});
