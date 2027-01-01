// 面の三角形を、ほぼ正三角形に割り直す（Botsch と Kobbelt の方法：辺の分割・縮約・入れ替えと、面に沿ったならしのくり返し）。
// 膜の動きを計算する面には、細長い三角形や、大きさの急に変わる所があると、しわが偏って乱れる。
// 縁の頂点は動かさない。色・展開図・ほかの形での位置は、もとの面のいちばん近い点から写す
import { plant } from '../geometry/tree.mjs';
import { add, at, cross, dot, len, size, sub, unit } from './mesh.mjs';

const key = (p) => p.map((v) => Math.round(v * 2e3)).join();
/** 頂点ごとの辺の長さの目安：曲がりの強い所と、色の変わる所ほど短くする。となりどうしで急に変わらないようにならす */
function measure(m, { least, most, bend = 0.12, tint = 0.2 }) {
  const n = size(m), P = m.P[0], first = new Map(), twin = Int32Array.from({ length: n }, (_, i) => { const k = key(at(P, i)); if (!first.has(k)) first.set(k, i); return first.get(k); }), L = new Float64Array(n).fill(most), edges = [];
  for (let t = 0; t < m.idx.length; t += 3) for (let k = 0; k < 3; k++) { const a = m.idx[t + k], b = m.idx[t + ((k + 1) % 3)], d = len(sub(at(P, a), at(P, b))); if (d < 0.02) continue; const turn = len(sub(at(m.N, a), at(m.N, b))) / Math.max(d, 0.08), shade = Math.max(...m.C.map((C) => len(sub(at(C, a), at(C, b))))) / 255 / Math.max(d, 0.08), l = Math.max(least, Math.min(most, Math.sqrt(bend / (turn + 1e-6)), tint / (shade + 1e-6))); edges.push([twin[a], twin[b], d]); for (const v of [twin[a], twin[b]]) L[v] = Math.min(L[v], l); }
  // 1 点だけの急な変化は、まわりとの平均で和らげる
  for (let r = 0; r < 2; r++) { const s = new Float64Array(n), w = new Float64Array(n); for (const [a, b] of edges) { s[a] += L[b]; w[a]++; s[b] += L[a]; w[b]++; } for (let i = 0; i < n; i++) if (w[i]) L[i] = 0.5 * L[i] + 0.5 * (s[i] / w[i]); }
  for (let r = 0; r < 12; r++) for (const [a, b, d] of edges) { if (L[a] > L[b] + 0.35 * d) L[a] = L[b] + 0.35 * d; else if (L[b] > L[a] + 0.35 * d) L[b] = L[a] + 0.35 * d; }
  return Float64Array.from({ length: n }, (_, i) => L[twin[i]]);
}

/** m の形 0 の上で割り直す。least と most は、辺の長さの範囲（cm） */
export function weave(m, { least = 0.15, most = 0.3, rounds = 8, ...rest } = {}) {
  const L0 = measure(m, { least, most, ...rest }), { tree, own } = plant([{ pos: m.P[0], idx: m.idx, nrm: m.N }]);
  // 位置の同じ頂点をまとめた面から始める
  const first = new Map(), X = [], goal = [], to = Int32Array.from({ length: size(m) }, (_, i) => { const p = at(m.P[0], i), k = key(p); if (!first.has(k)) { first.set(k, X.length); X.push(p); goal.push(L0[i]); } return first.get(k); }), T = [], near = X.map(() => new Set());
  for (let t = 0; t < m.idx.length; t += 3) { const q = [to[m.idx[t]], to[m.idx[t + 1]], to[m.idx[t + 2]]]; if (q[0] === q[1] || q[1] === q[2] || q[0] === q[2]) continue; for (const v of q) near[v].add(T.length); T.push(q); }
  const shared = (a, b) => { const o = []; for (const t of near[a]) if (near[b].has(t)) o.push(t); return o; }, ring = (v) => { const o = new Set(); for (const t of near[v]) for (const w of T[t]) if (w !== v) o.add(w); return o; }, lock = X.map((_, v) => { for (const w of ring(v)) if (shared(v, w).length !== 2) return true; return false; });
  const want = (a, b) => 0.5 * (goal[a] + goal[b]), long = (a, b) => len(sub(X[a], X[b])), normal = (a, b, c) => cross(sub(X[b], X[a]), sub(X[c], X[a])), edges = () => { const o = [], seen = new Set(); T.forEach((q) => { if (q) for (let k = 0; k < 3; k++) { const a = q[k], b = q[(k + 1) % 3], h = a < b ? a * 1e6 + b : b * 1e6 + a; if (!seen.has(h)) { seen.add(h); o.push([a, b]); } } }); return o; };
  const swap = (t, a, b) => { T[t] = T[t].map((v) => (v === a ? b : v)); }, kill = (t) => { for (const v of T[t]) near[v].delete(t); T[t] = null; }, make = (a, b, c) => { for (const v of [a, b, c]) near[v].add(T.length); T.push([a, b, c]); };
  for (let round = 0; round < rounds; round++) {
    // 長い辺を割る（縁の辺は割らない）
    for (const [a, b] of edges().map((e) => [...e, long(...e)]).filter(([a, b, d]) => d > (4 / 3) * want(a, b)).sort((x, y) => y[2] - x[2])) { const list = shared(a, b); if (list.length !== 2) continue; const v = X.length; X.push([0, 1, 2].map((k) => (X[a][k] + X[b][k]) / 2)); goal.push(want(a, b)); near.push(new Set()); lock.push(false); for (const t of list) { const c = T[t].find((w) => w !== a && w !== b), i = T[t].indexOf(a), turn = T[t][(i + 1) % 3] === b; kill(t); if (turn) { make(a, v, c); make(v, b, c); } else { make(v, a, c); make(b, v, c); } } }
    // 短い辺を縮める
    for (const [p, q] of edges().map((e) => [...e, long(...e)]).filter(([a, b, d]) => d < 0.8 * want(a, b)).sort((x, y) => x[2] - y[2])) {
      let a = p, b = q; if (!near[a].size || !near[b].size || (lock[a] && lock[b])) continue; if (lock[a]) [a, b] = [b, a]; const list = shared(a, b); if (list.length !== 2 || long(a, b) >= 0.8 * want(a, b)) continue; // a を b へまとめる
      const A = ring(a), B = ring(b); let both = 0; for (const v of A) if (B.has(v)) both++; if (both !== 2) continue; const spot = lock[b] ? X[b] : [0, 1, 2].map((k) => (X[a][k] + X[b][k]) / 2); let ok = true;
      for (const v of [...A, ...B]) if (v !== a && v !== b && len(sub(X[v], spot)) > (4 / 3) * want(v, b)) { ok = false; break; }
      if (ok) for (const [v, w] of [[a, b], [b, a]]) for (const t of near[v]) { if (T[t].includes(w)) continue; const c = T[t], n0 = normal(...c), n1 = cross(...[1, 2].map((k) => sub(c[k] === v ? spot : X[c[k]], c[0] === v ? spot : X[c[0]]))); if (dot(n0, n1) < 0.3 * len(n0) * len(n1)) { ok = false; break; } }
      if (!ok) continue; for (const t of list) kill(t); for (const t of [...near[a]]) { swap(t, a, b); near[b].add(t); } near[a].clear(); X[b] = spot; goal[b] = Math.min(goal[a], goal[b]);
    }
    // 辺を入れ替えて、1 点に集まる辺の数を 6（縁では 4）に近づける。折れ目をまたぐ入れ替えはしない
    for (const [a, b] of edges()) { const list = shared(a, b); if (list.length !== 2) continue; const c = T[list[0]].find((w) => w !== a && w !== b), d = T[list[1]].find((w) => w !== a && w !== b); if (c === d || shared(c, d).length) continue; const deg = (v) => near[v].size, off = (v, s) => (deg(v) + s - (lock[v] ? 3 : 6)) ** 2, before = off(a, 0) + off(b, 0) + off(c, 0) + off(d, 0), after = off(a, -1) + off(b, -1) + off(c, 1) + off(d, 1); if (after >= before) continue;
      const i = T[list[0]].indexOf(a), turn = T[list[0]][(i + 1) % 3] === b, one = turn ? [a, d, c] : [d, a, c], two = turn ? [d, b, c] : [b, d, c], n0 = unit(normal(...T[list[0]])), n1 = unit(normal(...T[list[1]])), m0 = normal(...one), m1 = normal(...two); if (dot(n0, n1) < 0.8 || dot(unit(m0), n0) < 0.8 || dot(unit(m1), n0) < 0.8 || Math.min(len(m0), len(m1)) < 1e-5) continue; for (const t of list) kill(t); make(...one); make(...two); }
    // 面に沿ってならし、もとの面へ戻す
    const next = X.map((p, v) => { if (lock[v] || !near[v].size) return p; let s = [0, 0, 0], z = 0, n = [0, 0, 0]; for (const t of near[v]) { const w = len(normal(...T[t])); n = add(n, normal(...T[t])); const c = [0, 1, 2].map((k) => (X[T[t][0]][k] + X[T[t][1]][k] + X[T[t][2]][k]) / 3); s = add(s, c, w); z += w; } const o = sub(s.map((x) => x / z), p), u = unit(n), e = add(p, sub(o, u.map((x) => x * dot(o, u))), 0.7); tree.near(...e); const { tri, t, v: g, w: h } = tree; return [0, 1, 2].map((k) => tri[9 * t + k] + g * tri[9 * t + 3 + k] + h * tri[9 * t + 6 + k]); });
    next.forEach((p, v) => { X[v] = p; });
  }
  return dress(m, X, T.filter(Boolean), { tree, own });
}

/** 三角形 a, b, c の上で、点 p にいちばん近い点の重心座標（b と c の割合）と距離 */
function nearest(p, a, b, c) {
  const e = sub(b, a), f = sub(c, a), g = sub(p, a), A = dot(e, e), B = dot(e, f), C = dot(f, f), D = dot(e, g), E = dot(f, g), z = A * C - B * B || 1e-12, on = (v, w) => ({ v, w, d: len(sub(g, add(e.map((x) => x * v), f, w))) }), v = (C * D - B * E) / z, w = (A * E - B * D) / z; if (v >= 0 && w >= 0 && v + w <= 1) return on(v, w);
  const clip = (x) => Math.max(0, Math.min(1, x)), k = clip((C + D - E - B) / (A - 2 * B + C || 1e-12)); return [on(clip(D / (A || 1e-12)), 0), on(0, clip(E / (C || 1e-12))), on(k === 1 ? 1 : 1 - (1 - k), 1 - k)].reduce((x, y) => (y.d < x.d ? y : x));
}

/**
 * 割り直した面に、もとの面の値を写す。展開図の座標は、切れ目のそばでは、三角形の重心のある側の面だけをたどって取り、切れ目の外へ出た頂点では、その側の面の勾配で延ばす
 * （1 枚の展開図の両端どうしが合わさる切れ目もあるので、展開図の番号だけでは、どちらの側かを決められない）
 */
export function dress(m, X, T, { tree, own }) {
  const n = size(m), count = m.idx.length / 3, uv = (i) => [m.uv[2 * i], m.uv[2 * i + 1]], spot = (i) => at(m.P[0], i), first = new Map(), seam = new Map(), cell = (p) => p.map((v) => Math.floor(v / 0.6));
  for (let i = 0; i < n; i++) { const k = key(spot(i)), j = first.get(k); if (j === undefined) first.set(k, i); else if (Math.hypot(uv(i)[0] - uv(j)[0], uv(i)[1] - uv(j)[1]) > 0.01) { const c = cell(spot(i)).join(); if (!seam.has(c)) seam.set(c, []); seam.get(c).push(i); } }
  const split = (p, r) => { const c = cell(p); for (let x = -1; x < 2; x++) for (let y = -1; y < 2; y++) for (let z = -1; z < 2; z++) for (const i of seam.get([c[0] + x, c[1] + y, c[2] + z].join()) ?? []) if (len(sub(spot(i), p)) < r) return true; return false; };
  const fan = Array.from({ length: n }, () => []); for (let t = 0; t < count; t++) for (let k = 0; k < 3; k++) fan[m.idx[3 * t + k]].push(t);
  /** 三角形 t から、頂点を共有してたどれる、点 p から r cm 以内の三角形 */
  const patch = (t, p, r) => { const seen = new Set([t]), list = [t]; for (const u of list) for (let k = 0; k < 3; k++) { const i = m.idx[3 * u + k]; if (len(sub(spot(i), p)) < r) for (const w of fan[i]) if (!seen.has(w)) { seen.add(w); list.push(w); } } return list; };
  /** 展開図の座標の勾配（三角形の並び list の平均。面積で重みをつけるので、細長い三角形に左右されない） */
  const lean = (list) => { const J = [[0, 0, 0], [0, 0, 0]]; let all = 0; for (const t of list) { const [a, b, c] = [0, 1, 2].map((k) => m.idx[3 * t + k]), e = sub(spot(b), spot(a)), f = sub(spot(c), spot(a)), N = cross(e, f), z = dot(N, N); if (z < 1e-12) continue; const E = cross(f, N), F = cross(N, e), w = Math.sqrt(z), A = uv(a), B = uv(b), C = uv(c); all += w; for (let k = 0; k < 2; k++) for (let q = 0; q < 3; q++) J[k][q] += (w * ((B[k] - A[k]) * E[q] + (C[k] - A[k]) * F[q])) / z; } return J.map((q) => q.map((v) => v / (all || 1))); };
  const o = { idx: [], P: m.P.map(() => []), N: [], C: m.C.map(() => []), part: m.part ? [] : null, blend: m.blend ? [] : null, uv: [] }, made = X.map(() => []);
  const blend = (list, w, i, x, y) => { const [A, B, C] = [m.idx[i], m.idx[i + 1], m.idx[i + 2]]; return Array.from({ length: w }, (_, k) => (1 - x - y) * list[w * A + k] + x * list[w * B + k] + y * list[w * C + k]); };
  /** 頂点 v を、展開図の座標 t で加える。ほぼ同じ座標の頂点があれば、それを使う */
  const corner = (v, t) => {
    for (const i of made[v]) if (Math.hypot(o.uv[2 * i] - t[0], o.uv[2 * i + 1] - t[1]) < 0.12) return i; const p = X[v]; tree.near(...p); const j = own[2 * tree.t + 1], { v: x, w: y } = tree, i = o.N.length / 3, big = x > y ? (x > 1 - x - y ? 1 : 0) : y > 1 - x - y ? 2 : 0;
    m.P.forEach((P, k) => o.P[k].push(...(k ? blend(P, 3, j, x, y) : p))); o.N.push(...unit(blend(m.N, 3, j, x, y))); m.C.forEach((C, k) => o.C[k].push(...blend(C, 3, j, x, y))); if (o.blend) o.blend.push(blend(m.blend, 1, j, x, y)[0]); if (o.part) o.part.push(m.part[m.idx[j + big]]); o.uv.push(...t); made[v].push(i); return i;
  };
  for (const q of T) {
    const c = [0, 1, 2].map((k) => (X[q[0]][k] + X[q[1]][k] + X[q[2]][k]) / 3), r = Math.max(...q.map((v) => len(sub(X[v], c)))) + 0.1;
    if (!split(c, Math.min(0.6, r + 0.15))) { for (const v of q) { tree.near(...X[v]); o.idx.push(corner(v, blend(m.uv, 2, own[2 * tree.t + 1], tree.v, tree.w))); } continue; }
    tree.near(...c); const list = patch(own[2 * tree.t + 1] / 3, c, r), J = lean(list);
    for (const v of q) { let best = { d: Infinity }; for (const t of list) { const h = nearest(X[v], ...[0, 1, 2].map((k) => spot(m.idx[3 * t + k]))); if (h.d < best.d) best = { ...h, t }; } const i = 3 * best.t, e = sub(X[v], blend(m.P[0], 3, i, best.v, best.w)); o.idx.push(corner(v, blend(m.uv, 2, i, best.v, best.w).map((x, k) => x + dot(J[k], e)))); }
  }
  return o;
}
