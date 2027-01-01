// 作図した切開線・切離線・器具の位置と、トロッカーを通す孔の検査。配信データから実寸（cm）を測り、文献の記載やカニューレの寸法をもとに決めた範囲に収まっていることを調べる
// 使い方：node tests/anatomy.mjs
import fs from 'node:fs';
import path from 'node:path';
import { surfaceGrid } from '../pipeline/geometry/near.mjs';
import { PROCEDURES } from '../src/procedures/index.ts';
import { UV_STEP, unpack } from '../src/scene/codec.ts';
import { CANNULA } from '../src/scene/forge.ts';

/** 距離を測る上限（cm） */
const FAR = 6;

/** 術式 1 つの配信データ。返す関数 g(状態, 構造または骨盤の部分の識別子, …) は、その状態の位置（cm）と三角形の組を並べる。within は同じ働きで、その状態にない構造を飛ばす */
async function load(id) {
  const file = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, `../packs/${id}.json`), 'utf8')), meshes = await unpack(file);
  const within = (state, ...names) => names.flatMap((name) => {
    const s = file.states.indexOf(state), part = file.parts.indexOf(name) + 1;
    return meshes.filter((m) => m.head.of[s] >= 0 && (m.head.id === name || (part && m.part))).map((m) => {
      const own = (i) => m.head.id === name || [0, 1, 2].some((k) => m.part[m.index[i - (i % 3) + k]] === part), P = m.position[m.head.of[s]];
      return { id: name, uv: m.uv, idx: m.index.filter((_, i) => own(i)), pos: Float64Array.from({ length: 3 * m.head.v }, (_, i) => P[4 * Math.floor(i / 3) + (i % 3)] * file.step) };
    }).filter((q) => q.idx.length);
  });
  const all = (state, ...names) => { const found = within(state, ...names); for (const name of names) if (!found.some((q) => q.id === name)) throw new Error(`${id} の状態 ${state} に ${name} がない`); return found; };
  return Object.assign(all, { states: file.states, within });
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

const packs = await Promise.all(PROCEDURES.map((p) => load(p.id))), [chole, appe, tapp, tlh] = packs;
const [net] = tapp('fixed', 'prosthesis'), cloth = [0, 1].map((k) => { const v = Array.from(net.idx, (i) => net.uv[2 * i + k] * UV_STEP); return Math.max(...v) - Math.min(...v); }), hem = rim(net);
const cooper = tapp('mpo', 'cooperLig'), tacks = pieces(tapp('fixed', 'tack')), low = tacks.filter((t) => Math.min(...reach(t, cooper)) < 0.3).flat(), high = tacks.filter((t) => Math.min(...reach(t, cooper)) >= 0.3).flat(), from = (list, ...names) => Math.min(...reach(list, tapp('mpo', ...names)));
const bile = chole('duct', 'commonBileDuct', 'commonHepaticDuct'), safe = points(chole('lift', 'safetyLine'));
/** 盲腸の側に残した虫垂の、盲腸の壁からの距離。切り離した虫垂は、トロッカーから引き出したあとの形で入っているので、除く */
const stump = pieces(appe('done', 'appendix')).map((p) => reach(p, appe('done', 'ascendingColon'))).reduce((a, b) => (Math.min(...a) < Math.min(...b) ? a : b));
/** 腹側から見て、右の尿管と子宮動脈が交わる所の、それぞれの点 */
const [ureter, artery] = points(tlh('side', 'ureterR')).flatMap((p) => points(tlh('side', 'uterineArteryR')).map((q) => [p, q])).reduce((a, b) => (Math.hypot(a[0][0] - a[1][0], a[0][2] - a[1][2]) < Math.hypot(b[0][0] - b[1][0], b[0][2] - b[1][2]) ? a : b));
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (v) => v.map((q) => q / Math.hypot(...v));
/** ポートを通る腹壁の垂線から、孔の縁までの距離と、カニューレの外側の半径との差。どの状態でも縁が 1 周していることも確かめ、していなければ Infinity を返す */
const hole = (own, { at, inward, size }) => Math.max(...own.states.map((state) => {
  const n = unit(inward), u = unit(cross(n, [0.6, 0, 0.8])), w = cross(n, u), edge = own.within(state, 'abdominalWall', 'pelvis').flatMap(rim).map((p) => p.map((v, k) => v - at[k])).filter((v) => Math.abs(dot(v, n)) < 1).map((v) => [dot(v, u), dot(v, w)]).filter((v) => Math.hypot(...v) < CANNULA[size].outer + 0.05);      // 少し離れた所には、腹壁と骨盤の面が重なる境目もあるので、除く
  const turn = edge.map(([x, y]) => Math.atan2(y, x)).sort((a, b) => a - b), open = Math.max(...turn.map((a, i) => (turn[i + 1] ?? turn[0] + 2 * Math.PI) - a));
  return edge.length && open < Math.PI / 6 ? Math.max(...edge.map((v) => Math.abs(Math.hypot(...v) - CANNULA[size].outer))) : Infinity;
}));

/** [術式、測る所、実測値（cm）、下限、上限、根拠] */
const CHECKS = [
  ['胆嚢摘出術', '胆嚢管のクリップ〜総胆管・総肝管', gap(chole('duct', 'clip'), bile), 0.4, null, '総胆管・総肝管に掛けない'],
  ['胆嚢摘出術', '漿膜切開線の、R4U 線から腹側への隔たり', Math.min(...points(chole('lift', 'incisionLine')).map((p) => p[1] - safe.reduce((a, b) => (apart(b, p) < apart(a, p) ? b : a))[1])), 0.3, null, 'R4U 線より腹側で切る（Wakabayashi 2018）'],
  ['虫垂切除術', '盲腸の壁〜虫垂断端の先', Math.max(...stump), null, 0.5, 'Manatakis 2019'],
  ['TAPP', '腹膜切開線（縫合線）〜内鼠径輪', gap(tapp('closed', 'suture'), tapp('mpo', 'deepRing')), 4, null, 'Furtado 2019'],
  ['TAPP', 'メッシュの横幅', cloth[0], 15, null, 'HerniaSurge 2018'],
  ['TAPP', 'メッシュの縦幅', cloth[1], 10, null, 'HerniaSurge 2018'],
  ['TAPP', 'メッシュの縁〜内鼠径輪', from(hem, 'deepRing'), 3, null, 'Furtado 2019'],
  ['TAPP', 'メッシュの縁〜大腿輪', from(hem, 'femoralRing'), 3, null, 'Furtado 2019'],
  ['TAPP', 'Cooper 靱帯の固定具〜corona mortis', from(low, 'coronaMortisR'), 1, null, '恥骨結合の近くに打つ（Ates 2016）'],
  ['TAPP', 'Cooper 靱帯の固定具〜外腸骨静脈', from(low, 'externalIliacVeinR'), 1.5, null, 'doom の範囲に打たない（Furtado 2019）'],
  ['TAPP', '前腹壁の固定具〜腸恥靱帯', from(high, 'iliopubicTract'), 2, null, 'Reinpold 2015、Furtado 2019'],
  ['TAPP', '前腹壁の固定具〜下腹壁動静脈', from(high, 'inferiorEpigastricArteryR', 'inferiorEpigastricVeinR'), 1, null, '血管を避ける（Furtado 2019）'],
  ['子宮全摘術', '子宮動静脈のクリップ〜尿管', gap(tlh('uterine', 'clip'), tlh('uterine', 'ureterR')), 1, null, '尿管に掛けない'],
  ['子宮全摘術', '交差する所で、尿管が子宮動脈より背側にある距離', artery[1] - ureter[1], 0.5, null, '尿管は子宮動脈の背側を通る'],
  ['子宮全摘術', '交差する所の、尿管〜子宮頸部', Math.min(...reach([ureter], tlh('side', 'cervix', 'uterus'))), 1.5, 3.1, 'Hurd 2001：平均 2.3、標準偏差 0.8'],
  ['子宮全摘術', '腟管の切開線〜尿管', gap(tlh('back', 'incisionLine'), tlh('back', 'ureterR', 'ureterL')), 1, null, '尿管から離す'],
  ...PROCEDURES.flatMap(({ title, ports }, k) => ports.map((port) => [title, `${port.ja}のトロッカーの孔の縁と、カニューレの外径とのずれ`, hole(packs[k], port), null, 0.01, `外径 ${(20 * CANNULA[port.size].outer).toFixed(1)} mm`])),
];
let bad = 0;
console.log('作図した切開線・切離線・器具の位置と、トロッカーの孔（cm）');
for (const [title, what, value, least, most, basis] of CHECKS) { const off = (least !== null && value < least - 5e-3) || (most !== null && value > most + 5e-3), range = [least === null ? '' : `${least} 以上`, most === null ? '' : `${most} 以下`].filter(Boolean).join(' '); if (off) bad++; console.log(`  ${title}  ${what}  ${value.toFixed(value < 0.1 ? 4 : 2)}  範囲 ${range}（${basis}）${off ? '  範囲の外' : ''}`); }
process.exitCode = bad ? 1 : 0;
