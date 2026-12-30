// 骨盤の面と一体になっている索（子宮円索・卵巣提索）を切り離す。2 つの平面の間で索の皮をはがし、断端の面と、開いた底の面を作る
import { STEP } from '../geometry/assemble.mjs';
import { UV_STEP } from '../../src/scene/codec.ts';
import { COLOR } from './stage.mjs';
import { add, at, blank, cross, dot, ease, len, merge, mix, paint, score, size, sub, unit, vertex } from './mesh.mjs';

/** 開いた底にのぞく疎性結合組織の色と、脂肪の質感を混ぜる割合（0〜255） */
const LOOSE = { c: paint(186, 132, 92), blend: 200 };
/** 切る点からこの距離（cm）より遠い所には触れない。断端の皮は、切り口から SEAR cm までを凝固した色にする */
const FAR = 1.8, SEAR = 0.24, SNAP = 0.12, NEAR = 0.03;
const mean = (q) => q.reduce((s, p) => add(s, p, 1 / q.length), [0, 0, 0]), key = (p) => p.map((v) => Math.round(v * 2e3)).join();

/** 構造 1 つを、形を選んで、編集できる形で取り出す。list は、もとの形の番号の列 */
export const open = ({ out }, list) => ({ idx: Array.from(out.index), P: list.map((k) => Array.from(out.position[k], (v) => v * STEP)), N: Array.from(out.normal), C: list.map((k) => Array.from(out.color[k])), part: out.part ? Array.from(out.part) : null, blend: out.blend ? Array.from(out.blend) : null, uv: out.uv ? Array.from(out.uv, (v) => v * UV_STEP) : null });

/** 形 k で、test に合う頂点の集まりを索とみなし、点 near に近い所の中心 o と向き d を求める */
export function axis(m, k, test, near, half = 0.4) {
  const own = Array.from({ length: size(m) }, (_, i) => i).filter(test).map((i) => at(m.P[k], i)), local = own.filter((p) => len(sub(p, near)) < 1.4), a = mean(local); let d = unit(sub(local.reduce((s, p) => (len(sub(p, a)) > len(sub(s, a)) ? p : s)), a)), o = near;
  for (let r = 0; r < 30; r++) d = unit(local.reduce((s, p) => add(s, sub(p, a), dot(sub(p, a), d)), [0, 0, 0]));
  for (let r = 0; r < 4; r++) o = mean(local.filter((p) => Math.abs(dot(sub(p, o), d)) < half)); return { o, d };
}

/** 索を切る。mine：頂点の番号を渡すと、索の一部かどうかを返す関数、k：位置を測る形、cut：切った姿にする形の番号の列（残りの形では、切る前の姿のまま）、o と d：切る点と索の向き、gap：断端の間隔、reach：中心線から索の皮までの距離の上限（cm）、deep：底のくぼみ、ring：索がまわりから浮いているとき true（底の面を作らず、断端を切り口の中心へ向けてふさぐ） */
export function sever(m, { mine, k, cut, o, d, gap = 0.55, reach = 0.6, deep = 0.12, ring = false }) {
  const g = gap / 2, polar = (p) => { const v = sub(p, o), s = dot(v, d); return { s, r: len(sub(v, d.map((x) => x * s))), far: len(v) > FAR }; }, field = (q, f) => Array.from({ length: size(q) }, (_, i) => { const c = polar(at(q.P[k], i)); return c.far ? 9 : f(c); });
  let q = score({ ...m, tag: null }, field(m, (c) => c.s), [-g - SEAR, -g, g, g + SEAR], SNAP); q = { ...score(q, field(q, (c) => c.r), [reach], SNAP), tag: null };
  const pol = Array.from({ length: size(q) }, (_, i) => polar(at(q.P[k], i))), id = Array.from(pol, (_, i) => key(at(q.P[k], i))), rest = [], skin = [], own = q.P.map((_, j) => cut.includes(j));
  for (let i = 0; i < q.idx.length; i += 3) { const T = q.idx.slice(i, i + 3), c = polar(mean(T.map((v) => at(q.P[k], v)))); (!c.far && Math.abs(c.s) < g && c.r < reach && T.filter(mine(q)).length > 1 ? skin : rest).push(...T); }

  // 皮の切り口（arch）と、形ごとの切り口の中心・索の向き
  const arch = [-1, 1].map((side) => { const edge = new Map(), on = (v) => Math.abs(pol[v].s - side * g) < NEAR; for (let i = 0; i < skin.length; i += 3) for (let e = 0; e < 3; e++) { const a = skin[i + e], b = skin[i + ((e + 1) % 3)]; if (on(a) && on(b)) edge.set([id[a], id[b]].sort().join(' '), [a, b]); } return [...edge.values()]; });
  const core = q.P.map((P) => arch.map((edge) => mean(edge.flat().map((v) => at(P, v))))), way = core.map(([a, b]) => unit(sub(b, a)));

  // 底の面：皮を、付け根の線（まわりの面につながる所）で留めたまま、張った膜のように平らにする。索の向きの位置は変えない。付け根のない、浮いた索では作らない
  const name = (a, b) => (id[a] < id[b] ? `${id[a]} ${id[b]}` : `${id[b]} ${id[a]}`), edges = (list) => { const n = new Map(); for (let i = 0; i < list.length; i += 3) for (let e = 0; e < 3; e++) { const a = list[i + e], b = list[i + ((e + 1) % 3)]; n.set(name(a, b), [a, b]); } return n; }, outside = edges(rest), root = [...edges(skin)].filter(([u, [a, b]]) => outside.has(u) && !(Math.abs(Math.abs(pol[a].s) - g) < NEAR && Math.abs(Math.abs(pol[b].s) - g) < NEAR && pol[a].s * pol[b].s > 0));
  const link = new Map(), fixed = new Set(root.flatMap(([, [a, b]]) => [id[a], id[b]])), free = ring || !fixed.size;
  for (let i = 0; i < skin.length; i += 3) for (let e = 0; e < 3; e++) { const a = id[skin[i + e]], b = id[skin[i + ((e + 1) % 3)]]; for (const [u, v] of [[a, b], [b, a]]) { if (!link.has(u)) link.set(u, new Set()); if (u !== v) link.get(u).add(v); } }
  const floor = free ? null : q.P.map((P, j) => {
    const now = new Map(skin.map((v) => [id[v], at(P, v)])), first = new Map(now), base = [...fixed].map((u) => now.get(u)), up = unit(sub(mean([...now.values()]), mean(base)));
    for (let r = 0; r < 400; r++) for (const [u, near] of link) if (!fixed.has(u)) { const a = mean([...near].map((v) => now.get(v))); now.set(u, add(a, way[j], dot(sub(first.get(u), a), way[j]))); }
    for (const [u, p] of now) if (!fixed.has(u)) now.set(u, add(p, up, -deep * ease(0, 0.3, Math.min(...base.map((b) => len(sub(b, p))))))); return now;
  });

  // 断端の近くの皮は、中心へ向かって細くすぼめ、凝固した色にする
  const main = { ...q, idx: rest, P: q.P.map((P) => P.slice()), C: q.C.map((C) => C.slice()) }, layers = [], shrink = (v, j, p) => { const c = pol[v], a = c.s < 0 ? 0 : 1, far = Math.abs(c.s) - g, w = 0.42 * Math.exp(-((far / 0.22) ** 2)) * (1 - ease(floor ? 0.55 * reach : 2 * reach, floor ? reach : 3 * reach, c.r)), x = sub(core[j][a], p); return add(p, add(x, way[j], -dot(x, way[j])), w); };
  for (const v of new Set(rest)) { const c = pol[v]; if (c.far || c.r > reach || Math.abs(c.s) < g - NEAR) continue; const far = Math.abs(c.s) - g, tone = mix(COLOR.char, COLOR.pale, ease(0, 0.09, far)), e = 0.8 * (1 - ease(0.6 * SEAR, SEAR, far)); q.P.forEach((P, j) => { if (!own[j]) return; mix(at(q.C[j], v), tone, e).forEach((x, a) => { main.C[j][3 * v + a] = x; }); shrink(v, j, at(P, v)).forEach((x, a) => { main.P[j][3 * v + a] = x; }); }); }
  const copy = (place, extra) => { const L = blank(q), to = new Map(); for (const v of skin) { if (!to.has(v)) to.set(v, vertex(L, { p: q.P.map((P, j) => place(v, j, at(P, v))), n: at(q.N, v), c: q.C.map((C) => at(C, v)), uv: q.uv ? [q.uv[2 * v], q.uv[2 * v + 1]] : undefined, part: q.part?.[v], blend: q.blend?.[v], ...extra })); L.idx.push(to.get(v)); } layers.push(L); };
  // 切る前の姿を持つ形があるとき、皮は、切ったあと底の面の下へ沈める。底の面は、切る前は皮の下に隠す
  if (own.includes(false)) copy((v, j, p) => (own[j] ? add(floor ? floor[j].get(id[v]) : core[j][0], at(q.N, v), -0.04) : p), {});
  if (floor) copy((v, j, p) => (own[j] ? floor[j].get(id[v]) : add(p, at(q.N, v), -0.06)), LOOSE);

  // 断端の面：皮の切り口から、底の面（索が離れて浮いている所では、切り口の中心）まで。切る前の姿では、索の中に縮めて隠す
  arch.forEach((edge, a) => {
    const L = blank(q), side = a ? 1 : -1, rows = new Map(), row = (v) => { if (!rows.has(v)) rows.set(v, [0, 0.4, 1].map((t) => { const p = q.P.map((P, j) => { const n = way[j].map((x) => -side * x), x = own[j] ? shrink(v, j, at(P, v)) : at(P, v), z = add(mix(x, floor ? floor[j].get(id[v]) : core[j][a], t), n, 0.1 * (floor ? Math.sin(Math.PI * t) : Math.sqrt(t))); return own[j] ? z : add(mix(z, core[j][a], 0.35), n, -0.05); }); return vertex(L, { p, n: unit(add(way[k].map((x) => -side * x), at(q.N, v), t ? 0.15 : 0.55)), c: mix(COLOR.char, mix(COLOR.pale, COLOR.wall, 0.35), ease(0, 0.4, t)), uv: [pol[v].r, t], part: q.part?.[v] }); })); return rows.get(v); };
    for (const [u, v] of edge) { const [A, B] = [row(u), row(v)]; for (let i = 0; i < 2; i++) L.idx.push(A[i], B[i], B[i + 1], A[i], B[i + 1], A[i + 1]); }
    const P = L.P[cut[0]], n = way[cut[0]].map((x) => -side * x); for (let i = 0; i < L.idx.length; i += 3) { const [x, y, z] = L.idx.slice(i, i + 3).map((v) => at(P, v)); if (dot(cross(sub(y, x), sub(z, x)), n) < 0) [L.idx[i + 1], L.idx[i + 2]] = [L.idx[i + 2], L.idx[i + 1]]; }
    layers.push(L);
  });
  const whole = merge(main, ...layers);
  return ring ? seal(whole, o, g + reach) : whole;
}

/** 浮いた索を切ったあと、索がまわりの面につながっていた所に残る開いた縁（点 o から reach cm 以内）を、疎性結合組織の面でふさぐ */
function seal(m, o, reach) {
  const id = Array.from({ length: size(m) }, (_, i) => at(m.P[0], i).map((v) => Math.round(v / STEP)).join()), own = new Map(id.map((u, i) => [u, i])), edges = new Map(), next = new Map(), L = blank(m), gap = (u, v) => len(sub(at(m.P[0], own.get(u)), at(m.P[0], own.get(v)))), near = (u) => len(sub(at(m.P[0], own.get(u)), o)) < reach;
  for (let i = 0; i < m.idx.length; i += 3) for (let e = 0; e < 3; e++) { const pair = [id[m.idx[i + e]], id[m.idx[i + ((e + 1) % 3)]]].sort(), name = pair.join(' '); if (pair[0] !== pair[1]) edges.set(name, { pair, n: (edges.get(name)?.n ?? 0) + 1 }); }
  for (const { pair: [a, b], n } of edges.values()) if (n === 1 && near(a) && near(b)) for (const [u, v] of [[a, b], [b, a]]) next.set(u, (next.get(u) ?? new Set()).add(v));
  // 途切れた縁の端どうしを、近い順に 0.35 cm までつないで輪にする
  const ends = [...next.keys()].filter((u) => next.get(u).size === 1), used = new Set();
  for (const [d, u, v] of ends.flatMap((u, i) => ends.slice(i + 1).map((v) => [gap(u, v), u, v])).sort((a, b) => a[0] - b[0])) if (d < 0.35 && !used.has(u) && !used.has(v)) { used.add(u).add(v); next.get(u).add(v); next.get(v).add(u); }
  const fill = (ring) => {
    const v = own.get(ring[0]), place = m.P.map((P) => ring.map((u) => at(P, own.get(u)))), hub = place.map(mean), up = place.map((r, j) => unit(r.reduce((s, p, i) => add(s, cross(sub(p, hub[j]), sub(r[(i + 1) % r.length], hub[j]))), [0, 0, 0])));
    const put = (p, c) => vertex(L, { p, n: up[0], c: m.C.map(() => c), part: m.part?.[v], blend: LOOSE.blend, uv: m.uv ? [m.uv[2 * v], m.uv[2 * v + 1]] : undefined }), rim = ring.map((_, i) => put(place.map((r) => r[i]), mix(LOOSE.c, COLOR.pale, 0.35))), c = put(hub.map((p, j) => add(p, up[j], -0.05)), LOOSE.c);
    rim.forEach((q, i) => L.idx.push(q, rim[(i + 1) % rim.length], c));
  };
  // 縁をたどり、通った点に戻るたびに、そこまでを 1 つの輪としてふさぐ
  for (const [start, by] of next) while (by.size) for (let path = [start], spot = start; next.get(spot).size;) {
    const [to] = next.get(spot), k = path.indexOf(to);
    next.get(spot).delete(to); next.get(to).delete(spot);
    if (k >= 0) { fill(path.slice(k)); path = path.slice(0, k); }
    path.push(to); spot = to;
  }
  return merge(m, L);
}

/** 腹膜を紡錘形に切り開いて、その下の索を切り離した所。o：索の上の点、d：索の向き、gap：口の幅、reach：口の長さの半分、deep：深さ（cm）。底には疎性結合組織を見せる */
export function gash(m, { o, d, gap = 0.7, reach = 1.1, deep = 0.42 }) {
  let near = 0; for (let i = 0; i < size(m); i++) if (len(sub(at(m.P[0], i), o)) < len(sub(at(m.P[0], near), o))) near = i;
  const c = at(m.P[0], near), up = unit(mean(Array.from({ length: size(m) }, (_, i) => i).filter((i) => len(sub(at(m.P[0], i), c)) < 0.3 && dot(at(m.N, i), at(m.N, near)) > 0).map((i) => at(m.N, i)))), w = unit(cross(d, up)), along = unit(cross(up, w));
  // 同じ位置に重なる頂点では、法線が違っても同じ値にそろえる（切り口の線がずれて、すき間ができるのを防ぐ）
  const depth = (q) => { const low = new Map(), id = Array.from({ length: size(q) }, (_, i) => key(at(q.P[0], i))), f = id.map((u, i) => { const v = sub(at(q.P[0], i), c), x = len(v) > 2.4 || dot(at(q.N, i), up) < -0.25 ? -9 : 1 - Math.hypot((2 * dot(v, along)) / gap, dot(v, w) / reach); low.set(u, Math.min(low.get(u) ?? 9, x)); return x; }); return f.map((_, i) => low.get(id[i])); }, q = { ...score({ ...m, tag: null }, depth(m), [-0.5, 0, 0.3, 0.65], SNAP), tag: null }, f = depth(q), rest = [], skin = [];
  for (let i = 0; i < q.idx.length; i += 3) { const T = q.idx.slice(i, i + 3); (T.reduce((s, v) => s + f[v], 0) > 0 && T.every((v) => f[v] > -0.06) ? skin : rest).push(...T); }
  const main = { ...q, idx: rest, C: [q.C[0].slice()] }, L = blank(q), id = Array.from({ length: size(q) }, (_, i) => key(at(q.P[0], i))), edge = new Set(rest.map((v) => id[v])), now = new Map(), link = new Map(), to = new Map();
  for (const v of new Set(rest)) if (f[v] > -0.5 && f[v] < 0.06) mix(at(q.C[0], v), mix(COLOR.char, COLOR.pale, ease(0, 0.15, -f[v])), 0.7 * (1 - ease(0.15, 0.5, -f[v]))).forEach((x, a) => { main.C[0][3 * v + a] = x; });
  for (const v of skin) now.set(id[v], add(at(q.P[0], v), mix(at(q.N, v), up, 0.5), edge.has(id[v]) ? 0 : -deep * ease(0, 0.45, f[v])));
  for (let i = 0; i < skin.length; i += 3) for (let e = 0; e < 3; e++) { const a = id[skin[i + e]], b = id[skin[i + ((e + 1) % 3)]]; for (const [u, x] of [[a, b], [b, a]]) { if (!link.has(u)) link.set(u, new Set()); if (u !== x) link.get(u).add(x); } }
  for (let r = 0; r < 12; r++) for (const [u, by] of link) if (!edge.has(u)) now.set(u, mix(now.get(u), mean([...by].map((x) => now.get(x))), 0.4));
  for (const v of skin) { if (!to.has(v)) to.set(v, vertex(L, { p: now.get(id[v]), n: at(q.N, v), c: mix(COLOR.char, LOOSE.c, ease(0, 0.2, f[v])), uv: q.uv ? [q.uv[2 * v], q.uv[2 * v + 1]] : undefined, part: q.part?.[v], blend: LOOSE.blend * ease(0, 0.2, f[v]) })); L.idx.push(to.get(v)); }
  // くぼみの法線は、面の向きから求める
  const sum = new Map(); for (let i = 0; i < L.idx.length; i += 3) { const [x, y, z] = L.idx.slice(i, i + 3).map((v) => at(L.P[0], v)), n = cross(sub(y, x), sub(z, x)); for (const u of [x, y, z]) sum.set(key(u), add(sum.get(key(u)) ?? [0, 0, 0], n)); }
  for (let v = 0; v < size(L); v++) { const n = unit(sum.get(key(at(L.P[0], v)))); L.N.splice(3 * v, 3, ...(dot(n, at(L.N, v)) < 0 ? n.map((x) => -x) : n)); }
  return merge(main, L);
}
