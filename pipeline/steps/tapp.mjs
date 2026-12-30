// 鼠径ヘルニア修復術（TAPP）：腹膜の切開線、メッシュの留置と固定、腹膜の縫合閉鎖
import { drape } from './cloth.mjs';
import { Stage, at, clip, contour, dashes, len, merge, paint, ridge, running, size, sub, tackShape, trail } from './stage.mjs';

/** 切開線と縫合線を見る視点（臍の近く） */
const EYE = [0.5, 8.0, 4.0];
/** 腹膜を開いた窓の中に見える壁 */
const WALL = ['rectusMuscle', 'transversalisFascia', 'iliopubicTract', 'preperitonealFat', 'iliopsoas', 'deepRing', 'hesselbach', 'pubicRamus', 'retzius', 'obturatorInternus', 'cooperLig', 'femoralRing'];

export function tapp(base) {
  const S = new Stage(base).state('mesh', 'open').state('closed', 'base');
  // 切開線：開いた窓の上縁を、内側臍ひだの外側から上前腸骨棘の側まで、閉じた腹膜の上にたどる
  const opened = S.take('pelvisOpen', 'open'), edge = contour(opened, Array.from({ length: size(opened) }, (_, i) => (['peritonealEdge', 'peritonealFlap', ...WALL].includes(S.partOf(opened, i)) ? 1 : -1)))[0], rise = edge.filter(({ p }) => p[1] > 4.9 + 0.33 * Math.max(0, p[2] - 9.8) && p[0] < -3.3);
  const see = S.cast(S.shapes('base', ['pelvis'])), line = rise.map(({ p }) => see(EYE, p)).filter(Boolean);
  S.put('incisionLine', dashes(line, EYE), { base: 0 });

  // メッシュ：15 cm × 10 cm。恥骨結合の正中側から上前腸骨棘までの折れ目に合わせ、前腹壁の側へ 5.5 cm、背側へ 4.5 cm 広げる
  const tubes = S.shapes('open', ['externalIliacArteryR', 'externalIliacVeinR', 'testicularArteryR', 'testicularVeinR', 'vasR', 'inferiorEpigastricArteryR', 'inferiorEpigastricVeinR', 'coronaMortisR', 'obturatorNerveR', 'genitofemoralGenitalR', 'genitofemoralFemoralR', 'lateralFemoralCutaneousR', 'femoralNerveR']), wall = S.shapes('open', ['pelvisOpen'], WALL);
  const { mesh, on } = drape(S.cast([...wall, ...tubes]), { a: [-0.5, 4.2, 17.7], b: [-10.6, 4.9, 9.8], into: [-0.37, -0.1, 0.9], from: -1.2, wide: 15, up: 5.5, down: 4.5, thin: S.cast(tubes), color: paint(248, 250, 252) });
  // 固定：Cooper 靱帯に 2 か所（corona mortis から 1 cm 以上内側）と、腸恥靱帯より 2 cm 以上腹側の前腹壁に 3 か所。血管（doom）と神経（pain）の範囲には打たない
  // 膀胱の側の下の角は、恥骨結合へ向けて少しずつ切り詰める。下縁は Cooper 靱帯の 2 cm ほど背側で、開いていない腹膜の裏に入る
  const net = clip(mesh, Array.from({ length: size(mesh) }, (_, i) => mesh.uv[2 * i + 1] + 3.8 + 0.2 * Math.max(0, Math.min(6, mesh.uv[2 * i] + 6.3)))).mesh;
  S.put('prosthesis', net, { mesh: 0 }).put('tack', merge(...[[0, 0.9], [0.6, 0], [1.5, 4.2], [3.8, 4.6], [9.6, 4.4]].map(([a, b]) => { const { p, n, d } = on(a, b); return tackShape(p, n, d); })), { mesh: 0 });

  // 腹膜の閉鎖：切開線に沿って、縫い合わせた盛り上がりと連続縫合の糸を加える
  const way = trail(line), skin = S.take('pelvis', 'base'), near = (p) => { let best = 0, least = Infinity; for (let i = 0; i < size(skin); i++) { const d = len(sub(at(skin.P[0], i), p)); if (d < least) { least = d; best = i; } } return { c: at(skin.C[0], best), blend: skin.blend[best] }; };
  S.put('pelvis', ridge(way, near), { closed: 0 }).put('suture', running(way), { closed: 0 });
}
