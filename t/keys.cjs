// 骨盤の操作（X 男女・U 子宮・N 展開を順に・一覧の切替ボタン・三角の表示・アトラスとの行き来）を、実際のキーとクリックで試す
const { chromium } = require('./pw.cjs');
(async () => { const b = await chromium.connectOverCDP(''), p = b.contexts()[0].pages()[0], errs = [], t0 = Date.now(); p.on('pageerror', (e) => errs.push(String(e.stack || e).slice(0, 300))); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  await p.setViewportSize({ width: 1000, height: 640 }); await p.goto('http://localhost:8765/fast.html'); await p.waitForFunction(() => !document.getElementById('loading'), null, { timeout: 60000 });
  await p.evaluate(() => { const L = window.__lv; L.start(); L.composer.render = () => {}; L.renderer.render = () => {}; });
  const st = () => p.evaluate(() => { const L = window.__lv, P = L.PEL; return [P.sex, P.win || '-', P.ut, 'pose' + L.pose, L.OM.flipped ? 'om' : '', L.SI.retract ? 'si' : '', 'gb' + L.GB.stage, 'cur ' + P.cur, document.getElementById('toast').textContent.slice(0, 60)].join(' '); });
  const wait = (ms) => p.waitForTimeout(ms), key = async (k, n = '') => { await p.keyboard.press(k); await wait(350); console.log(((Date.now() - t0) / 1000).toFixed(0) + 's', k, n, await st()); };
  await key('KeyU', '男性で U'); await key('KeyX'); await key('KeyU'); await key('KeyU'); await key('KeyU'); await key('KeyX');
  const n = await p.evaluate(() => document.querySelectorAll('#plist .plvw')[0].children.length); console.log('展開の数', n);
  for (let i = 0; i < n + 1; i++) await key('KeyN'); await key('Shift+KeyN'); await key('Shift+KeyN'); await key('KeyX', '展開中に X'); await key('KeyX');
  await p.keyboard.press('KeyV'); await wait(400); const clk = async (s) => { await p.click(s); await wait(350); console.log('クリック', s, await st()); };
  await clk('#plSex button[data-v="f"]'); await clk('#plUt button[data-v="1"]'); await clk('#plUt button[data-v="0"]'); await clk('#plSex button[data-v="m"]'); await clk('#plTri'); console.log('三角', await p.evaluate(() => { const o = []; window.__lv.PEL.grp.traverse((m) => { if (m.isMesh && m.visible && m.material.isShaderMaterial) o.push(m.userData.ja || m.userData.key); }); return o.length + ' ' + o.join('・').slice(0, 140); })); await clk('#plTri'); await p.keyboard.press('KeyV');
  await key('KeyX'); await key('KeyG', 'アトラスへ'); console.log('アトラス', await p.evaluate(() => document.body.className + ' ' + [...document.querySelectorAll('#tlist input:checked')].length)); await key('KeyG', '戻る'); await key('KeyX');
  console.log('errors', JSON.stringify(errs.slice(0, 5))); process.exit(0); })().catch((e) => { console.error(String(e).slice(0, 600)); process.exit(1); });
