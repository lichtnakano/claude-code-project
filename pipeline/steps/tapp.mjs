// 鼠径ヘルニア修復術（TAPP）：ヘルニア門の陥凹、腹膜の切開・剥離・翻転、ヘルニア嚢の還納、メッシュの展開と固定、腹膜の縫合閉鎖。
// 閉じた腹膜の裏に、はじめから腹膜外の壁・血管・神経を置いておく。腹膜のうち剥離する範囲を「動く膜」として切り分け、どの手順でも同じ頂点を動かすので、切開から閉鎖まで面が入れ替わらない
import { tapp as plan } from '../../src/procedures/tapp.ts';
import { field, plant } from '../geometry/tree.mjs';
import { tissueOfPart } from '../geometry/structures.mjs';
import { Cloak } from './cloak.mjs';
import { drape, scroll, slide } from './cloth.mjs';
import { Flap, course, part, pick, ribs } from './flap.mjs';
import { brink, lining, skirt } from './lining.mjs';
import { even, facing, orifice, steady } from './orifice.mjs';
import { relight } from './relight.mjs';
import { Stage, add, along, at, dashes, ease, hem, len, merge, mix, paint, pose, running, size, smooth, spine, sub, tackShape, trail, unit } from './stage.mjs';
import { bands, cover, holder, level, stain, trails } from './veil.mjs';
import { weave } from './weave.mjs';

/** 切開線と縫合線を見る視点（臍の近く） */
const EYE = [0.5, 8, 4];
/** 腹膜外の壁の部分 */
const WALL = ['rectusMuscle', 'transversalisFascia', 'iliopubicTract', 'preperitonealFat', 'iliopsoas', 'deepRing', 'hesselbach', 'pubicRamus', 'retzius', 'obturatorInternus', 'cooperLig', 'femoralRing'];
/** 腹膜外の血管・神経・精管 */
const CORDS = ['vasR', 'testicularArteryR', 'testicularVeinR', 'genitofemoralGenitalR', 'inferiorEpigastricArteryR', 'inferiorEpigastricVeinR'], TUBES = [...CORDS, 'externalIliacArteryR', 'externalIliacVeinR', 'coronaMortisR', 'obturatorNerveR', 'genitofemoralFemoralR', 'lateralFemoralCutaneousR', 'femoralNerveR'];
/** 頭低位と左への傾きで頭側へ寄る腸と、寄り方。盲腸は、腸骨窩の上から 4 cm ほど頭側へ移る */
const BOWEL = ['ascendingColon', 'taeniaLibera', 'taeniaOmental', 'taeniaMesocolic', 'appendix', 'mesoappendix', 'smallBowel', 'mesentery', 'epiploicae', 'omentum', 'sigmoidColon', 'sigmoidMesocolon'], shift = ([x, y, z]) => { const w = ease(-8, 9, z) * ease(-1, -5.6, x); return [x + 0.5 * w, y - 0.55 * w, z - 3.9 * w]; };
/** 内鼠径輪の軸（入り口から奥へ）と、そこでの半径（cm）。外鼠径ヘルニアで広がった輪で、壁の面（pipeline/pelvis/）に開けた孔と同じ値 */
const RING = [[-6, 4.99, 14, 1.02], [-6.05, 5.19, 14.43, 1], [-6.095, 5.39, 14.855, 0.985], [-6.14, 5.59, 15.28, 0.94], [-6.16, 5.87, 15.85, 0.72], [-6.05, 6.1, 16.25, 0.74], [-5.86, 6.33, 16.61, 0.58], [-5.69, 6.53, 16.91, 0.42]];
/** 切開線（外側端から内側端へ）。内側臍ひだの外側の付け根から、内鼠径輪の約 4 cm 腹側を通って、上前腸骨棘の内側へ向かう。外側端を背側へ 2.4 cm 延ばし、外側の剥離で腹膜を大きく返せるようにしてある（作図） */
const CUT = [[-10.3, 2.2, 7.9], [-10.7, 2.8, 8.35], [-10.95, 3.6, 8.85], [-10.95, 4.3, 9.2], [-10.75, 5, 9.4], [-10.2, 5.7, 9.45], [-9.1, 6.85, 9.25], [-7.2, 7.95, 9.45], [-5.4, 9, 9.85], [-4.2, 9.7, 10.2], [-3.2, 10.3, 10.4]];
/** 剥離の限界（内側端から外側端へ）。内側は内側臍ひだの裏から恥骨の後ろ、背側は総腸骨血管の分岐の手前まで */
const LIMIT = [[-2.7, 10, 10.6], [-2.1, 9, 11], [-1.5, 10.6, 11.7], [-0.95, 10, 13], [-0.8, 8.8, 14.5], [-1.1, 7.4, 15.7], [-1.3, 5.6, 16.5], [-1.5, 4, 16.9], [-2, 2.6, 17], [-3, 1.7, 17.2], [-3.9, 0.3, 16.3], [-3.9, -0.9, 14.6], [-3.8, -1.2, 12.7], [-3.1, -0.4, 11.2], [-2.8, 0.6, 10.2], [-3.6, 1.6, 9.2], [-4.7, 1.8, 8.4], [-5.6, 1.9, 8], [-6.6, 1.5, 7.9], [-7.7, 1.4, 7.4], [-8.8, 1.45, 6.7], [-9.8, 1.7, 6.8], [-10.2, 1.85, 7.1]];
/** 剥がす側の腹膜の上の 1 点 */
const INNER = [-7, 6, 13];
/** 腹膜越しに見える管（帯の構造、色、高さと幅の半分）。色は、左側の隆起と同じ */
const RED = paint(198, 119, 114), BLUE = paint(162, 116, 146), PALE = paint(236, 197, 194), VEILED = [['vasR', 'vasRidgeR', PALE, 0.075, 0.1], ['testicularArteryR', 'gonadalRidgeR', RED, 0.055, 0.065], ['testicularVeinR', 'gonadalRidgeR', BLUE, 0.065, 0.09], ['inferiorEpigastricArteryR', 'epigastricRidgeR', RED, 0.065, 0.08], ['inferiorEpigastricVeinR', 'epigastricRidgeR', BLUE, 0.065, 0.09]];
/** 腹膜越しに見える腸恥靱帯、切開縁、腹膜の裏の色 */
const BAND = paint(238, 218, 200), EDGE = paint(222, 184, 172), BACK = paint(186, 134, 112), FAT = paint(196, 146, 92);
/** 左側腹部の把持鉗子で、切開縁をつかむ所 */
const HOLD = [-8.5, 7.25, 9.3];
/** メッシュ（15 cm × 10 cm）。a・b は折れ目（腸恥靱帯のすぐ背側）の両端、into は折れ目の奥の向き、turn は a から対側へ延ばす向き、from・wide は折れ目に沿った範囲、up・down は折れ目から前腹壁の側と背側への長さ。内側の下の角は、膀胱に掛からないように落とす */
const NET = { a: [-0.5, 4.2, 17.7], b: [-10.6, 4.9, 9.8], into: [-0.37, -0.1, 0.9], turn: [1, 0, 0], from: -1.9, wide: 15.1, up: 5.2, down: 4.8, gap: 0.27, off: 0.08, round: { all: 2.2, low: 3 }, color: paint(248, 250, 252), trim: (s, t) => t + 3.8 + 1.2 * ease(3.5, 7, s) };
/** 巻いたメッシュを収める高さ（折れ目からの cm）。切開縁のすぐ背側。ここより上の縁は、滑り込ませる間は一緒に巻いておき、収めてから、腹膜の裏へ広げる */
const TOP = 4.05;
/** 固定具の位置（折れ目に沿った位置と、折れ目からの高さ）。恥骨結合の近くの Cooper 靱帯に 2 か所、前腹壁に 3 か所。Cooper 靱帯の 2 か所は、corona mortis から 1 cm 以上、外腸骨静脈から 1.5 cm 以上離れ、前腹壁の 3 か所は、下腹壁動静脈から 1 cm 以上離れて、腸恥靱帯より 2 cm 以上腹側にある */
const TACKS = [[1.75, 0], [2.02, 0.5], [2.5, 4.5], [3.8, 4.5], [9.7, 4.4]];
/** 巻いたメッシュが通る道筋（巻いた軸の、最後に収まる所の外側端から先の点）。右の傍結腸溝の側から、小腸と右側腹部の鉗子に触れずに、剥離した腔へ滑り込む。FAR：段階ごとの、最後の位置までの残り（cm）。1 つ目は視野の外にある */
const WAY = [[-9.2, 6.4, 7.2], [-9.2, 6, 5.4], [-9, 6.1, 3.4], [-8.9, 6.5, 1.2], [-9.1, 7.3, -1.2], [-9.1, 8.2, -3.4], [-8.8, 8.7, -5.6], [-8.8, 9.2, -7.5], [-8.8, 9.5, -9.5]], FAR = [16, 12, 8, 4];

export function tapp(base) {
  const S = new Stage(base), number = (id) => { if (!base.parts.includes(id)) base.parts.push(id); return base.parts.indexOf(id) + 1; }, open = base.states.indexOf('open');
  // 腹膜外の壁と管は、どの状態でも同じ所にある。腹膜越しの隆起は、右側では腹膜そのものに描く
  for (const m of base.meshes) m.of = m.of.map(() => (/^(vas|epigastric|gonadal)RidgeR$/.test(m.id) ? -1 : m.of[open]));
  const colon = S.shapes('base', ['ascendingColon']); for (const id of BOWEL) S.edit(id, (m) => { for (let k = 0; k < m.P.length; k++) { const q = pose(m, k, shift); m.P[k] = q.P[0]; if (!k) m.N = q.N; } return m; });
  const M = S.take('pelvis', 'base'), light = relight(M, colon, S.shapes('base', ['ascendingColon'])), { sheet, frame, cut, hole, ways } = close(S, M, number);
  const net = drape(S.cast([{ pos: sheet.P[1], idx: sheet.idx, nrm: facing(sheet, 1) }, { pos: frame.P[0], idx: frame.idx, nrm: frame.N }]), S.cast([...S.shapes('open', ['pelvisOpen'], WALL), ...S.shapes('open', TUBES)]), NET);
  // 枠のうち、切開縁のまわりだけは、切開と縫合で形と色が変わる。裏にメッシュを敷いた段階では、切開縁の両側をそろえて持ち上げる
  const rim = lips(cut), near = (t) => [0, 1, 2].some((k) => rim(at(frame.P[0], frame.idx[3 * t + k])).d < 0.9), still = pick(frame, (t) => !near(t)), moving = pick(frame, near), [up, rise] = raise(rim, sheet, moving, [sheetOf(net.mesh)]), film = peel(S, sheet, cut, net.mesh, up), { flap, keys } = film;

  // 段階ごとの状態。メッシュを運び、広げ、止める間は、腹膜の形は変わらない
  const rolls = plan.moves[5].keys.map(({ state }) => state).filter((id) => /^roll\d/.test(id)), brings = FAR.map((_, i) => (i ? `bring${i}` : 'laid')), same = [...brings.slice(1), ...rolls, 'spread', 'fix0', 'fix1', 'fix2', 'fixed']; for (const id of [...keys.map((k) => k.id), ...same]) if (id !== 'base') S.state(id, 'base');
  const of = Object.fromEntries(keys.map(({ id }, k) => [id, k])), face = { ...sheet, P: keys.map((k) => k.shape), C: keys.map((k) => k.color) }; for (const id of same) of[id] = of.laid;
  // 切開縁は、鉗子で引くと辺が伸びて輪郭が角ばるので、曲線に沿って細かく割り直す。膜・裏打ち・枠の 3 枚を同じ規則で割るので、縁はそろったままになる
  const fine = (m, like = face) => hem({ ...m, tag: Array.from({ length: size(m) }, (_, i) => +(rim(at(like.P[0], i)).d < 0.12)) });
  const paints = (m) => ({ parts: 1, also: [...new Set(m.part.map((k) => tissueOfPart(base.parts[k - 1])))] });
  S.drop('pelvis', ...base.states); const back = lining(face, flap, S.shapes('base', ['pelvisOpen']), keys.map((k) => k.loose), lace(number)); S.put('pelvis', fine(face), of, { ...paints(face), tint: 1 }).put('pelvis', fine(back), of, paints(back));
  const all = Object.fromEntries(base.states.map((s) => [s, 0])); S.put('pelvis', still, all, paints(still)).put('pelvis', fine(dressed(moving, rim, keys, rise), moving), of, { ...paints(moving), tint: 1 });
  // 腹膜越しに見える管の帯。膜にのる部分は膜と一緒に動き、剥離した所と、その手前の 0.8 cm では沈む
  const faint = keys.map(({ freed }) => widen(flap.rep.map((i) => at(sheet.P[1], i)), freed, 0.8)), hosts = [holder(frame, [frame.P[0]]), holder(sheet, face.P, { sunk: (k, i) => faint[k][flap.of[i]], open: (k) => keys[k].cutTo > 0 })], lines = new Map(); for (const w of ways) bands(w, hosts, w).forEach((m, k) => { if (m) lines.set(`${w.ridge} ${k}`, [...(lines.get(`${w.ridge} ${k}`) ?? []), m]); });
  for (const [name, list] of lines) { const [id, k] = name.split(' '); S.put(id, merge(...list), k === '0' ? all : of); }
  // 切開線の内側端の近くでは、壁の縁が腹膜の裏まで届いていない。壁を面に沿って延ばし、腹膜の裏には腹膜前脂肪の層を敷いて、奥が抜けて見えないようにする（二重になったひだの中では、反対側の膜を突き抜けない深さにとどめる）。断面の帯は、延ばした壁まで下ろす
  const wall = S.take('pelvisOpen', 'open'), further = skirt(wall, { wide: 0.45, sink: 0.1, share: ([x, y, z]) => ease(-6.4, -5.8, x) * ease(8.9, 9.4, y) * ease(13.6, 12.6, z) * (1 + 0.9 * ease(1.1, 0.5, len(sub([x, y, z], [-3.2, 10.5, 11.1])))) }), section = brink(cut, [sheetOf(wall), sheetOf(further)], { parts: ['peritonealEdge', 'preperitonealFat', 'preperitonealFat'].map(number), colors: [EDGE, FAT, FAT], blends: [60, 200, 200], inner: INNER });
  const end = cut.at(-1).p, tail = pick(frame, (t) => [0, 1, 2].every((k) => { const p = at(frame.P[0], frame.idx[3 * t + k]); return len(sub(p, end)) < 1.4 && p[0] > -3.7; })), many = size(tail), fold = plant([sheetOf(frame)]).tree, fat = { ...tail, P: [Array.from({ length: many }, (_, i) => { const p = at(tail.P[0], i), n = at(tail.N, i), deep = 0.16 + 0.17 * ease(0, 0.3, rim(p).d); return add(p, n, -Math.min(deep, fold.ray(...add(p, n, -0.02), ...n.map((v) => -v), 0, 1.2) ? 0.35 * (fold.d + 0.02) : deep)); }).flat()], C: [Array.from({ length: many }, () => FAT).flat()], part: new Array(many).fill(number('preperitonealFat')), blend: new Array(many).fill(200) };
  for (const m of [further, section, fat]) S.put('pelvisOpen', m, all, { parts: 1, also: ['areolar'], blend: 1 });

  // Triangle of Pain の範囲は、剥離して見えている所だけに描く。腹膜が付いたままの所に残すと、腹膜の手前へ透けて出る
  const pain = S.take('zonePainR', 'open'), bare = (id) => { const { tree } = plant([sheetOf({ ...face, P: [face.P[of[id]]], N: facing(face, of[id]) })]); return pick(pain, (t) => [0, 1, 2].every((k) => { const i = pain.idx[3 * t + k], p = at(pain.P[0], i), n = at(pain.N, i); return !tree.ray(...add(p, n, -0.3), ...n, 0, 0.7); })); }, later = base.states.slice(base.states.indexOf('mpo'));
  S.drop('zonePainR', ...base.states).put('zonePainR', bare('lateral'), Object.fromEntries(keys.map((k) => k.id).filter((id) => /^(cut|lat|med|sac)/.test(id)).map((id) => [id, 0])), {}).put('zonePainR', bare('mpo'), Object.fromEntries(later.map((id) => [id, 0])), {});
  // 切開線は、まだ切っていない所だけに引く。切る前の場面から置いておき、手順 3 へ移る間に濃くする
  const uncut = cut.filter(({ p }) => rim(p).s > 0.68); S.put('incisionLine', dashes(uncut, EYE), { base: 0, slit: 0, incision: 0 });
  // メッシュ：巻いたまま滑り込ませ、上の縁から背側へ広げる。閉じ終えたあとは腹膜に隠れるので、壁の中へ沈めて、腹膜を突き抜けないようにする
  const top = TOP, tops = rolls.map((_, i) => top - (i * (top + NET.down)) / rolls.length), sunk = net.mesh.P[0].map((v, j) => v - 0.65 * net.mesh.N[j]), intact = plant([sheetOf(frame)]).tree, room = (s, t) => { const { p, n } = net.spot(s, t); return intact.ray(...p, ...n, 0, 2.5) ? intact.d : Infinity; }, wound = tops.map((t) => scroll(net, t, room)), cloth = { ...net.mesh, P: [net.mesh.P[0], ...FAR.map((far) => slide(net, top, wound[0], WAY, far, { lift: 0.55, clean: 1, leave: 2 })), ...wound, sunk] };
  cloth.C = cloth.P.map(() => net.mesh.C[0]); S.put('prosthesis', cloth, { ...Object.fromEntries([...brings, ...rolls].map((id, i) => [id, 1 + i])), spread: 0, fix0: 0, fix1: 0, fix2: 0, fixed: 0, close1: 0, close2: 0, closed: cloth.P.length - 1 });
  // 固定具：打つ順（恥骨と Cooper 靱帯、前腹壁の内側、外側）に、布の裏から現れる
  const spots = TACKS.map(([a, b]) => net.spot(a, b)), tack = merge(...spots.map(({ p, n, d }) => tackShape(p, n, d))), each = size(tack) / spots.length, done = (k) => tack.P[0].map((v, j) => { const i = Math.floor(j / 3 / each); return i < k ? v : v - 0.3 * spots[i].n[j % 3]; }); tack.P.push(done(0), done(1), done(2), done(4)); tack.C = tack.P.map(() => tack.C[0]);
  S.put('tack', tack, { spread: 1, fix0: 2, fix1: 3, fix2: 4, fixed: 0, close1: 0, close2: 0, closed: 1 });
  // 連続縫合の糸。外側端から順に現れるように、内側ほど深く沈めておく（面の上へ出る時刻は、沈めた深さで決まる）
  const way = trail(cut), thread = running(way, { step: 0.75, reach: 0.3, thick: 0.024, over: (d) => swell(Math.abs(d), 0.5) }), one = thread.each, hide = Array.from({ length: size(thread) / one }, (_, i) => { let c = [0, 0, 0]; for (let k = 0; k < one; k++) c = add(c, at(thread.P[0], i * one + k), 1 / one); const { s, n } = rim(c), t = 0.12 + 0.76 * s; return n.map((v) => v * (rise.seam(s) - (0.1 - 0.05 * t) / (1 - t))); });
  thread.P.push(thread.P[0].map((v, j) => v + hide[Math.floor(j / 3 / one)][j % 3])); thread.C.push(thread.C[0]); S.put('suture', thread, { close2: 1, closed: 0 });
  // 名札で指す点：ヘルニア門（入り口の中央）と、腹膜越しに見える腸恥靱帯
  const line = tract(S, number); S.point('herniaOrifice', hole.C, 'base', 'slit', 'incision').point('iliopubicLine', line[Math.round(0.44 * line.length)], 'base', 'slit', 'incision');
  return { S, M, light, sheet, frame, cut, flap, keys, back, still, moving, film, ways, net, cloth };
}

/** 点 spots に付いた値 list（0〜1）を、まわりの reach cm まで、離れるほど小さくして広げる */
function widen(spots, list, reach) {
  const grid = new Map(), cell = (p) => p.map((v) => Math.floor(v / reach)); spots.forEach((p, i) => { if (list[i] > 0.02) { const k = cell(p).join(); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(i); } });
  return spots.map((p, i) => { let most = list[i]; const [a, b, c] = cell(p); for (let x = a - 1; x < a + 2; x++) for (let y = b - 1; y < b + 2; y++) for (let z = c - 1; z < c + 2; z++) for (const j of grid.get(`${x},${y},${z}`) ?? []) most = Math.max(most, list[j] * (1 - len(sub(p, spots[j])) / reach)); return most; });
}

/** 作図の形を、shapes の返す値と同じ形にする */
const sheetOf = (m) => ({ pos: m.P[0], idx: m.idx, nrm: m.N });
/** 面 list（shapes の返す値と同じ形）の上に腹膜 m が重なるように、頂点ごとに持ち上げる高さ（cm）。面の縁の外側へは、少しずつ低くする */
function over(m, list, room = 0.06, high = 0.8) {
  const { tree } = plant(list), n = size(m), P = m.P.at(-1), code = new Map(), of = Int32Array.from({ length: n }, (_, i) => { const k = at(P, i).map((v) => Math.round(v * 500)).join(); if (!code.has(k)) code.set(k, code.size); return code.get(k); }), least = new Float64Array(code.size), link = Array.from(least, () => []);
  for (let i = 0; i < n; i++) { const p = at(P, i), d = at(m.N, i); if (tree.ray(...add(p, d, high), ...d.map((v) => -v), 0, high + room)) least[of[i]] = Math.max(least[of[i]], high - tree.d + room); }
  for (let t = 0; t < m.idx.length; t += 3) for (let k = 0; k < 3; k++) link[of[m.idx[t + k]]].push(of[m.idx[t + ((k + 1) % 3)]], of[m.idx[t + ((k + 2) % 3)]]);
  let q = least.slice(); for (let r = 0; r < 8; r++) q = q.map((v, i) => Math.max(least[i], link[i].reduce((s, j) => s + q[j], v) / (link[i].length + 1))); return Float64Array.from({ length: n }, (_, i) => q[of[i]]);
}

/** 裏に敷いた布 list のために、動く膜 sheet と枠の縁 frame を持ち上げる変位。切開縁では、両側の高さと向きをそろえる。枠の側では、縁から離れるほど低くする */
function raise(rim, sheet, frame, list) {
  const slope = steady(sheet, 1, Array.from({ length: size(sheet) }, (_, i) => len(sub(at(sheet.P[0], i), at(sheet.P[1], i))))), sides = [{ P: sheet.P[1], N: slope }, { P: frame.P[0], N: frame.N }].map(({ P, N }, k) => { const spot = Array.from({ length: P.length / 3 }, (_, i) => rim(at(P, i))), lift = over({ idx: [sheet, frame][k].idx, P: [P], N }, list); return { N, spot, lift: k ? lift.map((v, i) => v * ease(0.88, 0.5, spot[i].d)) : lift }; });
  const BINS = 48, most = new Float64Array(BINS + 1); for (const { spot, lift } of sides) spot.forEach(({ d, s }, i) => { if (d < 0.2) { const b = Math.round(s * BINS); most[b] = Math.max(most[b], lift[i]); } }); let q = most.map((v, b) => Math.max(v, most[b - 1] ?? 0, most[b + 1] ?? 0)); for (let r = 0; r < 4; r++) q = q.map((v, b) => (2 * v + (q[b - 1] ?? v) + (q[b + 1] ?? v)) / 4);
  const seam = (s) => { const b = Math.min(BINS - 1, Math.floor(s * BINS)); return (q[b] + (s * BINS - b) * (q[b + 1] - q[b])) * ease(EDGES[0], EDGES[1], rim.all * Math.min(s, 1 - s)); }, out = sides.map(({ N, spot, lift }) => spot.flatMap(({ d, s, n }, i) => { const w = ease(0.45, 0.05, d), h = lift[i] + w * (seam(s) - lift[i]); return unit(mix(at(N, i), n, w)).map((v) => v * h); })); out[1].seam = seam; return out;
}
/** 剥離の限界と切開線の両端の近くで、持ち上げを 0 にする範囲（cm） */
const EDGES = [0.5, 1.1];

/** 切開縁までの距離 d、縁に沿った位置 s（外側端が 0、内側端が 1）、縁に沿ってならした面の法線 n */
function lips(line) { const seam = line.map((c) => c.p), slope = smooth(line.map((c) => c.n), 24).map(unit), far = [0]; for (let i = 1; i < seam.length; i++) far.push(far[i - 1] + len(sub(seam[i], seam[i - 1]))); return Object.assign((p) => { let d = Infinity, s = 0, n = slope[0]; for (let i = 1; i < seam.length; i++) { const e = sub(seam[i], seam[i - 1]), t = Math.max(0, Math.min(1, ((p[0] - seam[i - 1][0]) * e[0] + (p[1] - seam[i - 1][1]) * e[1] + (p[2] - seam[i - 1][2]) * e[2]) / (e[0] ** 2 + e[1] ** 2 + e[2] ** 2 || 1))), o = len(sub(p, add(seam[i - 1], e, t))); if (o < d) { d = o; s = (far[i - 1] + t * len(e)) / far.at(-1); n = mix(slope[i - 1], slope[i], t); } } return { d, s, n: unit(n) }; }, { all: far.at(-1) }); }
/** 切った所の縁の白さと、縫い合わせた所の盛り上がり */
const pale = (d, s, cutTo) => ease(0.13, 0.02, d) * ease(cutTo, cutTo - 0.08, s), swell = (d, s) => 0.05 * ease(0.45, 0.02, d) * ease(0, 0.05, s) * ease(1, 0.95, s);

/** 枠の、切開縁のまわり。段階ごとの色、縫合後の盛り上がり、裏にメッシュの縁を差し込んだときの浮き上がり（rise：頂点ごとの変位） */
function dressed(m, rim, keys, rise) {
  const n = size(m), spot = Array.from({ length: n }, (_, i) => rim(at(m.P[0], i)));
  const P = keys.map(({ sewn, id }) => (sewn || UNDER.has(id) ? m.P[0].map((v, j) => { const i = Math.floor(j / 3); return v + (sewn ? swell(spot[i].d, spot[i].s) * spot[i].n[j % 3] : rise[j]); }) : m.P[0])), C = keys.map(({ cutTo }) => m.C[0].map((v, j) => { const { d, s } = spot[Math.floor(j / 3)]; return v + 0.7 * pale(d, s, cutTo) * (EDGE[j % 3] - v); }));
  return { ...m, P, C };
}
/** メッシュが腹膜の裏にある段階 */
const UNDER = new Set(['laid', 'close1', 'close2']);

/** 裏打ちの色。全体は疎性結合組織の色で、脂肪が斑に混じる */
function lace(number) { const flap = number('peritonealFlap'), hill = ([x, y, z]) => 0.5 + 0.5 * Math.sin(1.9 * x + 1.3 * Math.sin(1.1 * z) + 0.4) * Math.sin(1.7 * z + 1.2 * Math.sin(1.4 * y)) * Math.cos(1.2 * y + 0.8 * x); return (p) => { const f = ease(0.35, 0.8, hill(p)); return { part: flap, c: mix(BACK, FAT, 0.75 * f), blend: Math.round(60 + 170 * f) }; }; }

/** 閉じた腹膜を作り、剥離する範囲（sheet）と、動かない枠（frame）に分ける。どちらも、形 0 はヘルニア嚢のある形、形 1 は平らな形 */
export function close(S, M, number) {
  const under = S.shapes('open', ['pelvisOpen', ...CORDS]); level(M, [number('vasFoldR')], [number('paravesicalFossa'), number('ureterFoldR')]);
  const axis = RING.flatMap((q, i) => (i ? Array.from({ length: 6 }, (_, k) => q.map((v, c) => RING[i - 1][c] + ((k + 1) / 6) * (v - RING[i - 1][c]))) : [q])), hole = orifice(S, M, { under, ring: { p: axis.map((q) => q.slice(0, 3)), r: axis.map((q) => q[3]) }, part: number('deepRingPeritoneumR') });
  const two = { ...hole.pit, P: [hole.pit.P[0], hole.flat.P[0]], C: [hole.pit.C[0], hole.flat.C[0]] }, ways = trails(two, VEILED.map(([id, ridge, color, high, wide]) => ({ ...lineOf(S, id), ridge, color, high, wide })), S.shapes('open', ['pelvisOpen']));
  for (const w of ways) if (w.ridge === 'epigastricRidgeR') w.seen = w.seen.map((v, i) => v * ease(5.8, 6.5, w.path[i][1])); // 内鼠径輪の内側縁より下では、外腸骨動静脈の隆起に隠れる
  const skin = stain(cover(two, ways, S.shapes('open', CORDS), ([x, , z]) => x < -1.5 && z > 5), tract(S, number), { r: 0.32, color: BAND, share: 0.45 });
  // 陥凹を平らにした形でも、裏を通る管（精管、精巣動静脈、外腸骨動静脈）が腹膜を突き抜けないように持ち上げる
  const dent = Array.from({ length: size(skin) }, (_, i) => len(sub(at(skin.P[0], i), at(skin.P[1], i)))), plain = steady(skin, 1, dent), up = over({ ...skin, P: [skin.P[1]], N: plain }, S.shapes('open', TUBES)); skin.P[1] = skin.P[1].map((v, j) => { const i = Math.floor(j / 3); return v + up[i] * ease(0, 0.1, dent[i]) * plain[j]; });
  // 切開線と剥離の限界を面の上へ移し、その内側を切り分ける。内側臍ひだの裏側では、ひだの手前の面に移らないように、向きを決めて探す
  const cut = course(skin, CUT, ([, y, z]) => (y > 5.5 && z < 15.2 ? [-4.5, 3.5, z] : null)), rest = course(skin, [cut.at(-1).p, ...LIMIT, cut[0].p], ([x, y, z]) => (y > 5 ? [x, 4, z] : null)), { sheet, frame } = part(skin, [...cut, ...rest.slice(1, -1)], INNER);
  const flat = frame.P[0].length; if (!flat) throw new Error('腹膜を切り分けられない'); return { sheet: weave(sheet, { least: 0.13, most: 0.3, bend: 0.09 }), frame: { ...frame, P: [frame.P[0]], C: [frame.C[0]] }, cut, hole, ways };
}

/** 管 id の中心線（端から端まで）と半径 */
function lineOf(S, id) { const m = S.take(id, 'open'), tip = (p) => { const { geo } = spine(m, p, 0.5); let best = 0; geo.forEach((d, i) => { if (Number.isFinite(d) && d > geo[best]) best = i; }); return at(m.P[0], best); }, line = spine(m, tip(at(m.P[0], 0))), gaps = Array.from({ length: size(m) }, (_, i) => (Number.isFinite(line.geo[i]) ? len(sub(at(m.P[0], i), along(line, line.geo[i]).o)) : 0)).sort((a, b) => a - b); return { line: line.path, r: gaps[Math.floor(0.9 * gaps.length)] }; }

/** 腸恥靱帯の中心線。腹膜外の壁の、その部分の頂点を、上前腸骨棘から恥骨結節へ並べて平均する */
function tract(S, number) {
  const m = S.take('pelvisOpen', 'open'), own = number('iliopubicTract'), P = Array.from({ length: size(m) }, (_, i) => i).filter((i) => m.part[i] === own).map((i) => at(m.P[0], i)), a = [-11.79, 5.61, 9.49], b = [-2.6, 4.9, 17.6], u = unit(sub(b, a)), s = (p) => sub(p, a).reduce((t, v, k) => t + v * u[k], 0), lo = Math.min(...P.map(s)), hi = Math.max(...P.map(s)), out = [];
  for (let k = 0; k < 24; k++) { const c = lo + ((k + 0.5) * (hi - lo)) / 24, near = P.filter((p) => Math.abs(s(p) - c) < 0.35); if (near.length) out.push(near.reduce((t, p) => add(t, p, 1 / near.length), [0, 0, 0])); } return even(out, 60).out;
}

/** 切開・剥離・還納・閉鎖の形を、順に求める */
export function peel(S, sheet, cut, net, up) {
  // 下にある面：もとの腹膜と腸。メッシュを敷いたあとは、その厚みのぶんだけ高くする
  const lo = [-12.5, -3, -4], hi = [3, 12, 18.5], base = S.take('pelvis', 'base'), rest = S.shapes('base', ['retroperitoneum', ...BOWEL]), bed = (P) => field([{ id: 'pelvis', pos: P, idx: base.idx, nrm: base.N }, ...rest], lo, hi, 0.25, 1.5), hump = over(base, [sheetOf(net)]), floor = bed(base.P[0]), high = bed(base.P[0].map((v, j) => v + hump[Math.floor(j / 3)] * base.N[j]));
  // 範囲の区切り：中央は、内鼠径輪（ヘルニア嚢）と、その背側の精管・精巣動静脈をおおう帯。輪より腹側は、外側と内側に分ける
  const share = ([x, y]) => { const low = ease(5.6, 4.2, y), l = -6.05 - 0.05 * low - 1.05 * ease(6.9, 5.6, y) * (1 - low) - 0.6 * low * ease(2.4, 5, y), r = -6.05 + 1.75 * low + 1.05 * ease(6.9, 5.6, y) * (1 - low) - 0.5 * low * ease(2.4, 5, y), a = ease(l + 0.4, l - 0.4, x), b = ease(r - 0.4, r + 0.4, x), s = a + b; return s > 1 ? [a / s, b / s, 0] : [a, b, 1 - s]; };
  const port = plan.ports.find((q) => q.id === 'LT').at, seam = cut.map((c) => c.p), rim = lips(cut), flap = new Flap(sheet, seam, { floor, share, out: unit(sub(RING[0].slice(0, 3), RING[1].slice(0, 3))), margin: EDGES[0], down: [8, -55, -30], ribs: ribs(sheet), make: (o) => new Cloak({ ...o, soft: 3e-4, stretch: 4e-7, gap: 0.12, apart: 0.26 }) });
  const n = size(sheet), spot = Array.from({ length: n }, (_, v) => rim(at(sheet.P[1], v))), keys = [], key = (id, cutTo, sewn = false) => {
    const loose = flap.loose(), moved = flap.moved(), shape = flap.shape(), color = new Array(3 * n); for (let v = 0; v < n; v++) { const w = Math.min(1, 1.4 * loose[flap.of[v]]), { d, s } = spot[v], e = 0.7 * pale(d, s, cutTo); for (let k = 0; k < 3; k++) { const j = 3 * v + k, c = sheet.C[0][j] + w * (sheet.C[1][j] - sheet.C[0][j]); color[j] = c + e * (EDGE[k] - c); if (sewn) shape[j] += swell(d, s) * spot[v].n[k]; } }
    keys.push({ id, cutTo, sewn, shape, color, freed: loose, loose: loose.map((v, i) => v * ease(0.03, 0.35, moved[i])), hand: flap.hand && { at: flap.hand.at.slice(), turn: flap.hand.turn.slice(), n: flap.frame().n }, strain: flap.cloak.strain() });
  }, right = plan.ports.find((q) => q.id === 'RT').at, go = ({ rt, ...o }) => flap.go({ ...o, from: port, ...(rt && { bar: { from: right, to: rt, side: [0, -1, 0] } }) }); // rt：右側腹部の鉗子の先端。シャフトが、フラップを背側へ押しよける
  key('base', -1);
  go({ time: 0.5, open: 0.42, side: [0.1, 0.1, 0.1] }); key('slit', 0.42);
  flap.grab(HOLD); go({ time: 0.8, open: 0.66, side: [0.24, 0.12, 0.14], to: [-8, 6.4, 9.9] }); key('incision', 0.66);
  go({ time: 0.8, open: 1.2, side: [0.22, 0.14, 0.2], to: [-7.85, 6.1, 10] }); key('cut', 1.2);
  go({ time: 0.8, side: [0.75, 0.2, 0.32], to: [-6.8, 4.6, 10.4] }); key('lat1', 1.2);
  go({ time: 1.4, side: [1.1, 0.24, 0.36], to: [-6.2, 3.8, 10.5] }); key('lateral', 1.2);
  go({ time: 0.8, side: [1.1, 0.6, 0.42], sac: 0.15, lift: [0, 0.4, 0], to: [-5.3, 4.1, 10.2], rt: [-3.5, 6.6, 15.2] }); key('med1', 1.2);
  go({ time: 1.4, side: [1.1, 1.1, 0.46], sac: 0.3, lift: [0, 0.8, 0.2], to: [-4.4, 4.4, 10], rt: [-3.4, 4.35, 17.4] }); key('medial', 1.2);
  go({ time: 0.8, side: [1.1, 1.1, 0.75], sac: 0.6, lift: [0, 0.6, 0.2], to: [-4.5, 3.8, 9], rt: [-4.2, 4.8, 15.4] }); key('sac1', 1.2);
  go({ time: 1.6, side: [1.1, 1.1, 1.1], sac: 1, lift: [0, 0.3, 0], to: [-4.8, 3, 7] }); key('mpo', 1.2);
  const under = (f, flat) => { flap.cloak.floor = f.at; flap.cloak.slope = f.g; flap.flat = flat; }, flat = flap.flat, upper = flat.map((v, j) => { const i = Math.floor(j / 3); return v + up[3 * flap.rep[i] + (j % 3)] * ease(...EDGES, flap.hinge[i]); });
  under(high, upper); go({ time: 0.8, lift: [0, 0, 0] }); key('laid', 1.2); // メッシュを置く間も、左側腹部の鉗子でフラップを引いておく
  go({ time: 1.2, shut: 0.5, to: [-7.2, 5.7, 9.7] }); key('close1', 1.2);
  go({ time: 1, shut: 1.1, to: [-8.38, 7.38, 9.33] }); key('close2', 1.2);
  under(floor, flat); go({ time: 0.6 }); key('closed', -1, true);
  return { flap, keys, floor };
}
