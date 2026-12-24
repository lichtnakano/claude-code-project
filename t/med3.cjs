// 小腸を隠して、下腹部の後腹膜を真上・内側から見る。args: 状態 視野 隠すもの(JS式)
module.exports = async ({ p, log, shot, args }) => {
  await p.addStyleTag({ content: '.hud,#inset,#xh,#center,#dirs,#btnList,#btnAtlas,#tbar,#plist,#toast,#mission,#dial,#lvLbl{display:none!important}' });
  const st = JSON.parse(args[0]), vs = JSON.parse(args[1]);
  await p.evaluate(async ([st, hide]) => { const L = window.__lv, N = window.__ln, raf = () => new Promise((r) => requestAnimationFrame(r)); L.start(); L.applyState(st); L.snapAbd(); if (hide) (0, eval)('(L)=>{' + hide + '}')(L); const t = performance.now(); while (performance.now() - t < 5000 && !N.settled()) await raf(); await raf(); }, [st, args[2] || '']);
  for (const [k, v] of Object.entries(vs)) { const q = await p.evaluate((v) => { const L = window.__lv, N = window.__ln; N.S.ob = Math.PI / 6; const lim = N.lnPlace({ port: 0, yaw: v[0], pitch: v[1], depth: v[2], phi: v[3] || 0 }); return [+lim.toFixed(2)]; }, v); log(k, q); await p.evaluate(() => { window.__draw = true; }); await shot(k); }
};
