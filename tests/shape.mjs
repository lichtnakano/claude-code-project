// 配信データの形の検査。すべての術式と状態で、つなぎ目の縁が離れていないか、つなぎ目の両側で傾きや明るさが段差になっていないか、法線が面の向きと食い違っていないかを調べる
// 使い方：node tests/shape.mjs [術式 …]
import fs from 'node:fs';
import path from 'node:path';
import { surfaceGrid } from '../pipeline/geometry/near.mjs';
import { plant } from '../pipeline/geometry/tree.mjs';
import { OVARIAN, ROUND } from '../pipeline/steps/tlh.mjs';
import { PROCEDURES } from '../src/procedures/index.ts';
import { unpack } from '../src/scene/codec.ts';
import { CANNULA } from '../src/scene/forge.ts';
import { bent, faceNormals, strays, twins } from '../src/scene/normals.ts';
import { route, sightline } from '../src/scene/scope.ts';

const PACKS = path.join(import.meta.dirname, '../packs'), VIEWS = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, '../geometry/viewpoints.json'), 'utf8')), only = process.argv.slice(2);
/** 縁の全長が、相手の面からこの距離（cm）に収まるべきつなぎ目 */
const SEAMS = [
  ['stomach', ['duodenum'], 0.02], ['duodenum', ['stomach'], 0.02],                                                 // 胃と十二指腸の境目
  ['pelvisOpen', ['pelvis', 'retroperitoneum'], 0.15],                                                              // 腹膜を開いた範囲と、まわりの腹膜（まわりの腹膜の下へ、0.1 cm まで沈めた所がある）
  ['pelvis', ['pelvisOpen', 'abdominalWall', 'retroperitoneum'], 0.3], ['retroperitoneum', ['abdominalWall', 'pelvis', 'pelvisOpen'], 0.3],      // 腹腔を囲む面どうし（少しずれて重なる）
  ...['taeniaLibera', 'taeniaOmental', 'taeniaMesocolic'].map((id) => [id, ['cecum', 'ascendingColon', 'transverseColon', 'descendingColon', 'sigmoidColon'], 0.3]),      // 結腸ひもと結腸
];

/** 靱帯を切った所。断端の下に隠した面の縁があるので、ここから 1.4 cm 以内は、つなぎ目として調べない（すき間が見えないことは holes.cjs で確かめる） */
const CUTS = { tlh: [ROUND.right, ROUND.left, OVARIAN] };
/** p が、トロッカーの孔の縁にあるか。孔はカニューレがふさぐので、つなぎ目として調べない（孔の寸法は anatomy.mjs で確かめる） */
const pierced = (id, p) => PROCEDURES.find((q) => q.id === id).ports.some(({ at, inward, size }) => { const v = p.map((x, k) => x - at[k]), l = Math.hypot(...inward), along = v.reduce((n, x, k) => n + (x * inward[k]) / l, 0); return Math.abs(along) < 1 && Math.abs(Math.sqrt(Math.max(0, v.reduce((n, x) => n + x * x, 0) - along * along)) - CANNULA[size].outer) < 0.05; });

/** 術式 id の状態 state を見る位置：V20 の術式ガイドの全視点と、その状態になる瞬間の規定視野（横と縦の画面） */
const eyesOf = (id, state) => { const p = PROCEDURES.find((q) => q.id === id), at = [...p.steps.flatMap((s, k) => (s.state === state ? k : [])), ...p.moves.flatMap((m, k) => (m.keys ?? []).flatMap((q) => (q.state === state ? k + q.s : [])))]; return [...VIEWS[id].map((v) => v.eye), ...[false, true].flatMap((tall) => { const course = route(p, tall); return at.map((u) => sightline(course.pose(u + 1)).eye.toArray()); })]; };

/** ひと続きに見えるべき面の組。手前にある側の縁で、相手の面との法線の差（度）と明るさの差（%）を測り、95 パーセンタイルが上限を超えないこと */
const SMOOTH = [['abdominalWall', 'retroperitoneum', 'pelvis'], ['stomach', 'duodenum']], TILT = 15, SHADE = 10;

/** 開いた縁の辺 */
function rim(m, twin) {
  const n = m.head.v, count = new Map();
  for (let i = 0; i < m.index.length; i += 3) for (let k = 0; k < 3; k++) { const a = twin[m.index[i + k]], b = twin[m.index[i + ((k + 1) % 3)]]; if (a !== b) { const h = Math.min(a, b) * n + Math.max(a, b); count.set(h, (count.get(h) ?? 0) + 1); } }
  return [...count].filter(([, c]) => c === 1).map(([h]) => [Math.floor(h / n), h % n]);
}

let bad = 0;
for (const f of fs.readdirSync(PACKS)) {
  if (only.length && !only.includes(f.replace('.json', ''))) continue;
  const steps = [], file = JSON.parse(fs.readFileSync(path.join(PACKS, f), 'utf8')), eyes = VIEWS[file.id].map((v) => v.eye), meshes = (await unpack(file)).filter((m) => !m.head.deep), twin = new Map(meshes.map((m) => [m, twins(m.position[0], m.head.v)])), wide = new Map(), lines = [];
  let turned = 0, vertices = 0, hidden = 0, backed = 0;
  for (const m of meshes) for (let s = 0; s < m.position.length; s++) {
    const N = s ? bent(m, s) : m.normal, F = faceNormals(m.index, m.position[s], m.head.v, twin.get(m));
    for (let i = 0; i < m.head.v; i++) { vertices++; const n = N.subarray(4 * i, 4 * i + 3), g = F.subarray(3 * i, 3 * i + 3); if (strays(n, g) && n[0] * g[0] + n[1] * g[1] + n[2] * g[2] < 0.1 * 127) turned++; }
  }
  for (const [si, state] of file.states.entries()) {
    let scene = null; const here = meshes.filter((m) => m.head.of[si] >= 0), at = (m) => m.position[m.head.of[si]], cm = (m) => Float32Array.from({ length: 3 * m.head.v }, (_, i) => at(m)[4 * Math.floor(i / 3) + (i % 3)] * file.step);
    for (const [id, partners, limit] of SEAMS) {
      for (const m of here) {
        if (m.head.id !== id) continue;
        // 作図で継ぎ足した、同じ構造の別の面も相手に数える
        const others = here.filter((q) => q !== m && (q.head.id === id || partners.includes(q.head.id))), P = cm(m); if (!others.length) continue;
        const grid = surfaceGrid(others.map((q) => ({ id: q.head.id, pos: cm(q), idx: q.index })), 0.6);
        for (const [a, b] of rim(m, twin.get(m))) for (const t of [0.25, 0.75]) {
          const p = [0, 1, 2].map((k) => P[3 * a + k] * (1 - t) + P[3 * b + k] * t); if (pierced(file.id, p) || CUTS[file.id]?.some((c) => Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]) < 1.4)) continue;
          const d = grid.distance(...p, '', 0.6); if (d <= (wide.get(id)?.d ?? -1)) continue;
          // 上限より離れていても、どの視点からも、ほかの面に隠れて見えない縁は除く。層を重ねて描いた腹膜外の壁では、縁が見えていても、そのすぐ脇を通る視線が奥の層に当たるなら、抜けて見えないので除く
          if (d > limit) {
            scene ??= { ...plant(here.map((q) => ({ pos: cm(q), idx: q.index }))), from: eyesOf(file.id, state) };
            const look = (e, q, far) => { const v = q.map((x, k) => x - e[k]), l = Math.hypot(...v); return scene.tree.ray(...e, ...v.map((x) => x / l), 0, far ?? l - 0.02); }, seen = scene.from.filter((e) => !look(e, p)); if (!seen.length) { hidden++; continue; }
            const run = [0, 1, 2].map((k) => P[3 * b + k] - P[3 * a + k]), side = (e) => { const v = p.map((x, k) => x - e[k]), s = [v[1] * run[2] - v[2] * run[1], v[2] * run[0] - v[0] * run[2], v[0] * run[1] - v[1] * run[0]], l = Math.hypot(...s) || 1; return s.map((x) => (0.04 * x) / l); };
            if (id === 'pelvisOpen' && seen.every((e) => { const s = side(e); return [1, -1].every((w) => look(e, p.map((x, k) => x + w * s[k]), 80)); })) { backed++; continue; }
          }
          wide.set(id, { d, limit, where: `${state}、${p.map((v) => v.toFixed(1)).join(' ')}` });
        }
      }
    }
  }
  for (const [si] of file.states.entries()) for (const group of SMOOTH) for (const a of meshes) for (const b of meshes) {
    if (a === b || !group.includes(a.head.id) || !group.includes(b.head.id) || a.head.id === b.head.id || a.head.of[si] < 0 || b.head.of[si] < 0) continue;
    const cm = (m) => Float32Array.from({ length: 3 * m.head.v }, (_, i) => m.position[m.head.of[si]][4 * Math.floor(i / 3) + (i % 3)] * file.step), P = cm(a), Q = cm(b), grid = surfaceGrid([{ id: 'b', pos: Q, idx: b.index }], 0.3), light = (m, i) => [0, 1, 2].reduce((n, k) => n + m.color[m.head.of[si]][4 * i + k], 0), FA = faceNormals(a.index, a.position[a.head.of[si]], a.head.v, twin.get(a)), FB = faceNormals(b.index, b.position[b.head.of[si]], b.head.v, twin.get(b));
    // 相手の面の、見る側。視点の多くがある側を表とする
    let front = 0; for (let i = 0; i < b.head.v; i += 5) for (const e of eyes) front += Math.sign([0, 1, 2].reduce((n, k) => n + (e[k] - Q[3 * i + k]) * b.normal[4 * i + k], 0));
    for (const v of new Set(rim(a, twin.get(a)).flat())) {
      const p = [0, 1, 2].map((k) => P[3 * v + k]); if (grid.distance(...p, '', 0.3) >= 0.3) continue;
      const { t, v: x, w: y } = grid.found, own = [b.index[t], b.index[t + 1], b.index[t + 2]], mix = (get) => (1 - x - y) * get(own[0]) + x * get(own[1]) + y * get(own[2]), n = [0, 1, 2].map((k) => mix((i) => b.normal[4 * i + k])), q = [0, 1, 2].map((k) => mix((i) => Q[3 * i + k]));
      if (Math.sign(front) * [0, 1, 2].reduce((s, k) => s + (p[k] - q[k]) * n[k], 0) < -0.02 * 127) continue;      // 相手の裏に隠れた縁は見えない（合わせた縁は、相手の面の 0.01 cm 下にある）
      const f = [0, 1, 2].map((k) => mix((i) => FB[3 * i + k])); if (Math.abs([0, 1, 2].reduce((s, k) => s + f[k] * FA[3 * v + k], 0)) < 0.5 * Math.hypot(...f)) continue;      // 面どうしが 60° より大きく折れる所（後腹膜の上端と腹壁など）は、ひと続きの面ではなく角
      const m = [0, 1, 2].map((k) => a.normal[4 * v + k]), cos = Math.abs([0, 1, 2].reduce((s, k) => s + m[k] * n[k], 0)) / (Math.hypot(...m) * Math.hypot(...n));
      steps.push([Math.acos(Math.min(1, cos)) * 57.3, 100 * Math.abs(light(a, v) / mix((i) => light(b, i)) - 1), `${a.head.id}→${b.head.id} ${file.states[si]} ${p.map((c) => c.toFixed(1)).join(' ')}`]);
    }
  }
  const [tilt, shade] = [0, 1].map((k) => steps.toSorted((a, b) => a[k] - b[k])[Math.floor(0.95 * steps.length)]), over = tilt[0] > TILT || shade[1] > SHADE;
  if (over) bad++;
  for (const [id, { d, limit, where }] of wide) { if (d > limit) bad++; lines.push(`${id} ${d >= 0.6 ? '0.6 以上' : d.toFixed(3)}（上限 ${limit}${d > limit ? `、超過：${where}` : ''}）`); }
  if (turned) bad++;
  console.log(`${file.id}\n  つなぎ目の縁から相手の面までの最大距離 cm：${lines.join('、')}${hidden + backed ? `。ほかの面に隠れて見えない縁 ${hidden} 点と、奥に次の層がある縁 ${backed} 点を除く` : ''}\n  ひと続きの面のつなぎ目（${steps.length} 点）の 95 パーセンタイル：傾きの差 ${tilt[0].toFixed(1)}°（上限 ${TILT}）、明るさの差 ${shade[1].toFixed(1)} %（上限 ${SHADE}）${over ? `、超過：${tilt[2]}、${shade[2]}` : ''}\n  面の向きと食い違う法線：${turned} ／ ${vertices} 頂点`);
}
process.exit(bad ? 1 : 0);
