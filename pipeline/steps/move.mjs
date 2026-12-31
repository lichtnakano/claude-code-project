// 手順と手順の間で、組織を動かすための形を作る道具。どの面も、切る線をはじめから刻んでおき、頂点の数を変えずに形だけを変える
import { add, at, cap, clip, dot, ease, extend, len, merge, mix, score, size, sub, unit } from './mesh.mjs';
import { surfaceGrid } from '../geometry/near.mjs';
import { COLOR, across, along } from './stage.mjs';

/** 点 o をつまんで v だけ引く。半径 r cm の縁で 0 になる */
export const tug = (o, r, v) => (p) => { const d = sub(p, o), q = 1 - dot(d, d) / (r * r); return q > 0 ? add(p, v, q * q) : p; };

/** 面 m の形 shape への最近点を返す関数。返す値は、点 p、法線 n、距離 d と、頂点ごとのベクトル g(i) をその点で求める関数 of（reach より遠ければ null） */
export function foot(m, reach = 2, shape = 0) {
  const pos = m.P[shape], { distance, found } = surfaceGrid([{ id: 'm', pos, idx: m.idx }], reach);
  return (p) => { const d = distance(...p, '', reach); if (d >= reach) return null; const [a, b, c] = [0, 1, 2].map((k) => m.idx[found.t + k]), w = [1 - found.v - found.w, found.v, found.w], of = (g) => [a, b, c].reduce((s, v, k) => add(s, g(v), w[k]), [0, 0, 0]); return { p: of((v) => at(pos, v)), n: unit(of((v) => at(m.N, v))), d, of }; };
}

/** 面の内側へ、少なくとも deep cm 沈める写像。covers は foot の返す関数の列で、いちばん深く入っている面で測る */
export const bury = (covers, deep = 0.06) => (p) => {
  let q = p;
  for (let k = 0; k < 6; k++) { let best = null; for (const f of covers) { const h = f(q); if (!h) continue; const s = dot(sub(q, h.p), h.n); if (!best || s < best.s) best = { s, ...h }; } if (!best || best.s <= -deep + 1e-6) return q; q = add(best.p, best.n, -deep - 0.004); }
  return q;
};

/**
 * 細い管やリンパ節を、まわりの組織に隠れた形にする写像。面 covers の下にある所は、そのままの太さで残す。
 * 外へ出ている所は、太さをなくして中心へ寄せ、面の下へ沈める
 */
export function shrink(m, covers, deep = 0.08) {
  const n = size(m), below = (p) => { let s = 1; for (const f of covers) { const h = f(p); if (h) s = Math.min(s, dot(sub(p, h.p), h.n)); } return s; };
  const bare = even(m, Array.from({ length: n }, (_, i) => ease(-0.05, 0, below(at(m.P[0], i)))), 3).map((v) => Math.min(1, 2.5 * v)), sink = bury(covers, deep);
  const calm = (P, rounds) => { const Q = [0, 1, 2].map((k) => even(m, Array.from({ length: n }, (_, i) => P[i][k]), rounds)); return Array.from({ length: n }, (_, i) => [Q[0][i], Q[1][i], Q[2][i]]); };
  let P = calm(Array.from({ length: n }, (_, i) => at(m.P[0], i)), 24); for (let k = 0; k < 4; k++) P = calm(P.map(sink), 6);
  return (p, i) => mix(p, P[i], bare[i]);
}

/** 頂点ごとの値 f を、隣どうしの平均でならす。位置の同じ頂点は、同じ値にそろえる */
export function even(m, f, rounds) {
  const key = new Map(), n = size(m), twin = Int32Array.from({ length: n }, (_, i) => { const k = at(m.P[0], i).map((v) => Math.round(v * 1e3)).join(); if (!key.has(k)) key.set(k, i); return key.get(k); }); let q = Float64Array.from(f);
  for (let r = 0; r < rounds; r++) { const sum = q.slice(), count = new Float64Array(n).fill(1); for (let i = 0; i < m.idx.length; i += 3) for (let k = 0; k < 3; k++) { const a = twin[m.idx[i + k]], b = twin[m.idx[i + ((k + 1) % 3)]]; sum[a] += q[b]; count[a]++; sum[b] += q[a]; count[b]++; } q = Float64Array.from({ length: n }, (_, i) => sum[twin[i]] / count[twin[i]]); }
  return q;
}

/** 値 w と b が 0 になる線を面に刻み、頂点を 3 つに分ける。返す side は、w ≤ 0 の側が 0、w > 0 で b ≤ 0 の側が 1、w > 0 で b > 0 の側が 2 */
export function carve(m, w, b) {
  const k = m.P.length, extra = Array.from({ length: size(m) }, (_, i) => [b[i], 0, 0]).flat();
  // 線の両側の面は、線の上の頂点を別々に持つ。どちらの側かは、その頂点を使う三角形の値の符号で決める。3 頂点とも線の上にある三角形は、隣の三角形に従う
  const sides = (q) => { const s = new Int8Array(size(q)); for (let i = 0; i < q.idx.length; i += 3) { const T = q.idx.slice(i, i + 3); let v = 0; for (const t of T) if (Math.abs(q.tag[t]) > Math.abs(v)) v = q.tag[t]; if (Math.abs(v) > 1e-9) for (const t of T) s[t] = v > 0 ? 1 : -1; } return s; };
  let q = score({ ...m, P: [...m.P, extra], C: [...m.C, m.C[0]] }, w, [0], 0.1); sides(q).forEach((v, i) => { q.P[k][3 * i + 1] = v; });
  q = score(q, Array.from({ length: size(q) }, (_, i) => q.P[k][3 * i]), [0], 0.1); const inside = sides(q), side = Uint8Array.from({ length: size(q) }, (_, i) => (q.P[k][3 * i + 1] < 0 ? 0 : inside[i] > 0 ? 2 : 1));
  return { mesh: { ...q, tag: null, P: q.P.slice(0, k), C: q.C.slice(0, k) }, side };
}

/**
 * 筒のような組織を、離れた端 far から縁 ring へ向けて順に片付ける写像を返す関数。割合 F（1 が離れた端、0 が縁）より先を、そこで丸く閉じた断端へ寄せる。
 * ring・far：点から縁・離れた端までの距離と最近点を返す関数、axis：筒の中心線（縁の側の点、離れた端の側の点）、points：筒の面の点、high：断端のふくらみ（cm）
 */
export function clear(ring, far, axis, points, high = 0.32) {
  const [c0, c1] = axis, u = unit(sub(c1, c0)), all = len(sub(c1, c0)), part = (p) => { const r = ring(p).d; return r / (r + far(p) + 1e-6); }, own = points.map((p) => ({ f: part(p), a: dot(sub(p, c0), u) }));
  return (F) => {
    const near = own.filter((q) => Math.abs(q.f - F) < 0.12), a = near.reduce((s, q) => s + q.a, 0) / near.length, center = add(c0, sub(c1, c0), a / all);
    return (p) => {
      if (part(p) <= F) return p;
      const r = ring(p).p; let lo = 0, hi = 1; for (let k = 0; k < 18; k++) { const t = (lo + hi) / 2; if (part(mix(r, p, t)) > F) hi = t; else lo = t; }
      const e = mix(r, p, lo), out = sub(e, center), R = len(out), t = Math.min(1, len(sub(p, e)) / (1.15 * R + 0.4 * high)), angle = (t * Math.PI) / 2, lump = 0.05 * Math.sin(2 * angle) * Math.sin(9 * p[0] + 5 * p[1]) * Math.sin(8 * p[2] + 3);
      return add(add(center, out, Math.cos(angle)), u, (high + lump) * Math.sin(angle) - (t === 1 ? 0.05 : 0));
    };
  };
}

/** 線分の列 rim（頂点の番号の組）の上の、点 p にいちばん近い点。形 shape で測る */
export function nearRim(m, rim, shape = 0) {
  const T = rim.map(([a, b]) => { const p = at(m.P[shape], a), d = sub(at(m.P[shape], b), p); return { p, d, l: dot(d, d) || 1, n: at(m.N, a) }; });
  return (p) => { let best = null, least = Infinity; for (const { p: o, d, l, n } of T) { const v = sub(p, o), t = Math.max(0, Math.min(1, dot(v, d) / l)), q = add(o, d, t), e = sub(p, q), r = dot(e, e); if (r < least) { least = r; best = { p: q, n }; } } return { ...best, d: Math.sqrt(least) }; };
}

/** 値 f が 0 になる面で切り、切り口をふさいで、両側を 1 つの面にまとめる。切り口は、形を変えるまで閉じている。返す far は、頂点が f > 0 の側にあるかどうか。way は、f の増える向き */
export function slice(m, f, way, face) {
  const a = clip(m, f.map((v) => -v)), b = clip(m, f), near = cap(a.mesh, a.rim, way, face), n = size(near); return { mesh: merge(near, cap(b.mesh, b.rim, way.map((v) => -v), face)), far: (i) => i >= n };
}

/**
 * 管 m を切り離すための形を加える。切る線は、はじめから面に刻んでおく。
 * line：中心線、shape：中心線を求めた形（最後の形であること）、cut：切る位置（始点からの cm）、gap：切ったあとの断端の間隔、give：断端が縮む範囲（cm）、end：切り口の色とふくらみ、
 * marks：つぶす所の列。{ s：位置, p：平らにつぶす向き }（squeeze は残す厚みの割合）か、{ s：位置, round：丸くくびれさせて残す太さの割合 }。
 * 返す値は、始点の側 near と反対側 far の面。形の列は、[もとの形…, 1 つ目をつぶした形, …, 切り離した形]
 */
export function cleave(m, line, { shape = 0, cut, gap, marks = [], squeeze = 0.38, give = 0.7, end: face = {} }) {
  const own = marks.map((c) => ({ ...c, ...along(line, c.s) })), seen = (q) => ({ ...q, P: [q.P[shape]] }); let geo = line.geo, q = m;
  const name = (p) => p.map((v) => Math.round(v * 1e3)).join(), split = (s) => { const f = across(seen(q), line, geo, s), both = merge(clip(q, f).mesh, clip(q, f.map((v) => -v)).mesh), old = new Map(); for (let i = 0; i < size(q); i++) old.set(name(at(q.P[shape], i)), geo[i]); geo = Float64Array.from({ length: size(both) }, (_, i) => old.get(name(at(both.P[shape], i))) ?? s); q = both; };
  for (const { s } of own) for (const w of [-0.16, -0.05, 0.05, 0.16]) split(s + w);
  const press = ({ o, d, p: way, round }) => {
    if (round) return (p) => { const v = sub(p, o), a = dot(v, d); if (Math.abs(a) > 0.39 || len(v) > 1.2) return p; return add(add(o, d, a), sub(v, d.map((k) => k * a)), 1 - (1 - round) * Math.exp(-((a / 0.13) ** 2))); };
    const y = unit(sub(way, d.map((v) => v * dot(way, d)))); return (p) => { const v = sub(p, o), a = dot(v, d); if (Math.abs(a) > 0.17 || len(v) > 0.9) return p; const w = 1 - ease(0.05, 0.17, Math.abs(a)), h = dot(v, y), side = sub(sub(v, d.map((k) => k * a)), y.map((k) => k * h)); return add(add(add(o, d, a), y, h * (1 + w * (squeeze - 1))), side, 1 + w * 0.35); };
  };
  q = extend(q, own.map(press)); const { o, d } = along(line, cut), f = across(seen(q), line, geo, cut);
  const part = (sign) => {
    const { mesh, rim } = clip({ ...q, tag: Array.from(geo) }, f.map((v) => sign * v)), far = mesh.tag; mesh.tag = null;
    const slack = (i) => (Math.abs(far[i] - cut) < give + 0.6 ? Math.abs(dot(sub(at(mesh.P[shape], i), o), d)) : 9), back = extend(mesh, [(p, i) => add(p, d, (sign * gap) / 2 * Math.max(0, 1 - slack(i) / give) ** 2)]);
    return cap(back, rim, d.map((v) => -sign * v), { edge: COLOR.wall, core: COLOR.lumen, bulge: 0.02, ...face });
  };
  return { near: part(-1), far: part(1) };
}
