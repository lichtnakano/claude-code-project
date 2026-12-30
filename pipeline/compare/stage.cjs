// 開発用サーバーと画面のないブラウザーを起動し、Engine を 1 つ置いたページを用意する。比較用の撮影と、形の検査で使う。
// 描画は、ふだんは SwiftShader で行う。環境変数 GL=mesa を付けると、OS の OpenGL（画面のない環境では、xvfb-run と Mesa のソフトウェア描画）を使う。
// SwiftShader では、多重標本化のときに物の縁へ暗い点が出るので、図を作るときは GL=mesa で撮る
const http = require('node:http'), path = require('node:path'), { chromium } = require('playwright');

const ROOT = path.join(__dirname, '../..');
const PAGE = `<!DOCTYPE html><style>html,body{margin:0;height:100%;background:#000}canvas{width:100vw;height:100vh;display:block}</style><canvas id="c"></canvas><script type="module">import * as THREE from '/node_modules/three/build/three.module.js'; import { Engine } from '/src/scene/engine.ts'; Object.assign(globalThis, { THREE, engine: new Engine(document.getElementById('c')) });</script>`;

/** size の画面で work(page) を実行し、終わったら片づける。ページの中では、globalThis.engine と THREE が使える。dense は、画面の 1 px あたりの画素数 */
module.exports = async (size, work, dense = 1) => {
  const { createServer } = await import('vite'), vite = await createServer({ root: ROOT, configFile: false, logLevel: 'error', server: { middlewareMode: true, hmr: false, ws: false, watch: null }, appType: 'custom' });
  const server = http.createServer((q, r) => { if (q.url === '/stage') { r.writeHead(200, { 'content-type': 'text/html' }); r.end(PAGE); } else vite.middlewares(q, r); }).listen(0, '127.0.0.1');
  const browser = await chromium.launch({ args: ['--use-gl=angle', ...(process.env.GL === 'mesa' ? ['--use-angle=gl', '--ignore-gpu-blocklist'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])] }), page = await browser.newPage({ viewport: size, deviceScaleFactor: dense });
  page.on('pageerror', (e) => { console.error(String(e)); process.exitCode = 1; });
  try { await page.goto(`http://127.0.0.1:${server.address().port}/stage`); await page.waitForFunction(() => globalThis.engine); await work(page); } finally { await browser.close(); server.close(); await vite.close(); }
};
