// 胆嚢摘出術：胆嚢動脈・胆嚢管のクリップと切離、胆嚢床からの剥離、摘出後の胆嚢床
import { Stage, add, along, at, clip, contour, cross, dashes, divide, dot, ease, len, mix, paint, pose, size, spin, spine, sub, unit } from './stage.mjs';
import { surfaceGrid } from '../geometry/near.mjs';

/** Calot 三角を見る視点（クリップを挟む向きの基準） */
const EYE = [-2.2, 10.2, -7.5];
/** 胆嚢床の色（画面の値）：線維性の胆嚢板、透けて見える肝実質、凝固した所 */
const PLATE = paint(98, 54, 45), PALE = paint(120, 80, 65), LIVER = paint(82, 31, 29), CHAR = paint(48, 30, 25);

/** なめらかなむら（−1〜1） */
const noise = (p, f) => (Math.sin(f * p[0] + 1.3 * Math.sin(f * 0.7 * p[1])) + Math.sin(f * 1.1 * p[1] + 1.7 * Math.sin(f * 0.6 * p[2])) + Math.sin(f * 0.9 * p[2] + 1.1 * Math.sin(f * 0.8 * p[0]))) / 3;

/** 面の上の値 f を、隣どうしの平均でならす */
function even(m, f, rounds) { const key = new Map(), n = size(m), twin = Int32Array.from({ length: n }, (_, i) => { const k = at(m.P[0], i).map((v) => Math.round(v * 1e3)).join(); if (!key.has(k)) key.set(k, i); return key.get(k); }); let q = Float64Array.from(f); for (let r = 0; r < rounds; r++) { const sum = q.slice(), count = new Float64Array(n).fill(1); for (let i = 0; i < m.idx.length; i += 3) for (let k = 0; k < 3; k++) { const a = twin[m.idx[i + k]], b = twin[m.idx[i + ((k + 1) % 3)]]; sum[a] += q[b]; count[a]++; sum[b] += q[a]; count[b]++; } q = Float64Array.from({ length: n }, (_, i) => sum[twin[i]] / count[twin[i]]); } return q; }

/** 剥離した面：もとの面 m のうち、値 f（cm）が正の範囲を high cm 浮かせて写し取り、色を付ける。縁へ向けて、まわりの色に近づける */
function rawSurface(m, f, high) {
  const q = clip({ ...m, tag: Array.from(f) }, f).mesh, deep = q.tag; q.part = q.blend = null;
  return pose(q, 0, (p, i) => add(p, at(q.N, i), high), (_, p, i) => { const a = noise(p, 3.1), b = noise([p[1], p[2], p[0]], 7.3), c = noise([p[2], p[0], p[1]], 5.2); return mix(mix(mix(mix(PLATE, PALE, ease(-0.2, 0.7, c)), LIVER, 0.85 * ease(0.05, 0.7, a)), CHAR, 0.8 * ease(0.5, 0.95, b)), LIVER, 0.7 * (1 - ease(0, 0.16, deep[i]))); });
}

/** 器具を、腹壁の挿入点（先端から reach cm）を支点に、先端が from から to へ移るように動かす */
function aim(m, from, to, tail, reach = 15) { const v = unit(sub(from, tail)), port = add(from, v, -reach), w = unit(sub(to, port)), a = cross(v, w), r = Math.asin(Math.min(1, len(a))), go = sub(to, add(port, w, reach)); return pose(m, 0, (p) => add(spin(p, port, unit(a), r), go)); }

/** Rouvière 溝の天井と S4 の基部（肝十二指腸間膜の上端に接する所）を結ぶ線。EYE から見える面の上に引く */
const S4 = [-1.64, 5.95, -13.79];

export function chole(base) {
  lines(new Stage(base).point('segment4Base', S4, 'lift'), base.landmarks.lift.rouviereSulcus);
  const S = new Stage(base).state('artery', 'cvs').state('duct', 'cvs').state('bed', 'cvs').state('done', 'cvs');
  const artery = S.take('cysticArtery', 'cvs'), trunk = spine(artery, [-2.3, 3.81, -12.53]), a = divide(artery, trunk, { cut: 1.7, gap: 0.26, clips: [1.05, 1.33, 2.05], front: unit(sub(EYE, trunk.path[15])) });
  const duct = S.take('cysticDuct', 'cvs'), line = spine(duct, [-1.3, 3.9, -10.9]), d = divide(duct, line, { cut: 1.95, gap: 0.3, clips: [1.25, 1.58, 2.35], front: unit(sub(EYE, line.path[19])), clipSize: { long: 0.85 } });

  // 胆嚢を、底部の近くで折り返して患者の右へ倒し、肝臓から離す
  const liver = S.take('liver', 'cvs'), sac = S.take('gallbladder', 'cvs'), axis = spine(sac, [-4.8, 11.3, -12.2]), all = (axis.path.length - 1) * axis.gap;
  const held = surfaceGrid([{ id: 'g', pos: sac.P[0], idx: sac.idx }], 1.5);
  // 胆嚢床の範囲：挙上時に胆嚢が接している所と、原本で胆嚢板の色が付いている所。Rouvière 溝の手前で止める
  const { rouviereSulcus: groove, cysticPlate } = base.landmarks.cvs, near = even(liver, Array.from({ length: size(liver) }, (_, i) => { const p = at(liver.P[0], i), c = at(liver.C[0], i); return Math.max(Math.min(0.36 - held.distance(...p, '', 1.5), 0.6 * (len(sub(p, groove)) - 1.05)), Math.min(0.4 * ease(72, 100, c[0] + c[1] + c[2]) - 0.05, 2.3 - len(sub(p, cysticPlate)))); }), 4), floor = rawSurface(liver, near, 0.02);
  const down = unit(sub(axis.path.at(-10), axis.path[10])), pull = unit([-0.6, 0.1, 0.8]), bend = unit(cross(down, pull)), angle = Math.acos(dot(down, pull)), turn = (s) => ease(0.2, 0.7, s / all), R = (v, w) => spin(v, [0, 0, 0], bend, angle * w), steps = axis.path.length, moved = [axis.path[0]]; for (let i = 1; i < steps; i++) moved.push(add(moved[i - 1], R(sub(axis.path[i], axis.path[i - 1]), turn((i - 0.5) * axis.gap))));
  const place = (p) => { let best = 0, least = Infinity; for (let i = 1; i < steps; i++) { const u = sub(axis.path[i], axis.path[i - 1]), t = Math.max(0, Math.min(1, dot(sub(p, axis.path[i - 1]), u) / dot(u, u))), e = len(sub(p, mix(axis.path[i - 1], axis.path[i], t))); if (e < least) { least = e; best = i - 1 + t; } } return best; };
  const swing = (p) => { const s = place(p), i = Math.min(steps - 2, Math.floor(s)), o = mix(axis.path[i], axis.path[i + 1], s - i), q = mix(moved[i], moved[i + 1], s - i); return add(q, R(sub(p, o), turn(s * axis.gap))); };
  const both = (m, f = swing) => { const q = pose(m, 0, f); return { ...m, P: [m.P[0], q.P[0]], C: [m.C[0], q.C[0]] }; };
  S.drop('cysticArtery', 'artery', 'duct', 'bed', 'done').drop('cysticDuct', 'duct', 'bed', 'done').drop('gallbladder', 'bed', 'done');
  const stay = { artery: 0, duct: 0, bed: 0, done: 0 }, go = { artery: 0, duct: 0, bed: 1 }, later = { duct: 0, bed: 0, done: 0 }, leave = { duct: 0, bed: 1 };
  S.put('cysticArtery', a.near, stay).put('clip', a.nearClips, stay).put('cysticArtery', both(a.far), go).put('clip', both(a.farClips), go);
  S.put('cysticDuct', d.near, later).put('clip', d.nearClips, later).put('cysticDuct', both(d.far), leave).put('clip', both(d.farClips), leave);
  S.put('gallbladder', pose(sac, 0, swing), { bed: 0 }).put('gallbladderBed', floor, { bed: 0, done: 0 });
  // 胆嚢管リンパ節は、動脈の切離線の手前から、胆嚢の側へよける
  const node = S.take('cysticNode', 'cvs'), c = Array.from({ length: size(node) }, (_, i) => at(node.P[0], i)).reduce((t, p) => add(t, p, 1 / size(node)), [0, 0, 0]), o = along(trunk, 2.62).o, shift = add(sub(o, c), [-0.05, -0.28, 0.3]), aside = pose(node, 0, (p) => add(p, shift));
  S.drop('cysticNode', 'artery', 'duct', 'bed', 'done').put('cysticNode', both(aside), { artery: 0, duct: 0, bed: 1 });
  const hold = S.take('graspInfundibulum', 'cvs'), tip = [-6.35, 5.62, -9.8]; S.drop('graspFundus', 'done').drop('graspInfundibulum', 'bed', 'done').put('graspInfundibulum', { ...aim(hold, tip, swing(tip), [-13.85, 19.63, 9.64]), uv: null }, { bed: 0 });
}

/** 胆嚢を挙上した状態に、安全線（R4U 線）と、漿膜の切開線を引く。切開線は、胆嚢の頸部を横切り、体部の内側縁に沿って底部の側へ向かう */
function lines(S, groove) {
  const see = S.cast(S.shapes('lift', ['liver', 'gallbladder', 'hepatoduodenalLig', 'duodenum'])), safe = Array.from({ length: 90 }, (_, i) => see(EYE, mix(groove, S4, i / 89))).filter(Boolean); S.put('safetyLine', dashes(safe, EYE), { lift: 0 });
  const sac = S.take('gallbladder', 'lift'), grid = surfaceGrid(S.shapes('lift', ['hepatoduodenalLig']), 1), axis = spine(sac, [-4.8, 11.3, -12.2]), neck = axis.path.at(-1), look = unit(sub(neck, EYE)), right = unit([-look[2], 0, look[0]]), front = (p, n) => dot(n, unit(sub(EYE, p))), apart = (p) => grid.distance(...p, '', 1) - 0.22;
  const line = contour(sac, Array.from({ length: size(sac) }, (_, i) => { const p = at(sac.P[0], i); return Math.min(front(p, at(sac.N, i)) - 0.35, 2 * apart(p)); }))[0], middle = (p) => axis.path.reduce((a, b) => (len(sub(b, p)) < len(sub(a, p)) ? b : a));
  S.put('incisionLine', dashes(line.filter(({ p }) => len(sub(p, neck)) < 4.6 && (Math.abs(apart(p)) < 0.05 || dot(sub(p, middle(p)), right) > 0.3)), EYE), { lift: 0 });
}
