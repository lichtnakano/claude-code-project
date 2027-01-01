// 見えている面の検査。手順の状態は、V20 の術式ガイドの全視点（geometry/viewpoints.json）と、その手順の規定視野から、遷移の途中だけで使う状態は、
// その瞬間の規定の視野から、スマートフォンと PC の画面の大きさで描き、次の 3 つを数える。
//   裏返り：閉じた形の同じ面の中で、三角形の向きが少数派になっている画素（薄い膜の表と裏が入れ替わって、まだらになった所）
//   刺さり合い：重なった膜どうし（腹壁・後腹膜・骨盤の腹膜・開いた面）が、縁でない所で前後に入れ替わる境目の長さ。
//     1 枚の膜の表と裏をなす 2 つの面どうしは数えない。その裏の面は、剥離の前線で壁と 1 本の線で接するので、壁との境目は、島になって散った所だけを数える
//   輪郭の角：輪郭の折れ線の角のうち、なめらかな曲線から 4 画素（実画素）以上ずれるもの
// 器具は、角のある部品を組み合わせた形なので、裏返りと輪郭の角の対象から除く。
// 使い方：node tests/surface.mjs [術式 …]
import fs from 'node:fs';
import path from 'node:path';
import { SCREENS, raster } from '../pipeline/geometry/raster.mjs';
import { unpack } from '../src/scene/codec.ts';
import { STRUCTURES } from '../src/generated/structures.ts';
import { PROCEDURES } from '../src/procedures/index.ts';
import { route, sightline } from '../src/scene/scope.ts';

const ROOT = path.join(import.meta.dirname, '..'), VIEWS = JSON.parse(fs.readFileSync(path.join(ROOT, 'geometry/viewpoints.json'), 'utf8')), only = process.argv.slice(2);
const SHEET = /^(abdominalWall|retroperitoneum|pelvis|pelvisOpen)$/, CORNER = 4;
/** 上限：裏返り（構造ごとの、見える画素に占める割合 %）、刺さり合い（1 視野の画素）、輪郭の角（1 術式の数） */
const LIMIT = { back: 1, cross: 20, corner: 25 };

/** どの形でも位置が同じ頂点の、代表の番号。切り離す線の両側の頂点は、はじめの形では重なっているが、別の頂点とみなす */
function welded(m) {
  const first = new Map();
  return Int32Array.from({ length: m.head.v }, (_, v) => { const key = m.position.map((p) => p.subarray(4 * v, 4 * v + 3).join()).join(' '), i = first.get(key) ?? v; first.set(key, i); return i; });
}

/** 辺の両側の三角形、開いた縁に触れる三角形、形が閉じているかを調べる */
function survey(m) {
  const n = m.head.v, twin = welded(m), idx = Uint32Array.from(m.index, (v) => twin[v]), T = idx.length / 3, sides = new Map();
  for (let t = 0; t < T; t++) for (let k = 0; k < 3; k++) {
    const a = idx[3 * t + k], b = idx[3 * t + ((k + 1) % 3)]; if (a === b) continue;
    const key = Math.min(a, b) * n + Math.max(a, b); if (sides.has(key)) sides.get(key).push(t); else sides.set(key, [t]);
  }
  const edges = [...sides].map(([key, t]) => [Math.floor(key / n), key % n, t]), open = edges.filter(([, , t]) => t.length === 1), onRim = new Set(open.flatMap(([a, b]) => [a, b]));
  const organ = !/^(steel|zone)$/.test(STRUCTURES[m.head.id].tissue);
  return { m, id: m.head.id, idx, edges, organ, closed: organ && open.length <= 0.002 * edges.length, rim: Uint8Array.from({ length: T }, (_, t) => +[0, 1, 2].some((k) => onRim.has(idx[3 * t + k]))) };
}

/** 島とみなす大きさの上限（画面に占める割合。PC の画面で 17 画素四方にあたる） */
const ISLAND = 0.0003;
/** 1 枚の膜の表と裏をなす面の組（同じ構造で、頂点と三角形の数が同じもの）。面ごとに、相手の番号（なければ −1） */
const twins = (here) => here.map(({ m, id, idx }, i) => here.findIndex((o, j) => j !== i && o.id === id && o.m.head.v === m.head.v && o.idx.length === idx.length));
/** 同じ面が続く範囲の大きさ（画素ごと） */
function patches(of, W) {
  const size = new Int32Array(of.length), stack = [];
  for (let s = 0; s < of.length; s++) {
    if (size[s] || of[s] < 0) continue;
    const list = [s]; stack.push(s); size[s] = -1;
    while (stack.length) { const k = stack.pop(); for (const j of [k % W ? k - 1 : -1, k % W < W - 1 ? k + 1 : -1, k - W, k + W]) if (j >= 0 && j < of.length && !size[j] && of[j] === of[s]) { size[j] = -1; list.push(j); stack.push(j); } }
    for (const k of list) size[k] = list.length;
  }
  return size;
}

/** 画面の上での三角形の向き（奥行きの負の側は数えない） */
const turn = (Q, idx, t) => { const [a, b, c] = [0, 1, 2].map((k) => 3 * idx[3 * t + k]); return Q[a + 2] < 0.05 || Q[b + 2] < 0.05 || Q[c + 2] < 0.05 ? 0 : Math.sign((Q[b] - Q[a]) * (Q[c + 1] - Q[a + 1]) - (Q[c] - Q[a]) * (Q[b + 1] - Q[a + 1])); };

/** 輪郭の角。手前の面の縁で、折れ線の角が、前後の辺に接する円弧からどれだけ離れているか（実画素）を測る */
function corners({ idx, edges }, Q, Z, { W, H, density }) {
  const link = new Map(), found = [];
  for (const [a, b, t] of edges) if (t.length === 1 || (t.length === 2 && turn(Q, idx, t[0]) * turn(Q, idx, t[1]) < 0)) for (const [u, v] of [[a, b], [b, a]]) { if (!link.has(u)) link.set(u, []); link.get(u).push(v); }
  for (const [v, to] of link) {
    const x = Math.floor(Q[3 * v]), y = Math.floor(Q[3 * v + 1]), z = Q[3 * v + 2]; if (to.length !== 2 || x < 2 || y < 2 || x >= W - 2 || y >= H - 2 || z < 0.05) continue;
    let near = 0, far = 0; for (let j = -2; j <= 2; j++) for (let k = -2; k <= 2; k++) { const d = Z[(y + j) * W + x + k]; far = Math.max(far, d); if (Math.abs(j) < 2 && Math.abs(k) < 2) near = Math.max(near, d); }
    if (z >= near * 1.004 || far <= z * 1.03) continue;      // 隠れている点と、すぐ後ろに同じ面が続く点は、輪郭ではない
    const [a, b] = to, u = [Q[3 * v] - Q[3 * a], Q[3 * v + 1] - Q[3 * a + 1]], w = [Q[3 * b] - Q[3 * v], Q[3 * b + 1] - Q[3 * v + 1]], l = Math.min(Math.hypot(...u), Math.hypot(...w)), bend = Math.acos(Math.max(-1, Math.min(1, (u[0] * w[0] + u[1] * w[1]) / (Math.hypot(...u) * Math.hypot(...w) || 1))));
    const off = ((density * l) / 2) * Math.tan(bend / 4); if (bend < 1.75 && off >= CORNER) found.push({ off, x, y });
  }
  return found;
}

/** 術式 id の状態 state を、画面 screen で調べる視点 */
function viewsOf(id, state, { W, H }) {
  const p = PROCEDURES.find((q) => q.id === id), { steps, moves } = p, course = route(p, H > W);
  const at = [...steps.flatMap((s, k) => (s.state === state ? k : [])), ...moves.flatMap((m, k) => (m.keys ?? []).flatMap((q) => (q.state === state ? k + q.s : [])))], own = at.map((u) => { const { eye, view } = sightline(course.pose(u + 1)); return { name: `位置 ${u.toFixed(2)}`, eye: eye.toArray(), dir: view.toArray() }; });
  return [...(steps.some((s) => s.state === state) ? VIEWS[id].map((v, i) => ({ ...v, name: `視点 ${i}` })) : []), ...own];
}

for (const f of fs.readdirSync(path.join(ROOT, 'packs'))) {
  const file = JSON.parse(fs.readFileSync(path.join(ROOT, 'packs', f), 'utf8')); if (only.length && !only.includes(file.id)) continue;
  const all = (await unpack(file)).filter((m) => !m.head.deep).map(survey), back = new Map(), cross = { most: 0, where: '' }, corner = { count: 0, most: 0, where: '' };
  for (const [si, state] of file.states.entries()) {
    const here = all.filter(({ m }) => m.head.of[si] >= 0), kin = twins(here), items = here.map(({ m, idx }) => { const p = m.position[m.head.of[si]]; return { idx, P: Float32Array.from({ length: 3 * m.head.v }, (_, i) => p[4 * Math.floor(i / 3) + (i % 3)] * file.step) }; });
    for (const screen of SCREENS) for (const view of viewsOf(file.id, state, screen)) {
      const { W, H } = screen, { at, Z, of, tri } = raster(items, view, screen), where = `${state}、${view.name}、${screen.name}`, sides = here.map(() => [0, 0]), touch = []; let border = 0; // touch：膜の裏と壁の境目
      for (let k = 0; k < of.length; k++) {
        if (of[k] < 0) continue; const s = here[of[k]];
        if (s.closed) sides[of[k]][+(turn(at[of[k]], s.idx, tri[k]) > 0)]++;
        if (!SHEET.test(s.id) || s.rim[tri[k]]) continue;
        for (const j of [...(k % W < W - 1 ? [k + 1] : []), ...(k + W < W * H ? [k + W] : [])]) { const o = of[j] < 0 || of[j] === of[k] ? null : here[of[j]]; if (!o || !SHEET.test(o.id) || o.rim[tri[j]] || Math.abs(Z[k] - Z[j]) >= 0.05 || kin[of[k]] === of[j]) continue; if (s.id !== o.id && (kin[of[k]] >= 0 || kin[of[j]] >= 0)) touch.push(k, j); else border++; }
      }
      if (touch.length) { const area = patches(of, W); for (let q = 0; q < touch.length; q += 2) if (Math.min(area[touch[q]], area[touch[q + 1]]) < ISLAND * W * H) border++; }
      here.forEach(({ id }, i) => { const [a, b] = sides[i], n = back.get(id) ?? { seen: 0, turned: 0 }; back.set(id, n); n.seen += a + b; n.turned += Math.min(a, b); });
      if (border > cross.most) Object.assign(cross, { most: border, where });
      here.forEach((s, i) => { if (!s.organ) return; for (const { off, x, y } of corners(s, at[i], Z, screen)) { corner.count++; if (off > corner.most) Object.assign(corner, { most: off, where: `${s.id}、${where}、${x}, ${y}` }); } });
    }
  }
  const [id, worst] = [...back].filter(([, n]) => n.seen).map(([id, n]) => [id, (100 * n.turned) / n.seen]).sort((a, b) => b[1] - a[1])[0], over = [worst > LIMIT.back, cross.most > LIMIT.cross, corner.count > LIMIT.corner];
  if (over.some(Boolean)) process.exitCode = 1;
  console.log(`${file.id}\n  裏返り：最大 ${worst.toFixed(2)} %（${id}）（上限 ${LIMIT.back}${over[0] ? '、超過' : ''}）\n  膜の刺さり合い：1 視野で最大 ${cross.most} 画素${cross.where && `（${cross.where}）`}（上限 ${LIMIT.cross}${over[1] ? '、超過' : ''}）\n  輪郭の ${CORNER} 画素以上の角：${corner.count} か所${corner.where && `、最大 ${corner.most.toFixed(1)} 画素（${corner.where}）`}（上限 ${LIMIT.corner}${over[2] ? '、超過' : ''}）`);
}
