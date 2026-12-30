import { posix } from 'node:path';
import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  publicDir: false,
  build: {
    target: 'es2022',
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 700,
    rolldownOptions: {
      output: {
        entryFileNames: 'assets/[name]-[hash].js',
        chunkFileNames: 'assets/[name]-[hash].js',
        // 形、テクスチャ、タイトルの画像は、元のフォルダーの名前を残す。名前に内容の要約（hash）を付けるので、更新したときに古いデータと混ざらない
        assetFileNames: ({ originalFileNames: [from = ''] }) => `${/^(packs|textures|title)\//.test(from) ? posix.dirname(from) : 'assets'}/[name]-[hash][extname]`,
      },
    },
  },
});
