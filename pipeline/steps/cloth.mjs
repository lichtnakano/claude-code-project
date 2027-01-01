// 布（ヘルニア修復用のメッシュ）を、壁の面に沿わせる。折れ目に直交する断面ごとに面をたどり、折れ目から測った長さで節点を並べる
import { add, at, blank, clip, cross, dot, ease, len, mix, size, smooth, sub, unit, vertex } from './mesh.mjs';

/**
 * skin：布のおよその形を決めるなめらかな面（腹膜）の cast、bed：布をのせる面（壁と、壁に沿う管）の cast。どちらも、視点と行き先から、視線の当たる点を返す関数。
 * a・b：折れ目の両端、into：折れ目の奥へ向かう向き、from・wide：折れ目に沿った範囲（a からの cm）、up・down：折れ目から上と下への長さ、
 * off：のせる面からの距離、round：角の丸み（round.low は、a の側の下の角）、trim(s, t)：負になる所を切り落とす関数、turn：a を越えて対側へ延ばすときの向き（壁は、正中で横を向く）。
 * 腹膜の形をならした面から出発し、断面ごとに bed の手前まで押しつける。管の上では、布がなだらかに持ち上がる。内鼠径輪の孔のように bed のない所では、布はまわりから張り渡される。
 * 返す値は、布の形 mesh、折れ目に沿った位置 s と折れ目からの高さ t（cm）から布の上の点と向きを求める関数 spot、頂点ごとの s と t（where）、s と t の範囲（reach）
 */
export function drape(skin, bed, { a, b, into, from, wide, up, down, gap = 0.3, off = 0.1, round = { all: 1.6, low: 3 }, turn, trim = () => 9, color }) {
  const all = len(sub(b, a)), u = unit(sub(b, a)), w = unit(sub(into, u.map((q) => q * dot(into, u)))), v = unit(cross(w, u)), top = v[1] > 0 ? v : v.map((q) => -q), X = Math.round(wide / gap), Y = Math.round((up + down) / gap), rise = (up + down) / Y, FINE = 0.2, NEAR = 0.6, K = Math.ceil((Math.max(up, down) + 3) / FINE), Z = 2 * K, G = [];
  for (let i = 0; i <= X; i++) {
    // 折れ目の手前の点から、断面の中で視線を振り、当たった点をつないで、折れ目から等しい間隔に並べる。視線の届かない先は、まっすぐに延ばす
    const s = from + i * gap, inside = Math.max(NEAR, Math.min(all - 0.8, s)), crease = add(a, u, inside), eye = add(add(crease, w, -3.2), top, 0.8), path = [], aim = sub(crease, eye), base = Math.atan2(dot(aim, top), dot(aim, w)); let zero = 0;
    for (let k = -24; k <= 20; k++) { const r = base + (k * 4 * Math.PI) / 180, h = skin(eye, add(add(eye, w, Math.cos(r)), top, Math.sin(r))); if (!h || len(sub(h.p, eye)) > 7 || (path.length && len(sub(h.p, path.at(-1))) > 1.6)) { if (k <= 0) path.length = 0; else break; if (!h) continue; } if (k <= 0) zero = path.length; path.push(add(add(h.p, u, inside - dot(sub(h.p, a), u)), s < inside ? turn : u, s < inside ? inside - s : s - inside)); }
    const smoothed = smooth(path, 8), far = [0], n = smoothed.length; for (let k = 1; k < n; k++) far.push(far[k - 1] + len(sub(smoothed[k], smoothed[k - 1])));
    const line = Array.from({ length: Z + 1 }, (_, j) => { const d = far[zero] + (j - K) * FINE, k = far.findIndex((q, e) => e && q >= d); return d <= 0 ? add(smoothed[0], unit(sub(smoothed[0], smoothed[Math.min(4, n - 1)])), -d) : k < 0 ? add(smoothed[n - 1], unit(sub(smoothed[n - 1], smoothed[Math.max(0, n - 5)])), d - far[n - 1]) : mix(smoothed[k - 1], smoothed[k], (d - far[k - 1]) / (far[k] - far[k - 1] || 1)); }); G.push(line);
  }
  const cell = (i, j) => i * (Z + 1) + j, round2 = (V, blend) => { const q = V.slice(); for (let i = 0; i <= X; i++) for (let j = 0; j <= Z; j++) { const near = [[i - 1, j], [i + 1, j], [i, j - 1], [i, j + 1]].filter(([x, y]) => x >= 0 && x <= X && y >= 0 && y <= Z); V[cell(i, j)] = blend(q[cell(i, j)], near.map(([x, y]) => q[cell(x, y)])); } };
  const S = G.flat(), ironed = (rounds) => { for (let r = 0; r < rounds; r++) round2(S, (p, near) => (near.length < 4 ? p : mix(p, near.reduce((t, q) => add(t, q, 0.25), [0, 0, 0]), 0.5))); };
  // a の手前の断面は、ならし終えた最初の断面を、turn の向きへ平行に移したもの
  const early = turn ? Math.max(0, Math.ceil((NEAR - from) / gap)) : 0, repeat = (V, move = (v) => v) => { for (let i = 0; i < early; i++) for (let j = 0; j <= Z; j++) V[cell(i, j)] = move(V[cell(early, j)], (early - i) * gap); };
  ironed(40); repeat(S, (p, far) => add(p, turn, far)); ironed(8);
  // ならした面の法線（手前向き）と、その裏側へ進んで bed に当たるまでの深さ
  const N = Array.from({ length: (X + 1) * (Z + 1) }, (_, h) => { const i = Math.floor(h / (Z + 1)), j = h % (Z + 1), n = unit(cross(sub(S[cell(Math.min(X, i + 1), j)], S[cell(Math.max(0, i - 1), j)]), sub(S[cell(i, Math.min(Z, j + 1))], S[cell(i, Math.max(0, j - 1))]))); return dot(n, w) > 0 || (Math.abs(dot(n, w)) < 0.2 && dot(n, top) * (j - K) > 0) ? n.map((q) => -q) : n; });
  for (let r = 0; r < 10; r++) round2(N, (n, near) => unit(near.reduce((t, q) => add(t, q), n))); repeat(N);
  const LEAD = 1.2, most = new Float64Array(S.length).fill(2.6); for (let h = 0; h < S.length; h++) { const p = add(S[h], N[h], LEAD), q = bed(p, S[h]); if (q) most[h] = Math.min(2.6, len(sub(q.p, p)) - LEAD - off); } repeat(most);
  const deep = Array.from(most); for (let i = 0; i < X; i++) for (let j = 0; j < Z; j++) for (const [x, y] of [[0.5, 0], [0, 0.5], [0.5, 0.5]]) { const q = [cell(i, j), cell(i + 1, j), cell(i, j + 1), cell(i + 1, j + 1)], f = (V) => mix(mix(V[q[0]], V[q[1]], x), mix(V[q[2]], V[q[3]], x), y), c = f(S), p = add(c, unit(f(N)), LEAD), g = bed(p, c); if (g) { const d = len(sub(g.p, p)) - LEAD - off; for (const k of q) deep[k] = Math.min(deep[k], d + 0.02); } }
  const limit = deep.slice(); for (let r = 0; r < 18; r++) round2(deep, (d, near) => near.reduce((t, q) => t + q, d) / (near.length + 1)), deep.forEach((d, h) => { deep[h] = Math.min(d, limit[h]); });
  const P = [], id = (i, j) => i * (Y + 1) + j, face = [];
  for (let i = 0; i <= X; i++) {
    // 押しつけたあとの断面に沿って長さを測り直し、節点を等しい間隔に並べる
    const line = Array.from({ length: Z + 1 }, (_, j) => add(S[cell(i, j)], N[cell(i, j)], -deep[cell(i, j)])), far = [0]; for (let j = 1; j <= Z; j++) far.push(far[j - 1] + len(sub(line[j], line[j - 1])));
    for (let j = 0; j <= Y; j++) { const d = far[K] - down + j * rise, k = Math.max(1, far.findIndex((q) => q >= d)), t = (d - far[k - 1]) / (far[k] - far[k - 1] || 1); P.push(mix(line[k - 1], line[k], t)); face.push(mix(N[cell(i, k - 1)], N[cell(i, k)], t)); }
  }
  const m = blank(), normal = (i, j) => { const n = unit(cross(sub(P[id(Math.min(X, i + 1), j)], P[id(Math.max(0, i - 1), j)]), sub(P[id(i, Math.min(Y, j + 1))], P[id(i, Math.max(0, j - 1))]))); return dot(n, face[id(i, j)]) < 0 ? n.map((q) => -q) : n; };
  for (let i = 0; i <= X; i++) for (let j = 0; j <= Y; j++) vertex(m, { p: P[id(i, j)], n: normal(i, j), c: color, uv: [(i - X / 2) * gap, (j - Y / 2) * rise] });
  for (let i = 0; i < X; i++) for (let j = 0; j < Y; j++) { const p = id(i, j), q = id(i + 1, j), r = id(i + 1, j + 1), t = id(i, j + 1); m.idx.push(p, q, r, p, r, t); }
  const corner = (x, y) => { const e = x < 0 && y < 0 ? round.low : round.all; return e - Math.hypot(Math.max(0, Math.abs(x) - (wide / 2 - e)), Math.max(0, Math.abs(y) - ((up + down) / 2 - e))); }, cut = clip(m, Array.from({ length: size(m) }, (_, i) => Math.min(corner(m.uv[2 * i], m.uv[2 * i + 1]), trim(m.uv[2 * i] + from + (X * gap) / 2, m.uv[2 * i + 1] + (Y * rise) / 2 - down)) + 1e-4)).mesh;
  const [x, y, z] = cut.idx; if (dot(cross(sub(at(cut.P[0], y), at(cut.P[0], x)), sub(at(cut.P[0], z), at(cut.P[0], x))), at(cut.N, x)) < 0) for (let i = 0; i < cut.idx.length; i += 3) [cut.idx[i + 1], cut.idx[i + 2]] = [cut.idx[i + 2], cut.idx[i + 1]];
  // 節点の間を補間した、布の上の点 p、法線 n、折れ目に沿う向き d、折れ目から離れる向き e
  const spot = (s, t) => { const x = Math.max(0, Math.min(X - 1e-6, (s - from) / gap)), y = Math.max(0, Math.min(Y - 1e-6, (t + down) / rise)), i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, [p, q, r, o] = [P[id(i, j)], P[id(i + 1, j)], P[id(i + 1, j + 1)], P[id(i, j + 1)]]; return { p: mix(mix(p, q, a), mix(o, r, a), b), n: unit(mix(mix(normal(i, j), normal(i + 1, j), a), mix(normal(i, j + 1), normal(i + 1, j + 1), a), b)), d: unit(mix(sub(q, p), sub(r, o), b)), e: unit(mix(sub(o, p), sub(r, q), a)) }; };
  // 頂点の座標（s：折れ目に沿った位置、t：折れ目からの高さ）
  const where = Array.from({ length: size(cut) }, (_, i) => [cut.uv[2 * i] + from + (X * gap) / 2, cut.uv[2 * i + 1] + ((Y * rise) / 2 - down)]);
  return { mesh: cut, spot, where, reach: { from, to: from + X * gap, up: Y * rise - down, down } };
}

/** 巻いた布の芯の半径と、1 周ごとに太くなる厚み（cm）。10 cm の長さで直径 1.1 cm になり、12 mm のトロッカーを通る。SHORT は、巻いた布の長さの比 */
const CORE = 0.12, PITCH = 0.085, SHORT = 0.9;

/** 巻いた布の軸に沿う、なめらかな折れ目。R は巻いた布の半径、even(x) は折れ目の位置 x の点と向き、fit(s) は布の位置 s を、詰めたあとの折れ目の位置に直す。wind(e) は、巻き始めから e だけ先の点の、芯からの距離と、芯のまわりの向き（e が負の点は、外側へもう一巻きした所にある） */
function spine({ spot, reach }, top) {
  const mid = (reach.from + reach.to) / 2, even = (s) => { const near = [-0.9, -0.45, 0, 0.45, 0.9].map((k) => spot(Math.max(reach.from, Math.min(reach.to, s + k)), top)), mean = (k) => near.reduce((t, q) => add(t, q[k], 0.2), [0, 0, 0]), n = unit(mean('n')), e = mean('e'); return { p: mean('p'), n, e: unit(sub(e, n.map((v) => v * dot(e, n)))) }; };
  const R = Math.sqrt(CORE ** 2 + (PITCH * (top + reach.down)) / Math.PI), wind = (e) => { const r = Math.sqrt(Math.max(CORE ** 2, R ** 2 - (PITCH * e) / Math.PI)); return [r, (2 * Math.PI * (R - r)) / PITCH]; };
  return { R, even, wind, fit: (s) => mid + SHORT * (s - mid) };
}

/** 上の縁から高さ top までは面に沿い、その先を 1 本に巻いた布の形。net は drape の返す値。room(s, t) は、布の上の点から、手前にある（剥離していない）腹膜までのすき間。巻いた布は、すき間の狭い所と両端で、面へ向けて薄くつぶす */
export function scroll(net, top, room = () => Infinity) {
  const { mesh, spot, where, reach } = net, { R, even, fit, wind } = spine(net, top), out = new Array(3 * where.length), STEP = 0.25, bins = Math.ceil((reach.to - reach.from) / STEP), at = (i) => reach.from + i * STEP;
  let low = Array.from({ length: bins + 1 }, (_, i) => Math.min(1, Math.max(0.2, (Math.min(...[0, 0.5, 1].map((k) => room(fit(at(i)), top - 2 * k * R))) - 0.05) / (2 * R)), 0.35 + 0.65 * ease(0, 2.2, at(i) - reach.from) * ease(0, 2.8, reach.to - at(i))));
  low = low.map((v, i) => Math.min(v, low[i - 1] ?? 1, low[i + 1] ?? 1)); for (let r = 0; r < 4; r++) low = low.map((v, i) => (2 * v + (low[i - 1] ?? v) + (low[i + 1] ?? v)) / 4);
  const thin = (s) => { const x = Math.max(0, Math.min(bins - 1e-6, (s - reach.from) / STEP)), i = Math.floor(x); return low[i] + (x - i) * (low[i + 1] - low[i]); };
  // 巻いた部分は、長さの向きに 1 割ほど詰める。面の上の点 s と、芯のまわりの向き f、芯からの距離 r から位置を求める
  const put = (s, r, f, lead) => { const q = even(fit(s)); return add(add(mix(spot(s, top).p, q.p, lead), q.n, (R - r * Math.cos(f)) * thin(s)), q.e, -r * Math.sin(f)); };
  where.forEach(([s, t], i) => {
    const e = top - t; if (e <= 0) { for (let k = 0; k < 3; k++) out[3 * i + k] = mesh.P[0][3 * i + k]; return; }
    const p = put(s, ...wind(e), ease(0, 0.6, e)); for (let k = 0; k < 3; k++) out[3 * i + k] = p[k];
  });
  return Object.assign(out, { core: (s) => put(s, 0, 0, 1) }); // core：巻いた布の軸の、折れ目に沿った位置 s の点
}

/** 巻いた布 roll を、軸の向きに外側へ far（cm）ずらした形。最後に収まる所より外側では、軸は way の点を順に通る。布は、しなりながら同じ道筋をたどるので、道筋にすき間があれば、まわりに触れない。運ぶ間は、壁から lift（cm）だけ浮かせ、両端をつぶさず、top より上の縁も一緒に巻いておく（clean：0 で最後の形、1 で丸く巻いたまま）。leave：最後の軸の外側端より、これだけ（cm）手前で、道筋へ曲がり始める。運ぶ途中の形（clean が 1）だけに使う */
export function slide(net, top, roll, way, far, { lift = 0, clean = 0, leave = 0 } = {}) {
  const { where, reach } = net, { R, even, fit, wind } = spine(net, top), FINE = 0.1, x0 = fit(reach.from), n = Math.round((fit(reach.to) - leave - x0) / FINE), rows = [];
  for (let i = 0; i <= n; i++) { const q = even(x0 + i * FINE); rows.push({ p: add(q.p, q.n, R), n: q.n, e: q.e, d: cross(q.n, q.e) }); }
  // 外側端の先：way の点を通る曲線の上を同じ間隔で進み、断面の向きを、ねじらずに運ぶ
  const hand = Math.sign(dot(rows[n].d, sub(rows[n].p, rows[n - 1].p))), knots = [rows[n - 8].p, rows[n].p, ...way], line = []; for (let i = 1; i + 1 < knots.length; i++) for (let k = 0; k < 40; k++) { const [a, b, c, d] = [knots[i - 1], knots[i], knots[i + 1], knots[Math.min(i + 2, knots.length - 1)]], t = k / 40; line.push(b.map((v, j) => 0.5 * (2 * v + (c[j] - a[j]) * t + (2 * a[j] - 5 * v + 4 * c[j] - d[j]) * t * t + (3 * v - a[j] - 3 * c[j] + d[j]) * t ** 3))); }
  for (let i = 1, gone = 0; i < line.length; i++) { const step = len(sub(line[i], line[i - 1])), d = unit(sub(line[i], line[i - 1])); for (; gone + step >= FINE; gone -= FINE) { const q = rows.at(-1), m = unit(add(q.n, d, -dot(d, q.n))), e = add(q.e, m, -dot(m, q.e)); rows.push({ p: mix(line[i - 1], line[i], (FINE - gone) / step), n: m, e: unit(add(e, d, -dot(d, e))), d: d.map((u) => u * hand) }); } gone += step; }
  const spotOf = (x) => { const v = Math.max(0, Math.min(rows.length - 1.001, (x - x0) / FINE)), i = Math.floor(v), a = rows[i], b = rows[i + 1], t = v - i; return { p: mix(a.p, b.p, t), n: unit(mix(a.n, b.n, t)), e: unit(mix(a.e, b.e, t)), d: unit(mix(a.d, b.d, t)) }; };
  return where.flatMap(([s, t], i) => { const x = fit(s), a = spotOf(x), b = spotOf(x + far), v = sub(at(roll, i), a.p), [r, f] = wind(top - t), o = mix([dot(v, a.n), dot(v, a.e), dot(v, a.d)], [-r * Math.cos(f), -r * Math.sin(f), 0], clean); return add(add(add(b.p, b.n, o[0] + lift), b.e, o[1]), b.d, o[2]); });
}
