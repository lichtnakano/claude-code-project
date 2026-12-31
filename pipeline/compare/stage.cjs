// 検査と作図のページ（tests/lab/lab.html）を、開発用サーバーと画面のないブラウザーで開く。タイトル画面の画像、比較図、面のすき間の検査、描画時間の計測で使う。
// 描画は、ふだんは SwiftShader で行う。環境変数 GL=mesa を付けると、OS の OpenGL（画面のない環境では、xvfb-run と Mesa のソフトウェア描画）を使う。
// SwiftShader では、多重標本化のときに物の縁へ暗い点が出るので、図を作るときは GL=mesa で撮る
const fs = require('node:fs'), http = require('node:http'), path = require('node:path'), { chromium } = require('playwright');

const ROOT = path.join(__dirname, '../..'), PAGE = '/tests/lab/lab.html';

/** size の画面で work(page) を実行し、終わったら片づける。ページの中では、globalThis.lab が使える。dense は、画面の 1 px あたりの画素数 */
module.exports = async (size, work, dense = 1) => {
  const { createServer } = await import('vite'), vite = await createServer({ root: ROOT, configFile: false, logLevel: 'error', server: { middlewareMode: true, hmr: false, ws: false, watch: null }, appType: 'custom' });
  const server = http.createServer((q, r) => { if (q.url === PAGE) { r.writeHead(200, { 'content-type': 'text/html' }); r.end(fs.readFileSync(path.join(ROOT, PAGE))); } else if (q.url === '/favicon.ico') { r.writeHead(204); r.end(); } else vite.middlewares(q, r); }).listen(0, '127.0.0.1');
  const browser = await chromium.launch({ args: ['--use-gl=angle', ...(process.env.GL === 'mesa' ? ['--use-angle=gl', '--ignore-gpu-blocklist'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])] }), page = await browser.newPage({ viewport: size, deviceScaleFactor: dense });
  page.on('pageerror', (e) => { console.error(String(e)); process.exitCode = 1; });
  try { await page.goto(`http://127.0.0.1:${server.address().port}${PAGE}`); await page.waitForFunction(() => globalThis.lab); await work(page); } finally { await browser.close(); server.close(); await vite.close(); }
};
