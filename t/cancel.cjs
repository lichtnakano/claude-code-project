// 自動の誘導の途中で操作したら止まるか、0°の状態から視野へ移れるか、肝臓を見えない状態から探せるか
const { chromium } = require('./pw.cjs');
(async () => { const b = await chromium.connectOverCDP('http://localhost:9333'), p = b.contexts()[0].pages()[0], errs = []; p.on('pageerror', (e) => errs.push(String(e)));
  await p.setViewportSize({ width: 400, height: 260 }); await p.goto('http://localhost:8765/fast.html'); await p.waitForFunction(() => !document.getElementById('loading'), null, { timeout: 60000 });
  await p.evaluate(() => { const L = window.__lv; L.start(); if (L.composer) L.composer.render = () => {}; L.renderer.render = () => {}; }); const st = () => p.evaluate(() => { const L = window.__lv, S = L.S; return { 誘導中: !!(L.LK.v || L.LK.wait), yaw: +S.yaw.toFixed(2), pitch: +S.pitch.toFixed(2), depth: +S.depth.toFixed(2), port: S.port, ob: +(S.ob * 57.3).toFixed(0), center: document.getElementById('center').textContent.slice(0, 40), toast: document.getElementById('toast').textContent }; }), W = (ms) => new Promise((r) => setTimeout(r, ms));
  const T = async (n, f, ms) => { await f(); await W(ms); console.log(n, JSON.stringify(await st())); };
  await T('視野へ移り始める', () => p.evaluate(() => window.__lv.goView(9)), 250);
  await T('ドラッグ', async () => { await p.mouse.move(200, 130); await p.mouse.down(); await p.mouse.move(230, 140, { steps: 4 }); await p.mouse.up(); }, 900);
  await T('視野へ移り始める', () => p.evaluate(() => window.__lv.goView(3)), 250);
  await T('ホイール', () => p.mouse.wheel(0, -40), 900);
  await T('0°にする', () => p.keyboard.press('KeyR'), 200);
  await T('0°から胃の視野', () => p.evaluate(() => window.__lv.goView(4)), 5000);
  await T('虫垂の視野', () => p.evaluate(() => window.__lv.goView(8)), 5000);
  await T('肝臓を見る', () => p.evaluate(() => window.__lv.lookItem(window.__lv.ITEMS.find((i) => i.ja === '肝臓'))), 6000);
  await T('膵臓を見る', () => p.evaluate(() => window.__lv.lookItem(window.__lv.ITEMS.find((i) => i.ja === '膵臓'))), 1500);
  await T('キー I', () => p.keyboard.press('KeyI'), 2500); console.log(await p.evaluate(() => 'AP ' + window.__lv.AP.on)); await T('キー I', () => p.keyboard.press('KeyI'), 2500); console.log(await p.evaluate(() => 'AP ' + window.__lv.AP.on));
  await T('キー P', () => p.keyboard.press('KeyP'), 2000); await T('キー P', () => p.keyboard.press('KeyP'), 2000); console.log(await p.evaluate(() => 'GB ' + window.__lv.GB.stage)); await T('キー P', () => p.keyboard.press('KeyP'), 2000); console.log(await p.evaluate(() => 'GB ' + window.__lv.GB.stage));
  await p.setViewportSize({ width: 900, height: 560 }); console.log('errors', JSON.stringify(errs)); process.exit(0); })().catch((e) => { console.error(String(e)); process.exit(1); });
