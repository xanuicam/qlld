import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import globals from 'globals';

export default tseslint.config(
  {
    ignores: [
      '**/node_modules/**',
      '**/dist/**',
      '**/out/**',
      '**/coverage/**',
      // Bản bundle tạm của wrangler dev (đã gitignore).
      '**/.wrangler/**',
      'packages/db/src/migrations/**',
      // Template sinh mã lúc build (chứa placeholder __DANH_SACH__); hành vi được kiểm bằng apps/web/src/sw.test.ts.
      'apps/web/sw/sw.template.js',
      // Dự án native sinh bởi Capacitor (Gradle/Java/web copy): không thuộc phạm vi lint JS.
      'apps/android/android/**',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    languageOptions: { globals: { ...globals.node, ...globals.browser } },
    rules: {
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      '@typescript-eslint/no-explicit-any': 'error',
      eqeqeq: ['error', 'always', { null: 'ignore' }],
      'no-eval': 'error',
      'no-implied-eval': 'error',
    },
  },
);
