import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['apps/*/src/**/*.test.ts', 'packages/*/src/**/*.test.ts', 'tools/**/*.test.mjs'],
    environment: 'node',
    hookTimeout: 180000,
    // Test chạy Postgres giả lập (pglite) mất 35-60 giây khi máy 3 lõi bị phiên khác chiếm tải; 30 giây làm pre-push trượt
    // ngẫu nhiên. Điều kiện đạt không đổi, CI vẫn xong dưới 1 phút.
    testTimeout: 120000,
  },
});
