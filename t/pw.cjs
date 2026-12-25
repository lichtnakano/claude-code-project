// 試験ごとにブラウザーを起動し、スクリプトの終了とともに閉じる。ページは常駐サーバーを使わず、srv18 のファイルをその場で返す
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'); process.env.RELOAD = '1';
const ROOT = path.join(__dirname, '..', process.env.SRV || 'srv18'), MT = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json' };
// 環境変数 Q=0〜2：V20 のページを、その画質に固定して返す（?q= と同じ）
const Q = process.env.Q, pin = (f) => { const b = fs.readFileSync(f); if (!Q || !/\.html$/.test(f)) return b; const s = b.toString('utf8'); if (!s.includes('QURL =')) return b; const o = s.replace(/QURL = \/.{4,30}?\/\.exec\(location\.search\)/, `QURL = ['', '${Q}']`); if (o === s) throw new Error('画質を固定できない'); return o; };
const serve = (c) => c.route('http://localhost:8765/**', (r) => { const f = path.join(ROOT, decodeURIComponent(new URL(r.request().url()).pathname)); if (!f.startsWith(ROOT) || !fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); return r.fulfill({ status: 200, contentType: MT[path.extname(f)] || 'application/octet-stream', body: pin(f) }); });
exports.serve = serve;
exports.chromium = { connectOverCDP: async () => { const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const nc = b.newContext.bind(b); b.newContext = async (o) => { const c = await nc(o); await serve(c); return c; };
  const c = await b.newContext({ viewport: { width: 900, height: 560 } }); await c.newPage(); return b; } };
