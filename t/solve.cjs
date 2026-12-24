// お手本の視野を求める：node r.cjs solve.cjs 科目,科目…（FRESH=1）。結果は lv/科目.json
// 目標が照準の輪に入り、指定の距離にあり、軸の先に 0.8cm 以上の余裕がある向きを、ポート・深さ・斜視の向きを変えて探す
const fs = require('fs');
module.exports = async ({ p, log, args }) => {
  const out = __dirname + '/../lv/'; fs.mkdirSync(out, { recursive: true });
  for (const cid of args[0].split(',')) {
    const jobs = await p.evaluate((cid) => { const N = window.__ln, J = [], c = N.CID[cid]; if (c) for (const q of ['g', 'p', 'q']) (c[q] || []).forEach((s, i) => { if (s.ty === 'aim' || s.tg) J.push({ id: `${cid}.${q}${i}`, q, i, t: s.t }); }); const F = N.FIELDS.find((f) => f.id === cid); if (F) F.v.forEach((v, i) => { if (v.tg) J.push({ id: `${cid}.z${i}`, z: i, t: F.n }); }); return J; }, cid); const R = {}, only = args[1] ? args[1].split(',') : null;
    for (const j of jobs) { if (only && !only.includes(j.id.split('.')[1])) continue;
      const r = await p.evaluate(async ([cid, j, PT]) => {
        const N = window.__ln, L = window.__lv, S = N.S, raf = () => new Promise((r) => requestAnimationFrame(r)), V3 = L.THREE.Vector3, t0 = performance.now(), F = N.FIELDS.find((f) => f.id === cid), c = N.CID[cid] || F, s = j.z !== undefined ? F.v[j.z] : c[j.q][j.i], T = s.tg || s, side = c.side;
        if (!N.LN.on || N.LN.c.id !== 'solve' + cid) { document.getElementById('goLearn').click(); N.lnBegin({ id: 'solve' + cid, n: 'x', side, sex: c.sex, from: side ? null : { port: 0, yaw: 0, pitch: 0.42, depth: 3 } }, 'p', [{ ty: 'pick', t: 'x', k: ['none'] }]); for (let k = 0; k < 600 && !(N.LN.on && N.LN.s); k++) await raf(); }
        // この課題までの状態を順に適用する（省略した項目は前の課題を引き継ぐ）
        let st = null, ob = Math.PI / 6, from = null, lung = 0; if (j.z !== undefined) lung = s.lung ?? 0; else for (let i = 0; i <= j.i; i++) { const q = c[j.q][i], V = q.go && (typeof q.go === 'string' ? N.VIEWS.find((v) => v.n === q.go) : q.go); if (q.st) st = q.st; else if (V && V.st) st = V.st; if (q.ob !== undefined) ob = q.ob; else if (V) ob = Math.PI / 6; if (q.from) from = q.from; if (q.lung !== undefined) lung = q.lung; }
        if (side) N.setLungPos(lung, true); else { N.applyState(st || {}); L.snapAbd(); } L.scene.updateMatrixWorld(true); const w0 = performance.now(); while (performance.now() - w0 < 7000 && !N.settled()) await raf(); await raf(); S.ob = ob;
        const W = N.W(), objs = N.lnObjs(), ports = W.ports.length, cm = T.cm || [2, 12], D0 = Math.min(cm[0] + 0.5 * (cm[1] - cm[0]), 8), lab = T.nr && W.labels().find((l) => l.k === T.nr), ptT = T.pt && T.pt(), hitOk = (h) => { if (ptT) return h.point.distanceTo(ptT) < (T.r ?? 0.9); const w = N.whatIs(h); return N.isT(w, T) && (!lab || h.point.distanceTo(lab.p) < 2.5); };
        const cx = innerWidth / 2, cy = innerHeight / 2, RP = [[0, 0]]; for (let i = 0; i < 6; i++) RP.push([Math.cos(i * Math.PI / 3) * 15, Math.sin(i * Math.PI / 3) * 15]); for (let i = 0; i < 8; i++) RP.push([Math.cos(i * Math.PI / 4) * 60, Math.sin(i * Math.PI / 4) * 60]);
        const evalAt = (v) => { const lim = N.lnPlace(v); if (lim < v.depth + 0.8) return null; if (s.when && !s.when()) return null; const q = N.lnAim({ ...T, when: null }); if (q.in !== 1) return null; let c0 = 0, c1 = 0; const ctr = new V3(); let n = 0; for (let k = 0; k < RP.length; k++) { const h = N.hitAt(cx + RP[k][0], cy + RP[k][1], objs); if (h && hitOk(h)) { if (k < 7) { c0++; ctr.add(h.point); n++; } else c1++; } } if (!n) return null;
          let near = 9; for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, h = N.hitAt(cx + Math.cos(a) * innerHeight * 0.38, cy + Math.sin(a) * innerHeight * 0.38, objs); if (h) near = Math.min(near, h.distance); }
          const phi = Math.abs(v.phi), sc = (c0 / 7 + 0.45 * c1 / 8 + 0.15) * Math.exp(-(((q.d - D0) / (0.35 * (cm[1] - cm[0]) + 0.6)) ** 2)) * (0.4 + 0.6 * Math.min(1, near / 3)) * (v.port === 0 ? 1.4 : 1) * (phi < 0.1 ? 1.15 : phi < 1 ? 1.05 : 1); return { sc, v, d: q.d, a: ctr.multiplyScalar(1 / n), c0, c1, near, lim }; };
        // 回すだけの課題：向きと深さは from のまま、斜視の向きだけを変える
        if (s.lock) { const f = { port: 0, phi: 0, ...from }; let on = []; for (let k = -180; k < 180; k += 3) { const e = evalAt({ ...f, phi: k * Math.PI / 180 }); if (e) on.push([k, e]); } if (!on.length) return { id: j.id, none: 1, st }; let m = on[0]; for (const o of on) if (o[1].sc > m[1].sc) m = o; const e = m[1]; return { id: j.id, v: e.v, a: e.a.toArray(), d: e.d, range: [on[0][0], on[on.length - 1][0], on.length * 3], sc: e.sc }; }
        // 1 粗い走査で目標の点を集める
        const pts = [], ax = new V3(), vw = new V3(), R = N.lnRay; const add = (q) => { if (pts.length < 60 && !pts.some((o) => o.distanceTo(q) < 0.8)) pts.push(q.clone()); };
        if (!T.nr) for (const q of N.tPtsOf(T)) add(q); if (lab) add(lab.p);
        for (let pi = 0; pi < ports && pts.length < 60; pi++) for (const dep of [2, 4, 6.5, 9]) for (const phi of [0, Math.PI, 1.6, -1.6]) for (let y = -3.1; y < 3.1; y += side ? 0.2 : 0.24) for (let q = W.pmin + 0.02; q < W.pmax; q += 0.2) { N.axisOf(y, q, ax); N.viewOf(ax, S.ob, phi, vw); const o = W.ports[pi].p.clone().addScaledVector(ax, dep); R.set(o, vw); R.far = 22; const h = R.intersectObjects(objs, false)[0]; if (h && hitOk(h)) add(h.point); if (performance.now() - t0 > 14000) break; }
        // 2 それぞれの点へ向け、深さと斜視の向きを変えて評価する
        const B = []; const phis = S.ob > 0.1 ? [0, 0.7, -0.7, 1.5, -1.5, 2.3, -2.3, Math.PI] : [0];
        for (const q of pts) for (let pi = 0; pi < ports; pi++) { if (PT >= 0 && pi !== PT) continue; if (pi && !side && B.some((b) => b.v.port === 0 && b.sc > 0.9)) continue; for (const dep of [1.5, 3, 4.5, 6, 7.5, 9, 10.5, 12, 13.5, 15]) for (const phi of phis) { const a = L.aimAt(W.ports[pi].p, q, dep, S.ob, phi); if (a.off > 0.05) continue; const d = a.tip.distanceTo(q); if (d < cm[0] - 0.5 || d > cm[1] + 0.8) continue; const e = evalAt({ port: pi, yaw: a.yaw, pitch: a.pitch, depth: dep, phi }); if (e) B.push(e); } if (performance.now() - t0 > 42000) break; }
        if (!B.length) return { id: j.id, none: 1, pts: pts.length, st, ms: Math.round(performance.now() - t0) }; B.sort((x, y) => y.sc - x.sc); let m = B[0];
        // 3 まわりを細かく動かして仕上げる
        for (let r = 0, step = 1; r < 3; r++, step /= 2) for (const [dy, dp, dd, df] of [[0.06, 0, 0, 0], [-0.06, 0, 0, 0], [0, 0.06, 0, 0], [0, -0.06, 0, 0], [0, 0, 0.8, 0], [0, 0, -0.8, 0], [0, 0, 0, 0.35], [0, 0, 0, -0.35]]) { const v = { port: m.v.port, yaw: m.v.yaw + dy * step, pitch: Math.min(W.pmax, Math.max(W.pmin, m.v.pitch + dp * step)), depth: Math.max(1, m.v.depth + dd * step), phi: S.ob > 0.1 ? m.v.phi + df * step : 0 }, e = evalAt(v); if (e && e.sc > m.sc) m = e; }
        return { id: j.id, v: m.v, a: m.a.toArray(), d: m.d, sc: m.sc, c: [m.c0, m.c1], near: m.near, lim: m.lim, n: B.length, pts: pts.length, ms: Math.round(performance.now() - t0) };
      }, [cid, j, +(process.env.PORT ?? -1)]);      // PORT=0：臍のポートだけで探す
      const f = (x, n = 3) => +x.toFixed(n); if (r.none) log('×', j.id, j.t, r); else { let ph = r.v.phi; ph -= 2 * Math.PI * Math.round(ph / (2 * Math.PI)); let yw = r.v.yaw; yw -= 2 * Math.PI * Math.round(yw / (2 * Math.PI)); R[j.id] = [r.v.port, f(yw), f(r.v.pitch), f(r.v.depth, 1), f(ph, 2), r.a.map((x) => f(x, 2))]; log(j.id, j.t, R[j.id], `d ${f(r.d, 1)} sc ${f(r.sc, 2)} ring ${r.c} near ${r.near && f(r.near, 1)} n ${r.n} ${r.ms}ms ${r.range || ''}`); }
      const F = out + cid + '.json', old = only && fs.existsSync(F) ? JSON.parse(fs.readFileSync(F)) : {}; fs.writeFileSync(F, JSON.stringify({ ...old, ...R }));
    }
  }
};
