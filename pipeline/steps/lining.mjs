// 剥離した腹膜の裏打ち。腹膜の裏に付いて一緒に持ち上がる、腹膜外の疎性結合組織と脂肪の層で、剥離した所では薄く、まだ剥離していない所では壁まで届く厚みにする。
// 腹膜と同じ三角形の並びを裏返して使うので、腹膜がどの形になっても、裏側に付いて動く
import { plant } from '../geometry/tree.mjs';
import { add, at, blank, cross, dot, ease, len, mix, size, sub, unit, vertex } from './mesh.mjs';
import { facing, steady } from './orifice.mjs';

/** 剥離した所での厚み（cm）、切開縁へ向けて薄くする幅（cm）、隣り合う頂点の間での厚みの傾きの上限。傾きに上限がないと、剥離した所としていない所の境目で、裏打ちが尖る */
const THIN = 0.07, TAPER = 0.3, SLOPE = 0.5;

/** ならした値（まわりの頂点との平均を rounds 回） */
function calm(link, v, rounds) { let q = v; for (let r = 0; r < rounds; r++) q = q.map((x, i) => { const s = x.map((c) => 2 * c); let z = 2; for (const j of link[i]) { for (let k = 0; k < s.length; k++) s[k] += q[j][k]; z++; } return s.map((c) => c / z); }); return q; }

/**
 * sheet：腹膜（形は、段階の順）、flap：膜の計算（Flap）、wall：下にある壁（shapes の返す値）、loose：段階ごとの、頂点の剥離の割合（粒子ごと）、
 * color：頂点の位置（平らな形）を渡すと、部分の番号 part、色 c、脂肪の割合 blend を返す関数
 */
export function lining(sheet, flap, wall, loose, color) {
  const n = size(sheet), { of, rep, idx: I } = flap, count = rep.length, link = Array.from({ length: count }, () => new Set()), { tree } = plant(wall), self = plant([{ pos: flap.sheet.P[1], idx: sheet.idx, nrm: facing({ idx: sheet.idx, P: [flap.sheet.P[1]] }) }]); for (let t = 0; t < I.length; t += 3) for (let k = 0; k < 3; k++) { const a = I[t + k], b = I[t + ((k + 1) % 3)]; link[a].add(b); link[b].add(a); }
  const flat = { idx: sheet.idx, P: [flap.sheet.P[1]] }, deep = Array.from(of, (i) => flap.deep[i]), up = steady(flat, 0, deep), thick = calm(link, rep.map((v, i) => { const p = at(flat.P[0], v), e = at(up, v).map((x) => -x); const h = flap.deep[i] > 0.2 ? THIN : tree.ray(...p, ...e, 0, 0.8) ? Math.max(THIN, tree.d + 0.04) : 0.35; return [self.tree.ray(...add(p, e, 0.03), ...e, 0, 2.5 * h) ? Math.min(h, 0.4 * (self.tree.d + 0.03)) : h]; }), 3).map((v) => v[0]); // ひだでは、反対側の面を突き抜けないように、面どうしの間の 4 割までとする
  const last = sheet.P.length - 1, forms = sheet.P.map((P, k) => { // 最後の、閉じ終えた形では裏打ちは見えない。陥凹のあった所では面が細かく波打つので、少し深くへ置く
     const N = steady({ idx: sheet.idx, P: [P] }, 0, deep), smooth = calm(link, rep.map((v) => at(N, v)), 2).map(unit), own = plant([{ pos: P, idx: sheet.idx, nrm: P }]).tree;
     const full = rep.map((v, i) => { const w = loose[k][i]; return mix([thick[i]], [THIN], w)[0] * (1 - w + w * ease(0, TAPER, flap.cut[i])) + (k === last ? 0.14 * flap.deep[i] : 0); });
     const gentle = (rounds) => { for (let r = 0; r < rounds; r++) for (let i = 0; i < count; i++) for (const j of link[i]) full[i] = Math.min(full[i], full[j] + SLOPE * len(sub(at(P, rep[i]), at(P, rep[j])))); }; gentle(12);
     // 引き上げて折れた所では、裏どうしが近づく。腹膜の表側へ突き抜けないように、形ごとに、頂点と三角形の中心が腹膜の裏側に収まる厚みまで減らす
     const nrm = facing({ idx: sheet.idx, P: [P] }), spot = (i) => add(at(P, rep[i]), smooth[i], -full[i]), T = sheet.idx.length / 3, over = (p) => { if (!own.near(...p, 1)) return -1; const { t, v, w } = own, q = [0, 1, 2].map((j) => sheet.idx[3 * t + j]), share = [1 - v - w, v, w], n = unit([0, 1, 2].map((c) => q.reduce((z, j, m) => z + share[m] * nrm[3 * j + c], 0))); return [0, 1, 2].reduce((z, c) => z + (p[c] - q.reduce((y, j, m) => y + share[m] * P[3 * j + c], 0)) * n[c], 0); };
     for (let r = 0; r < 9; r++) for (let i = 0; i < count; i++) if (full[i] > 0.006 && over(spot(i)) > -0.3 * full[i]) full[i] *= 0.7;
     for (let r = 0; r < 7; r++) for (let t = 0; t < T; t++) { const q = [0, 1, 2].map((j) => of[sheet.idx[3 * t + j]]), s = q.map(spot); if (over([0, 1, 2].map((c) => (s[0][c] + s[1][c] + s[2][c]) / 3)) > -0.003) for (const i of q) full[i] = Math.max(0.004, 0.7 * full[i]); }
     gentle(12); return Array.from({ length: n }, (_, v) => add(at(P, v), smooth[of[v]], -full[of[v]])); });
  const o = { ...blank({ ...sheet, part: [], blend: [] }), C: [[]], P: forms.map((f) => f.flat()), N: facing(flat).map((x) => -x), idx: [] }; for (let v = 0; v < n; v++) { const { part, c, blend } = color(at(flat.P[0], v), of[v]); o.C[0].push(...c); o.part.push(part); o.blend.push(blend); } o.uv = sheet.uv.slice(); o.C = forms.map(() => o.C[0]);
  for (let t = 0; t < sheet.idx.length; t += 3) o.idx.push(sheet.idx[t], sheet.idx[t + 2], sheet.idx[t + 1]); return o;
}

/**
 * 切開縁の、動かない側（上の縁）から壁までの断面。path は縁に沿った点 p と法線 n の列。parts・colors・blends は、縁の側から壁の側への 3 段、inner は、剥がす側の腹膜の上の点。
 * 真下（法線の逆向き）に壁があれば、そこまでまっすぐ下ろす。壁の縁が切開線より手前で終わっている所では、いちばん近い壁の縁の少し先まで斜めに延ばして、壁との間にすき間を残さない
 */
export function brink(path, wall, { parts, colors, blends, inner }) {
  const m = { ...blank(), part: [], blend: [] }, { tree } = plant(wall); let far = 0;
  const ends = path.map(({ p, n }) => {
    const down = n.map((v) => -v); if (tree.ray(...p, ...down, 0, 0.45)) return down.map((v) => v * (tree.d + 0.05));
    const from = add(p, down, 0.3); if (!tree.near(...from, 1.5)) return down.map((v) => v * 0.35); const { t, v, w, tri } = tree, q = [0, 1, 2].map((k) => tri[9 * t + k] + v * tri[9 * t + 3 + k] + w * tri[9 * t + 6 + k]); return add(sub(q, p), unit(sub(q, add(p, down, 0.1))), 0.25);
  });
  // 長さと向きの急な変化は、前後 3 点の平均でならす。平均で短くなった所は、もとの長さに合わせる
  const soft = ends.map((e, i) => { const own = ends.slice(Math.max(0, i - 3), i + 4), o = [0, 1, 2].map((k) => own.reduce((s, v) => s + v[k], 0) / own.length), long = len(o) || 1; return o.map((v) => v * Math.max(1, dot(e, o) > 0 ? len(e) / long : 1)); });
  const sides = path.map(({ n }, i) => unit(cross(n, sub(path[Math.min(path.length - 1, i + 1)].p, path[Math.max(0, i - 1)].p)))), out = Math.sign(sides.reduce((s, v, i) => s + dot(v, sub(path[i].p, inner)), 0));
  // 縁の 0.13 cm 外側から始めて、動かない側の腹膜の下へ差し込む。腹膜の縁は、三角形の並びの都合で切開線から 0.1 cm まで離れる所があるので、そのすき間もふさぐ
  const rows = path.map(({ p, n }, i) => { if (i) far += len(sub(p, path[i - 1].p)); const long = len(soft[i]), row = (q, t, k) => vertex(m, { p: q, n: sides[i], c: colors[k], part: parts[k], blend: blends[k], uv: [far, t * long] }); return [row(add(add(p, sides[i], 0.13 * out), n, -0.025), -0.13 / long, 0), ...[0, 0.35, 1].map((t, k) => row(add(p, soft[i], t), t, k))]; });
  rows.slice(1).forEach((b, i) => { const a = rows[i]; for (let k = 0; k < 3; k++) m.idx.push(a[k], b[k], b[k + 1], a[k], b[k + 1], a[k + 1]); }); return m;
}

/** 開いた縁を、面に沿って外へ wide cm 延ばした帯。先へ行くほど、面の裏側へ sink cm まで沈める。share は、点を渡すと、延ばす割合（0〜1）を返す関数。0 の所は延ばさない */
export function skirt(m, { wide, sink, share }) {
  const n = size(m), first = new Map(), same = Array.from({ length: n }, (_, i) => { const k = at(m.P[0], i).map((v) => Math.round(v * 2e3)).join(); if (!first.has(k)) first.set(k, i); return first.get(k); }), open = new Map(), way = new Map(), o = { ...blank(), part: [], blend: [] };
  for (let i = 0; i < m.idx.length; i++) { const a = m.idx[i], b = m.idx[i % 3 === 2 ? i - 2 : i + 1], c = m.idx[i - (i % 3) + ((i + 2) % 3)], k = [same[a], same[b]].sort((x, y) => x - y).join(); open.set(k, open.has(k) ? null : [a, b, c]); }
  const rim = [...open.values()].filter((e) => e && same[e[0]] !== same[e[1]]), spot = (i) => at(m.P[0], i), uv = (i) => [m.uv[2 * i], m.uv[2 * i + 1]];
  for (const [a, b, c] of rim) { const e = unit(sub(spot(b), spot(a))), g = sub(spot(a), spot(c)), h = add(g, e, -dot(g, e)), l = len(h) || 1, back = sub(spot(b), spot(a)), t = dot(g, back) / (dot(back, back) || 1); // 縁に垂直で、三角形の外へ向かう向き。展開図の座標も、同じ割合で延ばす
    const du = [0, 1].map((k) => (uv(a)[k] - uv(c)[k] - t * (uv(b)[k] - uv(a)[k])) / l); for (const v of [a, b]) { const w = way.get(same[v]) ?? { d: [0, 0, 0], u: [0, 0], n: 0 }; way.set(same[v], { d: add(w.d, h, 1 / l), u: [w.u[0] + du[0], w.u[1] + du[1]], n: w.n + 1 }); } }
  const rows = new Map(), row = (i) => { if (!rows.has(i)) { const { d, u, n: many } = way.get(same[i]), p = spot(i), f = at(m.N, i), r = share(p), color = at(m.C[0], i); rows.set(i, [0, 0.5, 1].map((t) => vertex(o, { p: add(add(p, unit(d), t * wide * r), f, -t * t * sink * r), n: f, c: color, uv: [0, 1].map((k) => uv(i)[k] + (u[k] / many) * t * wide * r), part: m.part?.[i] ?? 0, blend: m.blend?.[i] ?? 0 }))); } return rows.get(i); };
  for (const [a, b] of rim) { if (share(spot(a)) <= 0 && share(spot(b)) <= 0) continue; const p = row(a), q = row(b); for (let k = 0; k < 2; k++) o.idx.push(p[k], p[k + 1], q[k + 1], p[k], q[k + 1], q[k]); } return o;
}
