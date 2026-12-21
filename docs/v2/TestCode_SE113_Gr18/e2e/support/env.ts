// Cấu hình môi trường E2E. Thông tin Supabase đọc từ .env ở thư mục gốc repo (dùng chung với BE).
import path from 'node:path';
import { createRequire } from 'node:module';

export const REPO = path.resolve(__dirname, '../../../../..');
export const BE_DIR = path.join(REPO, 'be');
export const FE_DIR = path.join(REPO, 'fe');

/** Nạp module từ be/node_modules (supabase-js, dotenv) để không phải cài trùng. */
export const beRequire = createRequire(path.join(BE_DIR, 'package.json'));

beRequire('dotenv').config({ path: path.join(REPO, '.env'), quiet: true });

export const BE_URL = (process.env.E2E_BACKEND_URL || 'http://localhost:3100').replace(/\/$/, '');
export const FE_URL = (process.env.E2E_FRONTEND_URL || 'http://localhost:5180').replace(/\/$/, '');

// Mặc định trùng với be/src/config/env.js (Supabase project dùng chung, thông tin công khai).
export const SUPABASE_URL =
  process.env.SUPABASE_URL ||
  process.env.NEXT_PUBLIC_SUPABASE_URL ||
  process.env.VITE_SUPABASE_URL ||
  'https://sknmebwsdxqqoarnkzej.supabase.co';
export const SUPABASE_PUBLISHABLE_KEY =
  process.env.SUPABASE_PUBLISHABLE_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  process.env.SUPABASE_ANON_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  'sb_publishable_JOGkXDEmgSuFo6QiuUn5Hw_rw3UobMU';
export const SUPABASE_SECRET_KEY = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;

/** Mật khẩu chung của mọi tài khoản kiểm thử tf.e2e.* */
export const PASSWORD = 'E2e@Pass123';
export const STATE_FILE = path.join(REPO, 'docs/v2/TestCode_SE113_Gr18/e2e/.state/state.json');
export const EVIDENCE_DIR = path.join(REPO, 'docs/v2/TestCode_SE113_Gr18/evidence');
