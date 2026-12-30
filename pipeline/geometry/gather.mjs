// bake.cjs が取り出した状態別の形を、構造ごとにまとめて geometry/abdomen.glb（形の原本）にする。
// 使い方：node gather.mjs <bake.cjs の出力フォルダー> <出力する GLB>
// ・同じ面のつながりをもつ状態は 1 つのメッシュにまとめ、位置の違いをモーフターゲットとして持つ（同じ位置の状態は共有する）
// ・つながりが違う状態（腹膜を開く前と後など）は、別のメッシュ「識別子#番号」にする
import fs from 'node:fs'; import path from 'node:path'; import { createHash } from 'node:crypto'; import { createRequire } from 'node:module';
import { STRUCTURES, PARTS } from './structures.mjs'; import { writeGLB } from './glb.mjs';
const { STATES } = createRequire(import.meta.url)('./states.cjs'), [src, out] = process.argv.slice(2);
const dec = (s, T) => { const b = Buffer.from(s, 'base64'); return new T(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
const uid = (m) => (m.key === 'grasp' ? 'grasp|' + m.ja : m.id ? m.key + '|' + m.id : m.key), partIds = [...new Set(Object.keys(PARTS).filter((k) => !k.includes('|')).map((k) => PARTS[k].id))], shapes = new Map(), marks = {}, seen = new Set();

for (const [proc, st] of Object.entries(STATES)) for (const name of Object.keys(st)) {
  const state = proc + '.' + name, r = JSON.parse(fs.readFileSync(path.join(src, `${proc}_${name}.json`))), by = new Map(); for (const m of r.list) { const u = uid(m); if (!by.has(u)) by.set(u, []); by.get(u).push(m); seen.add(u); }
  marks[state] = Object.fromEntries(r.pts.filter((q) => q.p).map((q) => [q.k, q.p.map((v) => +v.toFixed(3))]));
  for (const S of STRUCTURES) {
    if (proc === 'tlh' && /^(vas|testicular)/.test(S.id)) continue; let L = S.v20.flatMap((u) => by.get(u) || []); if (!L.length) continue; if (L.some((m) => m.on)) L = L.filter((m) => m.on);   // 腹膜を開いて出した構造があれば、奥にある元の形は使わない
    const n = L.reduce((a, m) => a + m.n, 0), pos = new Float32Array(3 * n), nrm = new Float32Array(3 * n), col = new Uint8Array(4 * n), mix = new Uint8Array(4 * n), tri = []; let o = 0, hasMix = false;
    for (const m of L) { const P = dec(m.p, Float32Array), N = m.nn && dec(m.nn, Float32Array), C = m.c && dec(m.c, Uint8Array), K = m.k && dec(m.k, Uint8Array), lab = m.l && dec(m.l, Uint8Array), I = dec(m.i, Uint32Array); pos.set(P, 3 * o); if (N) nrm.set(N, 3 * o);
      for (let i = 0; i < m.n; i++) { for (let k = 0; k < 3; k++) { col[4 * (o + i) + k] = C ? C[3 * i + k] : 255; if (K) mix[4 * (o + i) + k] = K[3 * i + k]; } col[4 * (o + i) + 3] = 255; if (lab) mix[4 * (o + i) + 3] = 1 + partIds.indexOf(PARTS[r.lab[lab[i]][0]].id); } hasMix ||= !!(K || lab);
      for (let i = 0; i < I.length; i += 3) { let [a, b, c] = [I[i], I[i + 1], I[i + 2]]; while (a > b || a > c) [a, b, c] = [b, c, a]; if (a !== b && b !== c && a !== c) tri.push([a + o, b + o, c + o]); } o += m.n; }
    // 面の並びと向きをそろえてから比べる。小腸の内側のひだでは、つぶれた面の向きだけが状態によって逆になる（面積の 0.04 % 以下）ので、向きの違いは同じつながりとみなし、最初の状態の向きを使う
    tri.sort((x, y) => x[0] - y[0] || Math.min(x[1], x[2]) - Math.min(y[1], y[2]) || Math.max(x[1], x[2]) - Math.max(y[1], y[2])); const idx = Uint32Array.from(tri.flat()), topo = n + ':' + createHash('md5').update(Uint32Array.from(tri.flatMap((t) => [t[0], Math.min(t[1], t[2]), Math.max(t[1], t[2])]))).digest('hex'), key = S.id; if (!shapes.has(key)) shapes.set(key, { S, variants: new Map() });
    const V = shapes.get(key).variants; if (!V.has(topo)) V.set(topo, { idx, mix: hasMix ? mix : null, list: [] }); V.get(topo).list.push({ state, pos, nrm, col, on: L.some((m) => m.on) });
  }
}
const unused = [...seen].filter((u) => !STRUCTURES.some((S) => S.v20.includes(u))); if (unused.length) console.log('対応表にない構造：', unused.join(', '));

const meshes = []; let triangles = 0;
for (const { S, variants } of shapes.values()) { let k = 0; for (const v of variants.values()) {
  // 同じ位置・色の状態をまとめる
  const uniq = []; for (const s of v.list) { let u = uniq.find((q) => { let d = 0, c = 0; for (let i = 0; i < q.pos.length; i++) d = Math.max(d, Math.abs(q.pos[i] - s.pos[i])); for (let i = 0; i < q.col.length; i++) c = Math.max(c, Math.abs(q.col[i] - s.col[i])); return d < 0.002 && c < 5; }); if (!u) uniq.push(u = { ...s, states: [] }); u.states.push(s); }
  // 使われていない頂点を除き、どの状態でも重なっている頂点（管の継ぎ目など）を 1 つにする
  const map = new Int32Array(uniq[0].pos.length / 3).fill(-1), at = new Map(), keep = []; for (const i of v.idx) { if (map[i] >= 0) continue; const q = uniq.map((u) => [0, 1, 2].map((c) => Math.round(u.pos[3 * i + c] * 2000) + ',' + Math.round(u.nrm[3 * i + c] * 6)).join()).join('/') + '/' + [0, 1, 2].map((c) => uniq[0].col[4 * i + c] >> 2).join() + '/' + (v.mix ? v.mix[4 * i + 3] : ''); if (!at.has(q)) { at.set(q, keep.length); keep.push(i); } map[i] = at.get(q); }
  const idx = []; for (let i = 0; i < v.idx.length; i += 3) { const [a, b, c] = [map[v.idx[i]], map[v.idx[i + 1]], map[v.idx[i + 2]]]; if (a !== b && b !== c && a !== c) idx.push(a, b, c); }
  const pick = (A, s) => { const q = new A.constructor(keep.length * s); keep.forEach((i, j) => { for (let c = 0; c < s; c++) q[j * s + c] = A[i * s + c]; }); return q; };
  const nrm = pick(uniq[0].nrm, 3), sum = new Float32Array(nrm.length), P = pick(uniq[0].pos, 3);                      // 元の法線の長さが 0 の頂点は、まわりの面の向きで補う
  for (let i = 0; i < idx.length; i += 3) { const [a, b, c] = [3 * idx[i], 3 * idx[i + 1], 3 * idx[i + 2]], u = [0, 1, 2].map((k) => P[b + k] - P[a + k]), w = [0, 1, 2].map((k) => P[c + k] - P[a + k]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; for (const q of [a, b, c]) for (let k = 0; k < 3; k++) sum[q + k] += n[k]; }
  for (let i = 0; i < nrm.length; i += 3) { const src = Math.hypot(nrm[i], nrm[i + 1], nrm[i + 2]) > 0.2 ? nrm : sum, l = Math.hypot(src[i], src[i + 1], src[i + 2]); for (let k = 0; k < 3; k++) nrm[i + k] = l > 1e-9 ? src[i + k] / l : k === 1 ? 1 : 0; }
  const shape = {}, hidden = []; uniq.forEach((u, i) => { for (const s of u.states) { shape[s.state] = i; if (!s.on) hidden.push(s.state); } });
  const base = uniq[0], differs = (a, b) => { for (let i = 0; i < a.length; i++) if (Math.abs(a[i] - b[i]) > 4) return true; return false; };
  meshes.push({ name: S.id + (variants.size > 1 ? '#' + k++ : ''), idx, pos: pick(base.pos, 3), nrm, col: pick(base.col, 4), mix: v.mix && pick(v.mix, 4), targets: uniq.slice(1).map((u) => ({ name: u.states[0].state, pos: pick(u.pos, 3), col: differs(u.col, base.col) ? pick(u.col, 4) : null })), extras: { id: S.id, ja: S.ja, tissue: S.tissue, group: S.group, drawn: S.drawn, shape, ...(hidden.length ? { hidden: hidden.length === v.list.length ? true : hidden } : {}) } }); triangles += idx.length / 3;
} }
writeGLB(out, meshes, { parts: partIds.map((id) => ({ id, ja: Object.values(PARTS).find((p) => p.id === id).ja })), landmarks: marks, source: 'Z-Anatomy (CC BY-SA 4.0), BodyParts3D (CC BY-SA 2.1 JP)。drawn: true は作図' });
console.log('構造', shapes.size, 'メッシュ', meshes.length, '三角形', triangles, '頂点', meshes.reduce((a, m) => a + m.pos.length / 3, 0), 'モーフ', meshes.reduce((a, m) => a + m.targets.length, 0), '容量 MB', (fs.statSync(out).size / 1e6).toFixed(1));
