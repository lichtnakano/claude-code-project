// 虫垂切除術：小腸の移動、虫垂間膜と虫垂動脈の切離、虫垂根部の結紮と切離、切除した虫垂の搬出
import { COLOR, Stage, add, along, at, cross, dot, ease, extend, hem, len, merge, mix, size, spine, sub, tie, unit } from './stage.mjs';
import { appe as plan } from '../../src/procedures/appe.ts';
import { STEP, axis, settle, spacing, sweep } from './gut.mjs';
import { cleave, foot, slice } from './move.mjs';

/** 虫垂間膜を展開した視野の視点（結び目の向きの基準） */
const EYE = [-4.33, 8.22, 8.04];
/** 虫垂間膜の面の向き */
const SHEET = unit([0.06, 0.88, -0.47]);
/** 虫垂間膜を展開したときに、鉗子でつまんでいる虫垂の先端 */
const TIP = [-2.78, 5.68, 12.63];
/** 回腸が盲腸につながる所。名札は、ここから口側へ 1.5 cm ほどの所を指す */
const VALVE = [-7.86, 3.65, 7.38];
/** 虫垂の根部で、結紮する 3 か所（中心線の始点からの cm。初めの 2 本が盲腸の側）と、切る所。盲腸の壁から出る所が 0.63 cm に当たる */
const KNOTS = [0.8, 0.92, 1.85], CUT = 1.13;
/** 切ったあとに虫垂が鉗子の側へ離れる動きと、視野の外へ運ぶ動き */
const SPRING = [0.22, 0.2, 0.2], CARRY = [6.8, -0.9, -2.9];
/** 小腸間膜の下端で、開いた縁が粗く、折れ線に見える所 */
const RIM = [-3.1, 4, 10.1];

export function appe(base) {
  const S = new Stage(base); for (const s of ['base', 'open', 'fan']) {
    const { path } = spine(S.take('appendix', s), [-7.38, 2.9, 11.17]), gut = S.take('smallBowel', s), near = Array.from({ length: size(gut) }, (_, i) => at(gut.P[0], i)).filter((p) => Math.abs(len(sub(p, VALVE)) - 1.5) < 0.4), c = near.reduce((q, p) => add(q, p, 1 / near.length), [0, 0, 0]), seen = S.cast(S.shapes(s, ['smallBowel']))(EYE, c);
    const face = S.cast(S.shapes(s, ['appendix'])); S.point('appendixBase', face(EYE, path[6]).p, s).point('appendixTip', face(EYE, path.at(-3)).p, s); if (seen) S.point('terminalIleum', seen.p, s);
  }
  sway(S.state('slip', 'open').state('sweep', 'open'));
  const later = ['bite1', 'cut1', 'bite2', 'vessel', 'loop1', 'loop2', 'loop3', 'tied', 'away', 'done']; for (const s of later) S.state(s, 'fan');
  const from = (k) => later.slice(later.indexOf(k)), all = (list, k) => Object.fromEntries(list.map((s) => [s, k])), last = ['tied', 'away', 'done'];
  /** 恥骨上のトロッカーから引き出した虫垂を集める点。鉗子でつまんでいる所から、トロッカーへ向かう線の上にとる */
  const port = plan.ports.find((q) => q.id === 'SUP').at, exit = add(port, unit(sub(add(add(TIP, SPRING), CARRY), port)), 0.3);
  /** 切り離した側 far だけに、離れる動き、運ぶ動き、引き出す動きの形を加える */
  const leave = (m, far) => extend(m, [(p, i) => (far(i) ? add(p, SPRING) : p), (p, i) => (far(i) ? add(p, CARRY) : p), (p, i) => (far(i) ? exit : p)]);

  // 虫垂の根部：盲腸の壁から出る所のすぐ先を 2 重に、切除する側を 1 重に結紮し、その間を切る
  const body = spine(S.take('appendix', 'fan'), [-7.7, 2.33, 10.54]), front = (o) => unit(sub(EYE, o));
  S.edit('appendix', (m) => { const { near, far } = cleave(m, body, { shape: 1, cut: CUT, gap: 0.26, give: 0.42, marks: KNOTS.map((s) => ({ s, round: 0.44 })), end: { edge: COLOR.pale, core: COLOR.mucosa, bulge: 0.05 } }), n = size(near); return leave(merge(near, far), (i) => i >= n); });
  S.wear('appendix', { loop1: 2, loop2: 3, loop3: 4, tied: 6, away: 7, done: 8 }).point('appendixStump', add(along(body, 1.1).o, front(body.path[11]), 0.14), 'tied', 'done');
  KNOTS.forEach((s, k) => { const { o, d } = along(body, s), m = tie(o, d, front(o), 0.19, { side: k === 1 ? -1 : 1 }), stay = s < CUT; S.put('ligature', stay ? m : leave(m, () => true), { ...all(from(`loop${k + 1}`), 0), ...(stay ? {} : { tied: 1, away: 2, done: 3 }) }); });

  // 虫垂間膜：自由縁（虫垂動脈の側）から虫垂の根部へ、エネルギーデバイスで 2 回挟んで切る。切り口は縮んで離れ、結紮する範囲の壁が見える
  const course = spine(S.take('appendicularArtery', 'fan'), [-4.2, 4.49, 11.75]), A = along(course, 2.25).o, B = along(body, CUT).o, u = unit(sub(B, A)), long = dot(sub(B, A), u), side = unit(cross(SHEET, u)), tip = dot(sub(course.path[0], A), side) > 0 ? 1 : -1, way = side.map((v) => tip * v);
  const place = (p) => { const v = sub(p, A); return { t: dot(v, u) / long, o: dot(v, way), h: dot(v, SHEET) }; }, first = (t) => 1 - ease(0.42, 0.62, t), whole = () => 1;
  /** 挟んでつぶした割合 flat と、離れた割合 open（どちらも、縁からの位置 t の関数）から形を作る。mid は、組織の厚みの中心の高さを返す関数 */
  const shape = (mid, share, far) => (flat, open) => [
    (p, i) => { const { t, o, h } = place(p), w = flat(t) * (1 - ease(0.14, 0.36, Math.abs(o))), q = add(p, SHEET, (mid(t, i) - h) * 0.72 * w); return add(q, way, (far(i) ? 1 : -1) * share * (0.5 + 0.04 * Math.max(0, Math.min(1, t))) * open(t) * Math.max(0, 1 - Math.abs(o) / 1.7) ** 2); },
    (c, p) => { const { t, o } = place(p), a = Math.abs(o); return mix(c, mix(COLOR.char, COLOR.pale, ease(0.04, 0.16, a)), 0.75 * flat(t) * (1 - ease(0.07, 0.18, a))); },
  ];
  const steps = (m, make) => leave(extend(m, [make(first, () => 0), make(first, (t) => 0.55 * first(t)), make(whole, (t) => 0.55 * first(t)), make(whole, whole)], 1), make.far), wear = { bite1: 2, cut1: 3, bite2: 4, ...all(['vessel', 'loop1', 'loop2', 'loop3'], 5), ...Object.fromEntries(last.map((s, k) => [s, 6 + k])) }, burnt = { edge: COLOR.char, core: COLOR.pale };
  S.edit('mesoappendix', (m) => {
    const P = Array.from({ length: size(m) }, (_, i) => place(at(m.P[1], i))), bins = Array.from({ length: 9 }, (_, k) => { const own = P.filter((q) => Math.abs(q.o) < 0.4 && Math.abs(q.t - k / 8) < 0.12); return own.length ? own.reduce((s, q) => s + q.h, 0) / own.length : null; }), known = bins.map((v, k) => v ?? bins.slice(0, k).findLast((x) => x !== null) ?? bins.find((x) => x !== null));
    const mid = (t) => { const x = Math.max(0, Math.min(7.999, 8 * t)), k = Math.floor(x); return known[k] + (known[k + 1] - known[k]) * (x - k); }, { mesh, far } = slice(m, P.map((q) => q.o), way, burnt); return steps(mesh, Object.assign(shape(mid, 1, far), { far }));
  }).wear('mesoappendix', wear);
  S.edit('appendicularArtery', (m) => {
    const f = Array.from(course.geo, (s, i) => (s < 1.05 ? 9 : s > 3.45 ? -9 : place(at(m.P[1], i)).o)), { mesh, far } = slice(m, f, way, { edge: COLOR.char, core: COLOR.char }), center = place(A).h, part = shape(() => center, 0.85, far);
    // 切り口の脂肪が縮むと、浅い所を走る虫垂動脈の断端が脂肪の表面に出る
    const bare = (flat, open) => { const [move, tint] = part(flat, open); return [(p, i) => { const { t, o } = place(p); return add(move(p, i), SHEET, 0.17 * open(t) * (1 - ease(0.7, 1.5, Math.abs(o)))); }, tint]; }; return steps(mesh, Object.assign(bare, { far }));
  }).wear('appendicularArtery', wear);
  return { body, A, B, u, long, way };
}

/**
 * 小腸をよける途中の形。slip：頭低位・左下の体位で、口側の小腸が先に頭側・左側へ滑り、回腸末端がまだ盲腸の前に残っている形。sweep：回腸末端を鉗子でよける途中の形。
 * 回腸末端の 18 cm は、長さの変わらないひもとして動かす。腸間膜は、いちばん近い腸壁について動く
 */
function sway(S) {
  const A = S.take('smallBowel', 'base'), B = S.take('smallBowel', 'open'), geo = Array.from(spine(B, VALVE, 0.5).geo), a = axis(A.P[0], geo, 20), b = axis(B.P[0], geo, 20), rest = spacing(a).map((v, k) => (v + spacing(b)[k]) / 2), early = (s) => ease(6, 17, s), late = (s) => (1 + early(s)) / 2, inner = (from) => (k) => k * STEP > from && k * STEP < 18;
  const low = ([x, y, z]) => [x, Math.min(y, 4.2), z], one = settle(a.map((p, k) => mix(p, b[k], early(k * STEP))), rest, inner(5), low), two = settle(one.map((p, k) => mix(p, b[k], 0.5)), rest, inner(1));
  const forms = [[one, early], [two, late]].map(([rope, share]) => { const f = sweep(A.P[0], B.P[0], geo, { a, b, rope, share }), P = Array.from({ length: size(A) }, (_, i) => f(i)); return { P, w: (i) => share(geo[i]), off: (i) => sub(P[i], mix(at(A.P[0], i), at(B.P[0], i), share(geo[i]))) }; }), near = foot(A, 6);
  S.edit('smallBowel', (m) => extend(m, forms.map(({ P }) => (_, i) => P[i]))).wear('smallBowel', { slip: 3, sweep: 4 });
  S.edit('mesentery', (m) => hem(m, RIM, 1.3, 1)); S.edit('mesentery', (m) => { const feet = Array.from({ length: size(m) }, (_, i) => near(at(m.P[1], i))); return extend(m, forms.map(({ w, off }) => (_, i) => { const h = feet[i]; return h ? add(mix(at(m.P[1], i), at(m.P[2], i), h.of((v) => [w(v), 0, 0])[0]), h.of(off), 1 - ease(0, 3.5, h.d)) : at(m.P[2], i); })); }).wear('mesentery', { slip: 3, sweep: 4 });
}
