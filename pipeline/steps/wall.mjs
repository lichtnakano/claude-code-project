// 腹壁の頭側の端（横隔膜の頂）に空いている穴を、まわりの傾きになめらかにつながる丸みでふさぐ。肝臓を消したときに見える所
import { shade } from './cuff.mjs';
import { add, at, blank, dot, len, loops, mix, orient, sub, unit, vertex } from './mesh.mjs';

/** 穴の縁があるのは、これより頭側（cm） */
const TOP = -23.5;
/** 縁から中心までの、輪の半径の割合 */
const RINGS = [1, 0.85, 0.7, 0.55, 0.4, 0.25, 0.12];

export function dome(S) {
  const { states } = S.base, m = S.take('abdominalWall', states[0]), P = m.P[0], key = (v) => at(P, v).map((x) => Math.round(x * 2e3)).join(), count = new Map();
  const high = (v) => at(P, v)[2] < TOP; for (let i = 0; i < m.idx.length; i += 3) for (let e = 0; e < 3; e++) { const a = m.idx[i + e], b = m.idx[i + ((e + 1) % 3)]; if (!high(a) || !high(b)) continue; const [p, q] = [key(a), key(b)], k = p < q ? `${p} ${q}` : `${q} ${p}`; count.set(k, [...(count.get(k) ?? []), [a, b]]); }
  const rim = [...count.values()].filter((list) => list.length === 1).map(([e]) => e), [ring] = loops(m, rim).sort((a, b) => b.length - a.length); if (!ring) throw new Error('腹壁の頭側の端に、ふさぐ穴がない');

  // 縁での面の傾き（中心へ 1 cm 寄るごとに頭側へ進む長さ）の平均から、丸みの高さを決める
  const n = ring.length, o = ring.reduce((s, v) => add(s, at(P, v), 1 / n), [0, 0, 0]), color = ring.reduce((s, v) => add(s, at(m.C[0], v), 1 / n), [0, 0, 0]);
  const rise = ring.reduce((s, v) => { const out = sub(at(P, v), o), r = Math.hypot(out[0], out[1]), k = [out[0] / r, out[1] / r, 0], q = at(m.N, v); return s + Math.min(1.2, Math.abs(dot(q, k) / (q[2] || 1e-3))) * r / 2 / n; }, 0);
  const lid = blank({ ...m, P: [m.P[0]], C: [m.C[0]], tag: null }), point = (v, t) => { const p = at(P, v), q = mix(o, p, t); return vertex(lid, { p: [q[0], q[1], q[2] - rise * (1 - t * t)], n: [0, 0, 1], c: mix(color, at(m.C[0], v), t), uv: [q[0], q[1]], blend: 0 }); };
  const rows = RINGS.map((t) => ring.map((v) => point(v, t))), tip = vertex(lid, { p: [o[0], o[1], o[2] - rise], n: [0, 0, 1], c: color, uv: [o[0], o[1]], blend: 0 });
  rows.slice(1).forEach((b, i) => { const a = rows[i]; for (let k = 0; k < n; k++) { const j = (k + 1) % n; lid.idx.push(a[k], a[j], b[j], a[k], b[j], b[k]); } }); rows.at(-1).forEach((v, k) => lid.idx.push(v, rows.at(-1)[(k + 1) % n], tip));
  shade(orient(lid)); if (lid.N[3 * tip + 2] < 0) lid.N = lid.N.map((v) => -v);
  // 縁の法線は、もとの面と同じにして、継ぎ目に陰影の段を付けない。間の輪は、その間をつなぐ
  rows.forEach((row, i) => row.forEach((v, k) => { const w = RINGS[i] ** 6, q = unit(mix(at(lid.N, v), at(m.N, ring[k]), w)); if (len(q)) q.forEach((x, a) => { lid.N[3 * v + a] = x; }); }));
  S.put('abdominalWall', lid, Object.fromEntries(states.map((s) => [s, 0])));
}
