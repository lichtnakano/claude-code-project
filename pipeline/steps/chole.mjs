// 胆嚢摘出術：胆嚢頸部の牽引、Calot 三角の剥離、胆嚢動脈・胆嚢管のクリップと切離、胆嚢床からの剥離、胆嚢の搬出
import { Stage, add, along, at, clip, clipShape, contour, cross, dashes, dot, ease, extend, len, mix, paint, pose, size, spin, spine, sub, unit } from './stage.mjs';
import { bury, carve, clear, cleave, even, foot, nearRim, shrink, tug } from './move.mjs';
import { surfaceGrid } from '../geometry/near.mjs';
import { chole as plan } from '../../src/procedures/chole.ts';

/** Calot 三角を見る視点（線を引く向きの基準） */
const EYE = [-2.2, 10.2, -7.5];
/** 胆嚢床の色（画面の値）：線維性の胆嚢板、透けて見える肝実質、凝固した所 */
const PLATE = paint(98, 54, 45), PALE = paint(120, 80, 65), LIVER = paint(82, 31, 29), CHAR = paint(48, 30, 25);
/** Rouvière 溝の天井と S4 の基部（肝十二指腸間膜の上端に接する所）を結ぶ線。EYE から見える面の上に引く */
const S4 = [-1.64, 5.95, -13.79];
/** 胆嚢頸部を、右季肋部の鉗子で外側・尾側へ引く。手順 4 から先の形は、すべてこの牽引を加えたもの */
const pull = tug([-5.9, 5.4, -9.7], 3.2, [-0.42, -0.06, 0.38]);

/** なめらかなむら（−1〜1） */
const noise = (p, f) => (Math.sin(f * p[0] + 1.3 * Math.sin(f * 0.7 * p[1])) + Math.sin(f * 1.1 * p[1] + 1.7 * Math.sin(f * 0.6 * p[2])) + Math.sin(f * 0.9 * p[2] + 1.1 * Math.sin(f * 0.8 * p[0]))) / 3;

/** 剥離した面：もとの面 m のうち、値 f（cm）が正の範囲を写し取り、色を付ける。縁へ向けて、まわりの色に近づける。形 0 は面の下に沈めた形、形 1 は high cm 浮かせた形で、中央から先に現れる */
function rawSurface(m, f, high) {
  const q = clip({ ...m, tag: Array.from(f) }, f).mesh, deep = q.tag; q.part = q.blend = null;
  const skin = pose(q, 0, (p, i) => add(p, at(q.N, i), -0.14 - 0.06 * (1 - ease(0, 0.3, deep[i]))), (_, p, i) => { const a = noise(p, 3.1), b = noise([p[1], p[2], p[0]], 7.3), c = noise([p[2], p[0], p[1]], 5.2); return mix(mix(mix(mix(PLATE, PALE, ease(-0.2, 0.7, c)), LIVER, 0.85 * ease(0.05, 0.7, a)), CHAR, 0.8 * ease(0.5, 0.95, b)), LIVER, 0.7 * (1 - ease(0, 0.16, deep[i]))); });
  return extend(skin, [(_, i) => add(at(q.P[0], i), at(q.N, i), high)]);
}

/** ポート id から点 p へ向かう器具の軸の向き */
const shaft = (id, p) => unit(sub(p, plan.ports.find((q) => q.id === id).at));

export function chole(base) {
  const S = new Stage(base).point('segment4Base', S4, 'lift'); lines(S, base.landmarks.lift.rouviereSulcus);
  S.state('taut', 'lift'); for (const s of ['slit', 'node', 'artery1', 'artery2', 'artery3', 'artery', 'duct1', 'duct2', 'duct3', 'duct', 'peel', 'fold', 'bed', 'away', 'done']) S.state(s, 'cvs');
  const held = ['taut', 'slit', 'cvs', 'node', 'artery1', 'artery2', 'artery3', 'artery', 'duct1', 'duct2', 'duct3', 'duct'], rest = ['peel', 'fold', 'bed', 'away', 'done'], all = (list, k) => Object.fromEntries(list.map((s) => [s, k]));

  // 胆嚢：挙上した形から、頸部を引いた形、胆嚢床から剥がす途中の 2 つの形と終わりの形、術野の外へ運ぶ形、トロッカーから引き出した形（1 点に集める）を作る
  S.edit('gallbladder', (m) => extend(m, [pull])); const sac = S.wear('gallbladder', all(held, 2)).take('gallbladder', 'cvs'), axis = spine(sac, [-4.8, 11.3, -12.2]), fold = hinge(axis);
  const port = plan.ports.find((q) => q.id === 'AAL').at, way = unit(sub(port, axis.path[2])), exit = add(port, way, -0.3), leave = [fold(30, 0.5, 0.92), fold(50, 0.32, 0.8), fold(64, 0.2, 0.72)], ride = (m) => extend(extend(m, leave, m.P.length - 1), [(p) => add(p, way, 7.5), () => exit]);
  S.edit('gallbladder', ride).wear('gallbladder', { peel: 3, fold: 4, bed: 5, away: 6, done: 7 });

  // 肝十二指腸間膜：Calot 三角をおおう部分を、頸部の側から寄せて、内側の断面まで開く
  const sleeve = retract(S); S.wear('hepatoduodenalLig', { ...all(held, 4), taut: 2, slit: 3, ...all(rest, 5) });

  // 奥に隠れている胆嚢管・胆嚢動脈・リンパ節。頸部を引いた状態では、間膜か胆嚢の表面の下に隠れた形（最後の形）にしておく
  const covers = [foot(sac), sleeve], veil = (m) => extend(m, [shrink(m, covers)], 0), whole = (id) => pose(S.take(id, 'cvs'), 0, pull);
  const cut = (id, from, { at: s, gap, marks, size: shape, names }) => {
    const m = whole(id), line = spine(m, from), clips = marks.map((k) => { const { o, d } = along(line, k), a = shaft('EPI', o); return { s: k, o, d, a, p: unit(cross(a, d)) }; }), { near, far } = cleave(m, line, { cut: s, gap, marks: clips }), n = near.P.length;
    const steps = { ...all(held.slice(0, held.indexOf(names[0])), 0), [names[0]]: 1, [names[1]]: 2, [names[2]]: 3 }, later = held.slice(held.indexOf(names[2]) + 1), tail = ride(far);
    S.drop(id, ...held, ...rest).put(id, veil(near), { ...steps, ...all([...later, ...rest], n - 1), taut: n }).put(id, veil(tail), { ...steps, ...all(later, n - 1), peel: n, fold: n + 1, bed: n + 2, away: n + 3, done: n + 4, taut: tail.P.length });
    clips.forEach((c, i) => { const own = clipShape(c.o, null, c.p, { ...shape, along: c.a }), from = [...names, ...later].slice(i), stay = c.s < s; S.put('clip', stay ? own : ride(own), { ...all(from, 0), ...(stay ? all(rest, 0) : { peel: 1, fold: 2, bed: 3, away: 4, done: 5 }) }); });
    return { line, clips, cut: along(line, s) };
  };
  const artery = cut('cysticArtery', pull([-2.3, 3.81, -12.53]), { at: 1.7, gap: 0.26, marks: [1.05, 1.33, 2.05], size: {}, names: ['artery1', 'artery2', 'artery3'] });
  const duct = cut('cysticDuct', pull([-1.3, 3.9, -10.9]), { at: 1.95, gap: 0.3, marks: [1.25, 1.58, 2.35], size: { long: 0.85 }, names: ['duct1', 'duct2', 'duct3'] });
  // 胆嚢管リンパ節は、動脈の切離線の手前から、胆嚢の側へよける
  const own = whole('cysticNode'), c = Array.from({ length: size(own) }, (_, i) => at(own.P[0], i)).reduce((t, p) => add(t, p, 1 / size(own)), [0, 0, 0]), shift = add(sub(along(artery.line, 2.62).o, c), [-0.05, -0.28, 0.3]), node = ride(extend(own, [(p) => add(p, shift)]));
  S.drop('cysticNode', ...held, ...rest).put('cysticNode', veil(node), { ...all(held, 1), taut: node.P.length, slit: 0, cvs: 0, peel: 2, fold: 3, bed: 4, away: 5, done: 6 });

  // 胆嚢床：挙上時に胆嚢が接している所と、原本で胆嚢板の色が付いている所。Rouvière 溝の手前で止める
  const liver = S.take('liver', 'cvs'), fit = foot(sac, 1.5), { rouviereSulcus: groove, cysticPlate } = base.landmarks.cvs;
  const near = even(liver, Array.from({ length: size(liver) }, (_, i) => { const p = at(liver.P[0], i), t = at(liver.C[0], i); return Math.max(Math.min(0.36 - (fit(p)?.d ?? 1.5), 0.6 * (len(sub(p, groove)) - 1.05)), Math.min(0.4 * ease(72, 100, t[0] + t[1] + t[2]) - 0.05, 2.3 - len(sub(p, cysticPlate)))); }), 4);
  S.put('gallbladderBed', rawSurface(liver, near, 0.02), { duct: 0, ...all(rest, 1) });
  return { artery, duct };
}

/** 胆嚢の軸 axis のうち、底部からの割合 lo〜hi の間で、頸部の側を患者の右へ angle 度折り返す写像を返す関数 */
function hinge(axis) {
  const { path, gap } = axis, n = path.length, all = (n - 1) * gap, down = unit(sub(path.at(-10), path[10])), bend = unit(cross(down, unit([-0.25, 0.15, 0.87])));
  const place = (p) => { let best = 0, least = Infinity; for (let i = 1; i < n; i++) { const u = sub(path[i], path[i - 1]), t = Math.max(0, Math.min(1, dot(sub(p, path[i - 1]), u) / dot(u, u))), e = len(sub(p, mix(path[i - 1], path[i], t))); if (e < least) { least = e; best = i - 1 + t; } } return best; };
  return (angle, lo, hi) => {
    const turn = (s) => ease(lo, hi, s / all), R = (v, w) => spin(v, [0, 0, 0], bend, ((angle * Math.PI) / 180) * w), moved = [path[0]]; for (let i = 1; i < n; i++) moved.push(add(moved[i - 1], R(sub(path[i], path[i - 1]), turn((i - 0.5) * gap))));
    return (p) => { const s = place(p), i = Math.min(n - 2, Math.floor(s)), o = mix(path[i], path[i + 1], s - i), q = mix(moved[i], moved[i + 1], s - i); return add(q, R(sub(p, o), turn(s * gap))); };
  };
}

/**
 * 肝十二指腸間膜に、頸部を引いた形（2）、頸部から半ばまで片付けた形（3）、内側の縁まで片付けた形（4）、胆嚢床の縁の帯も沈めた形（5）を加える。
 * 胆嚢と肝臓の境に沿う細い帯（漿膜の折り返し）は、胆嚢床の剥離まで残す。返す値は、頸部を引いた形への最近点の関数
 */
function retract(S) {
  const inner = foot(S.take('hepatoduodenalLigCut', 'cvs')), sac = foot(S.take('gallbladder', 'lift'), 4), liver = foot(S.take('liver', 'cvs'), 1); let body = null;
  S.edit('hepatoduodenalLig', (m) => {
    // 片付ける範囲：原本の切離後の面までの距離 w が正の所。このうち b が正の所は、胆嚢と肝臓の境に帯として残す
    const n = size(m), w = even(m, Array.from({ length: n }, (_, i) => (inner(at(m.P[1], i))?.d ?? 2) - 0.12), 2), b = Array.from({ length: n }, (_, i) => { const p = at(m.P[1], i); return Math.max(p[1] - 5.72, -4.98 - p[0]); });
    const open = clip({ ...m, P: [m.P[1]], C: [m.C[1]] }, w), ring = nearRim(open.mesh, open.rim), { mesh, side } = carve(m, w, b), lift = (i) => at(mesh.P[1], i);
    const free = Array.from({ length: size(mesh) }, (_, i) => i).filter((i) => side[i] === 1), roll = clear(ring, (p) => sac(p)?.d ?? 4, [[-2.05, 4.05, -11.75], [-4.6, 5.1, -10.9]], free.map(lift));
    const under = bury([sac], 0.1), half = roll(0.5), all = roll(0), move = (f) => (_, i) => { const p = lift(i); return pull(side[i] === 1 ? f(p) : side[i] === 2 && f === all && p[1] < 6.4 ? under(p) : p); };
    const q = extend(extend(mesh, [(_, i) => pull(lift(i)), move(half), move(all)]), [(p, i) => { if (side[i] !== 2) return p; const h = liver(p); return h ? add(h.p, h.n, -0.12) : p; }]);
    body = { ...q, P: [q.P[2]], C: [q.C[2]] }; return q;
  });
  S.drop('hepatoduodenalLigCut', ...S.base.states); return foot(body);
}

/** 胆嚢を挙上した状態に、安全線（R4U 線）と、漿膜の切開線を引く。切開線は、胆嚢の頸部を横切り、体部の内側縁に沿って底部の側へ向かう */
function lines(S, groove) {
  const see = S.cast(S.shapes('lift', ['liver', 'gallbladder', 'hepatoduodenalLig', 'duodenum'])), safe = Array.from({ length: 90 }, (_, i) => see(EYE, mix(groove, S4, i / 89))).filter(Boolean);
  const sac = S.take('gallbladder', 'lift'), grid = surfaceGrid(S.shapes('lift', ['hepatoduodenalLig']), 1), axis = spine(sac, [-4.8, 11.3, -12.2]), neck = axis.path.at(-1), look = unit(sub(neck, EYE)), right = unit([-look[2], 0, look[0]]), front = (p, n) => dot(n, unit(sub(EYE, p))), apart = (p) => grid.distance(...p, '', 1) - 0.22;
  const line = contour(sac, Array.from({ length: size(sac) }, (_, i) => { const p = at(sac.P[0], i); return Math.min(front(p, at(sac.N, i)) - 0.35, 2 * apart(p)); }))[0], middle = (p) => axis.path.reduce((a, b) => (len(sub(b, p)) < len(sub(a, p)) ? b : a));
  const cut = line.filter(({ p }) => len(sub(p, neck)) < 4.6 && (Math.abs(apart(p)) < 0.05 || dot(sub(p, middle(p)), right) > 0.3));
  for (const [id, way] of [['safetyLine', safe], ['incisionLine', cut]]) S.put(id, extend(dashes(way, EYE), [pull]), { lift: 0, taut: 1, slit: 1 });
}
