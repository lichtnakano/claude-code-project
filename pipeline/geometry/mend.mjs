// 元の形に残る、つなぎ目の食い違いと、面の重なりを直す
import { surfaceGrid } from './near.mjs';

/** 開いた縁。twins：同じ位置にある頂点の番号の組（代表の番号で引く）、link：縁の上で隣り合う頂点（代表の番号） */
function edges({ pos, idx }) {
  const n = pos.length / 3, first = new Map(), at = new Int32Array(n), twins = new Map();
  for (let i = 0; i < n; i++) { const k = [0, 1, 2].map((q) => Math.round(pos[3 * i + q] * 1e3)).join(); if (!first.has(k)) first.set(k, i); at[i] = first.get(k); if (!twins.has(at[i])) twins.set(at[i], []); twins.get(at[i]).push(i); }
  const count = new Map(), link = new Map(), add = (a, b) => { if (!link.has(a)) link.set(a, []); link.get(a).push(b); };
  for (let i = 0; i < idx.length; i += 3) for (let k = 0; k < 3; k++) { const a = at[idx[i + k]], b = at[idx[i + ((k + 1) % 3)]], h = Math.min(a, b) * n + Math.max(a, b); if (a !== b) count.set(h, (count.get(h) || 0) + 1); }
  for (const [h, c] of count) if (c === 1) { add(Math.floor(h / n), h % n); add(h % n, Math.floor(h / n)); }
  return { twins, link };
}

/** いちばん長い開いた縁を、輪に沿った順に返す。要素は、同じ位置にある頂点の番号の組 */
function rim(m) {
  const { twins, link } = edges(m), seen = new Set(); let best = [];
  for (const s of link.keys()) { const loop = []; for (let v = s; v !== undefined && !seen.has(v); v = link.get(v).find((u) => !seen.has(u))) { seen.add(v); loop.push(v); } if (loop.length > best.length) best = loop; }
  return best.map((v) => twins.get(v));
}

/** 向かい合う 2 つの縁（頂点の数が同じもの）を、中間の位置で 1 つに合わせる。縁から reach cm までの頂点も、離れるほど小さく動かす */
export function joinRims(a, b, reach = 0.6) {
  const A = rim(a), B = rim(b), N = A.length; if (!N || N !== B.length) throw new Error(`縁の頂点の数が違う：${a.name} ${N}、${b.name} ${B.length}`);
  const far = (p, i, q, j) => Math.hypot(...[0, 1, 2].map((k) => p[3 * i + k] - q[3 * j + k])); let pair = null, best = Infinity;
  for (const way of [1, -1]) for (let s = 0; s < N; s++) { const of = (i) => (((way * i + s) % N) + N) % N, sum = A.reduce((t, v, i) => t + far(a.pos, v[0], b.pos, B[of(i)][0]), 0); if (sum < best) { best = sum; pair = A.map((v, i) => [v, B[of(i)]]); } }
  const sides = [[a, 0], [b, 1]].map(([m, w]) => { const near = []; for (let v = 0; v < m.pos.length / 3; v++) { let to = -1, d = reach; pair.forEach((q, i) => { const e = far(m.pos, v, m.pos, q[w][0]); if (e < d) { d = e; to = i; } }); if (to >= 0) near.push([v, to, (1 - d / reach) ** 2]); } return { m, w, near }; });
  /** 縁の値の差の半分を、両側から寄せる */
  const pull = (get, width) => { const mid = pair.map((q) => Array.from({ length: width }, (_, k) => (get(a)[width * q[0][0] + k] + get(b)[width * q[1][0] + k]) / 2)), own = sides.map(({ m, w }) => pair.map((q) => Array.from({ length: width }, (_, k) => get(m)[width * q[w][0] + k]))); sides.forEach(({ m, near }, s) => { const o = get(m); for (const [v, i, g] of near) for (let k = 0; k < width; k++) o[width * v + k] += g * (mid[i][k] - own[s][i][k]); }); };
  pull((m) => m.pos, 3); a.targets.forEach((_, t) => pull((m) => m.targets[t].pos, 3)); pull((m) => m.nrm, 3); pull((m) => m.col, 4); a.targets.forEach((t, k) => { if (t.col && b.targets[k].col) pull((m) => m.targets[k].col, 4); });
}

/**
 * 腹膜を開いた状態では、開いた面（inner）と残りの面（outer）が、開いた範囲のまわりで同じ位置に重なる。別々に間引くと前後が入れ替わり、まだら模様に見える。
 * そこで、重なりを開いた範囲の縁から hem cm だけ残して取り除き、残した所は depth cm だけ奥へ沈めて、つねに outer を手前に見せる。eyes：見る側にある点
 */
export function tuck(inner, outer, eyes, depth = 0.04, hem = 0.4) {
  const { pos, nrm, idx } = inner, n = pos.length / 3, G = surfaceGrid([{ id: 'outer', pos: outer.pos, idx: outer.idx }], 0.05), on = (x, y, z) => G.distance(x, y, z, '', 0.05) < 0.03, T = idx.length / 3, all = Array.from({ length: T }, (_, t) => t), corners = (t) => [idx[3 * t], idx[3 * t + 1], idx[3 * t + 2]];
  const over = Uint8Array.from({ length: n }, (_, i) => +on(pos[3 * i], pos[3 * i + 1], pos[3 * i + 2])), hidden = all.map((t) => { const v = corners(t); return v.every((i) => over[i]) && on(...[0, 1, 2].map((k) => (pos[3 * v[0] + k] + pos[3 * v[1] + k] + pos[3 * v[2] + k]) / 3)); });
  match(inner, outer, over);
  const same = new Map(), home = Array.from({ length: n }, (_, i) => { const h = [0, 1, 2].map((k) => Math.round(pos[3 * i + k] * 1e3)).join(); if (!same.has(h)) same.set(h, i); return same.get(h); }), far = new Float32Array(n).fill(99);      // far：開いた範囲の縁からの距離（面に沿って測る）
  for (const t of all) if (!hidden[t]) for (const v of corners(t)) far[home[v]] = 0;
  for (let round = 0; round < 12; round++) for (const t of all) { const v = corners(t); for (let k = 0; k < 3; k++) { const a = home[v[k]], b = home[v[(k + 1) % 3]], d = Math.hypot(...[0, 1, 2].map((q) => pos[3 * a + q] - pos[3 * b + q])); far[a] = Math.min(far[a], far[b] + d); far[b] = Math.min(far[b], far[a] + d); } }
  const keep = all.filter((t) => !hidden[t] || corners(t).some((v) => far[home[v]] < hem)), turn = -facing(inner, eyes);
  for (let i = 0; i < n; i++) if (over[i]) for (let k = 0; k < 3; k++) pos[3 * i + k] += turn * depth * nrm[3 * i + k];
  const to = new Int32Array(n).fill(-1), from = [], index = []; for (const t of keep) for (const v of corners(t)) { if (to[v] < 0) to[v] = from.push(v) - 1; index.push(to[v]); }
  const pack = (a, w) => a && a.constructor.from({ length: from.length * w }, (_, i) => a[w * from[Math.floor(i / w)] + (i % w)]);
  Object.assign(inner, { pos: pack(pos, 3), nrm: pack(nrm, 3), col: pack(inner.col, 4), mix: pack(inner.mix, 4), idx: idx.constructor.from(index) }); return T - keep.length;
}

/** 開いた面（inner）の色を、残りの面（outer）と重なる所（over）で outer に合わせ、そこから reach cm かけて元の色へ戻す。同じ向きを向いた面の間でだけ合わせる */
function match(inner, outer, over, reach = 1.5) {
  const { pos, nrm, col } = inner, n = over.length, G = surfaceGrid([{ id: 'outer', pos: outer.pos, idx: outer.idx }], 0.05), cells = new Map(), cell = (i) => [0, 1, 2].map((k) => Math.floor(pos[3 * i + k] / reach)); if (!col || !outer.col) return;
  for (let i = 0; i < n; i++) if (over[i] && G.distance(pos[3 * i], pos[3 * i + 1], pos[3 * i + 2], '', 0.05) < 0.05) { const { t, v, w } = G.found, [a, b, c] = [0, 1, 2].map((q) => outer.idx[t + q]), h = cell(i).join(); if (!cells.has(h)) cells.set(h, []); cells.get(h).push([i, [0, 1, 2, 3].map((k) => (1 - v - w) * outer.col[4 * a + k] + v * outer.col[4 * b + k] + w * outer.col[4 * c + k] - col[4 * i + k])]); }
  const next = col.slice(); for (let i = 0; i < n; i++) {
    const [x, y, z] = cell(i), sum = [0, 0, 0, 0]; let total = 0, least = reach;
    for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) for (const [q, move] of cells.get([x + a, y + b, z + c].join()) ?? []) { const d = Math.hypot(pos[3 * i] - pos[3 * q], pos[3 * i + 1] - pos[3 * q + 1], pos[3 * i + 2] - pos[3 * q + 2]), same = nrm[3 * i] * nrm[3 * q] + nrm[3 * i + 1] * nrm[3 * q + 1] + nrm[3 * i + 2] * nrm[3 * q + 2]; if (d >= reach || same < 0.3) continue; least = Math.min(least, d); const w = 1 / (d * d + 1e-4); total += w; for (let k = 0; k < 4; k++) sum[k] += w * move[k]; }
    if (total) for (let k = 0; k < 4; k++) next[4 * i + k] = Math.max(0, Math.min(255, Math.round(col[4 * i + k] + ((1 - least / reach) ** 2 * sum[k]) / total)));
  }
  col.set(next);
}

/** 頂点の法線のどちら側に、見る人がいるか（+1 か −1） */
const facing = ({ pos, nrm }, eyes) => { let s = 0; for (let i = 0; i < pos.length; i += 3) for (const e of eyes) s += Math.sign((e[0] - pos[i]) * nrm[i] + (e[1] - pos[i + 1]) * nrm[i + 1] + (e[2] - pos[i + 2]) * nrm[i + 2]); return s < 0 ? -1 : 1; };

/**
 * 腹壁・後腹膜・骨盤の腹膜は別々の面で、縁が互いに重なっている。手前の面（a）の縁が下の面（b）から浮いていたり、傾きが違ったりすると、陰影の段差が線になって見える。
 * そこで、a の縁を b の位置（depth cm だけ手前）・法線・色に合わせ、縁から reach cm の範囲をなだらかに寄せる。b から near cm より離れた縁、b の裏に隠れた縁、開いた面（opened）に接する縁は動かさない。
 * lining：a の裏に重なっている面。a と一緒に動かす
 */
export function graft(a, b, opened, lining, eyes, reach = 1.5, depth = 0.04, near = 0.4) {
  const G = surfaceGrid([{ id: 'b', pos: b.pos, idx: b.idx }], near), O = opened && surfaceGrid([{ id: 'o', pos: opened.pos, idx: opened.idx }], near), front = facing(b, eyes), same = front * facing(a, eyes), rows = [], n = a.pos.length / 3, { twins, link } = edges(a); let moved = 0;
  for (const v of link.keys()) {
    const p = [0, 1, 2].map((k) => a.pos[3 * v + k]), far = G.distance(...p, '', near), move = new Float32Array(10); rows.push([p, move]); if (far >= near || (O && O.distance(...p, '', near) < 0.3)) continue;
    const { t, v: x, w: y } = G.found, blend = (from, width, k) => (1 - x - y) * from[width * b.idx[t] + k] + x * from[width * b.idx[t + 1] + k] + y * from[width * b.idx[t + 2] + k], q = [0, 1, 2].map((k) => blend(b.pos, 3, k)), m = [0, 1, 2].map((k) => blend(b.nrm, 3, k)), l = Math.hypot(...m) || 1, side = (front * [0, 1, 2].reduce((s, k) => s + (p[k] - q[k]) * m[k], 0)) / l;
    if (side < -0.005) continue; moved++;
    for (let k = 0; k < 3; k++) { move[k] = q[k] + (front * depth * m[k]) / l - p[k]; move[3 + k] = (same * m[k]) / l - a.nrm[3 * twins.get(v)[0] + k]; } for (let k = 0; k < 4; k++) move[6 + k] = blend(b.col, 4, k) - a.col[4 * v + k];
  }
  if (!moved) return 0; const { pos } = a, start = pos.slice(), shapes = [a, ...a.targets], ride = [];
  if (lining) { const A = surfaceGrid([{ id: 'a', pos: start, idx: a.idx }], 0.06); for (let i = 0; i < lining.pos.length; i += 3) if (A.distance(lining.pos[i], lining.pos[i + 1], lining.pos[i + 2], '', 0.06) < 0.06) ride.push([i, A.found.t, A.found.v, A.found.w]); }
  for (let i = 0; i < n; i++) {
    const sum = new Float64Array(10); let total = 0, least = reach; for (const [p, move] of rows) { const d = Math.hypot(start[3 * i] - p[0], start[3 * i + 1] - p[1], start[3 * i + 2] - p[2]); if (d >= reach) continue; least = Math.min(least, d); const w = 1 / (d * d + 1e-4); total += w; for (let k = 0; k < 10; k++) sum[k] += w * move[k]; }
    if (!total) continue; const g = (1 - least / reach) ** 2 / total; for (const m of shapes) for (let k = 0; k < 3; k++) m.pos[3 * i + k] += g * sum[k]; for (let k = 0; k < 3; k++) a.nrm[3 * i + k] += g * sum[3 + k]; for (const { col } of shapes) if (col) for (let k = 0; k < 4; k++) col[4 * i + k] = Math.max(0, Math.min(255, Math.round(col[4 * i + k] + g * sum[6 + k])));
    const l = Math.hypot(a.nrm[3 * i], a.nrm[3 * i + 1], a.nrm[3 * i + 2]) || 1; for (let k = 0; k < 3; k++) a.nrm[3 * i + k] /= l;
  }
  for (const [i, t, v, w] of ride) for (let k = 0; k < 3; k++) { const go = (q) => pos[3 * a.idx[q] + k] - start[3 * a.idx[q] + k], r = (1 - v - w) * go(t) + v * go(t + 1) + w * go(t + 2); for (const m of [lining, ...lining.targets]) m.pos[i + k] += r; }
  return moved;
}

/**
 * 大網のような薄い膜は、表と裏の 2 枚からなる袋の形で入っている。三角形の大きさに比べて薄いと、表と裏が交差し、裏の面が細片になって表へ出る。
 * そこで、厚みが thick cm に満たない所を両側へ膨らませる。P：形ごとの位置（書き換える）、gap：ほかの構造との距離。その 0.35 倍までしか動かさない
 */
export function plump(P, idx, gap, thick) {
  const n = P[0].length / 3, T = idx.length / 3, first = new Map(), at = Int32Array.from({ length: n }, (_, i) => { const k = P.map((p) => [0, 1, 2].map((q) => Math.round(p[3 * i + q] * 1e3)).join()).join(); if (!first.has(k)) first.set(k, i); return first.get(k); });
  const normals = P.map((p) => { const N = new Float64Array(3 * n), F = new Float64Array(3 * T); for (let t = 0; t < T; t++) { const [a, b, c] = [0, 1, 2].map((k) => at[idx[3 * t + k]]), u = [0, 1, 2].map((k) => p[3 * b + k] - p[3 * a + k]), v = [0, 1, 2].map((k) => p[3 * c + k] - p[3 * a + k]), w = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; for (let k = 0; k < 3; k++) { F[3 * t + k] = w[k]; for (const i of [a, b, c]) N[3 * i + k] += w[k]; } } for (let i = 0; i < n; i++) { const l = Math.hypot(N[3 * i], N[3 * i + 1], N[3 * i + 2]) || 1; for (let k = 0; k < 3; k++) N[3 * i + k] /= l; } return N; });
  // 頂点から法線の向きに直線を引き、反対側の面までの厚みを測る。外へ向かう直線が、出るより多く入れば、表と裏が入れ替わっている
  const p = P[0], N = normals[0], grow = new Float32Array(n), eps = 1e-4; let crossed = 0;
  for (let i = 0; i < n; i++) {
    if (at[i] !== i) continue; const o = [p[3 * i], p[3 * i + 1], p[3 * i + 2]], d = [N[3 * i], N[3 * i + 1], N[3 * i + 2]]; let inner = Infinity, outer = Infinity, net = 0;
    for (let t = 0; t < T; t++) {
      const a = 3 * idx[3 * t], b = 3 * idx[3 * t + 1], c = 3 * idx[3 * t + 2], ax = p[a] - o[0], ay = p[a + 1] - o[1], az = p[a + 2] - o[2], bx = p[b] - o[0], by = p[b + 1] - o[1], bz = p[b + 2] - o[2], cx = p[c] - o[0], cy = p[c + 1] - o[1], cz = p[c + 2] - o[2];
      const u = d[0] * (cy * bz - cz * by) + d[1] * (cz * bx - cx * bz) + d[2] * (cx * by - cy * bx), v = d[0] * (ay * cz - az * cy) + d[1] * (az * cx - ax * cz) + d[2] * (ax * cy - ay * cx), w = d[0] * (by * az - bz * ay) + d[1] * (bz * ax - bx * az) + d[2] * (bx * ay - by * ax), sum = u + v + w;
      if (!sum || Math.min(u, v, w) * Math.max(u, v, w) < 0) continue; const r = (u * (ax * d[0] + ay * d[1] + az * d[2]) + v * (bx * d[0] + by * d[1] + bz * d[2]) + w * (cx * d[0] + cy * d[1] + cz * d[2])) / sum; if (Math.abs(r) < eps) continue;
      const enter = sum > 0; if (r > 0) { net += enter ? 1 : -1; if (enter) outer = Math.min(outer, r); } else if (enter) inner = Math.min(inner, -r);
    }
    const now = net > 0 ? -outer : inner; if (net > 0) crossed++; if (now < thick) grow[i] = (thick - now) / 2;
  }
  // 動きの大きさを隣どうしでならす
  for (let round = 0; round < 3; round++) { const sum = grow.slice(), count = new Uint16Array(n).fill(1); for (let t = 0; t < idx.length; t += 3) for (let k = 0; k < 3; k++) { const a = at[idx[t + k]], b = at[idx[t + ((k + 1) % 3)]]; sum[a] += grow[b]; count[a]++; } for (let i = 0; i < n; i++) grow[i] = sum[i] / count[i]; }
  for (let i = 0; i < n; i++) { const r = Math.min(grow[at[i]], thick, 0.35 * gap[i]); P.forEach((q, s) => { for (let k = 0; k < 3; k++) q[3 * i + k] += r * normals[s][3 * at[i] + k]; }); gap[i] -= r; }
  return crossed;
}

const minus = (P, a, b) => [P[3 * a] - P[3 * b], P[3 * a + 1] - P[3 * b + 1], P[3 * a + 2] - P[3 * b + 2]], times = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2], unit = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); }, crossed = (u, v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];

/** どの形でも同じ位置にある頂点を代表の番号 at にまとめ、隣の頂点 near と、開いた縁の上での隣 link を返す */
function web(P, idx) {
  const n = P[0].length / 3, first = new Map(), at = Int32Array.from({ length: n }, (_, i) => { const k = P.map((p) => [0, 1, 2].map((q) => Math.round(p[3 * i + q] * 1e3)).join()).join(); if (!first.has(k)) first.set(k, i); return first.get(k); }), count = new Map(), near = Array.from({ length: n }, () => []), link = new Map();
  for (let i = 0; i < idx.length; i += 3) for (let k = 0; k < 3; k++) { const a = at[idx[i + k]], b = at[idx[i + ((k + 1) % 3)]], h = Math.min(a, b) * n + Math.max(a, b); if (a === b) continue; if (!count.has(h)) { near[a].push(b); near[b].push(a); } count.set(h, (count.get(h) || 0) + 1); }
  for (const [h, c] of count) if (c === 1) for (const [a, b] of [[Math.floor(h / n), h % n], [h % n, Math.floor(h / n)]]) { if (!link.has(a)) link.set(a, []); link.get(a).push(b); }
  return { at, near, link };
}

const face = ({ pos, idx }, t) => unit(crossed(minus(pos, idx[t + 1], idx[t]), minus(pos, idx[t + 2], idx[t])));
/** 三角形の頂点の並びから求めた向きが、見る側（eyes のある側）を向いていれば 1、反対なら −1 */
const sideOf = (m, eyes) => { let s = 0; for (let t = 0; t < m.idx.length; t += 30) { const N = face(m, t), a = 3 * m.idx[t]; for (const e of eyes) s += Math.sign(N[0] * (e[0] - m.pos[a]) + N[1] * (e[1] - m.pos[a + 1]) + N[2] * (e[2] - m.pos[a + 2])); } return s < 0 ? -1 : 1; };

/**
 * 壁になる面 list（{ pos, idx, col, nrm }）の、点 p にいちばん近い点 foot、見る側（eyes のある側）へ向けた面の向き N、面からの高さ high（裏側なら負）、頂点の明るさ light と法線 slope を返す関数を作る。
 * reach cm より遠ければ null
 */
function wallAt(list, eyes, reach) {
  const G = surfaceGrid(list, reach), turn = list.map((m) => sideOf(m, eyes));
  return (p) => { if (G.distance(...p, '', reach) >= reach) return null; const { item, t, v, w } = G.found, m = list[item], [a, b, c] = [m.idx[t], m.idx[t + 1], m.idx[t + 2]], u = minus(m.pos, b, a), x = minus(m.pos, c, a), foot = [0, 1, 2].map((k) => m.pos[3 * a + k] + v * u[k] + w * x[k]), N = face(m, t).map((q) => q * turn[item]); const light = m.col ? [[a, 1 - v - w], [b, v], [c, w]].reduce((t, [i, r]) => t + (r * (m.col[4 * i] + m.col[4 * i + 1] + m.col[4 * i + 2])) / 765, 0) : undefined, slope = m.nrm && [0, 1, 2].map((k) => (1 - v - w) * m.nrm[3 * a + k] + v * m.nrm[3 * b + k] + w * m.nrm[3 * c + k]); return { foot, N, high: times(N, p.map((q, k) => q - foot[k])), light, slope }; };
}

/** 膜の頂点の法線（面積の重みつき） */
function normalsOf(p, idx, at) {
  const N = new Float64Array(p.length); for (let i = 0; i < idx.length; i += 3) { const [a, b, c] = [at[idx[i]], at[idx[i + 1]], at[idx[i + 2]]], w = crossed(minus(p, b, a), minus(p, c, a)); for (const v of [a, b, c]) for (let k = 0; k < 3; k++) N[3 * v + k] += w[k]; }
  const o = new Float32Array(p.length); for (let i = 0; i < at.length; i++) { const u = unit([0, 1, 2].map((k) => N[3 * at[i] + k])); for (let k = 0; k < 3; k++) o[3 * i + k] = u[k]; } return o;
}

const point = (P, i) => [P[3 * i], P[3 * i + 1], P[3 * i + 2]], along = (p, d, r) => p.map((v, k) => v + r * d[k]);

/**
 * 腸間膜は 1 枚の膜で、腸の移動に合わせて曲げたときの鋭い折れ目が残っている。縁を固定したまま、内側の頂点を隣の平均へ寄せる操作をくり返して丸める。
 * q：{ idx, nrm, P（形ごとの位置）, C, mix }（書き換える）、opened(k)：形 k のときに切り開いてある面。その 0.5〜1.5 cm 以内の頂点は、もとの位置に近いほど残す
 */
export function relax(q, opened, rounds = 10) {
  const { P, idx } = q, { at, near, link } = web(P, idx), n = at.length;
  P.forEach((p, s) => {
    const cut = opened(s), hole = cut.length ? surfaceGrid(cut, 1.5) : null, rate = Float32Array.from({ length: n }, (_, i) => (at[i] !== i || !near[i].length || link.has(i) ? 0 : hole ? Math.max(0, Math.min(1, hole.distance(...point(p, i), '', 1.5) - 0.5)) / 2 : 0.5));
    for (let round = 0; round < rounds; round++) { const o = p.slice(); for (let i = 0; i < n; i++) if (rate[i]) for (let k = 0; k < 3; k++) { let sum = 0; for (const j of near[i]) sum += o[3 * j + k]; p[3 * i + k] += rate[i] * (sum / near[i].length - o[3 * i + k]); } }
    for (let i = 0; i < n; i++) if (at[i] !== i) for (let k = 0; k < 3; k++) p[3 * i + k] = p[3 * at[i] + k];
  });
  q.nrm = normalsOf(P[0], idx, at);
}

const SPOTS = [[1, 0, 0], [0, 1, 0], [0, 0, 1], [0.5, 0.5, 0], [0, 0.5, 0.5], [0.5, 0, 0.5], [0.34, 0.33, 0.33]], spot = (p, v, w) => [0, 1, 2].map((k) => w[0] * p[3 * v[0] + k] + w[1] * p[3 * v[1] + k] + w[2] * p[3 * v[2] + k]);

/** 三角形の上の点（SPOTS）ごとに、want(点, 頂点の番号, 重み) が返す量 { N（向き）, r（cm） } だけ頂点を動かす。動かす所がなくなるまでくり返す。はじめの位置から most cm より遠くへは動かさない */
function press(p, idx, at, want, most = 9) {
  const start = p.slice();
  for (let round = 0; round < 12; round++) {
    const push = new Map();
    for (let t = 0; t < idx.length; t += 3) { const v = [0, 1, 2].map((k) => at[idx[t + k]]); for (const w of SPOTS) { const q = want(spot(p, v, w), v, w); if (q && q.r > 1e-3) v.forEach((i, c) => { if (w[c] && !(push.get(i)?.r > q.r)) push.set(i, q); }); } }
    if (!push.size) return;
    for (const [i, { r, N }] of push) { const to = along([0, 1, 2].map((k) => p[3 * i + k] - start[3 * i + k]), N, r), l = Math.hypot(...to), g = Math.min(1, most / (l || 1)); for (let k = 0; k < 3; k++) p[3 * i + k] = start[3 * i + k] + g * to[k]; }
    for (let i = 0; i < at.length; i++) if (at[i] !== i) for (let k = 0; k < 3; k++) p[3 * i + k] = p[3 * at[i] + k];
  }
}

/**
 * ならした膜（q）が壁の裏へ抜けないように、壁から least cm より低くなった所を持ち上げる。
 * はじめから低かった所は、もとの高さまでとする。start：ならす前の、形ごとの位置。継ぎ足した面の頂点は動かさない
 */
export function clear(q, start, walls, eyes, least = 0.1) {
  const { P, idx } = q, { at } = web(P, idx), count = start[0].length / 3;
  P.forEach((p, s) => { const wall = wallAt(walls(s), eyes, 0.8); press(p, idx, at, (o, v, w) => { if (v.some((i) => i >= count)) return null; const now = wall(o); return now && now.high < least ? { N: now.N, r: Math.min(least, wall(spot(start[s], v, w))?.high ?? least) - now.high } : null; }); });
  q.nrm = normalsOf(P[0], idx, at);
}

/**
 * 奥の面（back）が手前の面（covers）と同じ所に重なり、互いに刺さり合うと、境目がまだらに見える。重なる所では back を奥へ沈め、手前の面だけを見せる。
 * 沈める深さは、手前の面の縁で 0 とし、縁から離れるほど深くして depth cm までとする。面の向きが 60° より違う所は、重なりではないので動かさない。
 * p：back の位置（書き換える）
 */
export function submerge(p, idx, covers, eyes, depth = 0.12, near = 0.3) {
  const wall = wallAt(covers, eyes, near), turn = sideOf({ pos: p, idx }, eyes), { at } = web([p], idx), own = covers.map((c) => surfaceGrid([{ id: 'c', pos: c.pos, idx: c.idx }], 0.1)), cells = new Map(), cell = (o) => o.map((x) => Math.floor(x / near));
  covers.forEach((c, i) => { for (const [a, list] of edges(c).link) for (const b of list) if (a < b) for (let r = 0; r < 1; r += 0.25) { const o = point(c.pos, a).map((x, k) => x + r * (c.pos[3 * b + k] - x)); if (own.some((g, j) => j !== i && g.distance(...o, '', 0.1) < 0.06)) continue; const h = cell(o).join(); if (!cells.has(h)) cells.set(h, []); cells.get(h).push(o); } });
  const hem = (o) => { const [x, y, z] = cell(o); let d = near; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (let k = -1; k < 2; k++) for (const q of cells.get([x + i, y + j, z + k].join()) ?? []) d = Math.min(d, Math.hypot(o[0] - q[0], o[1] - q[1], o[2] - q[2])); return d; };
  press(p, idx, at, (o, v) => { const now = wall(o); if (!now || turn * times(unit(crossed(minus(p, v[1], v[0]), minus(p, v[2], v[0]))), now.N) < 0.5) return null; const low = -Math.min(depth, (depth / near) * hem(now.foot)); return now.high > low ? { N: now.N.map((x) => -x), r: now.high - low } : null; }, near);
}

/**
 * 手前の膜の縁が奥の膜（others）から浮いていると、面とほぼ平行な視線が 2 枚の間を抜けて、黒い線に見える。間引いたあとの縁の頂点のうち、奥の膜から near cm 以内にあるものを、奥の膜の into cm 下へ移す。
 * 隣の膜の裏に隠れている縁は動かさない。p：膜の位置（書き換える）、nrm：渡せば、移した頂点の法線も奥の膜に合わせる
 */
export function seat(p, idx, others, eyes, nrm, near = 0.3, into = 0.01) {
  const wall = wallAt(others, eyes, near), { at, link } = web([p], idx), to = new Map(); for (const v of link.keys()) { const now = wall(point(p, v)); if (now && now.high > -into) to.set(v, [along(now.foot, now.N, -into), now.slope]); }
  at.forEach((v, i) => { const [o, n] = to.get(v) ?? []; if (!o) return; const side = nrm && n && Math.sign(times(point(nrm, i), n)) / (Math.hypot(...n) || 1); for (let k = 0; k < 3; k++) { p[3 * i + k] = o[k]; if (side) nrm[3 * i + k] = side * n[k]; } });
}

/** 膜の開いた縁のうち、壁から near cm 以内を通る、いちばん長いひと続き（腸間膜の根）を、順に並べた頂点の番号で返す */
function rootOf(p, { link }, wall, near) {
  const seen = new Set(); let best = [];
  for (const s of [...link.keys()].sort((a, b) => link.get(a).length - link.get(b).length)) { const path = []; for (let v = s; v !== undefined && !seen.has(v); v = link.get(v).find((u) => !seen.has(u))) { seen.add(v); path.push(v); } let run = []; for (const v of [...path, -1]) { const w = v < 0 ? null : wall(point(p, v)); if (w && Math.abs(w.high) < near) run.push(v); else { if (run.length > best.length) best = run; run = []; } } }
  return best;
}

/**
 * 腸間膜の根は、元の形では後腹膜から数 mm 浮いた所でまっすぐ途切れている。実際には、膜をおおう腹膜がそのまま後腹膜へ折り返す。
 * そこで、根の縁を壁から rise cm の高さまで膜に沿って引き上げ、そこから壁へなだらかに移る幅 wide cm の面を継ぎ足す。折り返す向きは、膜が壁に向かって傾いている側とする。
 * 壁と交わる線が乱れないように、面の端は 40° ほどの角度で壁の中へ沈め、明るさも壁に合わせる。level：膜と壁の、ふだんの頂点の明るさ（0〜1）。
 * opened(k)：形 k のときに切り開いてある面。根がそこを横切るとき（S 状結腸の開窓）は継ぎ足さない。継ぎ足した面が壁と交わる線（点の列）を返す
 */
export function skirt(q, walls, opened, eyes, level, rise = 0.5, wide = 0.9, rows = 5) {
  const { P, idx } = q, net = web(P, idx), { at, near } = net, n = at.length, root = rootOf(P[0], net, wallAt(walls(0), eyes, 0.8), 0.75), M = root.length, on = new Set(root); if (M < 20) return [];
  if (P.some((p, s) => { const cut = opened(s); if (!cut.length) return false; const hole = surfaceGrid(cut, 1); return root.filter((v) => hole.distance(...point(p, v), '', 1) < 0.6).length > 0.03 * M; })) return [];
  const taper = (i) => Math.min(1, 0.25 + Math.min(i, M - 1 - i) / 24), blur = (list, w) => list.map((_, i) => unit([0, 1, 2].map((k) => { let s = 0; for (let j = Math.max(0, i - w); j <= Math.min(M - 1, i + w); j++) s += list[j][k]; return s; })));
  const shade = [], added = P.map((p, s) => {
    const wall = wallAt(walls(s), eyes, 2.5), inner = root.map((v) => { const list = near[v].filter((u) => !on.has(u)); return list.length ? [0, 1, 2].map((k) => list.reduce((t, u) => t + p[3 * u + k], 0) / list.length) : point(p, v); }), foot = root.map((v) => wall(point(p, v))), N = blur(foot.map((w) => w.N), 6), down = blur(root.map((v, i) => { const o = point(p, v), d = o.map((x, k) => x - inner[i][k]); return Math.hypot(...d) > 1e-4 ? unit(d) : N[i].map((x) => -x); }), 8);
    const line = blur(root.map((_, i) => { const a = point(p, root[Math.max(0, i - 4)]), b = point(p, root[Math.min(M - 1, i + 4)]); return b.map((x, k) => x - a[k]); }), 4), lean = root.map((_, i) => { const side = unit(crossed(N[i], line[i])); return times(side, down[i]) * 1; }), even = lean.map((_, i) => { let t = 0, c = 0; for (let j = Math.max(0, i - 10); j <= Math.min(M - 1, i + 10); j++) { t += lean[j]; c++; } return t / c; });
    const way = root.map((_, i) => unit(crossed(N[i], line[i])).map((x) => (even[i] < 0 ? -x : x)));
    const grid = Array.from({ length: rows }, () => []);
    root.forEach((v, i) => {
      const width = wide * taper(i) * Math.min(1, 0.35 + Math.abs(even[i]) * 1.6), high = foot[i].high, room = Math.hypot(...inner[i].map((x, k) => x - p[3 * v + k])), lift = Math.min(Math.max(0, rise * taper(i) - high) / Math.max(0.35, -times(down[i], N[i])), 0.6 * room);
      const top = along(point(p, v), down[i], -lift); for (let k = 0; k < 3; k++) p[3 * v + k] = top[k];
      const aim = along(foot[i].foot, way[i], width), end = wall(aim) ?? { foot: aim, N: N[i] }, last = along(end.foot, end.N, -0.12), flat = unit(way[i].map((x, k) => x - times(way[i], end.N) * end.N[k])), span = Math.hypot(...last.map((x, k) => x - top[k])), c1 = along(top, down[i], 0.4 * span), c2 = along(along(last, flat, -0.38 * span), end.N, 0.32 * span);
      for (let j = 0; j < rows; j++) { const t = (j + 1) / rows, u = 1 - t; let o = [0, 1, 2].map((k) => u * u * u * top[k] + 3 * u * u * t * c1[k] + 3 * u * t * t * c2[k] + t * t * t * last[k]); if (j < rows - 2) { const w = wall(o), low = 0.2 * u; if (w && w.high < low) o = along(o, w.N, low - w.high); } grid[j].push(...o); }
      if (!s) shade[i] = end.light ?? 0;
    });
    return grid.flat();
  });
  for (let i = 0; i < n; i++) if (at[i] !== i && on.has(at[i])) for (const p of P) for (let k = 0; k < 3; k++) p[3 * i + k] = p[3 * at[i] + k];
  // 継ぎ足した面の表裏を、膜にそろえる
  let turn = 0; for (let i = 0; i < idx.length; i += 3) for (let k = 0; k < 3; k++) { const a = root.indexOf(at[idx[i + k]]), b = root.indexOf(at[idx[i + ((k + 1) % 3)]]); if (a >= 0 && b >= 0 && Math.abs(a - b) === 1) turn += b - a; }
  const id = (j, i) => (j < 0 ? root[i] : n + j * M + i), more = []; for (let j = 0; j < rows; j++) for (let i = 0; i + 1 < M; i++) { const [a, b, c, d] = [id(j - 1, i), id(j - 1, i + 1), id(j, i), id(j, i + 1)]; if (turn > 0) more.push(b, a, c, b, c, d); else more.push(a, b, c, b, d, c); }
  const grow = (a, w) => { const o = new a.constructor(a.length + w * rows * M); o.set(a); for (let j = 0; j < rows; j++) root.forEach((v, i) => { for (let k = 0; k < w; k++) o[a.length + w * (j * M + i) + k] = a[w * v + k]; }); return o; };
  q.P = P.map((p, s) => { const o = new Float32Array(p.length + added[s].length); o.set(p); o.set(added[s], p.length); return o; });
  q.C = q.C.map((c) => { const o = grow(c, 4); for (let j = 0; j < rows; j++) for (let i = 0; i < M; i++) { const v = 4 * (n + j * M + i), own = (o[v] + o[v + 1] + o[v + 2]) / 765, t = Math.min(1, (j + 1) / (rows - 1)), r = 1 + t * t * (3 - 2 * t) * ((shade[i] / level.wall) * (level.sheet / Math.max(own, 0.02)) - 1); for (let k = 0; k < 3; k++) o[v + k] = Math.max(0, Math.min(255, Math.round(o[v + k] * r))); } return o; });
  if (q.mix) q.mix = grow(q.mix, 4); q.idx = Uint32Array.from([...idx, ...more]); q.nrm = normalsOf(q.P[0], q.idx, web(q.P, q.idx).at);
  return root.map((_, i) => [0, 1, 2].map((k) => added[0][3 * ((rows - 2) * M + i) + k]));
}

/** 三角形の組分け group の境目が 1 個ずつ出入りして、ぎざぎざになるのをならす。3 辺のうち 2 辺以上が同じ別の組に接する三角形を、その組へ移す。joined(a, b)：移してよい組どうしか */
export function tidy(p, idx, group, joined) {
  const { at } = web([p], idx), n = at.length, sides = new Map(), T = group.length, by = Array.from({ length: T }, () => []);
  for (let t = 0; t < T; t++) for (let k = 0; k < 3; k++) { const a = at[idx[3 * t + k]], b = at[idx[3 * t + ((k + 1) % 3)]], h = Math.min(a, b) * n + Math.max(a, b); if (sides.has(h)) { by[t].push(sides.get(h)); by[sides.get(h)].push(t); } else sides.set(h, t); }
  for (let round = 0, moved = 1; moved && round < 8; round++) { moved = 0; for (let t = 0; t < T; t++) { const near = by[t].map((u) => group[u]), to = near.find((g, i) => g !== group[t] && near.indexOf(g) !== i); if (to !== undefined && joined(group[t], to)) { group[t] = to; moved++; } } }
}
