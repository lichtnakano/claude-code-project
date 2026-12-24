// 画面の配置の確認：node ui.cjs desk|touch
// desk：常駐ページ（読み込み直し）で、一覧を開いた画面・メニュー・視野へ移る操作を試す
// touch：タッチ端末の文脈で新しいページを開き、縦・横の画面と下のボタンを確かめる
const { chromium } = require('./pw.cjs'); const W15 = __dirname + '/../', mode = process.argv[2];
(async () => {
  const b = await chromium.connectOverCDP('http://localhost:9333'), errs = [], t0 = Date.now(), el = () => ((Date.now() - t0) / 1000).toFixed(1) + 's', wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const ctx = mode === 'touch' ? await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 }) : b.contexts()[0], p = mode === 'touch' ? await ctx.newPage() : ctx.pages()[0];
  p.on('pageerror', (e) => errs.push(String(e))); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  const over = () => p.evaluate(() => { const W = innerWidth, H = innerHeight, out = []; document.querySelectorAll('button,.panel,#plist,#hud,#tbar,#name,.lab,#toast').forEach((e) => { const r = e.getBoundingClientRect(); if (r.width < 1 || getComputedStyle(e).visibility === 'hidden' || !e.offsetParent && getComputedStyle(e).position !== 'fixed') return; if (r.right > W + 1 || r.left < -1 || r.bottom > H + 1 || r.top < -1) { let q = e.parentElement, sc = false; while (q) { const o = getComputedStyle(q); if (/(auto|scroll|hidden)/.test(o.overflowY + o.overflowX) && q !== document.body && q !== document.documentElement) { sc = true; break; } q = q.parentElement; } if (!sc) out.push(`${e.id || e.className || e.textContent.slice(0, 10)}(${r.left | 0},${r.top | 0},${r.right | 0},${r.bottom | 0})`); } }); return { 画面: [W, H], はみ出し: out }; });
  const ov = () => p.evaluate(() => { const B = [...document.querySelectorAll('#tbar button')].filter((e) => e.offsetParent && getComputedStyle(e).display !== 'none').map((e) => [e.id, e.getBoundingClientRect()]), hit = []; for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) { const a = B[i][1], c = B[j][1]; if (Math.min(a.right, c.right) - Math.max(a.left, c.left) > 1 && Math.min(a.bottom, c.bottom) - Math.max(a.top, c.top) > 1) hit.push(B[i][0] + '×' + B[j][0]); } return { ボタン: B.length, 最小の幅: Math.round(Math.min(...B.map((x) => x[1].width))), 最小の高さ: Math.round(Math.min(...B.map((x) => x[1].height))), 重なり: hit }; });
  const shot = async (n) => { await p.screenshot({ path: `${W15}ui_${n}.png` }); console.log(el(), n, JSON.stringify(await over())); };
  try {
    if (mode === 'touch') await b.contexts()[0].pages()[0].goto('about:blank');          // 常駐ページの描画を止めて、確認するページに計算を回す
    if (mode === 'desk') { await p.setViewportSize({ width: 1200, height: 750 }); await p.evaluate(() => { try { localStorage.clear(); } catch (e) { /* 使えない環境 */ } }); }
    await p.goto('http://localhost:8765/fast.html'); await p.waitForFunction(() => !document.getElementById('loading'), null, { timeout: 95000 }); console.log(el(), '読み込み');
    await shot(mode + '_menu');
    await p.evaluate(() => window.__lv.start()); await wait(500);
    if (mode === 'desk') { await p.keyboard.press('KeyV'); await wait(600); await shot('desk_list'); }
    else { await shot('touch_run'); console.log(JSON.stringify(await ov())); await p.tap('#tbList'); await wait(600); await shot('touch_list'); await p.tap('#tbList'); await p.setViewportSize({ width: 844, height: 390 }); await wait(800); await shot('touch_land'); console.log(JSON.stringify(await ov())); }
  } finally { if (mode === 'touch') await ctx.close(); else await p.setViewportSize({ width: 900, height: 560 }); }
  console.log(el(), 'errors', JSON.stringify(errs.slice(0, 5))); process.exit(0);
})().catch((e) => { console.error(String(e)); process.exit(1); });
