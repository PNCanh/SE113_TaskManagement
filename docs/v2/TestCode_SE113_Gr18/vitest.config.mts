// Unit test FE (Vitest + jsdom). Mã nguồn được test nằm ở fe/src, không chỉnh sửa fe/.
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { defineConfig } from 'vitest/config';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(HERE, '../../..');
const FE_SRC = path.join(REPO, 'fe/src');

export default defineConfig({
  resolve: { alias: { '@fe': FE_SRC } },
  server: { fs: { allow: [REPO] } },
  test: {
    include: ['unit-fe/**/*.test.ts'],
    environment: 'jsdom',
    // API_URL cố định cho test requestRaw (F34)
    env: { VITE_API_URL: 'http://api.unit.test' },
    coverage: {
      provider: 'v8',
      allowExternal: true,
      // Dùng mẫu "**/fe/src/..." vì đường dẫn tuyệt đối chứa "(KCPM)" bị glob hiểu là cú pháp mẫu.
      include: [
        `**/fe/src/modules/projects/projects.ts`,
        `**/fe/src/modules/auth/passwordReset.ts`,
        `**/fe/src/modules/tasks/taskStatusSync.ts`,
        `**/fe/src/shared/sync/syncQueue.ts`,
        `**/fe/src/shared/api/client.ts`,
        `**/fe/src/shared/auth/session.ts`,
      ],
      reportsDirectory: path.join(REPO, 'docs/v2/TestCode_SE113_Gr18/evidence/coverage-unit-fe'),
    },
  },
});
