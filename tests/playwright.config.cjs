const { defineConfig } = require('playwright/test');

const phone = { isMobile: true, hasTouch: true }, steps = /steps\.spec\.cjs/, app = /\/app\.spec\.cjs/, lab = /(rig|scope|motion|tapp)\.spec\.cjs/;

// 先に npm run build を済ませておく。ソフトウェア描画（SwiftShader）で動かすので、速さは評価しない。
// 全手順の検査（steps）は 4 つの大きさの画面で、画面の働きの検査（app）はパソコンとスマートフォンの縦の画面で行う。
// 器具、鏡筒、遷移、TAPP の見え方の検査（rig、scope、motion、tapp）は、検査のページ（tests/lab/）を開発用のサーバーで開き、描画に使う値を直接調べる
module.exports = defineConfig({
  testDir: __dirname, outputDir: `${__dirname}/out`, timeout: 150000, workers: 3, fullyParallel: true, reporter: [['list']],
  use: { baseURL: 'http://127.0.0.1:4173', launchOptions: { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } },
  webServer: [
    { command: 'npx vite preview --host 127.0.0.1 --port 4173 --strictPort', url: 'http://127.0.0.1:4173', cwd: `${__dirname}/..` },
    { command: 'npx vite --host 127.0.0.1 --port 4174 --strictPort', url: 'http://127.0.0.1:4174/tests/lab/lab.html', cwd: `${__dirname}/..` },
  ],
  projects: [
    { name: '1280x800', testMatch: steps, use: { viewport: { width: 1280, height: 800 } } },
    { name: '390x844', testMatch: steps, use: { viewport: { width: 390, height: 844 }, ...phone } },
    { name: '360x640', testMatch: steps, use: { viewport: { width: 360, height: 640 }, ...phone } },
    { name: '844x390', testMatch: steps, use: { viewport: { width: 844, height: 390 }, ...phone } },
    { name: 'パソコン', testMatch: app, use: { viewport: { width: 1280, height: 800 } } },
    { name: 'スマートフォン', testMatch: app, use: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, ...phone } },
    { name: '幾何', testMatch: lab, use: { viewport: { width: 480, height: 300 }, hasTouch: true } },
  ],
});
