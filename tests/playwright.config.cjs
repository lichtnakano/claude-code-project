const { defineConfig } = require('playwright/test');

const phone = { isMobile: true, hasTouch: true }, still = { contextOptions: { reducedMotion: 'reduce' } }, steps = /steps\.spec\.cjs/;

// 先に npm run build を済ませておく。ソフトウェア描画（SwiftShader）で動かすので、速さは評価しない。
// 全手順の検査（steps）は 4 つの大きさの画面で、画面の働きの検査（app）はパソコンとスマートフォンの縦の画面で行う
module.exports = defineConfig({
  testDir: __dirname, outputDir: `${__dirname}/out`, timeout: 150000, workers: 3, fullyParallel: true, reporter: [['list']],
  use: { baseURL: 'http://127.0.0.1:4173', launchOptions: { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } },
  webServer: { command: 'npx vite preview --host 127.0.0.1 --port 4173 --strictPort', url: 'http://127.0.0.1:4173', cwd: `${__dirname}/..` },
  projects: [
    { name: '1280x800', testMatch: steps, use: { viewport: { width: 1280, height: 800 }, ...still } },
    { name: '390x844', testMatch: steps, use: { viewport: { width: 390, height: 844 }, ...phone, ...still } },
    { name: '360x640', testMatch: steps, use: { viewport: { width: 360, height: 640 }, ...phone, ...still } },
    { name: '844x390', testMatch: steps, use: { viewport: { width: 844, height: 390 }, ...phone, ...still } },
    { name: 'パソコン', testIgnore: steps, use: { viewport: { width: 1280, height: 800 } } },
    { name: 'スマートフォン', testIgnore: steps, use: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, ...phone } },
  ],
});
