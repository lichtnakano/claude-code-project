// 腹膜の切開・剥離・翻転に使う、動く膜の準備。
// 閉じた腹膜を、切開線を縁に含む閉じた線で切り分け、内側を「動く膜」、外側を「動かない枠」とする。
// 膜の頂点は、閉じた形・ヘルニア嚢のない形・剥離の途中の形のすべてで共通なので、切開から閉鎖までを、同じ頂点の移動だけで描ける
import { plant } from '../geometry/tree.mjs';
import { add, at, cross, dot, ease, len, mix, score, size, sub, unit } from './mesh.mjs';
import { even } from './orifice.mjs';

const name = (p) => p.map((v) => Math.round(v * 2e3)).join();
/** 位置の同じ頂点を 1 つの粒子とみなしたときの、頂点 → 粒子の番号と、粒子を代表する頂点 */
export function weld(m, shape = 0) { const first = new Map(), rep = [], of = Int32Array.from({ length: size(m) }, (_, i) => { const k = name(at(m.P[shape], i)); if (!first.has(k)) { first.set(k, rep.length); rep.push(i); } return first.get(k); }); return { of, rep }; }
/** 粒子の番号で書いた三角形（つぶれたものは除く） */
export const facets = (m, of) => { const I = []; for (let t = 0; t < m.idx.length; t += 3) { const [a, b, c] = [of[m.idx[t]], of[m.idx[t + 1]], of[m.idx[t + 2]]]; if (a !== b && b !== c && a !== c) I.push(a, b, c); } return I; };
/** 開いた縁の辺（向きつき。粒子の番号の組） */
export function border(I) { const seen = new Map(); for (let t = 0; t < I.length; t += 3) for (let k = 0; k < 3; k++) { const a = I[t + k], b = I[t + ((k + 1) % 3)], h = a < b ? `${a} ${b}` : `${b} ${a}`; seen.set(h, seen.has(h) ? null : [a, b]); } return [...seen.values()].filter(Boolean); }
/** 辺に沿った、始点の集まり from からの距離 */
export function spread(I, P, from, n) {
  const link = Array.from({ length: n }, () => []); for (let t = 0; t < I.length; t += 3) for (let k = 0; k < 3; k++) { const a = I[t + k], b = I[t + ((k + 1) % 3)], d = len(sub(at(P, a), at(P, b))); link[a].push([b, d]); link[b].push([a, d]); }
  const D = new Float64Array(n).fill(Infinity), heap = []; const push = (d, i) => { heap.push([d, i]); let k = heap.length - 1; while (k && heap[(k - 1) >> 1][0] > heap[k][0]) { const p = (k - 1) >> 1; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; } }, pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let k = 0; for (;;) { let c = 2 * k + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= heap[k][0]) break; [heap[c], heap[k]] = [heap[k], heap[c]]; k = c; } } return top; };
  for (const [i, d] of from) { D[i] = d; push(d, i); } while (heap.length) { const [d, i] = pop(); if (d > D[i]) continue; for (const [j, e] of link[i]) if (d + e < D[j]) { D[j] = d + e; push(D[j], j); } } return D;
}

/** 面の上の線：点の列 way を細かく分け、点 from(p) からの視線が面に当たる所（from を省くか、from が null を返す所では、面のいちばん近い点）へ移してつなぐ */
export function course(m, way, from, gap = 0.12, shape = 0) {
  const { tree, slope } = plant([{ pos: m.P[shape], idx: m.idx, nrm: m.N }]), spot = () => { const { tri, t, v, w } = tree; return [0, 1, 2].map((k) => tri[9 * t + k] + v * tri[9 * t + 3 + k] + w * tri[9 * t + 6 + k]); }, onto = (p) => { const o = from?.(p), d = o && unit(sub(p, o)); if (o && tree.ray(...o, ...d)) return add(o, d, tree.d); tree.near(...p); return spot(); };
  const fine = even(way, Math.ceil(way.slice(1).reduce((s, p, i) => s + len(sub(p, way[i])), 0) / gap)).out.map(onto), all = fine.slice(1).reduce((s, p, i) => s + len(sub(p, fine[i])), 0);
  return even(fine, Math.ceil(all / gap)).out.map((p) => { tree.near(...p); const q = spot(); return { p: q, n: slope() }; });
}

/**
 * 閉じた線 ring（面の上の点 p と法線 n の列。上から見て、進む向きの側 side に内側がある）で、面を内側と外側に切り分ける。
 * 線のまわり（reach cm 以内）では、線までの距離に符号を付けた値が 0 になる所で切り、それより遠い頂点の内外は、線をまたがずにつながる頂点からたどって決める
 */
export function part(m, ring, seed, reach = 0.7) {
  const n = size(m), { of, rep } = weld(m), I = facets(m, of), N = rep.length, f = new Float64Array(N).fill(NaN), cell = new Map(), K = (p) => p.map((v) => Math.floor(v / reach)); // 線の角では、両どなりの辺の「内側の向き」の和で内外を決める（角がとがっていても、角にいちばん近い点の内外を正しく分けられる）
  const side = ring.map((a, i) => { const b = ring[(i + 1) % ring.length], e = sub(b.p, a.p); return len(e) > 1e-6 ? unit(cross(unit(mix(a.n, b.n, 0.5)), e)) : [0, 0, 0]; });
  ring.forEach(({ p }, i) => { const k = K(p).join(); if (!cell.has(k)) cell.set(k, []); cell.get(k).push(i); });
  for (let q = 0; q < N; q++) {
    const p = at(m.P[0], rep[q]), c = K(p); let best = reach, value = NaN; for (let x = -1; x < 2; x++) for (let y = -1; y < 2; y++) for (let z = -1; z < 2; z++) for (const i of cell.get([c[0] + x, c[1] + y, c[2] + z].join()) ?? []) { const a = ring[i], b = ring[(i + 1) % ring.length], e = sub(b.p, a.p), t = Math.max(0, Math.min(1, dot(sub(p, a.p), e) / (dot(e, e) || 1))), o = sub(p, add(a.p, e, t)), d = len(o); if (d < best) { best = d; value = d * (dot(o, t === 0 ? add(side[(i + ring.length - 1) % ring.length], side[i]) : t === 1 ? add(side[i], side[(i + 1) % ring.length]) : side[i]) < 0 ? -1 : 1); } } f[q] = value;
  }
  const link = Array.from({ length: N }, () => []); for (let t = 0; t < I.length; t += 3) for (let k = 0; k < 3; k++) { link[I[t + k]].push(I[t + ((k + 1) % 3)]); link[I[t + ((k + 1) % 3)]].push(I[t + k]); }
  // 線から遠い頂点へ、内外をたどって伝える。線をまたぐ長い辺は使わない（まず、長さから見てまたぎようのない辺だけでたどり、残りは、線からの距離を確かめた長い辺でたどる）
  const gone = (p) => { const c = K(p); for (let x = -1; x < 2; x++) for (let y = -1; y < 2; y++) for (let z = -1; z < 2; z++) for (const i of cell.get([c[0] + x, c[1] + y, c[2] + z].join()) ?? []) if (len(sub(p, ring[i].p)) < 0.25) return false; return true; };
  const list = []; for (let q = 0; q < N; q++) if (!Number.isNaN(f[q])) list.push(q); for (const wide of [false, true]) { if (wide) { list.length = 0; for (let q = 0; q < N; q++) if (!Number.isNaN(f[q])) list.push(q); } for (let h = 0; h < list.length; h++) { const i = list[h], p = at(m.P[0], rep[i]); for (const j of link[i]) if (Number.isNaN(f[j])) { const o = sub(at(m.P[0], rep[j]), p), d = len(o); if (d >= reach + Math.min(reach, Math.abs(f[i])) && !(wide && Array.from({ length: Math.ceil(d / 0.15) }, (_, k) => add(p, o, (k + 1) / Math.ceil(d / 0.15))).every(gone))) continue; f[j] = f[i] < 0 ? -reach : reach; list.push(j); } } }
  for (let q = 0; q < N; q++) if (Number.isNaN(f[q])) f[q] = -reach;
  const cut = score(m, Array.from({ length: n }, (_, i) => f[of[i]]), [0], 0.18), w = weld(cut), J = facets(cut, w.of); // 内側のうち、点 seed を含む、ひとつながりの範囲だけを取り出す
  const inner = []; for (let t = 0; t < cut.idx.length; t += 3) inner.push(Math.max(cut.tag[cut.idx[t]], cut.tag[cut.idx[t + 1]], cut.tag[cut.idx[t + 2]]) > 1e-9); const near = new Map(); for (let t = 0; t < inner.length; t++) if (inner[t]) for (let k = 0; k < 3; k++) { const a = w.of[cut.idx[3 * t + k]], b = w.of[cut.idx[3 * t + ((k + 1) % 3)]], h = a < b ? `${a} ${b}` : `${b} ${a}`; if (!near.has(h)) near.set(h, []); near.get(h).push(t); }
  let start = -1, least = Infinity; for (let t = 0; t < inner.length; t++) if (inner[t]) { const d = len(sub(at(cut.P[0], cut.idx[3 * t]), seed)); if (d < least) { least = d; start = t; } } const own = new Uint8Array(inner.length), walk = [start]; own[start] = 1; while (walk.length) { const t = walk.pop(); for (let k = 0; k < 3; k++) { const a = w.of[cut.idx[3 * t + k]], b = w.of[cut.idx[3 * t + ((k + 1) % 3)]]; for (const u of near.get(a < b ? `${a} ${b}` : `${b} ${a}`)) if (!own[u]) { own[u] = 1; walk.push(u); } } } void J;
  return { sheet: pick(cut, (t) => own[t]), frame: pick(cut, (t) => !own[t]) };
}
/** 三角形を選び、使わない頂点を除く */
export function pick(m, keep) {
  const I = []; for (let t = 0; t < m.idx.length; t += 3) if (keep(t / 3)) I.push(m.idx[t], m.idx[t + 1], m.idx[t + 2]); return compact({ ...m, idx: I, tag: undefined });
}
function compact(m) { const to = new Int32Array(size(m)).fill(-1), from = [], I = m.idx.map((v) => { if (to[v] < 0) { to[v] = from.length; from.push(v); } return to[v]; }), take = (q, w) => { const o = new Array(from.length * w); for (let i = 0; i < from.length; i++) for (let k = 0; k < w; k++) o[i * w + k] = q[from[i] * w + k]; return o; }; return { ...m, idx: Array.from(I), P: m.P.map((p) => take(p, 3)), N: take(m.N, 3), C: m.C.map((c) => take(c, 3)), part: m.part && take(m.part, 1), blend: m.blend && take(m.blend, 1), uv: m.uv && take(m.uv, 2) }; }

/** 回転（軸と角度のまとめ。クォータニオン x, y, z, w）：a を b へ回す最小の回転、二つの回転の合成、ベクトルの回転、途中の回転 */
export const turnTo = (a, b) => { const c = cross(a, b), w = 1 + dot(a, b); if (w < 1e-6) { const s = unit(cross(a, Math.abs(a[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0])); return [...s, 0]; } const l = Math.hypot(...c, w); return [...c.map((v) => v / l), w / l]; };
const times = (p, q) => [p[3] * q[0] + p[0] * q[3] + p[1] * q[2] - p[2] * q[1], p[3] * q[1] - p[0] * q[2] + p[1] * q[3] + p[2] * q[0], p[3] * q[2] + p[0] * q[1] - p[1] * q[0] + p[2] * q[3], p[3] * q[3] - p[0] * q[0] - p[1] * q[1] - p[2] * q[2]];
const whirl = (q, v) => { const u = [q[0], q[1], q[2]], t = cross(u, v).map((x) => 2 * x); return add(add(v, t, q[3]), cross(u, t)); };
const slerp = (p, q, t) => { let c = p[0] * q[0] + p[1] * q[1] + p[2] * q[2] + p[3] * q[3]; const s = c < 0 ? -1 : 1; c = Math.min(1, Math.abs(c)); const a = Math.acos(c), k = Math.sin(a), u = k < 1e-4 ? 1 - t : Math.sin((1 - t) * a) / k, v = k < 1e-4 ? t : Math.sin(t * a) / k; const o = p.map((x, i) => u * x + v * s * q[i]), l = Math.hypot(...o); return o.map((x) => x / l); };

/** 二重になったひだ（内側臍ひだ）の表と裏を結ぶ組：膜の裏へ reach cm 以内で、反対を向いた膜に当たる粒子どうし */
export function ribs(sheet, reach = 1.1) {
  const { of, rep } = weld(sheet), I = facets(sheet, of), P = sheet.P[1] ?? sheet.P[0], pos = rep.flatMap((v) => at(P, v)), N = new Float64Array(pos.length); for (let t = 0; t < I.length; t += 3) { const [a, b, c] = [0, 1, 2].map((k) => at(pos, I[t + k])), n = cross(sub(b, a), sub(c, a)); for (let k = 0; k < 3; k++) for (let q = 0; q < 3; q++) N[3 * I[t + k] + q] += n[q]; }
  const { tree } = plant([{ pos, idx: I, nrm: Array.from(N) }]), out = []; for (let i = 0; i < rep.length; i++) { const p = at(pos, i), n = unit(at(N, i)), d = n.map((v) => -v); if (!tree.ray(...add(p, d, 0.05), ...d, 0, reach)) continue; const { t, v, w } = tree, f = [I[3 * t], I[3 * t + 1], I[3 * t + 2]], j = f[v > w ? (v > 1 - v - w ? 1 : 0) : w > 1 - v - w ? 2 : 0]; if (dot(n, unit(at(N, j))) < -0.35) out.push([i, j]); } return out;
}

/**
 * 腹膜のフラップ：切開線の下側の縁から、剥離の限界（膜のほかの縁から margin cm 内側）まで、剥離と翻転を段階ごとに進める。
 * sheet：動く膜（形 0 は閉じた形、形 1 はヘルニア嚢を平らにした形）、line：切開線（点の列。外側端から）、floor：下にある面からの距離（at と、勾配 g）、
 * share(p)：点 p の属する範囲（外側・内側・中央）の割合、out：ヘルニア嚢を引き出す向き
 */
export class Flap {
  constructor(sheet, line, { floor, share, out, margin = 0.5, down, make, ribs = [] }) {
    const { of, rep } = weld(sheet), I = facets(sheet, of), n = rep.length; Object.assign(this, { sheet, of, rep, idx: I, n, out, line, margin }); this.closed = new Float64Array(3 * n); this.flat = new Float64Array(3 * n);
    rep.forEach((v, i) => { for (let k = 0; k < 3; k++) { this.closed[3 * i + k] = sheet.P[0][3 * v + k]; this.flat[3 * i + k] = sheet.P[1][3 * v + k]; } });
    const far = [0]; for (let i = 1; i < line.length; i++) far.push(far[i - 1] + len(sub(line[i], line[i - 1]))); const all = far.at(-1), onto = (p) => { let best = 1e9, s = 0; for (let i = 1; i < line.length; i++) { const e = sub(line[i], line[i - 1]), t = Math.max(0, Math.min(1, dot(sub(p, line[i - 1]), e) / (dot(e, e) || 1))), d = len(sub(p, add(line[i - 1], e, t))); if (d < best) { best = d; s = far[i - 1] + t * len(e); } } return { d: best, s: s / all }; };
    this.along = Float64Array.from({ length: n }, (_, i) => onto(at(this.flat, i)).s); const rim = [...new Set(border(I).flat())]; this.lip = rim.filter((i) => { const q = onto(at(this.flat, i)); return q.d < 0.12 && q.s > 0.004 && q.s < 0.996; }).sort((a, b) => this.along[a] - this.along[b]); const lip = new Set(this.lip); this.edge = rim.filter((i) => !lip.has(i));
    this.cut = spread(I, this.flat, this.lip.map((i) => [i, 0]), n); this.hinge = spread(I, this.flat, this.edge.map((i) => [i, 0]), n); this.order = Float64Array.from({ length: n }, (_, i) => (this.hinge[i] <= margin ? 9 : this.cut[i] / (this.cut[i] + this.hinge[i] - margin)));
    this.share = Array.from({ length: n }, (_, i) => share(at(this.flat, i))); this.deep = Float64Array.from({ length: n }, (_, i) => Math.min(1, len(sub(at(this.closed, i), at(this.flat, i))) / 0.25)); this.cloak = make({ idx: I, rest: this.closed, twin: this.flat, floor: floor.at, slope: floor.g, down, ribs }); this.now = { open: 0, side: [0, 0, 0], sac: 0, shut: 0 }; this.hand = null; this.freed = new Uint8Array(n);
    this.link = Array.from({ length: n }, () => []); for (let t = 0; t < I.length; t += 3) for (let k = 0; k < 3; k++) for (const j of [1, 2]) this.link[I[t + k]].push(I[t + ((k + j) % 3)]);
  }
  /** 切開縁の、点 p にいちばん近い所を、つかむ（reach cm 以内の膜をまとめて動かす） */
  grab(p, reach = 0.35) { const i = this.lip.reduce((b, j) => (len(sub(at(this.flat, j), p)) < len(sub(at(this.flat, b), p)) ? j : b)), c = at(this.cloak.x, i), list = new Map(); for (let j = 0; j < this.n; j++) { const o = sub(at(this.cloak.x, j), c); if (len(sub(at(this.flat, j), at(this.flat, i))) < reach) list.set(j, o); } this.hand = { i, at: c, turn: [0, 0, 0, 1], list }; return this; }
  /** つかんだ所の、膜の中へ向かう向き（into）と、膜の面の法線（切開前の形） */
  frame() { const { i } = this.hand, t = this.idx, c = at(this.flat, i); let n = [0, 0, 0]; for (let k = 0; k < t.length; k += 3) if (t[k] === i || t[k + 1] === i || t[k + 2] === i) { const [a, b, d] = [0, 1, 2].map((h) => at(this.flat, t[k + h])); n = add(n, cross(sub(b, a), sub(d, a))); } n = unit(n); let into = [0, 0, 0]; for (const j of this.hand.list.keys()) into = add(into, sub(at(this.flat, j), c)); into = unit(sub(into, n.map((v) => v * dot(into, n)))); return { n, into }; }
  /**
   * 1 段階進める。open：切開の進み（外側端から。1 をこえると全長）、side：範囲ごとの剥離の進み（1 をこえると限界まで）、sac：ヘルニア嚢の引き出し、shut：閉鎖の進み（剥離の限界の側から、もとの壁に戻る）、
   * lift：剥離した範囲で膜が壁から離れる幅（cm。範囲ごと）、to：つかんだ所の行き先、from：把持鉗子のポート（指定すると、膜の面が鉗子の軸を含む向きになるように回す）、
   * bar：膜を押しよけるもう 1 本の鉗子 { from：ポート、to：先端、side：押しよける向き、r：太さ }、time：動かす時間
   */
  go({ time = 1, open = this.now.open, side = this.now.side, sac = this.now.sac, shut = this.now.shut, to, from, face, lift, bar, drag = 7, sub: parts = 10, hold = 0.7 }) {
    const was = this.now, next = { open, side, sac, shut }, h = this.hand, start = h && { at: h.at, turn: h.turn }, goal = h && (to ?? h.at); let turn = h?.turn;
    if (h && from) { const { n, into } = this.frame(), axis = unit(sub(goal, from)), first = turnTo(into, axis), m = whirl(first, n), want = face ? unit(sub(face, axis.map((v) => v * dot(face, axis)))) : m, flat = unit(sub(m, axis.map((v) => v * dot(m, axis)))); turn = times(turnTo(flat, want), first); }
    const pin = (t, end) => {
      const e = ease(0, 0.75, t), o = was.open + (next.open - was.open) * e, s = was.side.map((v, k) => v + (next.side[k] - v) * e), q = was.sac + (next.sac - was.sac) * e, back = was.shut + (next.shut - was.shut) * e, w = end ? 1 : ease(0, hold, t), spot = h && mix(start.at, goal, w), spin = h && slerp(start.turn, turn, w);
      return (i) => {
        if (h?.list.has(i)) return add(spot, whirl(spin, h.list.get(i))); if (this.hinge[i] <= this.margin || this.order[i] > 1 - back) return at(q > 0.8 ? this.flat : this.closed, i); const z = this.share[i], limit = (z[0] * s[0] + z[1] * s[1] + z[2] * s[2]) * ease(o, o - 0.12, this.along[i]);
        if (this.deep[i] > 0.2) return q <= 0 ? at(this.closed, i) : q < 0.8 ? add(at(this.closed, i), this.out, 2.6 * this.deep[i] * ease(0, 0.8, q)) : null; return this.order[i] < limit ? null : at(this.closed, i);
      };
    };
    // lift：剥離した範囲で、膜が壁から離れる最小の幅（cm。範囲ごと）。剥離の限界と切開縁の近くでは狭くする
    if (lift) for (let i = 0; i < this.n; i++) this.cloak.gap[i] = 0.12 + (this.share[i][0] * lift[0] + this.share[i][1] * lift[1] + this.share[i][2] * lift[2]) * ease(0, 2.5, this.hinge[i] - this.margin);
    const old = this.bar?.b, lay = (t) => { if (!bar) { this.cloak.bars = []; return; } const b = mix(old ?? bar.from, bar.to, ease(0, 0.6, t)), e = unit(sub(b, bar.from)); this.bar = { a: bar.from, b, r: bar.r ?? 0.42, m: unit(sub(bar.side, e.map((v) => v * dot(bar.side, e)))) }; this.cloak.bars = [this.bar]; }; if (!bar) this.bar = null;
    this.cloak.run(time, (t) => { lay(t); return pin(t, false); }, { drag, sub: parts }); if (next.sac > 0.8 && was.sac <= 0.8) for (let k = 0; k < 6; k++) { this.cloak.measure(this.flat, 0.5); this.cloak.run(0.35, () => pin(1, true), { drag: 9, sub: parts }); }
    this.now = next; if (h) { h.at = goal; h.turn = turn; } for (let i = 0; i < this.n; i++) if (this.cloak.free[i]) this.freed[i] = 1; return this;
  }
  /** これまでに剥離した所（0〜1。境目は、となりとの平均でならす） */
  loose() { let q = Float64Array.from(this.freed); for (let r = 0; r < 3; r++) q = q.map((v, i) => { let s = 2 * v; for (const j of this.link[i]) s += q[j]; return s / (2 + this.link[i].length); }); return q; }
  /** もとの位置から離れた長さ（cm） */
  moved() { const from = this.now.sac > 0.8 ? this.flat : this.closed; return Float64Array.from({ length: this.n }, (_, i) => len(sub(at(this.cloak.x, i), at(from, i)))); }
  /**
   * 剥離の前線では、壁に付いたままの点と離れた点が三角形の並びに沿って交互に並び、膜が冠のように尖る。動いた所とそのまわり（2 つ隣まで）で、
   * まわりの平均からのずれが、辺の長さの most 倍をこえる点を、まわりの平均へ寄せてならす。縁とつかんだ所は動かさない
   */
  calm(most = 0.18, rounds = 16) {
    const fixed = new Set([...this.lip, ...this.edge, ...(this.hand?.list.keys() ?? [])]); let w = this.moved().map((v) => ease(0.05, 0.3, v)), y = Float64Array.from(this.cloak.x); for (let r = 0; r < 2; r++) w = w.map((v, i) => this.link[i].reduce((m, j) => Math.max(m, w[j]), v));
    for (let r = 0; r < rounds; r++) { const next = y.slice(); for (let i = 0; i < this.n; i++) { if (w[i] < 0.01 || fixed.has(i)) continue; const own = this.link[i], p = at(y, i); let m = [0, 0, 0], e = 0; for (const j of own) { const q = at(y, j); m = add(m, q, 1 / own.length); e += len(sub(q, p)) / own.length; } const u = sub(m, p), rough = len(u) / (e || 1); if (rough > most) for (let k = 0; k < 3; k++) next[3 * i + k] += 0.7 * w[i] * (1 - most / rough) * u[k]; } y = next; }
    return y;
  }
  /** いまの形（膜の頂点ごと） */
  shape() { const x = this.calm(), o = new Array(3 * size(this.sheet)); for (let v = 0; v < size(this.sheet); v++) for (let k = 0; k < 3; k++) o[3 * v + k] = x[3 * this.of[v] + k]; return o; }
  /** 途中の状態の保存と復元（探索用） */
  save() { const c = this.cloak; return { x: c.x.slice(), old: c.old.slice(), v: c.v.slice(), free: c.free.slice(), age: c.age.slice(), long: c.long.slice(), gap: c.gap.slice(), now: this.now, hand: this.hand && { ...this.hand } }; }
  load(s) { const c = this.cloak; for (const k of ['x', 'old', 'v', 'free', 'age', 'long', 'gap']) c[k].set(s[k]); this.now = s.now; this.hand = s.hand && { ...s.hand }; return this; }
}
