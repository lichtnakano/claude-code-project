// 臓器を動かしたあとの、まわりの腹膜の陰。原本の色には、動かす前の臓器にさえぎられた光の陰が焼き込んであるので、その分を取り除き、動かしたあとの陰を付け直す
import { plant } from '../geometry/tree.mjs';
import { add, at, cross, ease, size, unit } from './mesh.mjs';

/** 半球へ振る向きの数と、さえぎるものを探す距離（cm）。原本を作ったときと同じ値で、向きの並びも同じ */
const RAYS = 48, REACH = 3, SKY = Array.from({ length: RAYS }, (_, k) => { const i = k + 0.5, s = Math.sqrt(i / RAYS), a = Math.PI * (1 + Math.sqrt(5)) * i; return [s * Math.cos(a), s * Math.sin(a), Math.sqrt(1 - i / RAYS)]; });
/** 開けた空の割合から、焼き込まれている明るさ */
const light = (open) => (0.22 + 0.78 * open) ** 1.249;

/** 面 m（形 0）の色から、面の集まり was の陰を除き、now の陰を付ける。頭側の縁では、原本と同じように陰を消していく */
export function relight(m, was, now) {
  const P = m.P[0], n = size(m), self = plant([{ pos: P, idx: m.idx, nrm: m.N }]).tree, A = plant(was).tree, B = plant(now).tree, first = new Map(), twin = Int32Array.from({ length: n }, (_, i) => { const k = at(P, i).map((v) => Math.round(v * 2e3)).join(); if (!first.has(k)) first.set(k, i); return first.get(k); }), rate = new Map(), hidden = new Set();
  for (let i = 0; i < n; i++) if (twin[i] === i) {
    const p = at(P, i); if (!A.near(...p, REACH) && !B.near(...p, REACH)) continue;
    const e = at(m.N, i), t = unit(cross(e, Math.abs(e[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])), u = cross(e, t), o = add(p, e, 0.05), sum = [0, 0, 0];
    for (const [x, y, z] of SKY) { const d = [0, 1, 2].map((k) => x * t[k] + y * u[k] + z * e[k]), own = self.ray(...o, ...d, 0, REACH) ? self.d : REACH; sum[0] += own; sum[1] += A.ray(...o, ...d, 0, own) ? A.d : own; sum[2] += B.ray(...o, ...d, 0, own) ? B.d : own; }
    const w = ease(0.9, 4.3, p[2]), [open, before, after] = sum.map((v) => light(1 - (1 - v / RAYS / REACH) * w)); rate.set(i, { before, after }); if (open - before > 0.12) hidden.add(i);
  }
  // 臓器が触れていた所は、陰が濃く、割り戻すとむらになる。まわりの色からなめらかに補う
  const link = new Map(); for (let t = 0; t < m.idx.length; t += 3) for (let k = 0; k < 3; k++) { const a = twin[m.idx[t + k]], b = twin[m.idx[t + ((k + 1) % 3)]]; if (a !== b) for (const [x, y] of [[a, b], [b, a]]) { if (!link.has(x)) link.set(x, new Set()); link.get(x).add(y); } }
  const C = m.C[0], bare = Array.from({ length: n }, (_, i) => at(C, i).map((v) => Math.log(Math.max(1, v) / (rate.get(i)?.before ?? 1)))); for (let round = 0; round < 400; round++) for (const i of hidden) { const s = [0, 0, 0]; let z = 0; for (const j of link.get(i) ?? []) { for (let k = 0; k < 3; k++) s[k] += bare[j][k]; z++; } if (z) bare[i] = s.map((v) => v / z); }
  for (let i = 0; i < n; i++) { const q = rate.get(twin[i]); if (q) for (let k = 0; k < 3; k++) C[3 * i + k] = Math.min(255, Math.exp(bare[twin[i]][k]) * q.after); }
  return { 直した点: rate.size, 補った点: hidden.size };
}
