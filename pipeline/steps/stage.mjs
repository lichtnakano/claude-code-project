// 中間データに手順ごとの状態と構造を加える枠組みと、術式に共通の作図（管の切離、クリップ、結紮、線）
import { surfaceGrid } from '../geometry/near.mjs';
import { add, at, blank, cap, clip, cross, dot, ease, len, loosen, merge, mix, orient, paint, pose, score, size, smooth, spin, sub, tighten, tube, unit, vertex } from './mesh.mjs';

/** 作図の色（画面の値） */
export const COLOR = { steel: paint(196, 202, 208), thread: paint(110, 92, 168), polymer: paint(226, 230, 226), line: paint(118, 236, 220), wall: paint(196, 96, 84), lumen: paint(92, 20, 22), mucosa: paint(186, 74, 66), pale: paint(226, 176, 158), char: paint(120, 74, 52) };

export class Stage {
  constructor(base) { this.base = base; }
  /** 状態 from と同じ形で始まる状態 id を加える */
  state(id, from) { const { states, meshes, landmarks } = this.base, k = states.indexOf(from); states.push(id); landmarks[id] = landmarks[from]; for (const m of meshes) m.of.push(m.of[k]); return this; }
  /** 状態 states に、名札で指す目印を置く */
  point(id, p, ...states) { for (const s of states) this.base.landmarks[s] = { ...this.base.landmarks[s], [id]: p.map((v) => Math.round(v * 100) / 100) }; return this; }
  entries(id, state) { const k = this.base.states.indexOf(state); return this.base.meshes.filter((m) => m.id === id && m.of[k] >= 0); }
  /** 状態 state での形を、編集できる形で取り出す。同じ識別子の構造が複数あればつなげる */
  take(id, state) { const k = this.base.states.indexOf(state), list = this.entries(id, state); if (!list.length) throw new Error(`${state} に ${id} がない`); return merge(...list.map((m) => loosen(m, m.of[k]))); }
  /** 骨盤の面の、頂点 i が属する部分の名前 */
  partOf(m, i) { return this.base.parts[m.part[i] - 1] ?? ''; }
  /** 骨盤の面 id の部分 from のうち、部分 beside に接するひと続きの所を、部分 to に分ける */
  rename(id, from, to, beside) {
    const { parts, meshes } = this.base, no = (q) => parts.indexOf(q) + 1; if (!no(to)) parts.push(to);
    for (const { id: mine, out } of meshes) if (mine === id && out.part?.includes(no(from))) {
      const P = out.position[0], names = new Map(), same = Array.from({ length: P.length / 3 }, (_, v) => { const k = `${P[3 * v]},${P[3 * v + 1]},${P[3 * v + 2]}`; if (!names.has(k)) names.set(k, v); return names.get(k); }), near = new Set(beside.map(no)), hit = new Set(); let more = true;
      while (more) { more = false; for (let i = 0; i < out.index.length; i += 3) { const T = [0, 1, 2].map((k) => out.index[i + k]); if (T.some((v) => near.has(out.part[v]) || hit.has(same[v]))) for (const v of T) if (out.part[v] === no(from) && !hit.has(same[v])) { hit.add(same[v]); more = true; } } }
      out.part = out.part.map((q, v) => (q === no(from) && hit.has(same[v]) ? no(to) : q));
    }
    return this;
  }
  /** 状態 states で、構造 id を消す */
  drop(id, ...states) { for (const s of states) { const k = this.base.states.indexOf(s); for (const m of this.base.meshes) if (m.id === id) m.of[k] = -1; } return this; }
  /** 構造を加える。of は { 状態: 形の番号 } */
  put(id, mesh, of, extra = {}) { this.base.meshes.push({ id, of: this.base.states.map((s) => of[s] ?? -1), ...(mesh.uv ? {} : { plain: 1 }), ...(mesh.blend ? { blend: 1 } : {}), ...extra, out: tighten(mesh) }); return this; }
  /** 状態 state で見えている構造（ids を指定すれば、その構造だけ）の、位置・三角形・法線。parts を指定すれば、骨盤の面は、その名前の部分だけにする */
  shapes(state, ids = null, parts = null) {
    const k = this.base.states.indexOf(state); return this.base.meshes.filter((m) => m.of[k] >= 0 && !m.deep && (ids ? ids.includes(m.id) : true)).map((m) => { const q = loosen(m, m.of[k]), own = (i) => parts.includes(this.partOf(q, q.idx[i])); return { id: m.id, pos: q.P[0], idx: parts && q.part ? q.idx.filter((_, i) => own(3 * Math.floor(i / 3))) : q.idx, nrm: q.N }; });
  }
  /**
   * 構造 id の面にのせた帯。rows は、状態 state での断面の列 { o：管の中心、a：帯の中央へ向かう向き、w：横の向き、half：幅の半分、c：色 }。
   * 帯の頂点は、外側から見た面の三角形に結び付けるので、面が変形しても離れない
   */
  belt(id, state, rows, high = 0.03) {
    const [m] = this.entries(id, state), shapes = m.out.position.map((_, k) => loosen(m, k)), now = shapes[m.of[this.base.states.indexOf(state)]], cast = this.cast([{ pos: now.P[0], idx: now.idx, nrm: now.N }]), grid = surfaceGrid([{ id, pos: now.P[0], idx: now.idx }], 1), side = [-1, -0.75, -0.4, 0, 0.4, 0.75, 1]; let hits = rows.map(({ o, a, w, half }) => side.map((x) => { const q = add(o, w, x * half); const wall = cast(q, add(q, a, 3))?.p; return wall ? add(wall, a, high) : add(q, a, 1); }));
    // 管の反対側などへ 1 cm より離れて飛ぶ所で分け、いちばん長く続く部分だけを使う
    const cuts = [0, ...hits.flatMap((q, i) => (i && len(sub(q[3], hits[i - 1][3])) > 1 ? [i] : [])), hits.length], [from, to] = cuts.slice(1).map((c, i) => [cuts[i], c]).reduce((a, b) => (b[1] - b[0] > a[1] - a[0] ? b : a)); hits = hits.slice(from, to); rows = rows.slice(from, to);
    // 腸管のひだを横切る所で帯が乱れないように、縦の向きにならしてから、面へ戻す
    for (let r = 0; r < 4; r++) hits = hits.map((q, i) => (i && i < hits.length - 1 ? q.map((p, k) => mix(p, mix(hits[i - 1][k], hits[i + 1][k], 0.5), 0.5)) : q));
    const b = { ...blank(), P: shapes.map(() => []), C: shapes.map(() => []) }; let far = 0;
    const lines = hits.map((q, i) => { if (i) far += len(sub(q[3], hits[i - 1][3])); return q.map((p, k) => { const { a, c, half } = rows[i], skin = cast(add(p, a, 0.7), add(p, a, -0.2))?.p ?? p, x = side[k], lift = len(sub(skin, p)) < 0.35 ? dot(sub(p, skin), a) : 0; grid.distance(...skin, '', 1); const { t, v, w: u } = grid.found, [i0, i1, i2] = [now.idx[t], now.idx[t + 1], now.idx[t + 2]], pick = (z) => add(add(at(z, i0), sub(at(z, i1), at(z, i0)), v), sub(at(z, i2), at(z, i0)), u); return vertex(b, { p: shapes.map((z) => add(pick(z.P[0]), unit(pick(z.N)), Math.max(0, lift) + (Math.abs(x) === 1 ? 0 : high))), n: unit(pick(shapes[0].N)), c, uv: [far, x * half] }); }); });
    lines.slice(1).forEach((q, i) => { for (let k = 0; k < side.length - 1; k++) b.idx.push(lines[i][k], q[k], q[k + 1], lines[i][k], q[k + 1], lines[i][k + 1]); }); return orient(b);
  }
  /** 点 eye から点 to への視線が最初に当たる点 p と、そこの法線 n（手前向き）を返す関数。list は shapes の返す値 */
  cast(list) {
    const T = Float64Array.from(list.flatMap(({ pos, idx }) => { const o = []; for (let i = 0; i < idx.length; i += 3) { const [a, b, c] = [idx[i], idx[i + 1], idx[i + 2]].map((v) => at(pos, v)); o.push(...a, ...sub(b, a), ...sub(c, a)); } return o; })), own = list.flatMap((m, k) => Array.from({ length: m.idx.length / 3 }, (_, i) => [k, 3 * i]));
    return (eye, to) => {
      const [dx, dy, dz] = unit(sub(to, eye)), [ex, ey, ez] = eye; let far = Infinity, hit = -1, S = 0, R = 0;
      for (let i = 0, t = 0; i < T.length; i += 9, t++) {
        const ux = T[i + 3], uy = T[i + 4], uz = T[i + 5], vx = T[i + 6], vy = T[i + 7], vz = T[i + 8], hx = dy * vz - dz * vy, hy = dz * vx - dx * vz, hz = dx * vy - dy * vx, q = ux * hx + uy * hy + uz * hz; if (q > -1e-12 && q < 1e-12) continue;
        const wx = ex - T[i], wy = ey - T[i + 1], wz = ez - T[i + 2], s = (wx * hx + wy * hy + wz * hz) / q; if (s < 0 || s > 1) continue; const gx = wy * uz - wz * uy, gy = wz * ux - wx * uz, gz = wx * uy - wy * ux, r = (dx * gx + dy * gy + dz * gz) / q; if (r < 0 || s + r > 1) continue;
        const d = (vx * gx + vy * gy + vz * gz) / q; if (d > 0.05 && d < far) { far = d; hit = t; S = s; R = r; }
      }
      if (hit < 0) return null; const [k, i] = own[hit], { idx, nrm } = list[k], [a, b, c] = [idx[i], idx[i + 1], idx[i + 2]].map((v) => at(nrm, v)), n = unit(add(add(a, sub(b, a), S), sub(c, a), R)), d = [dx, dy, dz]; return { p: add(eye, d, far), n: dot(n, d) > 0 ? n.map((x) => -x) : n };
    };
  }
}

/** 点 from の近くから始まる、管の中心線。面に沿った距離で輪切りにし、断面の中心を gap cm ごとに並べる。geo は頂点ごとの始点からの距離（つながっていない所は Infinity） */
export function spine(m, from, gap = 0.1) {
  const P = m.P[0], n = size(m), first = new Map(), twin = Int32Array.from({ length: n }, (_, i) => { const k = at(P, i).map((v) => Math.round(v * 1e3)).join(); if (!first.has(k)) first.set(k, i); return first.get(k); }), link = new Map();
  for (let i = 0; i < m.idx.length; i += 3) for (let k = 0; k < 3; k++) { const a = twin[m.idx[i + k]], b = twin[m.idx[i + ((k + 1) % 3)]]; if (a === b) continue; for (const [u, v] of [[a, b], [b, a]]) { if (!link.has(u)) link.set(u, new Set()); link.get(u).add(v); } }
  const D = new Float64Array(n).fill(Infinity); let start = -1, near = Infinity; for (const i of link.keys()) { const d = len(sub(at(P, i), from)); if (d < near) { near = d; start = i; } }
  // 始点の側の端（いちばん遠い点から見ていちばん遠い点）を 0 とする
  const run = (s) => { D.fill(Infinity); D[s] = 0; const heap = [[0, s]]; while (heap.length) { let b = 0; for (let i = 1; i < heap.length; i++) if (heap[i][0] < heap[b][0]) b = i; const [d, i] = heap.splice(b, 1)[0]; if (d > D[i]) continue; for (const j of link.get(i)) { const e = d + len(sub(at(P, i), at(P, j))); if (e < D[j]) { D[j] = e; heap.push([e, j]); } } } };
  run(start); const all = Math.max(...D.filter(Number.isFinite)), path = [];
  for (let s = 0; s <= all; s += gap) { let c = [0, 0, 0], w = 0; for (const i of link.keys()) { const q = Math.max(0, 1 - Math.abs(D[i] - s) / (1.5 * gap)); if (Number.isFinite(D[i]) && q) { c = add(c, at(P, i), q); w += q; } } path.push(w ? c.map((v) => v / w) : null); }
  // 輪切りの面に頂点が 1 つもない所は、両隣からの直線で補う
  const known = path.flatMap((p, i) => (p ? [i] : [])); for (let i = 0; i < path.length; i++) if (!path[i]) { const a = known.findLast((k) => k < i), b = known.find((k) => k > i); path[i] = a === undefined ? path[b] : b === undefined ? path[a] : mix(path[a], path[b], (i - a) / (b - a)); }
  return { path: smooth(path, 3), geo: Float64Array.from({ length: n }, (_, i) => D[twin[i]]), gap };
}
/** 中心線の、始点から s cm の点と向き */
export function along({ path, gap }, s) { const i = Math.max(0, Math.min(path.length - 2, Math.floor(s / gap))), a = Math.max(0, i - 1), b = Math.min(path.length - 1, i + 2); return { o: mix(path[i], path[i + 1], s / gap - i), d: unit(sub(path[b], path[a])) }; }

/**
 * 管 m の、点 start の側の端から from cm より先だけを、点の列 way を順に通るように曲げる。断面の形と太さは変えない。
 * もとの輪切りの間隔では曲げた所に角が立つので、曲げる前に、0.15 cm ごとに頂点の輪を加える
 */
export function reroute(m, start, from, way) {
  const lead = 0.5, step = 0.05, geo = spine(m, start).geo, end = geo.reduce((a, v) => (Number.isFinite(v) ? Math.max(a, v) : a), 0), q = score(m, geo, Array.from({ length: Math.floor((end - from + lead) / 0.15) }, (_, k) => from - lead + 0.15 * k), 0.12), line = spine(q, start);
  const knots = [along(line, from - lead).o, along(line, from).o, ...way], path = smooth(knots.slice(1).flatMap((p, i) => { const n = Math.max(1, Math.round(len(sub(p, knots[i])) / step)); return Array.from({ length: n }, (_, k) => mix(knots[i], p, k / n)); }).concat([knots.at(-1)]), 80);
  const old = (line.path.length - 1) * line.gap - from, all = (path.length - 1) * step - lead, spot = (s) => { const u = lead + (Math.max(0, s - from) / old) * all, i = Math.min(path.length - 2, Math.floor(u / step)); return { o: mix(path[i], path[i + 1], u / step - i), d: unit(sub(path[Math.min(path.length - 1, i + 2)], path[Math.max(0, i - 1)])) }; };
  return pose(q, 0, (p, i) => { const s = line.geo[i]; if (!(s > from)) return p; const a = along(line, s), b = spot(s), axis = cross(a.d, b.d), sin = len(axis), v = sub(p, a.o); return mix(p, add(b.o, sin < 1e-6 ? v : spin(v, [0, 0, 0], unit(axis), Math.atan2(sin, dot(a.d, b.d)))), ease(from, from + 0.4, s)); });
}

/** 平面で切る。中心線から離れた所を巻き込まないように、始点からの距離が s ± 1.2 cm の外にある頂点は、近い側か遠い側かだけで分ける */
const across = (m, line, geo, s) => { const { o, d } = along(line, s), k = dot(o, d); return Array.from({ length: size(m) }, (_, i) => (geo[i] === Infinity ? 9 : Math.abs(geo[i] - s) > 1.2 ? Math.sign(geo[i] - s) : dot(at(m.P[0], i), d) - k)); };

/** 管を、中心線の上の位置（cm）の列 list の所でくびれさせる。share は、残す太さの割合 */
export function pinch(m, line, list, share = 0.55, wide = 0.13) { const marks = list.map((s) => along(line, s)); return pose(m, 0, (p) => { let o = p; for (const { o: c, d } of marks) { const v = sub(o, c), a = dot(v, d); if (Math.abs(a) > 3 * wide || len(v) > 1.2) continue; const w = 1 - (1 - share) * Math.exp(-((a / wide) ** 2)); o = add(add(c, d, a), sub(v, d.map((x) => x * a)), w); } return o; }); }

/** 切り口の近く（値 tag が 0 から wide まで）を、凝固した色にする */
export const sear = (m, wide = 0.16) => pose(m, 0, undefined, (c, _, i) => mix(c, mix(COLOR.char, COLOR.pale, ease(0.05, wide, m.tag[i])), 0.75 * (1 - ease(0.4 * wide, wide, m.tag[i]))));

/** 閉じた金属クリップ。o：管の中心、d：管の向き、p：挟む向き（手前）、long：脚の長さ、gap：脚の間隔の半分 */
export function clipShape(o, d, p, { long = 0.75, gap = 0.055, r = 0.05, color = COLOR.steel } = {}) {
  const q = unit(cross(d, p)), y = unit(cross(q, d)), pt = (a, b) => add(add(o, q, a), y, b), arc = Array.from({ length: 5 }, (_, i) => { const a = (Math.PI * (i + 1)) / 6; return pt(-long / 2 - Math.sin(a) * gap * 1.4, gap * Math.cos(a)); });
  const m = tube([pt(long / 2, gap * 0.9), pt(long / 6, gap), pt(-long / 6, gap), pt(-long / 2, gap), ...arc, pt(-long / 2, -gap), pt(-long / 6, -gap), pt(long / 6, -gap), pt(long / 2, -gap * 0.9)], r, color, { sides: 6 }); m.uv = null; return m;
}

/**
 * 管を切り離す。line：中心線、cut：切る位置（始点からの cm）、gap：断端の間隔、clips：クリップの位置、front：手前の向き。
 * end：切り口の縁の色 edge、中心の色 core、ふくらみ bulge。返す値は、始点の側 near と反対側 far の管（断端をふさいだもの）と、それぞれのクリップ
 */
export function divide(m, line, { cut, gap, clips = [], front, squeeze = 0.38, clipSize = {}, end: face = {} }) {
  const marks = clips.map((s) => { const { o, d } = along(line, s), p = unit(sub(front, d.map((v) => v * dot(front, d)))); return { s, o, d, p }; }); let geo = line.geo, q = m;
  const split = (s) => { const f = across(q, line, geo, s), a = clip(q, f).mesh, b = clip(q, f.map((v) => -v)).mesh, both = merge(a, b); const near = new Map(); for (let i = 0; i < size(q); i++) near.set(at(q.P[0], i).map((v) => Math.round(v * 1e3)).join(), geo[i]); geo = Float64Array.from({ length: size(both) }, (_, i) => near.get(at(both.P[0], i).map((v) => Math.round(v * 1e3)).join()) ?? s); q = both; };
  for (const { s } of marks) for (const w of [-0.16, -0.05, 0.05, 0.16]) split(s + w);
  // クリップの所で、管を平らにつぶす
  const flat = pose(q, 0, (p) => { let o = p; for (const c of marks) { const v = sub(o, c.o), a = dot(v, c.d); if (Math.abs(a) > 0.17 || len(v) > 0.9) continue; const w = 1 - ease(0.05, 0.17, Math.abs(a)), y = dot(v, c.p), side = sub(sub(v, c.d.map((k) => k * a)), c.p.map((k) => k * y)); o = add(add(add(c.o, c.d, a), c.p, y * (1 + w * (squeeze - 1))), side, 1 + w * 0.35); } return o; });
  const end = (s, sign) => { const f = across(flat, line, geo, s).map((v) => sign * v), { mesh, rim } = clip(flat, f), { d } = along(line, s); return cap(mesh, rim, d.map((v) => -sign * v), { edge: COLOR.wall, core: COLOR.lumen, bulge: 0.02, ...face }); };
  const far = end(cut + gap / 2, 1), near = end(cut - gap / 2, -1), shape = (c) => clipShape(c.o, c.d, c.p, clipSize);
  const group = (test) => { const list = marks.filter(test).map(shape); return list.length ? merge(...list) : null; };
  return { near, far, nearClips: group((c) => c.s < cut), farClips: group((c) => c.s > cut) };
}

/** 結紮糸の輪（管を締めた形）と、結び目、切った糸の端。o：管の中心、d：管の向き、p：結び目の向き（手前）、r：締めた管の半径、side：糸の端が向く側（1 か -1） */
export function tie(o, d, p, r, { color = COLOR.thread, thick = 0.036, tail = 0.3, side = 1 } = {}) {
  const q = unit(cross(d, p)), y = unit(cross(q, d)), k = r + thick * 0.4, ring = Array.from({ length: 24 }, (_, i) => { const a = (Math.PI * 2 * i) / 24; return add(add(o, q, k * Math.cos(a)), y, k * Math.sin(a)); }), knot = add(o, y, k + thick * 0.7), pt = (a, b, c) => add(add(add(knot, q, a), y, b), d, c);
  const m = merge(tube(ring, thick, color, { sides: 7, closed: true }), tube([pt(-0.055, -0.01, 0), pt(0, 0.012, 0), pt(0.055, -0.01, 0)], thick * 1.7, color, { sides: 7 }), tube(smooth([pt(0, 0.02, 0), pt(0.3 * side * tail, 0.4 * tail, 0.1 * tail), pt(0.75 * side * tail, 0.65 * tail, 0.25 * tail), pt(1.05 * side * tail, 0.6 * tail, 0.45 * tail)], 2), thick * 0.75, color, { sides: 6 })); m.uv = null; return m;
}

/** 面の上で値 f が 0 になる線。点 p と、そこの法線 n の列を、長い順に返す */
export function contour(m, f) {
  const { mesh, rim } = clip(m, f), from = new Map(), used = new Set(), name = (v) => at(mesh.P[0], v).map((q) => Math.round(q * 2e3)).join(), out = []; rim.forEach(([a, b], i) => { for (const v of [a, b]) { const k = name(v); if (!from.has(k)) from.set(k, []); from.get(k).push(i); } });
  const run = (v, list) => { for (;;) { const i = from.get(name(v)).find((q) => !used.has(q)); if (i === undefined) return list; used.add(i); v = name(rim[i][0]) === name(v) ? rim[i][1] : rim[i][0]; list.push(v); } };
  for (let i = 0; i < rim.length; i++) if (!used.has(i)) { used.add(i); const list = [...run(rim[i][0], [rim[i][0]]).reverse(), ...run(rim[i][1], [rim[i][1]])]; out.push(list.map((v) => ({ p: at(mesh.P[0], v), n: at(mesh.N, v) }))); }
  const long = (q) => q.reduce((s, c, i) => s + (i ? len(sub(c.p, q[i - 1].p)) : 0), 0); return out.sort((a, b) => long(b) - long(a));
}

/** 面の上に引く破線。line は、面の上の点 p と法線 n の列。eye から見て同じ太さになるように、帯の面を eye の側へ傾ける。途中で jump cm より大きく離れる所では、線を切る */
export function dashes(line, eye, { width = 0.13, dash = 0.42, space = 0.24, high = 0.03, color = COLOR.line, jump = 0.4 } = {}) {
  line = line.map(({ p, n }) => ({ p, n: unit(mix(n, unit(sub(eye, p)), 0.7)) })); const m = blank(), runs = [[line[0]]]; m.uv = null; for (let i = 1; i < line.length; i++) if (len(sub(line[i].p, line[i - 1].p)) > jump) runs.push([line[i]]); else runs.at(-1).push(line[i]);
  for (const run of runs) {
    const far = [0]; for (let i = 1; i < run.length; i++) far.push(far[i - 1] + len(sub(run[i].p, run[i - 1].p))); const all = far.at(-1), pick = (d) => { let i = 1; while (i < far.length - 1 && far[i] < d) i++; const t = Math.max(0, Math.min(1, (d - far[i - 1]) / (far[i] - far[i - 1] || 1))); return { p: mix(run[i - 1].p, run[i].p, t), n: unit(mix(run[i - 1].n, run[i].n, t)) }; };
    if (all < dash / 2) continue;
    const count = Math.max(1, Math.round((all + space) / (dash + space))), one = (all + space) / count, on = one * (dash / (dash + space)), k = Math.max(2, Math.round(on / 0.08));
    for (let q = 0; q < count; q++) {
      const own = Array.from({ length: k + 1 }, (_, i) => pick(q * one + (on * i) / k)), rows = own.map(({ p, n }, i) => { const d = unit(sub(own[Math.min(k, i + 1)].p, own[Math.max(0, i - 1)].p)), w = unit(cross(n, d)), wide = i === 0 || i === k ? 0.5 : 1; return [-1, 0, 1].map((e) => vertex(m, { p: add(add(p, w, 0.5 * e * width * wide), n, high * (e ? 0.6 : 1)), n: unit(add(n, w, 0.5 * e)), c: color })); });
      rows.slice(1).forEach((b, i) => { const a = rows[i]; for (let e = 0; e < 2; e++) m.idx.push(a[e], b[e], b[e + 1], a[e], b[e + 1], a[e + 1]); });
    }
  }
  return m;
}
/** 面の上の線 line（点 p と法線 n の列）を、およそ gap cm ごとに置き直し、rounds 回ならす。d は線の向き */
export function trail(line, gap = 0.1, rounds = 6) {
  const far = [0]; for (let i = 1; i < line.length; i++) far.push(far[i - 1] + len(sub(line[i].p, line[i - 1].p))); const n = Math.max(2, Math.round(far.at(-1) / gap)); let k = 1;
  const q = Array.from({ length: n + 1 }, (_, i) => { const d = (far.at(-1) * i) / n; while (k < far.length - 1 && far[k] < d) k++; const t = (d - far[k - 1]) / (far[k] - far[k - 1] || 1); return { p: mix(line[k - 1].p, line[k].p, t), n: mix(line[k - 1].n, line[k].n, t) }; }), P = smooth(q.map((c) => c.p), rounds), N = smooth(q.map((c) => c.n), rounds * 3);
  return P.map((p, i) => { const d = unit(sub(P[Math.min(n, i + 1)], P[Math.max(0, i - 1)])); return { p, d, n: unit(sub(N[i], d.map((v) => v * dot(N[i], d)))) }; });
}

/** 縫い合わせた所の盛り上がり。trail の返す値に沿った幅 wide cm の帯で、中央を high cm 高くし、合わせ目をくぼませる。skin は、点を渡すと、まわりの面の色 c と脂肪の割合 blend を返す関数 */
export function ridge(way, skin, { wide = 0.7, high = 0.13 } = {}) {
  const m = { ...blank(), blend: [] }, shape = [[-0.5, -0.03], [-0.3, 0.45], [-0.12, 1], [0, 0.55], [0.12, 1], [0.3, 0.45], [0.5, -0.03]], rows = way.map(({ p, n, d }, i) => { const w = unit(cross(n, d)), e = Math.min(1, Math.min(i, way.length - 1 - i) / 4); return shape.map(([x, y], k) => { const q = add(add(p, w, x * wide * (0.4 + 0.6 * e)), n, y * high * e - (k % 6 ? 0 : 0.02)), up = k === 3 ? 0 : -Math.sign(x) * (Math.abs(x) > 0.25 ? 0.6 : -0.4); const { c, blend } = skin(q); return vertex(m, { p: q, n: unit(add(n, w, -up * 0.7)), c: mix(c, COLOR.char, k === 3 ? 0.45 : k === 2 || k === 4 ? 0.06 : 0), blend, uv: [i * 0.1, x * wide] }); }); });
  rows.slice(1).forEach((b, i) => { const a = rows[i]; for (let k = 0; k < shape.length - 1; k++) m.idx.push(a[k], b[k], b[k + 1], a[k], b[k + 1], a[k + 1]); }); return orient(m);
}

/** 連続縫合の糸。trail の返す値に沿って、step cm ごとに合わせ目を斜めにまたぐ。over：縫う面の断面の高さ（合わせ目からの距離 → cm）。渡すと、糸をその面に沿わせる */
export function running(way, { step = 0.8, reach = 0.27, high = 0.21, thick = 0.035, color = COLOR.thread, over } = {}) {
  const gap = len(sub(way[1].p, way[0].p)), jump = step / gap, list = [], side = ({ n, d }) => unit(cross(n, d)), pt = (i, x, y) => { const k = Math.max(0, Math.min(way.length - 1.001, i)), a = way[Math.floor(k)], b = way[Math.floor(k) + 1], c = { p: mix(a.p, b.p, k % 1), n: unit(mix(a.n, b.n, k % 1)), d: a.d }; return add(add(c.p, side(c), x), c.n, y); };
  for (let i = jump * 0.5; i < way.length - jump * 0.4; i += jump) list.push(tube(over ? Array.from({ length: 11 }, (_, k) => { const t = k / 5 - 1; return pt(i + 0.28 * jump * t, reach * t, Math.max(over(reach * t), over(0) + 0.35 * thick) + (Math.abs(t) === 1 ? -0.06 : 0.6 * thick)); }) : smooth([pt(i - 0.28 * jump, -reach, -0.02), pt(i - 0.2 * jump, -reach * 0.75, high * 0.6), pt(i, 0, high), pt(i + 0.2 * jump, reach * 0.75, high * 0.6), pt(i + 0.28 * jump, reach, -0.02)], 1), thick, color, { sides: 6 }));
  const m = merge(...list); m.uv = null; return m;
}

/** 布を止めるらせん形のタック。o：点、n：面の法線、d：面の上の向き */
export function tackShape(o, n, d, { r = 0.17, thick = 0.035, color = COLOR.steel } = {}) {
  const w = unit(cross(n, d)), ring = Array.from({ length: 22 }, (_, i) => { const a = (Math.PI * 2 * i) / 15; return add(add(add(o, d, r * Math.cos(a)), w, r * Math.sin(a)), n, 0.05 - 0.004 * i); }), m = merge(tube(ring, thick, color, { sides: 6 }), tube([add(add(o, d, -r), n, 0.055), add(add(o, d, r), n, 0.055)], thick, color, { sides: 6 })); m.uv = null; return m;
}
export { add, at, blank, cap, clip, cross, dot, ease, len, merge, mix, orient, paint, pose, score, size, smooth, spin, sub, tube, unit, vertex } from './mesh.mjs';
