// 子宮と付属器を摘出したあとの骨盤：取り除いた所に張る傍組織の膜と、閉じた腟断端
import { COLOR } from './stage.mjs';
import { add, at, blank, cross, dot, ease, len, mix, orient, paint, score, size, sub, unit, vertex } from './mesh.mjs';

const mean = (q) => q.reduce((s, p) => add(s, p, 1 / q.length), [0, 0, 0]), key = (p) => p.map((v) => Math.round(v * 2e3)).join();
/** 剥離した傍組織の色。縁は凝固した色、奥は赤みと黄みの混じる疎性結合組織、断端のまわりは腟壁の色 */
const RIM = paint(150, 84, 66), RED = paint(186, 104, 82), FATTY = paint(214, 146, 98), WALL = paint(210, 138, 124);
/** なだらかな起伏（−1〜1）。scale は山の間隔（cm） */
const wave = ([x, y, z], scale) => { const k = (2 * Math.PI) / scale; return (Math.sin(k * (x + 0.31 * y)) * Math.cos(k * 0.83 * (z - 0.27 * x)) + Math.sin(k * 1.37 * (y + 0.4 * z) + 1.3) * Math.cos(k * 1.21 * (x - 0.5 * z) + 0.4)) / 2; };

/** 隣り合う頂点（同じ位置の頂点は 1 つとみなす） */
const around = (idx, id) => { const link = new Map(); for (let i = 0; i < idx.length; i += 3) for (let e = 0; e < 3; e++) { const a = id[idx[i + e]], b = id[idx[i + ((e + 1) % 3)]]; if (a === b) continue; for (const [u, v] of [[a, b], [b, a]]) { if (!link.has(u)) link.set(u, new Set()); link.get(u).add(v); } } return link; };
/** 三角形が片側にしかない辺 */
const border = (idx, id) => { const n = new Map(); for (let i = 0; i < idx.length; i += 3) for (let e = 0; e < 3; e++) { const a = id[idx[i + e]], b = id[idx[i + ((e + 1) % 3)]], k = a < b ? `${a} ${b}` : `${b} ${a}`; if (a !== b) n.set(k, [a, b, (n.get(k)?.[2] ?? 0) + 1]); } return [...n.values()].filter((e) => e[2] === 1); };

/** 面 m から、gone（頂点の番号 → 取り除くかどうか）に合う部分を取り除く。その皮を、まわりとの境で留めたまま張った膜に変え、into の向きへ deep cm まで沈める。取り除いた所に接して残る spare cm² 未満の小さな面も取り除く */
export function web(m, gone, { into, deep, spare = 6 }) {
  const names = (q) => Array.from({ length: size(q) }, (_, i) => key(at(q.P[0], i)));
  // 境をならしてから、その線で面を分ける
  const id0 = names(m), link0 = around(m.idx, id0); let f = new Map(); for (let i = 0; i < size(m); i++) f.set(id0[i], Math.min(f.get(id0[i]) ?? 1, gone(i) ? -1 : 1));
  for (let r = 0; r < 8; r++) f = new Map([...f].map(([u, v]) => { const by = [...(link0.get(u) ?? [])]; return [u, by.length ? 0.4 * v + (0.6 * by.reduce((s, x) => s + f.get(x), 0)) / by.length : v]; }));
  const q = score({ ...m, tag: null }, id0.map((u) => f.get(u)), [0], 0.12), id = names(q), side = q.tag, stay = [], skin = [], place = new Map(id.map((u, i) => [u, at(q.P[0], i)]));
  for (let i = 0; i < q.idx.length; i += 3) { const T = q.idx.slice(i, i + 3); (T.reduce((s, v) => s + side[v], 0) < 0 ? skin : stay).push(...T); }
  // 取り除く側に接していて、残る面から離れた小さな面は、取り除く側に入れる
  const root = new Map(stay.map((v) => [id[v], id[v]])), find = (u) => { while (root.get(u) !== u) { root.set(u, root.get(root.get(u))); u = root.get(u); } return u; }, area = new Map(), cut = new Set(skin.map((v) => id[v])); for (let i = 0; i < stay.length; i += 3) for (const v of [stay[i + 1], stay[i + 2]]) root.set(find(id[v]), find(id[stay[i]]));
  const near = new Set([...cut].filter((u) => root.has(u)).map(find)); for (let i = 0; i < stay.length; i += 3) { const [a, b, c] = [0, 1, 2].map((k) => at(q.P[0], stay[i + k])), u = find(id[stay[i]]); area.set(u, (area.get(u) ?? 0) + len(cross(sub(b, a), sub(c, a))) / 2); }
  const keep = []; for (let i = 0; i < stay.length; i += 3) { const u = find(id[stay[i]]); (near.has(u) && area.get(u) < spare ? skin : keep).push(stay[i], stay[i + 1], stay[i + 2]); }

  // 切り口の線をならす。面 m のもとの縁は動かさない
  const outer = new Set(border(q.idx, id).flatMap(([a, b]) => [a, b])), edge = border(skin, id), next = new Map(); for (const [a, b] of edge) for (const [u, v] of [[a, b], [b, a]]) next.set(u, [...(next.get(u) ?? []), v]);
  for (let r = 0; r < 5; r++) for (const [u, by] of [...next].filter(([v, x]) => !outer.has(v) && x.length === 2)) place.set(u, mix(place.get(u), mean(by.map((v) => place.get(v))), 0.5));

  // 皮の縁を留め、残りの点を隣の点の平均へ寄せて、張った膜にする
  const rim = new Set(next.keys()), link = around(skin, id), node = [...link.keys()], no = new Map(node.map((u, i) => [u, i])), pos = new Float64Array(3 * node.length), by = node.map((u) => [...link.get(u)].map((v) => no.get(v))), hold = [...rim].map((u) => place.get(u)), level = mean(hold); node.forEach((u, i) => pos.set(rim.has(u) ? place.get(u) : level, 3 * i));
  for (let r = 0; r < 700; r++) for (let i = 0; i < node.length; i++) if (!rim.has(node[i])) for (let k = 0; k < 3; k++) { let s = 0; for (const j of by[i]) s += pos[3 * j + k]; pos[3 * i + k] += 1.85 * (s / by[i].length - pos[3 * i + k]); }
  // 粗い所を細かく分けてから、奥へ沈め、起伏を付ける
  const film = refine({ P: node.map((_, i) => at(pos, i)), idx: skin.map((v) => no.get(id[v])).filter((_, k, all) => new Set(all.slice(k - (k % 3), k - (k % 3) + 3)).size === 3), lock: node.map((u) => rim.has(u)) }, 0.24), w = unit(cross(into, [0, 1, 0])), up = cross(w, into), L = blank(q);
  const far = film.P.map((p, i) => (film.lock[i] ? 0 : Math.min(...hold.map((h) => Math.hypot(p[0] - h[0], p[1] - h[1], p[2] - h[2])))));
  film.P.forEach((p, i) => { const z = add(p, into, deep * ease(0, 1.6, far[i]) + 0.07 * ease(0, 0.6, far[i]) * (wave(p, 1.5) + 0.5 * wave(p, 0.7))), t = 0.5 + 0.5 * wave(p, 2.3); vertex(L, { p: z, n: into.map((x) => -x), c: mix(RIM, mix(RED, FATTY, t), ease(0, 0.35, far[i])), uv: [dot(z, w), dot(z, up)], part: 0, blend: (70 + 150 * t) * ease(0, 0.35, far[i]) }); }); L.idx = film.idx;
  const main = { ...q, idx: keep, tag: null, P: [q.P[0].slice()], C: [q.C[0].slice()] }; for (const v of new Set(keep)) { if (side[v] < 0.5 && cut.has(id[v]) === false || rim.has(id[v])) mix(at(q.C[0], v), RIM, 0.75 * (1 - ease(0.05, 0.5, side[v]))).forEach((x, a) => { main.C[0][3 * v + a] = x; }); place.get(id[v]).forEach((x, a) => { main.P[0][3 * v + a] = x; }); }
  return { rest: main, film: shade(L) };
}

/** limit cm より長い辺を、その中点で分ける。縁の辺は分けない */
function refine({ P, idx, lock }, limit) {
  P = P.slice(); lock = lock.slice(); for (let r = 0; r < 6; r++) {
    const fixed = new Set(border(idx, P.map((_, i) => i)).map(([a, b]) => (a < b ? `${a} ${b}` : `${b} ${a}`))), half = new Map(), mid = (a, b) => { const k = a < b ? `${a} ${b}` : `${b} ${a}`; if (fixed.has(k) || len(sub(P[a], P[b])) <= limit) return -1; if (!half.has(k)) { half.set(k, P.length); P.push(mix(P[a], P[b], 0.5)); lock.push(false); } return half.get(k); }, out = [];
    for (let i = 0; i < idx.length; i += 3) { const T = [idx[i], idx[i + 1], idx[i + 2]], M = [0, 1, 2].map((e) => mid(T[e], T[(e + 1) % 3])), n = M.filter((v) => v >= 0).length; if (!n) { out.push(...T); continue; } if (n === 3) { out.push(T[0], M[0], M[2], M[0], T[1], M[1], M[2], M[1], T[2], ...M); continue; }
      const e = n === 1 ? M.findIndex((v) => v >= 0) : (M.findIndex((v) => v < 0) + 1) % 3, [a, b, c] = [T[e], T[(e + 1) % 3], T[(e + 2) % 3]], x = M[e], y = M[(e + 1) % 3]; if (n === 1) out.push(a, x, c, x, b, c); else out.push(x, b, y, a, x, y, a, y, c); }
    idx = out; if (!half.size) break;
  }
  return { P, idx, lock };
}

/** 閉じた腟断端のまわりの膜を、腟壁の色にそろえる */
export function flush(film, way) { for (let i = 0; i < size(film); i++) { const d = Math.min(...way.map(({ p }) => len(sub(p, at(film.P[0], i))))), t = ease(0.75, 1.9, d); mix(WALL, at(film.C[0], i), t).forEach((x, a) => { film.C[0][3 * i + a] = x; }); film.blend[i] *= t; } return film; }

/** 法線を、面の向きから求める */
export function shade(m) { const n = Array.from({ length: size(m) }, () => [0, 0, 0]); for (let i = 0; i < m.idx.length; i += 3) { const T = m.idx.slice(i, i + 3), [x, y, z] = T.map((v) => at(m.P[0], v)), f = cross(sub(y, x), sub(z, x)); for (const v of T) n[v] = add(n[v], f); } m.N = n.flatMap((v) => unit(v)); return m; }

/** 閉じた腟断端の断面：合わせ目（0）の両側に、前後の腟壁の縁が盛り上がる。x：合わせ目からの距離（cm）、値：高さ（cm） */
const LIP = 0.27, FOOT = 0.85, HIGH = 0.4;
const profile = (x) => { const a = Math.abs(x); return a < LIP ? HIGH * (0.62 + 0.38 * Math.sin((Math.PI / 2) * (a / LIP))) : HIGH * (0.5 + 0.5 * Math.cos((Math.PI * (a - LIP)) / (FOOT - LIP))) - 0.05 * ease(LIP, FOOT, a); };
/** 閉じた腟断端。way は stage.mjs の trail の返す値 */
export function lips(way) {
  const m = { ...blank(), blend: [] }, n = 24, rows = way.map(({ p, n: up, d }, i) => { const w = unit(cross(up, d)), e = Math.sqrt(Math.max(0.02, 1 - ((2 * i) / (way.length - 1) - 1) ** 6)); return Array.from({ length: n + 1 }, (_, k) => { const x = FOOT * ((2 * k) / n - 1), a = Math.abs(x); return vertex(m, { p: add(add(p, w, x * (0.45 + 0.55 * e)), up, profile(x) * e - 0.06 * (1 - e)), n: up, c: mix(mix(COLOR.char, paint(228, 164, 152), ease(0, 0.12, a)), WALL, ease(LIP, FOOT - 0.15, a)), blend: 0, uv: [i * 0.08, x] }); }); });
  rows.slice(1).forEach((b, i) => { const a = rows[i]; for (let k = 0; k < n; k++) m.idx.push(a[k], b[k], b[k + 1], a[k], b[k + 1], a[k + 1]); }); return shade(orient(m));
}
export { profile };

/**
 * 面に空いた小さな穴をふさぐ当て布。eye から to を中心に、step cm おきの格子で面 see（stage.mjs の cast）を見て、まわりの平面より 0.08 cm 以上奥に見える所を、まわりの奥行きでなめらかに埋める。
 * 法線、色、テクスチャの位置は、まわりの頂点 skin（{ p, n, c, blend, uv }。展開図で 1 続きの範囲）から、近い頂点ほど重い 1 次式の当てはめで求め、模様が途切れないようにする
 */
export function plug(see, skin, { eye, to, half = 0.75, step = 0.06, part }) {
  const d = unit(sub(to, eye)), w = unit(cross(d, [0, 1, 0])), up = cross(w, d), n = 2 * Math.round(half / step) + 1, spot = (k) => add(add(eye, w, ((k % n) - (n - 1) / 2) * step), up, (Math.floor(k / n) - (n - 1) / 2) * step), t = Array.from({ length: n * n }, (_, k) => { const e = spot(k), h = see(e, add(e, d)); return h ? dot(sub(h.p, e), d) : Infinity; });
  const near = t.map((_, k) => [k % n ? k - 1 : -1, k % n < n - 1 ? k + 1 : -1, k - n, k + n < n * n ? k + n : -1].filter((x) => x >= 0)), middle = [...t].sort((a, b) => a - b)[Math.floor(t.length / 2)]; let hole = new Set(t.flatMap((x, k) => (Math.abs(x - middle) > 0.6 ? [k] : [])));
  // まわりの面を平面で近似し、そこから奥へ離れた所を穴とする
  for (let r = 0; r < 6; r++) { let [a, b, c] = [0, 0, middle]; for (let q = 0; q < 400; q++) { let [ga, gb, gc, m] = [0, 0, 0, 0]; t.forEach((x, k) => { if (hole.has(k)) return; const u = ((k % n) - (n - 1) / 2) / n, v = (Math.floor(k / n) - (n - 1) / 2) / n, e = x - (a * u + b * v + c); ga += e * u; gb += e * v; gc += e; m++; }); a += (6 * ga) / m; b += (6 * gb) / m; c += (0.8 * gc) / m; } hole = new Set(t.flatMap((x, k) => { const u = ((k % n) - (n - 1) / 2) / n, v = (Math.floor(k / n) - (n - 1) / 2) / n; return x - (a * u + b * v + c) > 0.08 ? [k] : []; })); }
  // 格子の中心に最も近い穴だけを残す（面の外側を、穴と取り違えない）
  const mid = (n * n - 1) / 2, away = (k) => Math.hypot((k % n) - (mid % n), Math.floor(k / n) - Math.floor(mid / n)), own = new Set([[...hole].reduce((a, b) => (away(b) < away(a) ? b : a))]); for (const k of own) for (const x of near[k]) if (hole.has(x)) own.add(x); hole = own;
  for (const k of hole) t[k] = middle; for (let r = 0; r < 400; r++) for (const k of hole) t[k] = near[k].reduce((s, x) => s + t[x], 0) / near[k].length;
  const cover = new Set(hole); for (let r = 0; r < 2; r++) for (const k of [...cover]) for (const x of near[k]) cover.add(x);
  const rows = skin.map((s) => [...s.n, ...s.c, s.blend, ...s.uv]), guess = (p) => fit(skin.map((s) => { const v = sub(s.p, p); return [1, dot(v, w), dot(v, up), 1 / (dot(v, v) + 1e-3) ** 2]; }), rows);
  const m = { ...blank(), blend: [], part: [] }, no = new Map(), place = (k) => { if (!no.has(k)) { const p = add(spot(k), d, t[k] + (hole.has(k) ? 0 : 0.012)), q = guess(p); no.set(k, vertex(m, { p, n: unit(q.slice(0, 3)), c: q.slice(3, 6), blend: q[6], part, uv: q.slice(7) })); } return no.get(k); };
  for (let k = 0; k < n * (n - 1); k++) if (k % n < n - 1 && [k, k + 1, k + n, k + n + 1].every((x) => cover.has(x))) { const [a, b, c, e] = [k, k + 1, k + n + 1, k + n].map(place); m.idx.push(a, b, c, a, c, e); } return orient(m);
}
/** 重みつき最小二乗で 1 次式を当てはめ、原点での値を返す。at：[1, x, y, 重み] の列、rows：値の列 */
function fit(at, rows) {
  const A = [0, 1, 2].map((i) => [0, 1, 2].map((j) => at.reduce((s, r) => s + r[3] * r[i] * r[j], 0))), inv = [0, 1, 2].map((i) => { const [a, b] = [(i + 1) % 3, (i + 2) % 3]; return A[a][1] * A[b][2] - A[a][2] * A[b][1]; }), det = [0, 1, 2].reduce((s, i) => s + A[i][0] * inv[i], 0), W = at.map((r) => (r[3] * (inv[0] * r[0] + inv[1] * r[1] + inv[2] * r[2])) / det);
  return rows[0].map((_, k) => rows.reduce((s, r, i) => s + W[i] * r[k], 0));
}
