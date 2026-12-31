import js from '@eslint/js';
import globals from 'globals';
import ts from 'typescript-eslint';

export default ts.config(
  { ignores: ['dist/', 'dist-fps/', 'dist-single/', 'node_modules/', 'src/generated/', 'tests/out/', 'pipeline/compare/out/'] },
  js.configs.recommended,
  {
    files: ['src/**/*.ts', 'tests/fps/*.ts', 'tests/lab/*.ts', 'vite.config.ts'],
    extends: [...ts.configs.strictTypeChecked, ...ts.configs.stylisticTypeChecked],
    languageOptions: { globals: globals.browser, parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname } },
    rules: {
      '@typescript-eslint/no-non-null-assertion': 'off', // 添字の範囲が明らかな数値計算で使う
      '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
    },
  },
  { files: ['pipeline/**/*.{js,mjs,cjs}', 'tests/**/*.{js,mjs,cjs}', 'eslint.config.js'], languageOptions: { globals: { ...globals.node, ...globals.browser } } },
  { files: ['**/*.cjs'], languageOptions: { sourceType: 'commonjs' } },
);
