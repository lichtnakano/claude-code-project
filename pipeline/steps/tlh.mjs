// 子宮全摘術：子宮円索・卵巣提索の切離、膀胱子宮窩腹膜の切開線、子宮動静脈の処理、腟管の切開線、腟断端の閉鎖
import { COLOR, Stage, add, along, at, dashes, divide, len, merge, mix, reroute, running, size, smooth, spine, sub, trail, unit } from './stage.mjs';
import { flush, lips, plug, profile, web } from './cuff.mjs';
import { islands, tighten } from './mesh.mjs';
import { axis, gash, open, sever } from './sever.mjs';

/** 子宮円索と卵巣提索を切る所（cm） */
export const ROUND = { right: [-2.99, 3.74, 15.15], left: [3.1, 3.95, 15.05] }, OVARIAN = [-1.55, 2.95, 10.6];
/** 膀胱を剥離する場面（子宮を背側へ倒した姿）で、切った子宮円索と卵巣提索の断端がある所 */
const BACK = [['roundLigR', [-3.9, 3.35, 13.2]], ['roundLigL', [3.95, 3.3, 13.2]], ['ipLigR', [-3.55, 1.85, 11.2]], ['ipLigL', [3.55, 1.85, 11.2]]];

export function tlh(base) {
  const S = new Stage(base).state('round', 'base');
  ligaments(S); patch(S); crossing(S); S.state('uterine', 'side'); uterine(S); S.state('cuff', 'back'); cuff(S); S.state('flap', 'back'); flap(S); colpotomy(S);
}

/** 広間膜後葉の、子宮のそばに空いている小さな穴（もとの形に残っていたもの）をふさぐ */
function patch(S) {
  const m = S.take('pelvisOpen', 'side'), group = islands(m), near = Array.from({ length: size(m) }, (_, i) => i).filter((i) => S.partOf(m, i) === 'broadLigPosterior' && m.P[0][3 * i] < -1.98 && len(sub(at(m.P[0], i), HOLE)) < 2), count = new Map(); for (const i of near) count.set(group[i], (count.get(group[i]) ?? 0) + 1);
  const main = [...count].reduce((a, b) => (b[1] > a[1] ? b : a))[0], skin = near.filter((i) => group[i] === main).map((i) => ({ p: at(m.P[0], i), n: at(m.N, i), c: at(m.C[0], i), blend: m.blend[i], uv: [m.uv[2 * i], m.uv[2 * i + 1]] }));
  S.put('pelvisOpen', plug(S.cast(S.shapes('side', ['pelvisOpen'])), skin, { eye: add(HOLE, [-1, 0, 0]), to: HOLE, part: 1 + S.base.parts.indexOf('broadLigPosterior') }), { side: 0 }, { parts: 1 });
}
const HOLE = [-2.05, 1.42, 14.22];

/** 膀胱子宮窩腹膜の切開線：左右の子宮円索の断端から、広間膜前葉を内側へ向かい、膀胱子宮窩の底のすぐ膀胱の側でつながる */
function flap(S) {
  const eye = [0, 9.95, 9.91], see = S.cast(S.shapes('back', ['pelvisOpen', 'pelvis'])), half = [[-3.72, 3.02, 14.18], [-3.41, 2.83, 14.72], [-2.75, 2.46, 15.07], [-2.16, 2.12, 15.3], [-1.86, 1.35, 15.95], [-1.5, 0.62, 16.65], [-0.8, 0.5, 17.18], [0, 0.72, 17.21]];
  const way = smooth([...half, ...half.slice(0, -1).reverse().map(([x, y, z]) => [-x, y, z])], 1), fine = way.slice(1).flatMap((p, i) => Array.from({ length: 8 }, (_, k) => mix(way[i], p, k / 8)));
  S.put('incisionLine', dashes(fine.map((p) => see(eye, p)).filter(Boolean), eye), { flap: 0 });
}

/** 腟管の切開線：膀胱を剥離したあとの前腟円蓋で、子宮頸部と腟の境に沿う */
function colpotomy(S) {
  const eye = [0, 7.5, 12.5], see = S.cast(S.shapes('back', ['pelvisOpen', 'pelvis'])), line = Array.from({ length: 41 }, (_, i) => { const x = 1.62 * (i / 20 - 1); return see(eye, [x, 0.42 + 0.1 * x * x, 16.86 - 0.05 * x * x]); }).filter(Boolean);
  S.put('incisionLine', dashes(line, eye), { back: 0 });
}

/**
 * 開いた右の側壁の、尿管と子宮動静脈の先を整える。尿管は、頸部の外側で子宮動静脈の背側をくぐり、膀胱の側の組織へ入る。
 * 動静脈は、交差のあと子宮と頸部の側壁に沿って上行し、側壁へ入る
 */
function crossing(S) {
  const bend = (id, from, way) => { const m = S.take(id, 'side'); S.drop(id, 'side').put(id, reroute(m, ROOT[id], from, way), { side: 0 }); };
  bend('ureterR', 8.8, [[-2.84, -2.36, 14.2], [-3.06, -2.26, 14.8], [-3.2, -2.14, 15.4], [-3.2, -1.98, 16], [-3.06, -1.8, 16.6], [-2.86, -1.64, 17.2], [-2.68, -1.5, 17.8], [-2.5, -1.38, 18.3]]);
  bend('uterineArteryR', 3, [[-2.74, -1.2, 15.2], [-2.6, -1, 15.5], [-2.52, -0.65, 15.72], [-2.5, -0.25, 15.82], [-2.49, 0.15, 15.82], [-2.48, 0.55, 15.72], [-2.36, 0.9, 15.6], [-2.1, 1.2, 15.5]]);
  bend('uterineVeinR', 2.6, [[-2.97, -1.68, 15.15], [-2.77, -1.55, 15.5], [-2.62, -1.25, 15.85], [-2.52, -0.85, 16.05], [-2.47, -0.45, 16.12], [-2.42, -0.05, 16.1], [-2.2, 0.3, 16.05], [-1.95, 0.55, 16]]);
}
/** 尿管と子宮動静脈の、上流の端 */
const ROOT = { ureterR: [-3.4, 2.2, 5.4], uterineArteryR: [-4.65, -2.27, 12.85], uterineVeinR: [-4.71, -2.52, 12.84] };

/** 子宮動静脈を、尿管と交差する所より子宮の側（側壁に沿って上行する所）で切る。血流の上流に 2 本（静脈は 1 本）、子宮の側に 1 本のクリップを掛ける */
function uterine(S) {
  const eye = [-3.6, 3.6, 13.4], run = (id, spec) => {
    const m = S.take(id, 'side'), line = spine(m, ROOT[id]), { near, far, nearClips, farClips } = divide(m, line, { gap: 0.3, ...spec, front: unit(sub(eye, along(line, spec.cut).o)), clipSize: { long: 0.5, gap: 0.05, r: 0.035 } });
    S.drop(id, 'uterine').put(id, near, { uterine: 0 }).put(id, far, { uterine: 0 }); for (const c of [nearClips, farClips]) if (c) S.put('clip', c, { uterine: 0 });
  };
  run('uterineArteryR', { cut: 4.95, gap: 0.44, clips: [4.25, 4.52, 5.4] }); run('uterineVeinR', { cut: 5.1, gap: 0.44, clips: [4.55] });
}

/** 子宮円索と卵巣提索を切り離す。base の形には、子宮円索を切った姿の形を加える。side は、切ったあとの場面なので、切った姿に置き換える */
function ligaments(S) {
  const named = (part) => (q) => (i) => S.partOf(q, i) === part, run = (entry, shapes, list) => { let q = open(entry, shapes); for (const { part, at: near, cut = [0], mine = named(part), ...rest } of list) q = sever(q, { mine, k: 0, cut, ...axis(q, 0, named(part)(q), near), ...rest }); entry.out = tighten(q); };
  const right = { part: 'roundLigR', at: ROUND.right, reach: 0.8 }, left = { part: 'roundLigL', at: ROUND.left, reach: 0.65 }, [whole] = S.entries('pelvis', 'base'), [shut] = S.entries('pelvis', 'side'), [wide] = S.entries('pelvisOpen', 'side');
  run(whole, [0, 1, 0], [{ ...right, cut: [2] }, { ...left, cut: [2] }]); whole.of[S.base.states.indexOf('round')] = 2;
  run(shut, [0], [left]); run(wide, [0], [right, { part: 'ipLigR', at: OVARIAN, mine: () => () => true, gap: 0.9, reach: 0.72, ring: true }]);
  const [bent] = S.entries('pelvisOpen', 'back'); let q = open(bent, [0]); for (const [part, near] of BACK) q = gash(q, { ...axis(q, 0, named(part)(q), near), o: near }); bent.out = tighten(q);

  // 卵巣提索の中を走る卵巣動静脈も、同じ所で切る
  const vessels = S.take('ovarianVesselsR', 'side'), line = spine(vessels, [-3.85, 2.75, 5.02]), near = line.path.reduce((s, p, i) => (len(sub(p, OVARIAN)) < len(sub(line.path[s], OVARIAN)) ? i : s), 0) * line.gap, { near: stay, far: gone } = divide(vessels, line, { cut: near, gap: 0.7, front: [0, 1, 0], end: { edge: COLOR.char, core: COLOR.lumen, bulge: 0.02 } });
  S.drop('ovarianVesselsR', 'side').put('ovarianVesselsR', stay, { side: 0 }).put('ovarianVesselsR', gone, { side: 0 });
}

/** 子宮と付属器を摘出したあとの骨盤。取り除いた所を傍組織の膜でふさぎ、中央に、横に閉じた腟断端と連続縫合の糸を置く */
const GONE = /^(uterus|cervix|tube|ovary|ovarianLig|broadLig)/, INTO = unit([0, -0.35, 0.94]), CUFF = { eye: [0, 5, 9], y: -0.9, z: 17, half: 1.75, bow: 0.1 };
function cuff(S) {
  const m = S.take('pelvisOpen', 'cuff'), { rest, film } = web(m, (i) => { const part = S.partOf(m, i), p = at(m.P[0], i); return GONE.test(part) || (part.startsWith('roundLig') && Math.abs(p[0]) < 3.9) || (part.startsWith('ipLig') && p[2] > 11.4); }, { into: INTO, deep: 0.5 });
  const see = S.cast([{ pos: film.P[0], idx: film.idx, nrm: film.N }]), line = Array.from({ length: 36 }, (_, i) => { const x = CUFF.half * ((2 * i) / 35 - 1); return see(CUFF.eye, [x, CUFF.y - CUFF.bow * x * x, CUFF.z]); }).filter(Boolean), way = trail(line, 0.08, 40);
  S.drop('pelvisOpen', 'cuff').put('pelvisOpen', merge(rest, flush(film, way)), { cuff: 0 }, { parts: 1 }).drop('fimbriaL', 'cuff').drop('fimbriaR', 'cuff');
  S.put('vaginalCuff', lips(way), { cuff: 0 }).put('suture', running(way, { step: 0.5, reach: 0.4, thick: 0.034, over: profile }), { cuff: 0 });
}
