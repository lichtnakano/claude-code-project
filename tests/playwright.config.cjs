const { defineConfig } = require('playwright/test');

// 先に npm run build を済ませておく。ソフトウェア描画（SwiftShader）で動かすので、速さは評価しない
module.exports = defineConfig({
  testDir: __dirname, outputDir: `${__dirname}/out`, timeout: 120000, workers: 2, fullyParallel: true, reporter: [['list']],
  use: { baseURL: 'http://127.0.0.1:4173', launchOptions: { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } },
  webServer: { command: 'npx vite preview --host 127.0.0.1 --port 4173 --strictPort', url: 'http://127.0.0.1:4173', cwd: `${__dirname}/..` },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1280, height: 800 } } },
    { name: 'phone', use: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } },
  ],
});
