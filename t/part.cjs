// 骨盤の部分ごとの表示・非表示：腹腔鏡の一覧とアトラス。args[0]：lap | atl
module.exports = async ({ p, log, shot, args }) => {
  const st = (q) => p.evaluate(async (q) => { const L = window.__lv, N = window.__ln, raf = () => new Promise((r) => requestAnimationFrame(r)); L.start(); L.applyState(q); L.snapAbd(); const t = performance.now(); while (performance.now() - t < 5000 && !N.settled()) await raf(); await raf(); }, q);
  const it = (n, on) => p.evaluate(([n, on]) => { const L = window.__lv, i = L.ITEMS.find((x) => x.ja.startsWith(n)), t = performance.now(); L.setItem(i, on); return +(performance.now() - t).toFixed(1); }, [n, on]);
  const cnt = () => p.evaluate(() => { const L = window.__lv, v = L.PEL.vs[L.PEL.cur]; return v.surf.map((m) => m.geometry.index.count / 3 + (m.geometry.boundsTree ? 'B' : '-')).join(',') + ' 血管 ' + v.ve.map((m) => m.geometry.index.count / 3).join(',') + ' 隠した部分 ' + [...L.PEL.HID].join('') + (L.PEL.bare ? ' 深部を表示' : ''); });
  const at = async (n, v) => { await p.evaluate((v) => { const N = window.__ln; N.S.ob = Math.PI / 6; N.lnPlace({ port: v[4] || 0, yaw: v[0], pitch: v[1], depth: v[2], phi: v[3] || 0 }); window.__draw = true; }, v); await shot(n); };
  if (args[0] === 'lap') {
    await st({ pose: 1, om: 1, si: 1, sex: 'm' }); log('はじめ', await cnt()); await at('pt_0', [Math.PI, 0.5, 5, 0]);
    log('後腹膜を外す', await it('後腹膜', false), 'ms', await cnt()); await at('pt_1', [Math.PI, 0.5, 5, 0]); await at('pt_2', [2.6, 0.9, 3, 0]);
    log('腹壁も', await it('腹壁（', false), 'ms', await cnt()); log('膀胱', await it('膀胱', false), '直腸', await it('直腸', false), await cnt()); await at('pt_3', [Math.PI, 0.5, 5, 0]);
    for (const n of ['後腹膜', '腹壁（', '膀胱', '直腸']) await it(n, true); log('戻す', await cnt()); await at('pt_4', [Math.PI, 0.5, 5, 0]);
    await st({ pose: 1, om: 1, si: 1, sex: 'f' }); log('女性', await cnt()); log('子宮を外す', await it('子宮', false), await cnt()); await at('pt_5', [Math.PI, 0.5, 6, 0]);
    await p.evaluate(async () => { window.__lv.setPelvis('f', '', 1); const t = performance.now(); while (performance.now() - t < 3000) await new Promise((r) => requestAnimationFrame(r)); }); await it('子宮', true); log('子宮を戻す（挙上中）', await cnt()); await at('pt_6', [Math.PI, 0.7, 7, 0]);
  } else {
    const on = (id, v) => p.evaluate(([id, v]) => { const L = window.__lv; const A = document.getElementById('al_' + id); A.checked = v; A.onchange({ target: A }); }, [id, v]), ck = () => p.evaluate(() => ['a_utero', 'a_pvm', 'a_pvf', 'a_pwt', 'a_pws', 'a_pwp', 'a_pwi', 'a_pp', 'a_pw', 'a_pb', 'a_pr', 'a_pu', 'a_pt', 'a_msig', 'a_wall', 'a_ret'].map((k) => k + ':' + (document.getElementById('al_' + k).checked ? 1 : 0)).join(' '));
    const cam = (o, t) => p.evaluate(([o, t]) => { const X = window.__tx; X.tCam.position.set(...o); X.tCtl.target.set(...t); X.tCtl.update(); }, [o, t]);
    await st({ sex: 'm' }); await p.evaluate(async () => { document.getElementById('btnAtlas').click(); const t = performance.now(); while (performance.now() - t < 9000 && !document.getElementById('al_a_pp')) await new Promise((r) => setTimeout(r, 50)); }); log('入ったとき', await ck());
    const go = async (n) => { await p.evaluate(async () => { const e = window.__lv; for (let i = 0; i < 4; i++) await new Promise((r) => requestAnimationFrame(r)); document.getElementById('toast').classList.remove('show'); }); await shot(n); };
    for (const k of ['a_omen', 'a_si', 'a_mes']) await on(k, false);
    await on('a_pvm', true); await cam([0, 40, 48], [0, 2, 8]); log('男性の骨盤', await ck()); await go('pa_0');
    await on('a_pp', false); log('骨盤壁の腹膜を外す', await ck()); await go('pa_1'); await on('a_pw', false); await on('a_pt', false); await go('pa_2'); for (const k of ['a_pp', 'a_pw', 'a_pt']) await on(k, true);
    await p.evaluate(() => document.getElementById('tbWall').click()); log('腹壁ボタン 1 回目', await ck()); await p.evaluate(() => document.getElementById('tbWall').click()); log('腹壁ボタン 2 回目', await ck());
    await on('a_pwi', true); log('内側アプローチ', await ck()); for (const k of ['a_omen', 'a_si', 'a_mes', 'a_wall', 'a_ret']) await on(k, false); await cam([-20, 40, 20], [2, 2, 4]); await go('pa_3');
    await on('a_pvf', true); log('女性の骨盤', await ck()); for (const k of ['a_omen', 'a_si', 'a_mes']) await on(k, false); await on('a_pp', false); await cam([0, 40, 48], [0, 2, 8]); await go('pa_4');
    await p.evaluate(() => document.getElementById('tbLap').click()); log('腹腔鏡へ', await cnt()); await at('pa_5', [Math.PI, 0.5, 5, 0]); }
};
