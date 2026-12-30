// 描画速度を測るページだけを、dist-fps/ に組み立てる： npx vite build -c tests/fps/vite.config.ts
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { defineConfig, mergeConfig } from 'vite';
import base from '../../vite.config.ts';

export default mergeConfig(base, defineConfig({
  build: { outDir: 'dist-fps', emptyOutDir: true, rolldownOptions: { input: 'tests/fps/fps.html' } },
  plugins: [{ name: 'fps-entry', closeBundle() { writeFileSync('dist-fps/index.html', readFileSync('dist-fps/tests/fps/fps.html', 'utf8').replaceAll('../../assets/', './assets/')); rmSync('dist-fps/tests', { recursive: true }); } }],
}));
