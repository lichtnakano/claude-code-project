// 形の編集に使う道具。構造 1 つを、cm の実数の列で扱う。
//   idx：三角形、P：形ごとの位置（1 頂点 3 値）、N：基準の形の法線、C：形ごとの色（線形の赤・緑・青、0〜255）、part・blend・uv（cm）：あれば。
//   tag は編集の途中だけで使う頂点ごとの値で、書き出さない
import { MeshoptEncoder as ENC } from 'meshoptimizer';
import { STEP, settle } from '../geometry/assemble.mjs';
import { UV_STEP } from '../../src/scene/codec.ts'; import { bent } from '../../src/scene/normals.ts';

export const add = (a, b, r = 1) => [a[0] + r * b[0], a[1] + r * b[1], a[2] + r * b[2]], sub = (a, b) => add(a, b, -1), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = (a) => Math.hypot(...a), unit = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], mix = (a, b, t) => a.map((v, k) => v + t * (b[k] - v));
export const at = (p, i) => [p[3 * i], p[3 * i + 1], p[3 * i + 2]], ease = (lo, hi, v) => { const t = Math.max(0, Math.min(1, (v - lo) / (hi - lo))); return t * t * (3 - 2 * t); };
/** 画面の色（0〜255）→ 線形の色（0〜255） */
export const paint = (...rgb) => rgb.map((v) => { const q = v / 255; return 255 * (q <= 0.04045 ? q / 12.92 : ((q + 0.055) / 1.055) ** 2.4); });
/** 軸 a（単位ベクトル）のまわりに、点 o を中心に r ラジアン回す */
export const spin = (p, o, a, r) => { const v = sub(p, o), c = Math.cos(r), s = Math.sin(r), k = dot(a, v) * (1 - c), w = cross(a, v); return [0, 1, 2].map((i) => o[i] + v[i] * c + w[i] * s + a[i] * k); };

/** 整数の列で入っている構造の、形 shape だけ（省けば、すべての形）を、編集できる形で取り出す。変形した形の法線は、画面に描くときと同じ計算（bent）で求める。すべての形を取り出すときの法線は、基準の形のもの */
export function loosen({ out }, shape) {
  const n = out.position[0].length / 3, wide = (q, scale) => { const o = new Int16Array(4 * n); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) o[4 * i + k] = Math.round(scale * q[3 * i + k]); return o; };
  const N = shape ? bent({ head: { v: n }, index: out.index, position: out.position.map((p) => wide(p, 1)), normal: wide(out.normal, 127) }, shape) : null;
  return { idx: Array.from(out.index), P: (shape === undefined ? out.position : [out.position[shape]]).map((p) => Array.from(p, (v) => v * STEP)), N: N ? Array.from({ length: 3 * n }, (_, i) => N[4 * Math.floor(i / 3) + (i % 3)] / 127) : Array.from(out.normal), C: (shape === undefined ? out.color : [out.color[shape]]).map((c) => Array.from(c)), part: out.part ? Array.from(out.part) : null, blend: out.blend ? Array.from(out.blend) : null, uv: out.uv ? Array.from(out.uv, (v) => v * UV_STEP) : null };
}

export const blank = (like) => ({ idx: [], P: like ? like.P.map(() => []) : [[]], N: [], C: like ? like.C.map(() => []) : [[]], part: like?.part ? [] : null, blend: like?.blend ? [] : null, tag: like?.tag ? [] : null, uv: like && !like.uv ? null : [] });
export const size = (m) => m.P[0].length / 3;
/** 頂点を 1 つ加え、番号を返す */
export function vertex(m, { p, n, c, uv = [0, 0], part = 0, blend = 0, tag = 0 }) {
  const i = size(m); m.P.forEach((q, k) => q.push(...(p.length === 3 && typeof p[0] === 'number' ? p : p[k]))); m.N.push(...n); m.C.forEach((q, k) => q.push(...(typeof c[0] === 'number' ? c : c[k])));
  m.uv?.push(...uv); m.part?.push(part); m.blend?.push(blend); m.tag?.push(tag); return i;
}
/** 構造 m の頂点 a と b の間（b の割合 t）の値 */
const between = (m, a, b, t) => { const w = (q, s, k) => q[s * a + k] + t * (q[s * b + k] - q[s * a + k]); return { p: m.P.map((q) => [0, 1, 2].map((k) => w(q, 3, k))), n: unit([0, 1, 2].map((k) => w(m.N, 3, k))), c: m.C.map((q) => [0, 1, 2].map((k) => w(q, 3, k))), uv: m.uv ? [0, 1].map((k) => w(m.uv, 2, k)) : undefined, part: m.part ? m.part[t < 0.5 ? a : b] : 0, blend: m.blend ? w(m.blend, 1, 0) : 0, tag: m.tag ? w(m.tag, 1, 0) : 0 }; };

/** 頂点ごとの値 f が 0 以上の部分を残す。境目では三角形を切り分ける。rim は、境目にできた線分（頂点の番号の組）*/
export function clip(m, f) {
  const o = blank(m), own = new Map(), mid = new Map(), rim = [], keep = (v) => { if (!own.has(v)) own.set(v, vertex(o, between(m, v, v, 0))); return own.get(v); };
  const cut = (a, b) => { const k = a < b ? `${a} ${b}` : `${b} ${a}`; if (!mid.has(k)) mid.set(k, vertex(o, between(m, a, b, f[a] / (f[a] - f[b])))); return mid.get(k); };
  for (let i = 0; i < m.idx.length; i += 3) {
    const T = [m.idx[i], m.idx[i + 1], m.idx[i + 2]], ring = [], edge = [];
    for (let k = 0; k < 3; k++) { const a = T[k], b = T[(k + 1) % 3]; if (f[a] >= 0) ring.push(keep(a)); if (f[a] >= 0 !== f[b] >= 0) { const v = cut(a, b); ring.push(v); edge.push([v, f[a] >= 0]); } }
    for (let k = 2; k < ring.length; k++) o.idx.push(ring[0], ring[k - 1], ring[k]);
    if (edge.length === 2) rim.push(edge[0][1] ? [edge[0][0], edge[1][0]] : [edge[1][0], edge[0][0]]);
  }
  return { mesh: o, rim };
}
/** 値 f が levels になる線を面に刻み、線の上に頂点を置く。返す形の tag に、頂点ごとの f が入る。snap より小さい割合の所で辺が切れるときは、その端の頂点が線の上にあるとみなす（細い三角形を作らない） */
export function score(m, f, levels, snap = 0) {
  let q = { ...m, tag: Array.from(f) };
  for (const l of levels) {
    // 位置と f の同じ頂点は 1 つとみなし、線の上にあるかどうかを、隣り合う面どうしでそろえる
    const v = q.tag.map((x) => x - l); if (snap) { const first = new Map(), same = v.map((x, i) => { const k = [x, ...q.P.map((P) => name(at(P, i)))].join('|'); if (!first.has(k)) first.set(k, i); return first.get(k); }); for (let i = 0; i < q.idx.length; i += 3) for (let k = 0; k < 3; k++) { const a = same[q.idx[i + k]], b = same[q.idx[i + ((k + 1) % 3)]]; if (v[a] * v[b] < 0) { const t = v[a] / (v[a] - v[b]); if (t < snap) v[a] = 0; else if (t > 1 - snap) v[b] = 0; } } same.forEach((a, i) => { v[i] = v[a]; }); }
    q = { ...q, tag: v.map((x) => x + l) }; q = merge(clip(q, v).mesh, clip(q, v.map((x) => -x)).mesh);
  }
  return q;
}

const name = (p) => p.map((v) => Math.round(v * 2e3)).join();
/** 線分を、位置の同じ端どうしでつないで輪にする */
export function loops(m, rim) {
  const from = new Map(); for (const [a, b] of rim) { const k = name(at(m.P[0], a)); if (k === name(at(m.P[0], b))) continue; if (!from.has(k)) from.set(k, []); from.get(k).push([a, b]); }
  const out = []; for (const own of from.values()) while (own.length) { const [a, b] = own.pop(), ring = [a], start = name(at(m.P[0], a)); let v = b; for (;;) { const k = name(at(m.P[0], v)); if (k === start) break; ring.push(v); const next = from.get(k)?.pop(); if (!next) break; v = next[1]; } if (ring.length > 2) out.push(ring); }
  return out;
}
/** 管の切り口をふさぐ。外向き n、縁の色 edge、中心の色 core、中心をふくらませる高さ bulge（cm） */
export function cap(m, rim, n, { edge, core, bulge = 0 }) {
  const u = unit(cross(n, Math.abs(n[0]) < 0.8 ? [1, 0, 0] : [0, 1, 0])), w = cross(n, u);
  for (const ring of loops(m, rim)) {
    const o = m.P.map((P) => mix([0, 0, 0], ring.reduce((s, v) => add(s, at(P, v)), [0, 0, 0]), 1 / ring.length)), lay = (r, c, tilt) => ring.map((v) => { const p = m.P.map((P, k) => add(mix(o[k], at(P, v), r), n, bulge * (1 - r * r))), out = sub(at(m.P[0], v), o[0]); return vertex(m, { p, n: unit(add(n, unit(out), tilt)), c, uv: [dot(sub(p[0], o[0]), u), dot(sub(p[0], o[0]), w)] }); });
    const a = lay(1, edge, 0.5), b = lay(0.55, core, 0.25), c = vertex(m, { p: o.map((q) => add(q, n, bulge)), n, c: core });
    ring.forEach((_, i) => { const j = (i + 1) % ring.length; m.idx.push(a[j], a[i], b[i], a[j], b[i], b[j], b[j], b[i], c); });
  }
  return m;
}
/** 三角形の向きを、頂点の法線に合わせる（作った面の向きをそろえる） */
export function orient(m) { const P = m.P[0]; for (let i = 0; i < m.idx.length; i += 3) { const [a, b, c] = [m.idx[i], m.idx[i + 1], m.idx[i + 2]], n = cross(sub(at(P, b), at(P, a)), sub(at(P, c), at(P, a))); if (dot(n, add(add(at(m.N, a), at(m.N, b)), at(m.N, c))) < 0) { m.idx[i + 1] = c; m.idx[i + 2] = b; } } return m; }

/** 頂点ごとに、三角形でつながった範囲（展開図の区画）の番号を返す */
export function islands(m) { const up = Int32Array.from({ length: size(m) }, (_, i) => i), root = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }; for (let i = 0; i < m.idx.length; i += 3) for (let k = 1; k < 3; k++) up[root(m.idx[i])] = root(m.idx[i + k]); return Array.from(up, (_, i) => root(i)); }

/** 複数の形をつなげて 1 つにする */
export function merge(...list) {
  const o = blank(list[0]); for (const m of list) { const s = size(o); m.P.forEach((p, k) => { for (const v of p) o.P[k].push(v); }); for (const k of ['N', 'part', 'blend', 'tag', 'uv']) if (o[k]) for (const v of m[k]) o[k].push(v); m.C.forEach((c, k) => { for (const v of c) o.C[k].push(v); }); for (const v of m.idx) o.idx.push(s + v); }
  return o;
}
/** 形 shape だけを取り出し、位置の移動 f と色の変更 g を当てる。法線は、移動のあとの面の向きから求め直す */
export function pose(m, shape, f = (p) => p, g = (c) => c) {
  const n = size(m), P = [], N = [], C = []; for (let i = 0; i < n; i++) { const p = at(m.P[shape], i), q = f(p, i), h = 1e-3, v = at(m.N, i), u = unit(cross(v, Math.abs(v[0]) < 0.8 ? [1, 0, 0] : [0, 1, 0])), w = cross(v, u), a = sub(f(add(p, u, h), i), q), b = sub(f(add(p, w, h), i), q); P.push(...q); N.push(...unit(cross(a, b))); C.push(...g(at(m.C[shape], i), p, i)); }
  return { ...m, idx: m.idx.slice(), P: [P], N, C: [C] };
}

/** 頂点を写像の列 maps で動かした形を、順に加える。もとにするのは形 from で、省けば、ひとつ前の形。色は、[位置の写像, 色の写像] と書いたときだけ変える */
export function extend(m, maps, from) {
  const n = size(m), P = m.P.slice(), C = m.C.slice();
  for (const q of maps) { const [f, g] = typeof q === 'function' ? [q] : q, k = from ?? P.length - 1, o = [], c = []; for (let i = 0; i < n; i++) { const p = at(P[k], i), a = at(C[k], i); o.push(...f(p, i)); c.push(...(g ? g(a, p, i) : a)); } P.push(o); C.push(c); }
  return { ...m, P, C };
}

/** 折れ線に沿った管。r は太さ（数、または 0〜1 の位置の関数）、turn は断面の扁平（縦の倍率） */
export function tube(path, r, color, { sides = 8, closed = false } = {}) {
  const m = blank(), n = path.length, radius = typeof r === 'function' ? r : () => r, dir = path.map((p, i) => unit(sub(path[closed ? (i + 1) % n : Math.min(n - 1, i + 1)], path[closed ? (i + n - 1) % n : Math.max(0, i - 1)]))); let u = unit(cross(dir[0], Math.abs(dir[0][1]) < 0.8 ? [0, 1, 0] : [1, 0, 0])), far = 0;
  const ring = (p, d, q, tilt) => Array.from({ length: sides + 1 }, (_, k) => { const a = (2 * Math.PI * k) / sides, e = add(u.map((v) => v * Math.cos(a)), cross(d, u), Math.sin(a)); return vertex(m, { p: add(p, e, q), n: unit(add(e, d, tilt)), c: color, uv: [far, (a * Math.max(q, 0.02))] }); }), rows = [];
  path.forEach((p, i) => {
    const d = dir[i]; u = unit(sub(u, d.map((v) => v * dot(u, d)))); if (i) far += len(sub(p, path[i - 1])); const q = radius(n > 1 ? i / (n - 1) : 0);
    if (!closed && i === 0) { rows.push(ring(add(p, d, -0.8 * q), d, 0.02 * q, -9), ring(add(p, d, -0.55 * q), d, 0.7 * q, -1)); } rows.push(ring(p, d, q, 0)); if (!closed && i === n - 1) rows.push(ring(add(p, d, 0.55 * q), d, 0.7 * q, 1), ring(add(p, d, 0.8 * q), d, 0.02 * q, 9));
  });
  if (closed) { const first = rows[0]; rows.push(first); } rows.slice(1).forEach((b, i) => { const a = rows[i]; for (let k = 0; k < sides; k++) m.idx.push(a[k], b[k], b[k + 1], a[k], b[k + 1], a[k + 1]); });
  return orient(m);
}
/** 開いた縁の粗い所を、縁に沿った曲線の上に頂点を加えて細かくする。点 o（形 shape での位置）から r cm の範囲で、辺を 4 つに分ける。o を省けば、両端の tag が 0.5 より大きい辺を分ける */
export function hem(m, o, r, shape = 0) {
  let q = m;
  for (let round = 0; round < 2; round++) {
    const at0 = (i) => name(at(q.P[shape], i)), open = new Map(), next = new Map(), prev = new Map(), I = q.idx;
    for (let i = 0; i < I.length; i++) { const a = I[i], b = I[i % 3 === 2 ? i - 2 : i + 1], k = [at0(a), at0(b)]; if (k[0] !== k[1]) { const e = k.sort().join(' '); open.set(e, open.has(e) ? null : [a, b, i]); } }
    const rim = [...open.values()].filter(Boolean); for (const [a, b] of rim) { next.set(at0(a), b); prev.set(at0(b), a); }
    q = { ...q, idx: I.slice(), P: q.P.map((p) => p.slice()), C: q.C.map((c) => c.slice()), N: q.N.slice(), part: q.part?.slice(), blend: q.blend?.slice(), tag: q.tag?.slice(), uv: q.uv?.slice() }; const done = new Set();
    for (const [a, b, i] of rim) {
      const w = prev.get(at0(a)), z = next.get(at0(b)), t = i - (i % 3); if (w === undefined || z === undefined || done.has(t) || [a, b].some((v) => (o ? len(sub(at(q.P[shape], v), o)) > r : q.tag[v] <= 0.5))) continue; done.add(t);
      const half = between(q, a, b, 0.5), v = vertex(q, { ...half, p: q.P.map((P, k) => half.p[k].map((x, c) => (9 * x) / 8 - (P[3 * w + c] + P[3 * z + c]) / 16)) }), c = I[t + ((i + 2) % 3)]; q.idx[t] = a; q.idx[t + 1] = v; q.idx[t + 2] = c; q.idx.push(v, b, c);
    }
  }
  return q;
}
/** 折れ線をなめらかにする（両端は動かさない） */
export function smooth(path, rounds = 4, closed = false) { let q = path; const n = q.length; for (let k = 0; k < rounds; k++) q = q.map((p, i) => (!closed && (i === 0 || i === n - 1) ? p : mix(p, mix(q[(i + n - 1) % n], q[(i + 1) % n], 0.5), 0.5))); return q; }

/** 編集した形を、書き出し用の整数の列にする。同じ頂点はまとめ、三角形の並びに初めて現れる順に並べ替える */
export function tighten(m) {
  const n = size(m), first = new Map(), to = new Int32Array(n), from = [], ints = m.P.map((p) => p.map((v) => Math.round(v / STEP))), uv = m.uv?.map((v) => Math.round(v / UV_STEP)), C = m.C.map((c) => c.map((v) => Math.max(0, Math.min(255, Math.round(v)))));
  for (let i = 0; i < n; i++) { const k = [...ints.map((p) => at(p, i).join()), at(m.N, i).map((v) => Math.round(v * 40)).join(), uv ? `${uv[2 * i]},${uv[2 * i + 1]}` : '', ...C.map((c) => at(c, i).join()), m.part?.[i], m.blend?.[i]].join(' '); if (!first.has(k)) { first.set(k, from.length); from.push(i); } to[i] = first.get(k); }
  const I = []; for (let i = 0; i < m.idx.length; i += 3) { const T = [to[m.idx[i]], to[m.idx[i + 1]], to[m.idx[i + 2]]], place = T.map((v) => at(ints[0], from[v]).join()); if (place[0] !== place[1] && place[1] !== place[2] && place[0] !== place[2]) I.push(...T); }
  const J = Uint32Array.from(I), [remap, unique] = ENC.reorderMesh(J, true, true), src = new Int32Array(unique); for (let v = 0; v < from.length; v++) if (remap[v] !== 0xffffffff) src[remap[v]] = from[v];
  const pick = (q, w) => { const o = new Array(unique * w); for (let i = 0; i < unique; i++) for (let k = 0; k < w; k++) o[i * w + k] = q[src[i] * w + k]; return o; };
  const out = { index: J, position: ints.map((p) => pick(p, 3)), normal: pick(m.N, 3), color: C.map((c) => pick(c, 3)), ...(m.part ? { part: pick(m.part, 1) } : {}), ...(m.blend ? { blend: pick(m.blend, 1).map(Math.round) } : {}), ...(uv ? { uv: Int16Array.from(pick(uv, 2)) } : {}) };
  settle(out.normal, J, out.position[0]); return out;
}
