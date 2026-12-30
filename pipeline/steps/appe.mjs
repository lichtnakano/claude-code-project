// 虫垂切除術：虫垂間膜と虫垂動脈の切離、虫垂根部の結紮と切離、切除後の断端
import { COLOR, Stage, add, along, at, cap, clip, cross, divide, dot, len, merge, pinch, score, sear, size, spine, sub, tie, unit } from './stage.mjs';

/** 虫垂間膜を展開した視野の視点（クリップと結び目の向きの基準） */
const EYE = [-4.33, 8.22, 8.04];
/** 虫垂間膜の面の向き */
const SHEET = unit([0.06, 0.88, -0.47]);

/** 回腸が盲腸につながる所。名札は、ここから口側へ 1.5 cm ほどの所を指す */
const VALVE = [-7.86, 3.65, 7.38];

export function appe(base) {
  const T = new Stage(base); for (const s of ['base', 'open', 'fan']) {
    const { path } = spine(T.take('appendix', s), [-7.38, 2.9, 11.17]), gut = T.take('smallBowel', s), near = Array.from({ length: size(gut) }, (_, i) => at(gut.P[0], i)).filter((p) => Math.abs(len(sub(p, VALVE)) - 1.5) < 0.4), c = near.reduce((q, p) => add(q, p, 1 / near.length), [0, 0, 0]), seen = T.cast(T.shapes(s, ['smallBowel']))(EYE, c);
    T.point('appendixBase', path[2], s).point('appendixTip', T.cast(T.shapes(s, ['appendix']))(EYE, path.at(-3)).p, s); if (seen) T.point('terminalIleum', seen.p, s);
  }
  const S = new Stage(base).state('vessel', 'fan').state('tied', 'fan').state('done', 'fan'), cut = { vessel: 0, tied: 0, done: 0 }, held = { vessel: 0, tied: 0 };
  // 虫垂の根部：盲腸の壁から出る所（中心線の始点から 0.63 cm）のすぐ先を 2 重に結紮し、壁から 0.5 cm の所で切る
  const appendix = S.take('appendix', 'fan'), body = spine(appendix, [-7.7, 2.33, 10.54]), knots = [0.8, 0.92, 1.85], front = (o) => unit(sub(EYE, o)), loops = knots.map((s, i) => { const { o, d } = along(body, s); return tie(o, d, front(o), 0.19, { side: i === 1 ? -1 : 1 }); });
  const stump = divide(pinch(appendix, body, knots, 0.44), body, { cut: 1.33, gap: 0.6, front: front(body.path[11]), end: { edge: COLOR.pale, core: COLOR.mucosa, bulge: 0.05 } });
  S.drop('appendix', 'tied', 'done').put('appendix', stump.near, { tied: 0, done: 0 }).put('appendix', stump.far, { tied: 0 });
  S.point('appendixStump', add(along(body, 1.03).o, front(body.path[10]), 0.12), 'tied', 'done');
  S.put('ligature', merge(loops[0], loops[1]), { tied: 0, done: 0 }).put('ligature', loops[2], { tied: 0 });

  // 虫垂間膜：自由縁（虫垂動脈の側）から虫垂の根部へ、少しずつ狭くなるように開いて切る。根部は、結紮する範囲の壁が見えるように、間膜を外す
  const vessel = S.take('appendicularArtery', 'fan'), course = spine(vessel, [-4.2, 4.49, 11.75]), A = along(course, 2.25).o, B = along(body, 1.3).o, u = unit(sub(B, A)), long = dot(sub(B, A), u), side = unit(cross(SHEET, u)), toTip = dot(sub(course.path[0], A), side) > 0 ? 1 : -1;
  const sheet = S.take('mesoappendix', 'fan'), wide = (p) => { const t = Math.max(0, Math.min(1, dot(sub(p, A), u) / long)); return 0.5 + t * (0.36 - 0.5); }, off = (p) => toTip * dot(sub(p, A), side);
  const part = (sign) => { const f = Array.from({ length: size(sheet) }, (_, i) => { const p = at(sheet.P[0], i); return sign * off(p) - wide(p); }), q = score(sheet, f, [0.06, 0.16]), { mesh, rim } = clip(q, q.tag); return cap(sear(mesh), rim, side.map((v) => -sign * toTip * v), { edge: COLOR.char, core: COLOR.pale }); };
  S.drop('mesoappendix', 'vessel', 'tied', 'done').put('mesoappendix', part(-1), cut).put('mesoappendix', part(1), held);
  const ends = divide(vessel, course, { cut: 2.25, gap: 0.56, clips: [2.68], front: SHEET, clipSize: { long: 0.55, gap: 0.05, r: 0.045 } });
  S.drop('appendicularArtery', 'vessel', 'tied', 'done').put('appendicularArtery', ends.far, cut).put('clip', ends.farClips, cut).put('appendicularArtery', ends.near, held);
  S.drop('graspMesoappendix', 'done');
}
