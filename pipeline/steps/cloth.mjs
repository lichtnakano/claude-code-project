// 布（ヘルニア修復用のメッシュ）を、壁の面に沿わせる。折れ目に直交する断面ごとに壁の面をたどり、折れ目から測った長さで節点を並べる
import { add, at, blank, clip, cross, dot, len, mix, size, sub, unit, vertex } from './mesh.mjs';

/**
 * cast：視線の当たる面を返す関数、a・b：折れ目の両端、into：折れ目の奥へ向かう向き、from・wide：折れ目に沿った範囲（a からの cm）、
 * up・down：折れ目から上と下への長さ、off：壁からの距離、round：角の丸み（round.low は、a の側の下の角）、thin：細い管だけを調べる cast。壁のない所では、布をそのまま延ばす。
 * 返す値は、布の形 mesh と、折れ目に沿った位置 s と折れ目からの高さ t（cm）から、布の上の点と法線を求める関数 on
 */
export function drape(cast, { a, b, into, from, wide, up, down, thin, gap = 0.3, off = 0.1, round = { all: 1.6, low: 3 }, color }) {
  const all = len(sub(b, a)), u = unit(sub(b, a)), w = unit(sub(into, u.map((q) => q * dot(into, u)))), v = unit(cross(w, u)), top = v[1] > 0 ? v : v.map((q) => -q), X = Math.round(wide / gap), Y = Math.round((up + down) / gap), rise = (up + down) / Y, P = [], eyes = [], id = (i, j) => i * (Y + 1) + j;
  for (let i = 0; i <= X; i++) {
    // 折れ目の手前の点から、断面の中で視線を振り、当たった点をつなぐ
    const s = from + i * gap, inside = Math.max(0.6, Math.min(all - 0.8, s)), crease = add(a, u, inside), eye = add(add(crease, w, -3.2), top, 0.8), path = [], aim = sub(crease, eye), base = Math.atan2(dot(aim, top), dot(aim, w)); let zero = 0; eyes.push({ eye, over: s - inside });
    for (let k = -24; k <= 20; k++) { const r = base + (k * 4 * Math.PI) / 180, h = cast(eye, add(add(eye, w, Math.cos(r)), top, Math.sin(r))); if (!h || len(sub(h.p, eye)) > 7 || (path.length && len(sub(h.p, path.at(-1))) > 1.6)) { if (k <= 0) path.length = 0; else break; if (!h) continue; } if (k <= 0) zero = path.length; path.push(add(h.p, h.n, off)); }
    for (let r = 0; r < 3; r++) for (let k = 1; k < path.length - 1; k++) path[k] = mix(path[k], mix(path[k - 1], path[k + 1], 0.5), 0.5);
    const far = [0], n = path.length; for (let k = 1; k < n; k++) far.push(far[k - 1] + len(sub(path[k], path[k - 1])));
    for (let j = 0; j <= Y; j++) { const d = far[zero] - down + j * rise, k = far.findIndex((q, e) => e && q >= d); P.push(add(d <= 0 ? add(path[0], unit(sub(path[0], path[Math.min(4, n - 1)])), -d) : k < 0 ? add(path[n - 1], unit(sub(path[n - 1], path[Math.max(0, n - 5)])), d - far[n - 1]) : mix(path[k - 1], path[k], (d - far[k - 1]) / (far[k] - far[k - 1] || 1)), u, s - inside)); }
  }
  for (let r = 0; r < 6; r++) {
    // 隣どうしの平均でならし（縁は、縁に沿ってならす）、面の奥へ入った節点を手前へ戻す
    const q = P.slice(); for (let i = 0; i <= X; i++) for (let j = 0; j <= Y; j++) { const near = [...(i && i < X ? [[i - 1, j], [i + 1, j]] : []), ...(j && j < Y ? [[i, j - 1], [i, j + 1]] : [])]; if (near.length) P[id(i, j)] = mix(q[id(i, j)], near.reduce((t, [x, y]) => add(t, q[id(x, y)], 1 / near.length), [0, 0, 0]), 0.5); }
    if (r > 2) for (let i = 0; i <= X; i++) if (Math.abs(eyes[i].over) < 0.7) for (let j = 0; j <= Y; j++) { const p = P[id(i, j)], h = cast(eyes[i].eye, p); if (!h) continue; const d = len(sub(p, eyes[i].eye)) - len(sub(h.p, eyes[i].eye)); if (d > -off && d < 1.2) P[id(i, j)] = add(h.p, h.n, off); }
  }
  // 節点の間を通る細い管（精管や精巣動静脈）が布を突き抜けないように、升目の中も調べて、まわりの節点ごと手前へ寄せる。折り返した腹膜の裏に入る下の縁は動かさない
  for (let r = 0; r < 3; r++) for (let i = 0; i < X; i++) if (Math.abs(eyes[i].over) < 0.1) for (let j = Math.ceil((down - 3.2) / rise); j < Y; j++) {
    const q = [id(i, j), id(i + 1, j), id(i, j + 1), id(i + 1, j + 1)], eye = eyes[i].eye; let short = 0;
    for (const x of [0.25, 0.75]) for (const y of [0.25, 0.75]) { const p = mix(mix(P[q[0]], P[q[1]], x), mix(P[q[2]], P[q[3]], x), y), h = thin(eye, p); if (h) { const d = len(sub(p, eye)) - len(sub(h.p, eye)) + 0.06; if (d < 1) short = Math.max(short, d); } }
    if (short > 0) for (const k of q) P[k] = add(P[k], unit(sub(eye, P[k])), short);
  }
  const m = blank(), normal = (i, j) => { const n = unit(cross(sub(P[id(Math.min(X, i + 1), j)], P[id(Math.max(0, i - 1), j)]), sub(P[id(i, Math.min(Y, j + 1))], P[id(i, Math.max(0, j - 1))]))); return dot(n, sub(P[id(i, j)], eyes[i].eye)) > 0 ? n.map((q) => -q) : n; };
  for (let i = 0; i <= X; i++) for (let j = 0; j <= Y; j++) vertex(m, { p: P[id(i, j)], n: normal(i, j), c: color, uv: [(i - X / 2) * gap, (j - Y / 2) * rise] });
  for (let i = 0; i < X; i++) for (let j = 0; j < Y; j++) { const p = id(i, j), q = id(i + 1, j), r = id(i + 1, j + 1), t = id(i, j + 1); m.idx.push(p, q, r, p, r, t); }
  const corner = (x, y) => { const e = x < 0 && y < 0 ? round.low : round.all; return e - Math.hypot(Math.max(0, Math.abs(x) - (wide / 2 - e)), Math.max(0, Math.abs(y) - ((up + down) / 2 - e))); }, cut = clip(m, Array.from({ length: size(m) }, (_, i) => corner(m.uv[2 * i], m.uv[2 * i + 1]) + 1e-4)).mesh;
  const [x, y, z] = cut.idx; if (dot(cross(sub(at(cut.P[0], y), at(cut.P[0], x)), sub(at(cut.P[0], z), at(cut.P[0], x))), at(cut.N, x)) < 0) for (let i = 0; i < cut.idx.length; i += 3) [cut.idx[i + 1], cut.idx[i + 2]] = [cut.idx[i + 2], cut.idx[i + 1]];
  return { mesh: cut, on: (s, t) => { const i = Math.round((s - from) / gap), j = Math.round((t + down) / rise); return { p: P[id(i, j)], n: normal(i, j), d: unit(sub(P[id(Math.min(X, i + 1), j)], P[id(Math.max(0, i - 1), j)])) }; } };
}
