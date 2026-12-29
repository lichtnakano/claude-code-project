// V20 の画面を動かし、術式・状態ごとに計算された形をそのまま取り出す（glb.mjs の前段）。
// 使い方：V20_DIR=<V20 の作業ツリー> node bake.cjs <術式> <出力先フォルダー>
//   V20 の作業ツリーは、コミット d813ed6 を取り出し、./all.sh js を済ませたもの。取り出すだけで、書き換えない。
const fs = require('fs'), path = require('path'), { STATES } = require('./states.cjs');
const V20 = process.env.V20_DIR, [proc, out] = process.argv.slice(2); if (!V20 || !STATES[proc] || !out) { console.error('V20_DIR と術式名、出力先を指定する'); process.exit(2); }
const { chromium } = require(path.join(V20, 't/pw.cjs'));

// 画面の中で動く部分：メッシュの頂点・法線・色・面と、名前の位置、カメラを集める
const collect = () => {
  const L = window.__lv, T = L.THREE, list = [], b64 = (a) => { const u = new Uint8Array(a.buffer, a.byteOffset, a.byteLength); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s); };
  const shown = (o) => { for (let q = o; q; q = q.parent) if (!q.visible) return false; return true; }; let pv = 0; L.scene.updateMatrixWorld(true);
  L.scene.traverse((o) => {
    if (!o.isMesh || !o.geometry.attributes.position || !o.userData.key) return; const u = o.userData, F = o.material.userData && o.material.userData.F, on = shown(o); if (!on && !(F && !u.so)) return;       // 隠れている構造のうち、深部の臓器・脈管だけを残す
    if (!on && (u.key === 'cov' || u.gone)) return; const g = o.geometry, A = g.attributes, n = A.position.count, P = new Float32Array(A.position.array.slice(0, 3 * n)), N = A.normal ? new Float32Array(A.normal.array.slice(0, 3 * n)) : null, M = o.matrixWorld, nm = new T.Matrix3().getNormalMatrix(M), v = new T.Vector3();
    for (let i = 0; i < n; i++) { v.fromArray(P, 3 * i).applyMatrix4(M).toArray(P, 3 * i); if (N) v.fromArray(N, 3 * i).applyMatrix3(nm).normalize().toArray(N, 3 * i); }
    const q8 = (a, s) => (a ? Uint8Array.from({ length: 3 * n }, (_, i) => { const w = a.array[Math.floor(i / 3) * s + (i % 3)]; return a.array instanceof Uint8Array ? w : Math.max(0, Math.min(255, Math.round(w * 255))); }) : null), col = q8(A.color, A.color && A.color.itemSize), k = A.aK && A.aK.array.some((x) => x) ? q8(A.aK, 3) : null, bad = [...P].some((x) => !Number.isFinite(x));
    list.push({ key: u.key, id: u.id || u.ov || (u.L ? 'surf' + pv++ : ''), ja: u.ja || '', on, n, fam: F ? F.a[1] : -1, side: o.material.side, op: o.material.opacity, bad, p: b64(P), nn: N && b64(N), c: col && b64(col), k: k && b64(k), l: u.L ? b64(Uint8Array.from(u.L)) : null, i: b64(g.index ? Uint32Array.from(g.index.array) : Uint32Array.from({ length: n }, (_, i) => i)) });
  });
  const pts = []; for (const f of [() => L.GB.labels(), () => L.PEL.labels()]) { try { for (const q of f()) pts.push({ k: q.k, ja: q.ja, p: q.p && q.p.toArray(), a: q.alt ? q.alt().slice(0, 24).map((x) => x.toArray()) : null }); } catch (e) { pts.push({ k: 'error', ja: String(e).slice(0, 80) }); } }
  const V = (q) => (q && q.isVector3 ? q.toArray() : null), AP = L.AP, GB = L.GB, ext = { apBase: V(AP.base), s4: V(GB.s4), sul0: V(GB.sul0), sul1: V(GB.sul1) };
  return { list, pts, lab: L.PEL.lab.map((q) => [q[0], q[1], q[2]]), ext };
};

(async () => {
  const b = await chromium.connectOverCDP(), p = await (await b.newContext({ viewport: { width: 420, height: 300 } })).newPage(), errs = []; p.on('pageerror', (e) => errs.push(String(e).slice(0, 200)));
  await p.goto('http://localhost:8765/fast.html'); await p.waitForFunction(() => !document.getElementById('loading') && window.__lv && window.__lv.settled, null, { timeout: 95000 });
  await p.evaluate(async () => { window.__draw = false; await window.__lv.READY; window.__lv.start(); });
  for (const [name, st] of Object.entries(STATES[proc])) {
    await p.evaluate((q) => window.__lv.applyState(q), st); await p.waitForFunction(() => window.__lv.settled(), null, { timeout: 120000, polling: 100 }); await p.waitForTimeout(400);
    const r = await p.evaluate(collect); fs.writeFileSync(path.join(out, `${proc}_${name}.json`), JSON.stringify(r)); console.log(proc, name, '構造', r.list.length, '見えている', r.list.filter((m) => m.on).length, '不正な座標', r.list.filter((m) => m.bad).length, '名前の点', r.pts.length);
  }
  if (errs.length) console.log('エラー', errs.length, errs[0]); process.exit(errs.length ? 1 : 0);
})().catch((e) => { console.error(String(e).slice(0, 600)); process.exit(1); });
