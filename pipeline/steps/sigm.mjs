// S状結腸切除術：内側の腹膜切開線、IMA 根部のクリップと切離、外側の切開線、肛門側の切離線
import { Stage, add, along, at, contour, cross, dashes, divide, dot, ease, len, mix, size, smooth, spine, sub, trail, unit } from './stage.mjs';
import { surfaceGrid } from '../geometry/near.mjs';

/** 岬角と大動脈の前面を見る視点、IMA の根部を見る視点、左の傍結腸溝を見る視点、骨盤の入口を見る視点 */
const FRONT = [0.68, 9.54, 0.82], ROOT = [0.65, 7.43, 0.12], GUTTER = [7, 12, 3], PELVIS = [-1, 8.5, 8.5];
/** S状結腸の口側の端 */
const START = [9.2, 1.6, 6.2];
/** 間膜を開いた窓の中に見える部分 */
const WINDOW = ['retroperitonealFascia', 'dissectionEdge', 'psoasUnderFascia', 'aortaUnderFascia', 'commonIliacArteryUnderFascia', 'commonIliacVeinUnderFascia', 'externalIliacArteryUnderFascia', 'peritonealEdge', 'mesocolonDorsal', 'mesocolonMedial'];

export function sigm(base) {
  const S = new Stage(base).state('ligated', 'open').state('lateral', 'base');
  ribbons(S);
  S.drop('sigmoidVeins', 'open', 'ligated');      // 持ち上げた間膜と一緒に動かない、もとの位置の静脈
  S.rename('pelvisOpen', 'peritonealEdge', 'mesocolonEdge', ['mesocolonDorsal', 'mesocolonMedial']);      // 切開縁のうち、持ち上げた間膜の側
  // 内側の切開線：開いた窓の右の縁（岬角から IMA の根部の右側まで）を、閉じた腹膜の上にたどる
  const opened = S.take('pelvisOpen', 'open'), edge = contour(opened, Array.from({ length: size(opened) }, (_, i) => (WINDOW.includes(S.partOf(opened, i)) ? 1 : -1)))[0], first = edge.findIndex(({ p }) => p[0] < 0.1), see = S.cast(S.shapes('base'));
  const medial = trail(edge.slice(first).filter((_, i, q) => i < q.findIndex((c) => c.p[2] > 8.6)), 0.1, 30).map(({ p }) => see(FRONT, p)).filter(Boolean); S.put('incisionLine', dashes(medial, FRONT), { base: 0 });

  // IMA：大動脈の前面から 1.6 cm の断端を残して切る。大動脈の側に 2 本、腸管の側に 1 本のクリップを掛ける
  const ima = S.take('ima', 'open'), line = spine(ima, [0.81, 3.63, -2.28]), { near, far, nearClips, farClips } = divide(ima, line, { cut: 2, gap: 0.34, clips: [1.36, 1.67, 2.45], front: unit(sub(ROOT, along(line, 2).o)), clipSize: { long: 1, gap: 0.075, r: 0.06 } });
  S.drop('ima', 'ligated').put('ima', near, { ligated: 0 }).put('ima', far, { ligated: 0 }).put('clip', nearClips, { ligated: 0 }).put('clip', farClips, { ligated: 0 });

  // 外側の切開線：下行結腸から S状結腸の外側で、腸管と後腹膜の境に沿う
  const colon = spine(S.take('descendingColon', 'base'), [8, 3, -8]).path, gutter = S.cast(S.shapes('base', ['descendingColon', 'sigmoidColon', 'pelvis', 'retroperitoneum', 'abdominalWall']));
  // S状結腸の手前で面が大きく離れる所から先は引かない
  const lateral = trail(colon.map((p) => ({ p: add(p, [2.4, 0.3, 0]), n: [0, 1, 0] })), 0.15, 30).map(({ p }) => gutter(GUTTER, p)).filter(Boolean), end = lateral.findIndex((q, i) => i && len(sub(q.p, lateral[i - 1].p)) > 0.5), shore = trail(lateral.slice(0, end < 0 ? undefined : end), 0.1, 6);
  S.put('incisionLine', dashes(shore, GUTTER), { lateral: 0 });

  // 肛門側の切離線：結腸ひもが消えた先の、上部直腸を 1 周する
  const gut = S.take('sigmoidColon', 'open'), { o, d } = along(spine(gut, START), 25), side = Array.from({ length: size(gut) }, (_, i) => dot(sub(at(gut.P[0], i), o), d)), away = (list) => list.reduce((t, { p }) => t + len(sub(p, o)), 0) / list.length;
  const ring = contour(gut, side).reduce((a, b) => (away(b) < away(a) ? b : a));      // 平面はほかのわなも横切るので、中心線の点を囲む輪を選ぶ
  S.put('divisionLine', dashes(ring, PELVIS, { width: 0.16 }), { ligated: 0 });
}

/** S状結腸の自由ひもと大網ひも。下行結腸のひもの端から、間膜の付着と反対の側と、そこから 120° 離れた側を通り、直腸 S状部で広がりながら、まわりの色に近づいて、肛門側の切離線の手前で消える。間膜ひもは間膜の付着部に隠れるので描かない */
const RIBBONS = [['taeniaLibera', [9.5, 3.15, 5.77], 0], ['taeniaOmental', [10.6, -0.2, 5.77], 2.1]];
function ribbons(S) {
  const gut = S.take('sigmoidColon', 'open'), line = spine(gut, START), root = S.shapes('open', ['pelvisOpen'], ['mesocolonDorsal', 'mesocolonMedial'])[0], grid = surfaceGrid([root], 9), all = 23.6, steps = Array.from({ length: 92 }, (_, i) => 3 + (i * (all - 3)) / 91), flat = (v, d) => unit(sub(v, d.map((q) => q * dot(v, d))));
  const away = smooth(steps.map((s) => { const { o, d } = along(line, s); grid.distance(...o, '', 9); const { t, v, w } = grid.found, [a, b, c] = [0, 1, 2].map((k) => at(root.pos, root.idx[t + k])), q = add(add(a, sub(b, a), v), sub(c, a), w); return flat(sub(o, q), d); }), 40);
  for (const [id, end, angle] of RIBBONS) {
    const rows = smooth(steps.map((s, i) => { const { o, d } = along(line, s), a = flat(away[i], d), r = angle, v = add(a.map((q) => q * Math.cos(r)), cross(d, a), Math.sin(r)); return mix(flat(sub(end, o), d), v, ease(3, 7.5, s)); }), 6).map((v, i) => { const s = steps[i], { o, d } = along(line, s), a = flat(v, d), e = ease(19, all, s); return { o, a, w: unit(cross(d, a)), half: 0.5 - 0.16 * ease(3, 7, s) + 0.5 * e, c: mix([171, 106, 87], [115, 60, 48], e) }; });
    S.put(id, S.belt('sigmoidColon', 'open', rows), { rest: 0, base: 1, open: 2, ligated: 2, lateral: 1 });
  }
}
