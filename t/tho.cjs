// 胸腔アトラス・胸腔鏡・腹腔の行き来：ボタンの表示と動き、キーの効き方、状態の残り方を調べる：node tho.cjs <atlas|vats>
const { chromium } = require('./pw.cjs'), W15 = __dirname + '/../', part = process.argv[2];
(async () => {
  const b = await chromium.connectOverCDP('http://localhost:9333'), ctx = await b.newContext({ viewport: { width: 900, height: 560 } }), p = await ctx.newPage(), errs = [], t0 = Date.now(), el = () => ((Date.now() - t0) / 1000).toFixed(1) + 's';
  p.on('pageerror', (e) => errs.push(String(e))); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  const W = (ms) => new Promise((r) => setTimeout(r, ms)), ev = (f, a) => p.evaluate(f, a), log = (n, x) => console.log(el(), n, typeof x === 'string' ? x : JSON.stringify(x));
  const vis = (ids) => ev((ids) => Object.fromEntries(ids.map((i) => { const e = document.getElementById(i); return [i, !e ? 'なし' : e.getBoundingClientRect().width > 0 && getComputedStyle(e).visibility !== 'hidden' ? '見える「' + e.textContent + '」' : '隠れ']; })), ids);
  try {
    await p.goto('http://localhost:8765/fast.html'); await p.waitForFunction(() => !document.getElementById('loading'), null, { timeout: 80000 });
    log('読み込み', await ev(() => { const c = {}; document.querySelectorAll('[id]').forEach((e) => { c[e.id] = (c[e.id] || 0) + 1; }); return { 重複ID: Object.keys(c).filter((k) => c[k] > 1) }; }));
    if (part === 'atlas') {
      await ev(() => window.__tx.enterAtlas('thorax')); await p.waitForFunction(() => window.__tx.A && window.__tx.A.kind === 'thorax', null, { timeout: 60000 }); await W(800);
      log('胸腔アトラス', await vis(['tbLung', 'tbWall', 'tbLungV', 'tbGB', 'btnList', 'tbar', 'hudBL', 'inset']));
      const st = () => ev(() => { const A = window.__tx.A; return { 肺: A.layerIds.map((k) => k + ':' + A.byId[k].on + '/' + A.byId[k].op).join(' '), 表示: A.items.filter((q) => q.on).length, 全: A.items.length }; });
      log('はじめ', await st()); await p.screenshot({ path: W15 + 'th_at0.png' });
      for (let i = 0; i < 3; i++) { await p.click('#tbLung'); await W(300); log('肺ボタン' + (i + 1), await st()); if (i === 1) await p.screenshot({ path: W15 + 'th_at1.png' }); }
      await p.click('#tbWall'); await W(300); log('胸壁ボタン', { 表示: (await st()).表示 }); await p.click('#tbLabels'); await W(500); log('名前', await ev(() => document.querySelectorAll('#tlabels > *').length));
      await p.click('#tbReset'); await W(600); log('リセット', await st()); await p.screenshot({ path: W15 + 'th_at2.png' });
      await p.keyboard.press('KeyI'); await p.keyboard.press('KeyP'); await W(400); log('アトラスで I・P キー（腹腔の状態は変わらないはず）', await ev(() => ({ AP: window.__lv.AP.on, GB: window.__lv.GB.stage })));
      await ev(() => window.__tx.enterAtlas('abd')); await p.waitForFunction(() => window.__tx.A && window.__tx.A.kind === 'abd', null, { timeout: 60000 }); await W(600); log('腹腔アトラスへ', await vis(['tbLung', 'tbWall', 'tbLungV', 'tbAtA'])); await p.screenshot({ path: W15 + 'th_at3.png' });
      await p.click('#tbMenuT'); await W(500); await ev(() => window.__lv.start()); await W(500); log('腹腔鏡へ', { ...await vis(['tbGB', 'btnList', 'hudBL', 'inset', 'tbarT']), 中央: await ev(() => document.getElementById('center').textContent) }); await p.screenshot({ path: W15 + 'th_at4.png' });
    } else {
      await ev(() => { window.__lv.start(); window.__lv.goView(9); }); await W(2500); log('虫垂を展開してから胸腔鏡へ', await ev(() => ({ AP: window.__lv.AP.on })));
      await ev(() => window.__vats.enterVats('r')); await p.waitForFunction(() => document.body.classList.contains('vats'), null, { timeout: 70000 }); await W(1500);
      log('胸腔鏡 右', { ...await vis(['tbLung', 'tbLungV', 'tbSide', 'tbGB', 'btnList', 'hudBL', 'inset']), 中央: await ev(() => document.getElementById('center').textContent) }); await p.screenshot({ path: W15 + 'th_v0.png' });
      await p.keyboard.press('KeyI'); await p.keyboard.press('KeyP'); await p.keyboard.press('KeyV'); await W(500); log('胸腔鏡で I・P・V キー', await ev(() => ({ AP: window.__lv.AP.on, GB: window.__lv.GB.stage, 一覧: document.getElementById('plist').getBoundingClientRect().width })));
      for (let i = 0; i < 2; i++) { await ev(() => document.getElementById('tbLungV').click()); await W(1600); log('肺の圧排', await ev(() => document.getElementById('toast').textContent)); await p.screenshot({ path: W15 + `th_v${i + 1}.png` }); }
      await p.keyboard.press('KeyL'); await W(400); await ev(() => window.__vats.enterVats('l')); await p.waitForFunction(() => window.__vats.VS.side === 'l' && !document.getElementById('tbusy').classList.contains('on'), null, { timeout: 60000 }); await W(1500); log('胸腔鏡 左', { 中央: await ev(() => document.getElementById('center').textContent), 名前: await ev(() => [...document.querySelectorAll('.lab')].filter((e) => e.style.display !== 'none').map((e) => e.textContent).join('・')) }); await p.screenshot({ path: W15 + 'th_v3.png' });
      await ev(() => window.__lv.start()); await W(1500); log('腹腔へ戻る', { ...await vis(['tbLungV', 'btnList', 'hudBL']), 状態: await ev(() => ({ AP: window.__lv.AP.on, GB: window.__lv.GB.stage, 中央: document.getElementById('center').textContent })) }); await p.screenshot({ path: W15 + 'th_v4.png' });
    }
  } finally { await ctx.close(); }
  console.log(el(), 'errors', JSON.stringify(errs.slice(0, 5))); process.exit(0);
})().catch((e) => { console.error(String(e).slice(0, 600)); process.exit(1); });
