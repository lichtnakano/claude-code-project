// トロッカーの通る所の腹壁。まわりの網目を細かくし、縁が正確な円になる孔を開ける。
// 縁を筒へ寄せ、放射状のひだを付ける変形は、筒の傾きに合わせて画面で行う（src/scene/material.ts の drape）
import { CANNULA, WIDE } from '../../src/scene/forge.ts';
import { add, at, clip, cross, dot, ease, len, mix, size, sub, unit, vertex } from './mesh.mjs';

/** 孔を開ける構造。画面で引き込みの変形を受ける構造（src/scene/pack.ts の PIERCED）と同じ */
const SKIN = ['abdominalWall', 'pelvis'];
/** 腹壁とみなす、ポートの面からの高さの上限（cm） */
const HIGH = 1.6;
/** 孔の縁から、この距離（cm）までは平らにし、FLAT cm でもとの面に戻す */
const EVEN = 0.12, FLAT = 0.95;
/** 孔の縁から d cm 離れた所の、三角形の辺の長さの上限（cm） */
const edge = (d) => 0.1 + 0.2 * ease(0.1, WIDE, d);

const name = (p) => p.map((v) => Math.round(v * 2e3)).join();
/** 頂点 a と b の中点。写し（展開図の切れ目で分かれた頂点）でも同じ値になるように、位置の順に並べて求める */
function middle(m, a, b) {
  if (name(at(m.P[0], a)) > name(at(m.P[0], b))) [a, b] = [b, a];
  const half = (q, w) => Array.from({ length: w }, (_, k) => 0.5 * (q[w * a + k] + q[w * b + k]));
  return vertex(m, { p: m.P.map((q) => half(q, 3)), n: unit(half(m.N, 3)), c: m.C.map((q) => half(q, 3)), uv: m.uv ? half(m.uv, 2) : undefined, part: m.part?.[a], blend: m.blend ? half(m.blend, 1)[0] : 0 });
}

/** 三角形（ポートの面に落とした 3 点）と原点の距離 */
function apart(T) {
  let least = Infinity, inside = true, turn = 0;
  for (let k = 0; k < 3; k++) { const [a, b] = [T[k], T[(k + 1) % 3]], d = [b[0] - a[0], b[1] - a[1]], t = Math.max(0, Math.min(1, -(a[0] * d[0] + a[1] * d[1]) / (d[0] ** 2 + d[1] ** 2 || 1))), side = Math.sign(a[0] * b[1] - a[1] * b[0]); least = Math.min(least, Math.hypot(a[0] + t * d[0], a[1] + t * d[1])); if (side && turn && side !== turn) inside = false; turn ||= side; }
  return inside ? 0 : least;
}

/** 形 m の、ポート port のまわりを細かくして孔を開ける。届く所に面がなければ null */
function bore(m, port) {
  const n = unit(port.inward), u = unit(cross(n, Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [0, 0, 1])), w = cross(n, u), r0 = CANNULA[port.size].outer, reach = r0 + WIDE + 0.1;
  const flat = (p) => { const q = sub(p, port.at); return [dot(q, u), dot(q, w), dot(q, n)]; }, tri = (I, i) => [I[i], I[i + 1], I[i + 2]], far = (T) => { const Q = T.map((v) => flat(at(m.P[0], v))); return Q.every((q) => Math.abs(q[2]) > HIGH) ? Infinity : apart(Q); };
  // 細かくするのは、孔の近くと、その 1 つ外側の三角形だけ
  const near = [], rest = [], sides = new Set(), pairs = (T) => T.map((a, k) => [name(at(m.P[0], a)), name(at(m.P[0], T[(k + 1) % 3]))].sort().join(' '));
  for (let i = 0; i < m.idx.length; i += 3) { const T = tri(m.idx, i); if (far(T) < reach) { near.push(T); for (const k of pairs(T)) sides.add(k); } }
  if (!near.length) return null;
  const inner = new Set(near.map((T) => T.join())); for (let i = 0; i < m.idx.length; i += 3) { const T = tri(m.idx, i); if (!inner.has(T.join())) (pairs(T).some((k) => sides.has(k)) ? near : rest).push(T); }
  let list = near;
  for (let round = 0; round < 60; round++) {
    const marks = new Set(); for (const T of list) { const d = far(T); if (d > reach) continue; const long = T.map((a, k) => len(sub(at(m.P[0], a), at(m.P[0], T[(k + 1) % 3])))), k = long.indexOf(Math.max(...long)); if (long[k] > edge(Math.max(0, d - r0))) marks.add(pairs(T)[k]); }
    if (!marks.size) break;
    const mids = new Map(), mid = (a, b) => { const k = a < b ? `${a} ${b}` : `${b} ${a}`; if (!mids.has(k)) mids.set(k, middle(m, a, b)); return mids.get(k); };
    list = list.flatMap((T) => {
      const cut = pairs(T).map((k) => marks.has(k)), count = cut.filter(Boolean).length; if (!count) return [T];
      const s = count === 1 ? cut.indexOf(true) : count === 2 ? (cut.indexOf(false) + 1) % 3 : 0, [a, b, c] = [T[s], T[(s + 1) % 3], T[(s + 2) % 3]], ab = mid(a, b);
      if (count === 1) return [[a, ab, c], [ab, b, c]];
      const bc = mid(b, c); if (count === 3) { const ca = mid(c, a); return [[a, ab, ca], [ab, b, bc], [ca, bc, c], [ab, bc, ca]]; }
      return len(sub(at(m.P[0], a), at(m.P[0], bc))) < len(sub(at(m.P[0], ab), at(m.P[0], c))) ? [[ab, b, bc], [a, ab, bc], [a, bc, c]] : [[ab, b, bc], [a, ab, c], [ab, bc, c]];
    });
  }

  // 縁のすぐ近くの頂点を円の上へ寄せ、まわりをポートの面に合わせて平らにする。色と脂肪の割合も、まわりの平均へ寄せる
  const own = [...new Set(list.flat())].filter((v) => { const [x, y, h] = flat(at(m.P[0], v)); return Math.hypot(x, y) < reach && Math.abs(h) < HIGH; }), ring = own.filter((v) => { const [x, y] = flat(at(m.P[0], v)), d = Math.hypot(x, y) - r0; return d > 0.3 && d < FLAT; }), mean = (q, k) => ring.reduce((s, v) => add(s, k === 3 ? at(q, v) : [q[v], 0, 0], 1 / ring.length), [0, 0, 0]);
  const colors = m.C.map((q) => mean(q, 3)), fat = m.blend ? mean(m.blend, 1)[0] : 0, put = (q, v, p) => p.forEach((x, k) => { q[3 * v + k] = x; });
  for (const v of own) {
    const [x, y] = flat(at(m.P[0], v)), r = Math.hypot(x, y), d = r - r0, even = 1 - ease(EVEN, FLAT, d), snap = Math.abs(d) < 0.03 ? r0 / r : 1;
    for (const P of m.P) { const q = flat(at(P, v)); put(P, v, add(add(add(port.at, u, q[0] * snap), w, q[1] * snap), n, q[2] * (1 - even))); }
    m.C.forEach((C, k) => put(C, v, mix(at(C, v), colors[k], 0.8 * even))); if (m.blend) m.blend[v] += (fat - m.blend[v]) * 0.8 * even;
  }
  // 動かした所の法線は、面の向きから求め直す
  const face = new Map(); for (const T of list) { const [a, b, c] = T.map((v) => at(m.P[0], v)), g = cross(sub(b, a), sub(c, a)); for (const p of [a, b, c]) { const k = name(p); face.set(k, add(face.get(k) ?? [0, 0, 0], g)); } }
  for (const v of own) { const [x, y] = flat(at(m.P[0], v)), g = unit(face.get(name(at(m.P[0], v)))), k = 1 - ease(FLAT - 0.1, WIDE, Math.hypot(x, y) - r0); if (len(g) > 0.5) put(m.N, v, unit(mix(at(m.N, v), dot(g, at(m.N, v)) < 0 ? g.map((q) => -q) : g, k))); }

  const inside = new Set(own), f = Array.from({ length: size(m) }, (_, v) => { if (!inside.has(v)) return 1; const [x, y] = flat(at(m.P[0], v)), d = Math.hypot(x, y) - r0; return Math.abs(d) < 1e-6 ? 0 : d; }), { mesh, rim } = clip({ ...m, idx: [...rest.flat(), ...list.flat()] }, f);
  for (const v of new Set(rim.flat())) for (const P of mesh.P) { const [x, y] = flat(at(P, v)), k = r0 / Math.hypot(x, y); put(P, v, add(add(port.at, u, x * k), w, y * k)); }
  return mesh;
}

/** 術式のポートの所に、孔を開ける */
export function pierce(S, ports) {
  for (const id of SKIN) S.edit(id, (m) => { let q = m, done = false; for (const port of ports) { const next = bore(q, port); if (next) { q = next; done = true; } } return done ? q : null; });
}
