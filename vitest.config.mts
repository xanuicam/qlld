import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['apps/*/src/**/*.test.ts', 'packages/*/src/**/*.test.ts', 'tools/**/*.test.mjs'],
    environment: 'node',
    hookTimeout: 60000,
    testTimeout: 30000,
  },
});
