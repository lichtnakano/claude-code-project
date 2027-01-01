// 腹膜越しに見える管：腹膜の裏を走る血管や精管を、腹膜にのせた細い帯（断面の丸い、わずかな隆起）で表す。
// 帯の頂点は、のっている三角形の上の位置と、面からの高さで持つので、腹膜がどの形になっても一緒に動く。
// 剥離では、管は壁の側に残り、腹膜には付いてこない。腹膜が壁から離れた所の帯は、腹膜と裏打ちの間へ沈めて見えなくする
import { plant } from '../geometry/tree.mjs';
import { add, at, blank, cross, dot, ease, len, merge, mix, size, smooth, sub, unit, vertex } from './mesh.mjs';
import { even, facing, split } from './orifice.mjs';

const surface = (m, shape = 0) => ({ pos: m.P[shape], idx: m.idx, nrm: m.N }), spot = ({ tri, t, v, w }) => [0, 1, 2].map((k) => tri[9 * t + k] + v * tri[9 * t + 3 + k] + w * tri[9 * t + 6 + k]);
/** 面のいちばん近い点 q、そこの法線 n、面からの深さ d（裏側が正） */
const near = (mesh, p) => { mesh.tree.near(...p); const q = spot(mesh.tree), n = mesh.slope(); return { q, n, d: mesh.tree.d * (dot(sub(p, q), n) > 0 ? -1 : 1) }; };
/** 点から折れ線までの距離と、折れ線の上の位置（点の番号の小数）。grid は、折れ線の点を 0.6 cm の升に分けた表 */
function nearest(path, p, grid) {
  let best = 9, where = 0; const c = p.map((v) => Math.floor(v / 0.6)); for (let x = -1; x < 2; x++) for (let y = -1; y < 2; y++) for (let z = -1; z < 2; z++) for (const i of grid.get(`${c[0] + x},${c[1] + y},${c[2] + z}`) ?? []) for (const j of [i - 1, i]) { if (j < 0 || j >= path.length - 1) continue; const a = path[j], e = sub(path[j + 1], a), t = Math.max(0, Math.min(1, dot(sub(p, a), e) / (dot(e, e) || 1))), d = len(sub(p, add(a, e, t))); if (d < best) { best = d; where = j + t; } }
  return { d: best, i: where };
}
const table = (path) => { const g = new Map(); path.forEach((p, i) => { const k = p.map((v) => Math.floor(v / 0.6)).join(); if (!g.has(k)) g.set(k, []); g.get(k).push(i); }); return g; }, value = (q, i) => { const k = Math.min(q.length - 2, Math.floor(i)); return q[k] + (i - k) * (q[k + 1] - q[k]); };

/**
 * 管の中心線を、腹膜の面の上へ移す。m：腹膜（形 0 が見えている形）、list：管の列 { line：中心の列、r：半径、deep：これより深い所は見せない（cm）、… }、
 * bed：管がのっている壁の面。この面に垂直に移す（いちばん近い点へ移すと、ひだの付け根へ寄ってしまう）。
 * 加える値：path（面の上の線）、far（管の表面の深さ）、seen（見え方。0〜1）
 */
export function trails(m, list, bed) {
  const skin = plant([surface(m)]), base = plant(bed), over = (p) => { base.tree.near(...p); const n = base.slope(); if (skin.tree.ray(...add(p, n, -0.3), ...n, 0, 1.6)) { const d = skin.tree.d - 0.3; if (dot(skin.slope(), n) > 0.3) return { q: add(p, n, d), d }; } return near(skin, p); };
  return list.map((o) => {
    const all = o.line.slice(1).reduce((s, p, i) => s + len(sub(p, o.line[i])), 0), hits = even(o.line, Math.max(4, Math.round(all / 0.1))).out.map(over), path = smooth(hits.map((h) => h.q), 6).map((p) => near(skin, p).q), n = path.length - 1, deep = o.deep ?? 0.9; let far = hits.map((h) => h.d - o.r); for (let k = 0; k < 4; k++) far = far.map((v, i) => (v * 2 + far[Math.max(0, i - 1)] + far[Math.min(n, i + 1)]) / 4);
    return { ...o, path, far, seen: far.map((v, i) => ease(deep, deep - 0.35, v) * ease(0, 6, i) * ease(0, 6, n - i)) };
  });
}

/** 管が腹膜の手前へ出る所で、腹膜を持ち上げておおう。guard：管の面（shapes の返す値）、range：調べる範囲（点を渡すと真偽を返す関数） */
export function cover(m, ways, guard, range = () => true) {
  const list = ways.map((w) => ({ ...w, grid: table(w.path), wide: w.r + 0.2 })), q = split(m, (a, b) => len(sub(a, b)) > 0.15 && list.some((w) => { const c = nearest(w.path, a, w.grid), d = nearest(w.path, b, w.grid); return Math.min(c.d, d.d) < w.wide && value(w.far, c.i) < 0.15; })), n = size(q), tubes = plant(guard), up = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const p = at(q.P[0], i); if (!range(p)) continue; const nrm = at(q.N, i); let raise = 0; for (const w of list) { const { d, i: k } = nearest(w.path, p, w.grid), t = d / w.wide; if (t < 1) raise = Math.max(raise, Math.min(0.35, 0.07 - value(w.far, k)) * (1 - t * t) ** 2); }
    for (let k = 0; k < 3; k++) { const g = near(tubes, add(p, nrm, raise)); if (Math.abs(g.d) > 0.5 || g.d <= -0.05) break; raise = Math.min(0.5, raise + (g.d + 0.055) / Math.max(0.4, Math.abs(dot(g.n, nrm)))); } up[i] = raise;
  }
  for (let i = 0; i < n; i++) if (up[i] > 0) { const e = at(q.N, i); for (const P of q.P) for (let c = 0; c < 3; c++) P[3 * i + c] += up[i] * e[c]; }
  const N = facing(q); for (let i = 0; i < n; i++) if (up[i] > 0) for (let c = 0; c < 3; c++) q.N[3 * i + c] = N[3 * i + c]; return q;
}

/** 腹膜の、線 line から r cm までの所に、裏にある靱帯などの色を、share の濃さで重ねる（形 shape の色だけを変える） */
export function stain(m, line, { r, color, share, shape = 0 }) {
  const { path } = trails(m, [{ line, r: 0 }], [surface(m)])[0], grid = table(path); for (let i = 0; i < size(m); i++) { const { d, i: k } = nearest(path, at(m.P[0], i), grid), a = share * ease(1.3 * r, 0.4 * r, d) * ease(0, 8, k) * ease(0, 8, path.length - 1 - k); if (a > 0.01) for (let c = 0; c < 3; c++) m.C[shape][3 * i + c] += a * (color[c] - m.C[shape][3 * i + c]); } return m;
}

/** 帯をのせる面。shapes：段階ごとの頂点の位置（形 0 は、帯をのせるときの形）、sunk(k, i)：段階 k で、頂点 i のまわりが壁から離れている割合、split(k)：段階 k で、切開縁が開いているか */
export const holder = (mesh, shapes = [mesh.P[0]], { sunk = () => 0, open = () => false } = {}) => ({ mesh, shapes, sunk, open, up: shapes.map((P) => facing({ idx: mesh.idx, P: [P] })), ...plant([surface(mesh)]), dim: (i) => { const s = (C) => C[3 * i] + C[3 * i + 1] + C[3 * i + 2]; return mesh.C.length > 1 ? Math.min(1, s(mesh.C[0]) / s(mesh.C[1])) : 1; } });

const ACROSS = [[-1, -0.35], [-0.72, 0.5], [-0.38, 0.88], [0, 1], [0.38, 0.88], [0.72, 0.5], [1, -0.35]];
/** 管 1 本の帯（trails の返す値 way）を作る。切開線をまたぐ帯は、のっている面ごとに分ける。high：帯の高さ、wide：帯の幅の半分（cm）。返す値は、面ごとの帯の並び */
export function bands(way, holders, { high = 0.1, wide = way.r, step = 0.15 } = {}) {
  const n = Math.round((way.path.length - 1) * 3), fine = even(way.path, n).out, of = fine.map((p) => holders.reduce((b, h, k) => { h.tree.near(...p); return h.tree.d < b.d - 1e-4 ? { k, d: h.tree.d } : b; }, { k: 0, d: Infinity }).k), gap = len(sub(fine[1], fine[0])), out = holders.map(() => []);
  for (let a = 0; a < n; ) {
    let b = a; while (b < n && of[b + 1] === of[a]) b++; const h = holders[of[a]], rows = Math.max(2, Math.round(((b - a) * gap) / step)), long = (b - a) * gap; if (long < 0.3) { a = b + 1; continue; }
    const m = { ...blank(), P: h.shapes.map(() => []), C: h.shapes.map(() => []), blend: [] }, list = []; for (let j = 0; j <= rows; j++) {
      const s = a + ((b - a) * j) / rows, i = Math.min(n - 1, Math.floor(s)), p = mix(fine[i], fine[i + 1], s - i), t = unit(sub(fine[Math.min(n, i + 3)], fine[Math.max(0, i - 2)])), e = value(way.seen, s / 3), { n: nrm } = near(h, p), side = unit(cross(nrm, t)), joint = Math.min(a > 0 ? (s - a) * gap : 9, b < n ? (b - s) * gap : 9);
      const pins = ACROSS.map(([x]) => { h.tree.near(...add(p, side, x * wide * (0.3 + 0.7 * e))); const { v, w } = h.tree, q = h.own[2 * h.tree.t + 1], I = [0, 1, 2].map((k) => h.mesh.idx[q + k]); return { I, w: [1 - v - w, v, w] }; }), take = (list, { I, w }, d = 3) => Array.from({ length: d }, (_, c) => w[0] * list[d * I[0] + c] + w[1] * list[d * I[1] + c] + w[2] * list[d * I[2] + c]);
      const forms = h.shapes.map((P, k) => { const mid = take(P, pins[3]), up = unit(take(h.up[k], pins[3])), free = pins[3].I.reduce((v, i, c) => v + pins[3].w[c] * h.sunk(k, i), 0), away = ease(0.35, 0.7, free), rise = e * ease(0.35, 0.02, free) * (h.open(k) ? ease(0.02, 0.35, joint) : 1); return pins.map((pin, x) => add(mix(add(take(P, pin), unit(take(h.up[k], pin)), ACROSS[x][1] * high * rise - 0.03 * (1 - rise)), add(mid, up, -0.07), away), up, 0)); });
      const dim = pins[3].I.reduce((v, i, c) => v + pins[3].w[c] * h.dim(i), 0); list.push(pins.map((_, x) => vertex(m, { p: forms.length > 1 ? forms.map((f) => f[x]) : forms[0][x], n: nrm, c: way.color.map((v) => v * dim), uv: [s * gap, ACROSS[x][0] * wide], blend: 0 })));
    }
    list.slice(1).forEach((q, i) => { const o = list[i]; for (let k = 0; k < ACROSS.length - 1; k++) m.idx.push(o[k], q[k], q[k + 1], o[k], q[k + 1], o[k + 1]); });
    const f = facing(m), flip = f.reduce((s, v, i) => s + v * m.N[i], 0) < 0; if (flip) for (let i = 0; i < m.idx.length; i += 3) [m.idx[i + 1], m.idx[i + 2]] = [m.idx[i + 2], m.idx[i + 1]]; m.N = flip ? f.map((v) => -v) : f; out[of[a]].push(m); a = b + 1;
  }
  return out.map((q) => (q.length ? merge(...q) : null));
}

/** 部分 parts の色合いを、ほかの部分 like の中央値に合わせる。明るさの濃淡は、その 0.6〜1.05 倍の範囲で残す */
export function level(m, parts, like) {
  const n = size(m), all = Array.from({ length: n }, (_, i) => i), sum = (c) => c[0] + c[1] + c[2], some = all.filter((i) => like.includes(m.part[i])), to = [0, 1, 2].map((c) => { const v = some.map((i) => m.C[0][3 * i + c]).sort((a, b) => a - b); return v[v.length >> 1]; });
  for (const i of all) if (parts.includes(m.part[i])) for (const C of m.C) { const k = Math.max(0.6, Math.min(1.05, sum(at(C, i)) / sum(to))); for (let c = 0; c < 3; c++) C[3 * i + c] = to[c] * k; } return m;
}
