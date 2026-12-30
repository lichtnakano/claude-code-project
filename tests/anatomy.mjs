// 作図した切開線・切離線・器具の位置の検査。配信データから実寸（cm）を測り、文献の記載をもとに決めた範囲に収まっていることを調べる
// 使い方：node tests/anatomy.mjs
import fs from 'node:fs';
import path from 'node:path';
import { surfaceGrid } from '../pipeline/geometry/near.mjs';
import { UV_STEP, unpack } from '../src/scene/codec.ts';

/** 距離を測る上限（cm） */
const FAR = 6;

/** 術式 1 つの配信データ。返す関数 g(状態, 構造または骨盤の部分の識別子, …) は、その状態の位置（cm）と三角形の組を並べる */
async function load(id) {
  const file = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, `../packs/${id}.json`), 'utf8')), meshes = await unpack(file);
  return (state, ...names) => names.flatMap((name) => {
    const s = file.states.indexOf(state), part = file.parts.indexOf(name) + 1, found = meshes.filter((m) => m.head.of[s] >= 0 && (m.head.id === name || (part && m.part))).map((m) => {
      const own = (i) => m.head.id === name || [0, 1, 2].some((k) => m.part[m.index[i - (i % 3) + k]] === part), P = m.position[m.head.of[s]];
      return { id: name, uv: m.uv, idx: m.index.filter((_, i) => own(i)), pos: Float64Array.from({ length: 3 * m.head.v }, (_, i) => P[4 * Math.floor(i / 3) + (i % 3)] * file.step) };
    }).filter((q) => q.idx.length);
    if (!found.length) throw new Error(`${id} の状態 ${state} に ${name} がない`); return found;
  });
}
const points = (list) => list.flatMap(({ pos, idx }) => [...new Set(idx)].map((i) => Array.from(pos.subarray(3 * i, 3 * i + 3))));
const apart = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
/** 点の列のそれぞれから、面までの距離 */
const reach = (list, to) => { const grid = surfaceGrid(to, FAR); return list.map((p) => grid.distance(...p, '', FAR)); };
/** 2 つの構造の最短距離 */
const gap = (a, b) => Math.min(...reach(points(a), b), ...reach(points(b), a));
/** 離れた器具が 1 つの面にまとまっているとき、0.5 cm 以上離れたものどうしに分ける */
function pieces(list) { const left = points(list), sets = []; while (left.length) { const set = [left.pop()]; for (const p of set) for (let i = left.length - 1; i >= 0; i--) if (apart(p, left[i]) < 0.5) set.push(...left.splice(i, 1)); sets.push(set); } return sets; }
/** 布の縁の点 */
function rim({ pos, idx }) { const name = (i) => [0, 1, 2].map((k) => Math.round(pos[3 * i + k] * 1e3)).join(), count = new Map(); for (let i = 0; i < idx.length; i++) { const a = idx[i], b = idx[i % 3 === 2 ? i - 2 : i + 1], key = [name(a), name(b)].sort().join(' '); count.set(key, { n: (count.get(key)?.n ?? 0) + 1, a }); } return [...count.values()].filter((e) => e.n === 1).map(({ a }) => Array.from(pos.subarray(3 * a, 3 * a + 3))); }

const [chole, appe, tapp, sigm, tlh] = await Promise.all(['chole', 'appe', 'tapp', 'sigm', 'tlh'].map(load));
const [net] = tapp('mesh', 'prosthesis'), cloth = [0, 1].map((k) => { const v = Array.from(net.idx, (i) => net.uv[2 * i + k] * UV_STEP); return Math.max(...v) - Math.min(...v); }), hem = rim(net);
const cooper = tapp('open', 'cooperLig'), tacks = pieces(tapp('mesh', 'tack')), low = tacks.filter((t) => Math.min(...reach(t, cooper)) < 0.3).flat(), high = tacks.filter((t) => Math.min(...reach(t, cooper)) >= 0.3).flat(), from = (list, ...names) => Math.min(...reach(list, tapp('open', ...names)));
const bile = chole('duct', 'commonBileDuct', 'commonHepaticDuct'), safe = points(chole('lift', 'safetyLine'));
/** 腹側から見て、右の尿管と子宮動脈が交わる所の、それぞれの点 */
const [ureter, artery] = points(tlh('side', 'ureterR')).flatMap((p) => points(tlh('side', 'uterineArteryR')).map((q) => [p, q])).reduce((a, b) => (Math.hypot(a[0][0] - a[1][0], a[0][2] - a[1][2]) < Math.hypot(b[0][0] - b[1][0], b[0][2] - b[1][2]) ? a : b));

/** IMA の、大動脈の側に残る断端の長さ。大動脈に接する所の中心から、切り口の中心まで */
const [stem, root] = sigm('ligated', 'ima').map((q) => [points([q]), reach(points([q]), sigm('ligated', 'aorta'))]).reduce((a, b) => (Math.min(...a[1]) < Math.min(...b[1]) ? a : b)), middle = (test) => { const own = stem.filter((_, i) => test(root[i])); return [0, 1, 2].map((k) => own.reduce((n, p) => n + p[k], 0) / own.length); };

/** [術式、測る所、実測値（cm）、下限、上限、根拠] */
const CHECKS = [
  ['胆嚢摘出術', '胆嚢管のクリップ〜総胆管・総肝管', gap(chole('duct', 'clip'), bile), 0.4, null, '総胆管・総肝管に掛けない'],
  ['胆嚢摘出術', '漿膜切開線の、R4U 線から腹側への隔たり', Math.min(...points(chole('lift', 'incisionLine')).map((p) => p[1] - safe.reduce((a, b) => (apart(b, p) < apart(a, p) ? b : a))[1])), 0.3, null, 'R4U 線より腹側で切る（Wakabayashi 2018）'],
  ['虫垂切除術', '盲腸の壁〜虫垂断端の先', Math.max(...reach(points(appe('done', 'appendix')), appe('done', 'ascendingColon'))), null, 0.5, 'Manatakis 2019'],
  ['TAPP', '腹膜切開線〜内鼠径輪', gap(tapp('base', 'incisionLine'), tapp('open', 'deepRing')), 4, null, 'Furtado 2019'],
  ['TAPP', 'メッシュの横幅', cloth[0], 15, null, 'HerniaSurge 2018'],
  ['TAPP', 'メッシュの縦幅', cloth[1], 10, null, 'HerniaSurge 2018'],
  ['TAPP', 'メッシュの縁〜内鼠径輪', from(hem, 'deepRing'), 3, null, 'Furtado 2019'],
  ['TAPP', 'メッシュの縁〜大腿輪', from(hem, 'femoralRing'), 3, null, 'Furtado 2019'],
  ['TAPP', 'Cooper 靱帯の固定具〜corona mortis', from(low, 'coronaMortisR'), 1, null, '恥骨結合の近くに打つ（Ates 2016）'],
  ['TAPP', 'Cooper 靱帯の固定具〜外腸骨静脈', from(low, 'externalIliacVeinR'), 1.5, null, 'doom の範囲に打たない（Furtado 2019）'],
  ['TAPP', '前腹壁の固定具〜腸恥靱帯', from(high, 'iliopubicTract'), 2, null, 'Reinpold 2015、Furtado 2019'],
  ['TAPP', '前腹壁の固定具〜下腹壁動静脈', from(high, 'inferiorEpigastricArteryR', 'inferiorEpigastricVeinR'), 1, null, '血管を避ける（Furtado 2019）'],
  ['S状結腸切除術', 'IMA の断端の長さ', apart(middle((d) => d < 0.1), middle((d) => d > Math.max(...root) - 0.1)), 1.5, 2, 'Petersen 2012'],
  ['S状結腸切除術', 'IMA のクリップ〜腰内臓神経', gap(sigm('ligated', 'clip'), sigm('ligated', 'lumbarSplanchnicNerves')), 0.3, null, '神経に掛けない（Moszkowicz 2011）'],
  ['S状結腸切除術', 'IMA のクリップ〜左尿管', gap(sigm('ligated', 'clip'), sigm('ligated', 'ureterL')), 2, null, '尿管に掛けない'],
  ['S状結腸切除術', '肛門側の切離線〜結腸ひもの終わり', gap(sigm('ligated', 'divisionLine'), sigm('ligated', 'taeniaLibera', 'taeniaOmental')), 1, null, '結腸ひものない上部直腸で切る（Petersen 2012）'],
  ['子宮全摘術', '子宮動静脈のクリップ〜尿管', gap(tlh('uterine', 'clip'), tlh('uterine', 'ureterR')), 1, null, '尿管に掛けない'],
  ['子宮全摘術', '交差する所で、尿管が子宮動脈より背側にある距離', artery[1] - ureter[1], 0.5, null, '尿管は子宮動脈の背側を通る'],
  ['子宮全摘術', '交差する所の、尿管〜子宮頸部', Math.min(...reach([ureter], tlh('side', 'cervix', 'uterus'))), 1.5, 3.1, 'Hurd 2001：平均 2.3、標準偏差 0.8'],
  ['子宮全摘術', '腟管の切開線〜尿管', gap(tlh('back', 'incisionLine'), tlh('back', 'ureterR', 'ureterL')), 1, null, '尿管から離す'],
];
let bad = 0;
console.log('作図した切開線・切離線・器具の位置（cm）');
for (const [title, what, value, least, most, basis] of CHECKS) { const off = (least !== null && value < least - 5e-3) || (most !== null && value > most + 5e-3), range = [least === null ? '' : `${least} 以上`, most === null ? '' : `${most} 以下`].filter(Boolean).join(' '); if (off) bad++; console.log(`  ${title}  ${what}  ${value.toFixed(2)}  範囲 ${range}（${basis}）${off ? '  範囲の外' : ''}`); }
process.exitCode = bad ? 1 : 0;
