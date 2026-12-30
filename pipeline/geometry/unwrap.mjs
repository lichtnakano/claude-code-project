// 面の展開：伸び縮みの小さい展開図（チャート）に分け、テクスチャ座標（cm）を決める。
//
// 1. 種になる三角形を、面に沿った距離がなるべく離れるように置く。最初の種は、術野からよく見える所に置き、切れ目を裏側へ回す
// 2. すべての種から同時に、三角形を 1 枚ずつ平面へ開きながら広げる。管を一周して両側から出会う所では、頂点を 2 つに分けて切れ目にする
// 3. 三角形の形がなるべく変わらないように、チャートごとに座標をならす（ARAP：Liu ら 2008 の、回転と位置の交互計算）。挙上などで形が変わる構造は、辺の長さの 2 乗を状態ごとに平均した形に合わせる
// 4. 管は長軸が、筋は線維が、横（u）に並ぶように回す
// テクスチャはくり返して使うので、チャートどうしは重なっていてよい。

/** 小さい順に取り出す待ち行列 */
class Heap {
  constructor() { this.key = []; this.item = []; }
  push(key, item) { const K = this.key, V = this.item; let i = K.length; K.push(key); V.push(item); while (i) { const p = (i - 1) >> 1; if (K[p] <= key) break; K[i] = K[p]; V[i] = V[p]; i = p; } K[i] = key; V[i] = item; }
  pop() { const K = this.key, V = this.item, top = V[0], key = K.pop(), item = V.pop(), n = K.length; if (n) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && K[c + 1] < K[c]) c++; if (K[c] >= key) break; K[i] = K[c]; V[i] = V[c]; i = c; } K[i] = key; V[i] = item; } return top; }
  get size() { return this.key.length; }
}

/** 識別子から決まる 0〜1 の数の列 */
function random(id) { let h = 2166136261; for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => { h = Math.imul(h ^ (h >>> 15), 2246822519) + 0x9e3779b9; h = Math.imul(h ^ (h >>> 13), 3266489917); return ((h ^ (h >>> 16)) >>> 0) / 2 ** 32; }; }

/** 三角形を 1 枚ずつ平面に置いた形（頂点 0 を原点、頂点 1 を横軸の上に置いた、6 つずつの座標） */
export function plane(I, dist) {
  const flat = new Float64Array(2 * I.length);
  for (let t = 0; t < I.length; t += 3) { const [a, b, c] = [I[t], I[t + 1], I[t + 2]], L = dist(a, b) || 1e-9, p = dist(a, c), q = dist(b, c), x = (p * p - q * q + L * L) / (2 * L); flat.set([0, 0, L, 0, x, Math.sqrt(Math.max(p * p - x * x, 0))], 2 * t); }
  return flat;
}

/** 頂点の間の距離。形が 2 つ以上あるときは、2 乗を重み（合計 1）で平均する */
export const ruler = (shapes, weights = [1]) => (a, b) => { let s = 0; shapes.forEach((P, k) => { s += weights[k] * ((P[3 * a] - P[3 * b]) ** 2 + (P[3 * a + 1] - P[3 * b + 1]) ** 2 + (P[3 * a + 2] - P[3 * b + 2]) ** 2); }); return Math.sqrt(s); };

/**
 * P：頂点の位置（cm、3 つずつ）、I：三角形。dist：頂点の間の距離（ruler）
 * group：三角形ごとの番号。番号の違う三角形は同じチャートに入れない。heading：番号 → 横に並べる向き（右半身では x の符号を反対にする）
 * long：チャートの長軸を横に並べる。seen：三角形ごとの見えやすさ。radius：種どうしの間隔（cm）、slack：頂点の写しを 1 つにまとめる食い違いの上限（辺の長さに対する比）
 */
export function unwrap(P, I, { id, dist = ruler([P]), group, heading = {}, long = false, seen, radius, slack = 0.6 }) {
  const T = I.length / 3, n = P.length / 3, weld = new Int32Array(n), first = new Map(), V = (i, k) => P[3 * i + k];
  for (let i = 0; i < n; i++) { const k = `${Math.round(V(i, 0) * 1e3)},${Math.round(V(i, 1) * 1e3)},${Math.round(V(i, 2) * 1e3)}`, j = first.get(k); if (j === undefined) { first.set(k, i); weld[i] = i; } else weld[i] = j; }
  const corner = (t, k) => I[3 * t + (k % 3)], G = group ?? new Int32Array(T);
  // 辺を共有する三角形（ちょうど 2 枚のときだけつなぐ）
  const edges = new Map(), next = new Int32Array(3 * T).fill(-1);
  for (let t = 0; t < T; t++) for (let k = 0; k < 3; k++) { const a = weld[corner(t, k)], b = weld[corner(t, k + 1)], h = Math.min(a, b) * n + Math.max(a, b), q = edges.get(h); if (q) q.push(3 * t + k); else edges.set(h, [3 * t + k]); }
  for (const q of edges.values()) if (q.length === 2 && G[(q[0] / 3) | 0] === G[(q[1] / 3) | 0] && ((q[0] / 3) | 0) !== ((q[1] / 3) | 0)) { next[q[0]] = q[1]; next[q[1]] = q[0]; }

  const C = new Float64Array(3 * T); for (let t = 0; t < T; t++) for (let k = 0; k < 3; k++) C[3 * t + k] = (V(corner(t, 0), k) + V(corner(t, 1), k) + V(corner(t, 2), k)) / 3;
  const step = (t, u) => Math.hypot(C[3 * t] - C[3 * u], C[3 * t + 1] - C[3 * u + 1], C[3 * t + 2] - C[3 * u + 2]), away = new Float64Array(T).fill(Infinity), seeds = [];
  const order = Array.from({ length: T }, (_, t) => t).sort((a, b) => (seen ? seen[b] - seen[a] : 0)); let fresh = 0;
  for (;;) {
    while (fresh < T && away[order[fresh]] < Infinity) fresh++;
    let s = fresh < T ? order[fresh] : -1; if (s < 0) { let far = radius; for (let t = 0; t < T; t++) if (away[t] > far) { far = away[t]; s = t; } if (s < 0) break; }
    seeds.push(s); away[s] = 0; const heap = new Heap(); heap.push(0, s);
    while (heap.size) { const t = heap.pop(); for (let k = 0; k < 3; k++) { const q = next[3 * t + k]; if (q < 0) continue; const u = (q / 3) | 0, d = away[t] + step(t, u); if (d < away[u] - 1e-9) { away[u] = d; heap.push(d, u); } } }
  }

  // 平面へ開く。頂点の写しごとに座標を持ち、同じチャートに同じ頂点の写しが 2 つできる所が切れ目になる
  const chart = new Int32Array(T).fill(-1), at = new Int32Array(3 * T), U = [], W = [], times = [], owner = [], more = [], latest = new Int32Array(n).fill(-1);
  const copy = (v, c, u, w) => { U.push(u); W.push(w); times.push(1); owner.push(c); more.push(latest[v]); return (latest[v] = U.length - 1); };
  const open = (t, k, a, b, sign) => { const A = corner(t, k), B = corner(t, k + 1), D = corner(t, k + 2), L = dist(A, B) || 1e-9, p = dist(A, D), q = dist(B, D), s = (p * p - q * q + L * L) / (2 * L), h = Math.sqrt(Math.max(p * p - s * s, 0)) * sign; let ex = U[b] - U[a], ey = W[b] - W[a]; const e = Math.hypot(ex, ey) || 1; ex /= e; ey /= e; return [(U[a] + U[b]) / 2 + ex * (s - L / 2) - ey * h, (W[a] + W[b]) / 2 + ey * (s - L / 2) + ex * h, Math.min(p, q)]; };
  const heap = new Heap(), spread = (t) => { for (let k = 0; k < 3; k++) if (next[3 * t + k] >= 0) { const a = at[3 * t + k], b = at[3 * t + ((k + 1) % 3)]; heap.push(Math.hypot((U[a] + U[b]) / 2, (W[a] + W[b]) / 2), next[3 * t + k]); } };
  seeds.forEach((t, c) => { const [i, j, k] = [0, 1, 2].map((q) => corner(t, q)), a = copy(weld[i], c, 0, 0), b = copy(weld[j], c, dist(i, j), 0), [u, w] = open(t, 0, a, b, 1), mu = (U[b] + u) / 3, mw = w / 3, d = copy(weld[k], c, u, w); for (const q of [a, b, d]) { U[q] -= mu; W[q] -= mw; } chart[t] = c; at.set([a, b, d], 3 * t); });
  for (const t of seeds) spread(t);
  while (heap.size) {
    const e = heap.pop(), t = (e / 3) | 0, k = e % 3; if (chart[t] >= 0) continue;
    const back = next[e], f = (back / 3) | 0, j = back % 3, c = chart[f], same = weld[corner(f, j)] === weld[corner(t, k)], a = at[3 * f + (same ? j : (j + 1) % 3)], b = at[3 * f + (same ? (j + 1) % 3 : j)], o = at[3 * f + ((j + 2) % 3)];
    const sign = (U[b] - U[a]) * (W[o] - W[a]) - (W[b] - W[a]) * (U[o] - U[a]) > 0 ? -1 : 1, [u, w, reach] = open(t, k, a, b, sign), v = weld[corner(t, k + 2)]; let best = -1, gap = slack * reach + 0.005;
    for (let q = latest[v]; q >= 0; q = more[q]) if (owner[q] === c) { const g = Math.hypot(U[q] - u, W[q] - w); if (g < gap) { gap = g; best = q; } }
    if (best < 0) best = copy(v, c, u, w); else { const m = ++times[best]; U[best] += (u - U[best]) / m; W[best] += (w - W[best]) / m; }
    chart[t] = c; at[3 * t + k] = a; at[3 * t + ((k + 1) % 3)] = b; at[3 * t + ((k + 2) % 3)] = best; spread(t);
  }

  // 切れ目のぎざぎざをならす：隣り合う 2 辺で切れている三角形は、つながった向こう側へ付け替える
  const beyond = (e) => { const o = next[e]; if (o < 0) return null; const t = (e / 3) | 0, f = (o / 3) | 0, j = o % 3, a = at[3 * f + j], b = at[3 * f + ((j + 1) % 3)]; return weld[corner(f, j)] === weld[corner(t, e % 3)] ? [a, b] : [b, a]; };
  for (let round = 0, moved = 1; round < 8 && moved; round++) {
    moved = 0;
    for (let t = 0; t < T; t++) for (let k = 0; k < 3; k++) {
      const k1 = (k + 1) % 3, k2 = (k + 2) % 3, a = beyond(3 * t + k), b = beyond(3 * t + k1), [i, j, l] = [at[3 * t + k], at[3 * t + k1], at[3 * t + k2]]; if (!a || !b || a[1] !== b[0] || (a[0] === i && a[1] === j) || (b[0] === j && b[1] === l)) continue;
      const cross = (x, y, z) => (U[y] - U[x]) * (W[z] - W[x]) - (W[y] - W[x]) * (U[z] - U[x]), [x, y, z] = [a[0], a[1], b[1]], span = Math.hypot(U[z] - U[x], W[z] - W[x]) / (dist(corner(t, k), corner(t, k2)) || 1e-9); if (span < 0.6 || span > 1.6 || cross(x, y, z) * cross(i, j, l) <= 0) continue;
      at[3 * t + k] = x; at[3 * t + k1] = y; at[3 * t + k2] = z; chart[t] = owner[y]; moved++; break;
    }
  }

  // 三角形の形を保つようにならす
  const flat = plane(I, dist), cot = new Float64Array(3 * T), turn = new Float64Array(2 * T);
  for (let t = 0; t < T; t++) { const [a, b, c] = [0, 1, 2].map((k) => corner(t, k)), L = dist(a, b) || 1e-9, p = dist(a, c), q = dist(b, c), area = L * flat[6 * t + 5] + 1e-9; cot.set([(q * q + p * p - L * L) / (2 * area), (L * L + p * p - q * q) / (2 * area), (L * L + q * q - p * p) / (2 * area)].map((v) => Math.min(3, Math.max(0.08, v))), 3 * t); }
  const m = U.length, su = new Float64Array(m), sw = new Float64Array(m), sum = new Float64Array(m), spin = (t) => { let c = 0, s = 0; for (let k = 0; k < 3; k++) { const i = at[3 * t + k], j = at[3 * t + ((k + 1) % 3)], x = flat[6 * t + 2 * k] - flat[6 * t + 2 * ((k + 1) % 3)], y = flat[6 * t + 2 * k + 1] - flat[6 * t + 2 * ((k + 1) % 3) + 1], u = U[i] - U[j], w = W[i] - W[j], g = cot[3 * t + k]; c += g * (u * x + w * y); s += g * (w * x - u * y); } const l = Math.hypot(c, s) || 1; turn[2 * t] = c / l; turn[2 * t + 1] = s / l; };
  const relax = (rounds) => {
    for (let round = 0; round < rounds; round++) {
      su.fill(0); sw.fill(0); sum.fill(0);
      for (let t = 0; t < T; t++) { spin(t); const c = turn[2 * t], s = turn[2 * t + 1]; for (let k = 0; k < 3; k++) { const i = at[3 * t + k], j = at[3 * t + ((k + 1) % 3)], x = flat[6 * t + 2 * k] - flat[6 * t + 2 * ((k + 1) % 3)], y = flat[6 * t + 2 * k + 1] - flat[6 * t + 2 * ((k + 1) % 3) + 1], g = cot[3 * t + k], u = c * x - s * y, w = s * x + c * y; su[i] += g * (U[j] + u); sw[i] += g * (W[j] + w); su[j] += g * (U[i] - u); sw[j] += g * (W[i] - w); sum[i] += g; sum[j] += g; } }
      for (let i = 0; i < m; i++) if (sum[i]) { U[i] += 0.95 * (su[i] / sum[i] - U[i]); W[i] += 0.95 * (sw[i] / sum[i] - W[i]); }
    }
  };
  relax(60);

  // 縫い合わせ：ならした結果、向かい合う縁がほぼ重なった切れ目は閉じる。閉じると三角形が裏返るか、1.6 倍より伸び縮みする所は、開いたままにする
  const fits = (t, i, x, y) => { const p = [0, 1, 2].map((k) => (at[3 * t + k] === i ? [x, y] : [U[at[3 * t + k]], W[at[3 * t + k]]])), L = flat[6 * t + 2], h = flat[6 * t + 5]; if (L * h < 1e-5) return true; const ux = (p[1][0] - p[0][0]) / L, uy = (p[1][1] - p[0][1]) / L, vx = (p[2][0] - p[0][0] - ux * flat[6 * t + 4]) / h, vy = (p[2][1] - p[0][1] - uy * flat[6 * t + 4]) / h, E = (ux * ux + uy * uy + vx * vx + vy * vy) / 2, F = ux * vy - uy * vx, r = Math.sqrt(Math.max(E * E - F * F, 0)); return F > 0 && E + r < 2.56 && E - r > 0.3; };
  for (const reach of [0.3, 0.5, 0.7, 0.9]) {
    const around = Array.from({ length: m }, () => []); for (let e = 0; e < 3 * T; e++) around[at[e]].push((e / 3) | 0);
    const join = (i, j) => { const a = around[i].length, b = around[j].length, x = (a * U[i] + b * U[j]) / (a + b), y = (a * W[i] + b * W[j]) / (a + b); if (!around[i].every((t) => fits(t, i, x, y)) || !around[j].every((t) => fits(t, j, x, y))) return; U[i] = x; W[i] = y; for (const t of around[j]) { for (let k = 0; k < 3; k++) if (at[3 * t + k] === j) at[3 * t + k] = i; around[i].push(t); } around[j] = []; };
    let closed = 0;
    for (let e = 0; e < 3 * T; e++) { const o = next[e]; if (o < e) continue; const t = (e / 3) | 0, k = e % 3; if (chart[t] !== chart[(o / 3) | 0]) continue; const L = dist(corner(t, k), corner(t, k + 1)); for (const q of [0, 1]) { const i = at[3 * t + ((k + q) % 3)], j = beyond(e)[q]; if (i !== j && Math.hypot(U[i] - U[j], W[i] - W[j]) < reach * L + 0.02) { join(i, j); closed++; } } }
    if (closed) relax(30);
  }
  relax(20);

  // 向きと、模様の開始位置
  const N = seeds.length, acc = Array.from({ length: N }, () => [0, 0, 0, 0, 0, 0, 0, 0]), next01 = random(id);
  for (let t = 0; t < T; t++) {
    const q = acc[chart[t]], area = Math.abs(flat[6 * t + 2] * flat[6 * t + 5]) / 2, mu = (U[at[3 * t]] + U[at[3 * t + 1]] + U[at[3 * t + 2]]) / 3, mw = (W[at[3 * t]] + W[at[3 * t + 1]] + W[at[3 * t + 2]]) / 3; q[0] += area; q[1] += area * mu; q[2] += area * mw; q[3] += area * mu * mu; q[4] += area * mu * mw; q[5] += area * mw * mw;
    const g = heading[G[t]]; if (!g) continue; spin(t); const [a, b, c] = [0, 1, 2].map((k) => corner(t, k)), L = flat[6 * t + 2], e = [0, 1, 2].map((k) => (V(b, k) - V(a, k)) / L), y = flat[6 * t + 5]; if (y < 1e-6) continue; const f = [0, 1, 2].map((k) => (V(c, k) - V(a, k) - e[k] * flat[6 * t + 4]) / y), G3 = [C[3 * t] < 0 ? -g[0] : g[0], g[1], g[2]], x0 = e[0] * G3[0] + e[1] * G3[1] + e[2] * G3[2], y0 = f[0] * G3[0] + f[1] * G3[1] + f[2] * G3[2]; q[6] += area * (turn[2 * t] * x0 - turn[2 * t + 1] * y0); q[7] += area * (turn[2 * t + 1] * x0 + turn[2 * t] * y0);
  }
  const pose = acc.map(([A, x, y, xx, xy, yy, gx, gy]) => { x /= A; y /= A; const angle = Math.hypot(gx, gy) > 1e-6 * A ? Math.atan2(gy, gx) : long ? 0.5 * Math.atan2(2 * (xy / A - x * y), xx / A - x * x - (yy / A - y * y)) : next01() * 2 * Math.PI; return [x, y, Math.cos(-angle), Math.sin(-angle), next01() * 9, next01() * 9]; });
  for (let i = 0; i < m; i++) { const [x, y, c, s, a, b] = pose[owner[i]], u = U[i] - x, w = W[i] - y; U[i] = c * u - s * w + a; W[i] = s * u + c * w + b; }

  // 同じ頂点でも、写しが違えば別の頂点にする
  const made = new Map(), from = [], uv = [], index = new Uint32Array(3 * T); for (let e = 0; e < 3 * T; e++) { const k = I[e] * m + at[e]; let j = made.get(k); if (j === undefined) { made.set(k, (j = from.length)); from.push(I[e]); uv.push(U[at[e]], W[at[e]]); } index[e] = j; }
  return { index, from: Uint32Array.from(from), uv: Float64Array.from(uv), charts: N, chart, flat };
}

/** 伸び縮みの程度（特異値の、面積で重みをつけた分布）、1.5 倍より伸びたか 0.6 倍より縮んだ面積（bad）、切れ目の長さ（cut） */
export function quality({ index, uv, flat, chart }, P, I) {
  const big = [], T = index.length / 3; let area = 0, bad = 0;
  for (let t = 0; t < T; t++) { const [a, b, c] = [0, 1, 2].map((k) => index[3 * t + k]), L = flat[6 * t + 2], x = flat[6 * t + 4], y = flat[6 * t + 5]; if (L * y < 1e-7) continue; const [ux, uy] = [0, 1].map((k) => (uv[2 * b + k] - uv[2 * a + k]) / L), [vx, vy] = [0, 1].map((k) => (uv[2 * c + k] - uv[2 * a + k] - [ux, uy][k] * x) / y), E = (ux * ux + uy * uy + vx * vx + vy * vy) / 2, F = Math.abs(ux * vy - uy * vx), r = Math.sqrt(Math.max(E * E - F * F, 0)), hi = Math.sqrt(E + r), lo = Math.sqrt(Math.max(E - r, 1e-12)), w = (L * y) / 2; area += w; if (hi > 1.5 || lo < 0.6) bad += w; big.push([hi, 1 / lo, w]); }
  const pick = (k, q) => { const s = big.slice().sort((a, b) => a[k] - b[k]); let sum = 0; for (const v of s) { sum += v[2]; if (sum >= q * area) return +v[k].toFixed(2); } return 0; };
  // 切れ目：もとの面では隣り合うのに、チャートが違うか、頂点の写しが違う辺
  const seen = new Map(); let cut = 0; const n = P.length / 3; for (let t = 0; t < T; t++) for (let k = 0; k < 3; k++) { const a = I[3 * t + k], b = I[3 * t + ((k + 1) % 3)], h = Math.min(a, b) * n + Math.max(a, b), e = [index[3 * t + k], index[3 * t + ((k + 1) % 3)]].sort((x, y) => x - y).join(), o = seen.get(h); if (o === undefined) seen.set(h, e); else if (o !== e) cut += Math.hypot(P[3 * a] - P[3 * b], P[3 * a + 1] - P[3 * b + 1], P[3 * a + 2] - P[3 * b + 2]); }
  return { area, cut, bad, stretch: [pick(0, 0.5), pick(0, 0.95), pick(0, 0.99)], shrink: [pick(1, 0.95), pick(1, 0.99)], charts: new Set(chart).size };
}

/** 3 頂点とも切れ目にある大きな三角形は、模様がすべて薄くなってしまう。まん中に頂点を足して 3 枚に分ける。足した頂点の from は −1 − k で、もとの頂点は mid[k] */
export function relieve(plan, P) {
  const I = plan.index, n = plan.from.length, turn = new Float64Array(n), index = [], from = [...plan.from], uv = [...plan.uv], mid = [];
  for (let t = 0; t < I.length; t += 3) { const [a, b, c] = [I[t], I[t + 1], I[t + 2]]; turn[a] += b - c; turn[b] += c - a; turn[c] += a - b; }
  for (let t = 0; t < I.length; t += 3) {
    const T = [I[t], I[t + 1], I[t + 2]], L = plan.flat[2 * t + 2], h = plan.flat[2 * t + 5], around = [0, 1, 2].reduce((s, k) => s + Math.hypot(...[0, 1, 2].map((q) => P[3 * plan.from[T[k]] + q] - P[3 * plan.from[T[(k + 1) % 3]] + q])), 0);
    if (T.some((v) => turn[v] === 0) || (L * h) / around < 0.12) { index.push(...T); continue; }      // 内接円の半径が 1.2 mm より小さければ、そのままにする
    const v = from.length; from.push(-1 - mid.length); mid.push(T.map((q) => plan.from[q])); for (let k = 0; k < 2; k++) uv.push((plan.uv[2 * T[0] + k] + plan.uv[2 * T[1] + k] + plan.uv[2 * T[2] + k]) / 3);
    index.push(T[0], T[1], v, T[1], T[2], v, T[2], T[0], v);
  }
  return { ...plan, index: Uint32Array.from(index), from: Int32Array.from(from), uv: Float64Array.from(uv), mid };
}
