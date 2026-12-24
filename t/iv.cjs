// 内側アプローチの視野を撮る。args[0]：{名前:[yaw,pitch,depth,phi,port]} args[1]：ラベルを出す（1） args[2]：状態
module.exports = async ({ p, log, shot, args }) => {
  const lab = args[1] === '1'; await p.addStyleTag({ content: (lab ? '' : '.lab,#labels,#lvLbl{display:none!important}') + '#hud,.hud,#inset,#xh,#center,#dirs,#btnList,#btnAtlas,#tbar,#plist,#toast,#mission,#dial{display:none!important}' });
  const st = args[2] ? JSON.parse(args[2]) : { pose: 3, om: 1, si: 1, sex: 'm', win: 'i' };
  await p.evaluate(async (st) => { const L = window.__lv, N = window.__ln, raf = () => new Promise((r) => requestAnimationFrame(r)); L.start(); L.applyState(st); L.snapAbd(); const t = performance.now(); while (performance.now() - t < 6000 && !N.settled()) await raf(); await raf(); }, st);
  for (const [k, v] of Object.entries(JSON.parse(args[0]))) { const q = await p.evaluate((v) => { const N = window.__ln; N.S.ob = Math.PI / 6; return N.lnPlace({ port: v[4] || 0, yaw: v[0], pitch: v[1], depth: v[2], phi: v[3] || 0 }); }, v); await p.evaluate(() => { window.__draw = true; }); await shot(k); log(k, '前方', q.toFixed(1)); }
};
