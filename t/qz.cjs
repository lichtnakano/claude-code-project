// 構造あてクイズの総当たり：各領域の最初の視野で出題されうるすべての構造について、画面上で正解と判定される範囲の広さと、指している点を押したときの判定を調べる：node r.cjs qz.cjs f1,f2,…
module.exports = async ({ p, log, args, shot }) => {
  for (const f of args[0].split(',')) {
    const n = await p.evaluate((f) => window.__ln.FIELDS.find((q) => q.id === f).v.length, f);
    for (let vi = 0; vi < n; vi++) {
      const r = await p.evaluate(async ([f, vi]) => { const N = window.__ln, L = window.__lv, LN = N.LN, S = N.S, raf = () => new Promise((r) => requestAnimationFrame(r)); window.__draw = false;
        const F0 = N.FIELDS.find((q) => q.id === f); N.lnField({ ...F0, v: [F0.v[vi]], N: 3 }); for (let k = 0; k < 900 && !(LN.on && LN.s && (LN.s.O || LN.s.T)); k++) await raf(); for (let k = 0; k < 400 && !(!N.LK.v && !N.LK.wait && N.settled()); k++) await raf();
        const objs = N.lnObjs(), A = N.lnAnchors(), st = 6, hits = []; for (let y = 6; y < innerHeight - 6; y += st) for (let x = 6; x < innerWidth - 6; x += st) { const h = N.hitAt(x, y, objs); if (h) hits.push([x, y, N.whatIs(h), h.point.clone()]); }
        const ui = ['mission', 'inset', 'dial', 'tbar'].map((i) => document.getElementById(i).getBoundingClientRect()).filter((b) => b.width), free = (x, y) => !ui.some((b) => x > b.left && x < b.right && y > b.top && y < b.bottom);
        const judge = (x, y, T, r = 5) => { let c = null; for (let n = 0; n < 17; n++) { const q = n === 0 ? 0 : n < 9 ? r : 2 * r, a = n * Math.PI / 4, h = N.hitAt(x + q * Math.cos(a), y + q * Math.sin(a), objs); if (!h) continue; const w = N.whatIs(h); if (n === 0) c = w.ja; if (N.isT(w, T) || (T.pt && h.point.distanceTo(T.pt()) < (T.r ?? 0.7))) return [1, c]; } return [0, c]; };
        return A.map((a) => { const T = N.lnKeyT(a.L), H = hits.filter((q) => free(q[0], q[1]) && (N.isT(q[2], T) || (T.pt && q[3].distanceTo(T.pt()) < (T.r ?? 0.7)))), b = N.W().labels ? null : N.lnSpot(a, T), at = b || a.s, self = judge(at.x, at.y, T), fo = N.W().labels ? null : !!b && b.n > 4; return { ja: a.L.ja, k: a.L.k, px: Math.round(Math.sqrt(H.length) * st), self: self[0], at: self[1], fo, des: !!N.descOf({ k: [a.L.k.replace(/^pv_/, ''), ...(T.k || [])], ja: a.L.ja }) }; }); }, [f, vi]);
      const bad = r.filter((q) => q.fo !== false && (!q.self || q.px < 9)); log(`${f}-${vi}`, r.length + ' 構造', bad.length ? '× ' + bad.map((q) => `${q.ja}[${q.px}px${q.self ? '' : ' 点を押しても不正解（' + q.at + '）'}]`).join(' ') : '○', '名前だけを問う：' + r.filter((q) => q.fo === false).map((q) => `${q.ja}(${q.px}px)`).join(' '), '説明なし：' + r.filter((q) => !q.des).map((q) => q.ja + '=' + q.k).join(' '), process.env.V ? r.map((q) => `${q.ja}[${q.px}]`).join(' ') : '');
    }
    await p.evaluate(() => window.__ln.lnQuit && window.__ln.lnQuit(true)).catch(() => 0);
  }
};
