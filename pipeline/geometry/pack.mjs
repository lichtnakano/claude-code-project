// geometry/abdomen.glb（原本）から、術式ごとの配信用データ public/packs/<術式>.json と、構造の型 src/generated/structures.ts を作る。
// 使い方：node pipeline/geometry/pack.mjs [術式 …]。--types を付けると、構造の型だけを作る
//
// 間引きの許容誤差は頂点ごとに変える。
// ・術式ごとの視点（geometry/viewpoints.json。V20 の術式ガイドの視野）から見て、約 1.4 画素（画角 70°・800 px）に当たる大きさまで許す。画角（横長の画面の隅まで、55°）の外は 2 倍、視点の後ろは 3 倍
// ・ほかの構造との距離の 0.35 倍と 0.15 mm のうち、大きいほうを超えない（重なりの順が入れ替わったり、接した臓器の間が開いたりしないようにするため）
// ・管や薄い板の厚みの 0.4 倍（血管・胆管・神経などの細い管は 0.15 倍）を超えない（つぶれないようにするため）
// ・どの視点からも見えない頂点は、そのほかの条件を保ったまま 2 倍まで許す
// 誤差には、位置のずれのほかに、ほかの状態での位置、面の向き、明るさ、脂肪の割合のずれも数える（WEIGHT）。面の向きを数えないと、濡れた面の反射が角ばる。
// 原本が粗く、近くから見ると輪郭が折れ線に見える所は、間引く前になめらかに割っておく（refine.mjs）。
// 細かい誤差から順に間引き、許容誤差の小さい頂点を固定しながら次の段へ進むので、境目に段差やすき間ができない。
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { MeshoptSimplifier as SIMP, MeshoptEncoder as ENC } from 'meshoptimizer';
import { readGLB } from './glb.mjs'; import { PACKS } from './packs.mjs'; import { STRUCTURES, PARTS, GROUPS, GRAIN, LONG, TONE, VEIN, ARTERY, tissueOfPart } from './structures.mjs'; import { encodeMesh, finish, streams } from './encode.mjs'; import { surfaceGrid } from './near.mjs'; import { clear, graft, joinRims, plump, relax, seat, skirt, submerge, tidy, tuck } from './mend.mjs'; import { SCREENS, raster } from './raster.mjs'; import { refine } from './refine.mjs'; import { plane, quality, relieve, ruler, unwrap } from './unwrap.mjs'; import { UV_STEP, octDecode, octEncode, unpack } from '../../src/scene/codec.ts'; import { faceNormals, strays, twins } from '../../src/scene/normals.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), STEP = 0.005, ANGLE = 0.0025, TOUCH = 0.015, LEVELS = [0.005, 0.01, 0.02, 0.04, 0.08, 0.16], GAP = 0.45, OMENTUM = 0.25, WALLS = /^(retroperitoneum|pelvis)$/, SHEETS = /^(retroperitoneum|abdominalWall|pelvis|pelvisOpen)$/;      // WALLS：腸間膜の根がつく面
/** 間引きの誤差に数える、位置以外の値の重み。値が 1 / 重み だけ変わる場所では、位置のずれと同じ大きさに数える。unseen は、見えない頂点での割合 */
const WEIGHT = { shape: 2.5, facing: 0.4, light: 0.3, fat: 0.1, unseen: 0.3 };

/** 閉じた塊（管を含む）ごとの厚みの目安：体積 ÷ 表面積 × 2（円柱なら半径、薄い板なら厚み）。開いた膜は Infinity */
function thickness(P, I) {
  const n = P.length / 3, up = Int32Array.from({ length: n }, (_, i) => i), top = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }; for (let i = 0; i < I.length; i += 3) { const a = top(I[i]); up[top(I[i + 1])] = a; up[top(I[i + 2])] = a; }
  const edge = new Map(), V = new Map(), add = (r, k, v) => { let q = V.get(r); if (!q) V.set(r, q = [0, 0, 0, P[3 * r], P[3 * r + 1], P[3 * r + 2]]); q[k] += v; return q; };
  for (let i = 0; i < I.length; i += 3) { const r = top(I[i]), o = add(r, 0, 0), [a, b, c] = [0, 1, 2].map((k) => [0, 1, 2].map((x) => P[3 * I[i + k] + x] - o[3 + x])), u = b.map((v, k) => v - a[k]), w = c.map((v, k) => v - a[k]), x = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; add(r, 0, (a[0] * x[0] + a[1] * x[1] + a[2] * x[2]) / 6); add(r, 1, Math.hypot(...x) / 2); for (let k = 0; k < 3; k++) { const p = I[i + k], q = I[i + ((k + 1) % 3)], h = Math.min(p, q) * n + Math.max(p, q); edge.set(h, (edge.get(h) || 0) + 1); } }
  for (const [h, c] of edge) if (c === 1) { const a = Math.floor(h / n), b = h % n; add(top(a), 2, Math.hypot(P[3 * a] - P[3 * b], P[3 * a + 1] - P[3 * b + 1], P[3 * a + 2] - P[3 * b + 2])); }
  return Float32Array.from({ length: n }, (_, i) => { const q = V.get(top(i)); return !q || q[2] * q[2] > 0.5 * q[1] ? Infinity : (2 * Math.abs(q[0])) / q[1]; });
}

const srgb = (v) => 255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055), linear = (v) => ((q) => (q <= 0.04045 ? q / 12.92 : ((q + 0.055) / 1.055) ** 2.4))(v / 255), median = (a) => a.sort((x, y) => x - y)[a.length >> 1];
/** 実写と離れた色を寄せる（structures.mjs の TONE、VEIN、ARTERY）。部分どうしの境目は、隣の頂点との平均を 10 回くり返してなだらかにする */
function grade(m, parts) {
  const X = m.extras, n = m.pos.length / 3, sets = [m.col, ...m.targets.map((t) => t.col).filter(Boolean)], rate = new Float32Array(3 * n);
  if (X.tissue === 'vessel') { const mid = [0, 1, 2].map((k) => median(Array.from({ length: n }, (_, i) => m.col[4 * i + k]))); const q = (mid[2] > mid[0] ? VEIN : ARTERY).map((v, k) => Math.log(linear(Math.min(255, srgb(mid[k] / 255) * v)) / (mid[k] / 255))); for (let i = 0; i < 3 * n; i++) rate[i] = q[i % 3]; } else {
    if (X.group !== 'peritoneum' || !m.mix) return; const by = new Map(); for (let i = 0; i < n; i++) { const id = parts[m.mix[4 * i + 3] - 1]; if (id in TONE) { if (!by.has(id)) by.set(id, []); by.get(id).push(i); } } if (!by.size) return;
    for (const [id, own] of by) for (let k = 0; k < 3; k++) { const mid = median(own.map((i) => m.col[4 * i + k])), q = Math.log(linear(TONE[id][k]) / (mid / 255)), soft = 1 - (TONE[id][3] ?? 1); for (const i of own) rate[3 * i + k] = q - soft * Math.log(Math.max(1, m.col[4 * i + k]) / mid); }
    for (let step = 0; step < 10; step++) { const sum = rate.slice(), count = new Uint16Array(n).fill(1); for (let i = 0; i < m.idx.length; i += 3) for (let a = 0; a < 3; a++) for (let b = 1; b < 3; b++) { const u = m.idx[i + a], w = m.idx[i + ((a + b) % 3)]; count[u]++; for (let k = 0; k < 3; k++) sum[3 * u + k] += rate[3 * w + k]; } for (let i = 0; i < 3 * n; i++) rate[i] = sum[i] / count[(i / 3) | 0]; }
  }
  for (const c of sets) for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) c[4 * i + k] = Math.min(255, Math.round(c[4 * i + k] * Math.exp(rate[3 * i + k])));
}

/** 間引きや面の折り返しのために、面の向きから大きく外れた法線を、面の向きに置き換える */
function settle(N, index, position) {
  const n = N.length / 3, P = new Int16Array(4 * n); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) P[4 * i + k] = position[3 * i + k];
  const F = faceNormals(index, P, n, twins(P, n)); let count = 0; for (let i = 0; i < n; i++) if (strays(N.slice(3 * i, 3 * i + 3), F.subarray(3 * i, 3 * i + 3))) { count++; for (let k = 0; k < 3; k++) N[3 * i + k] = F[3 * i + k]; } return count;
}

/** 面の展開。区画の大きさを変えて試し、切れ目の長さと、歪みの大きい面積の釣り合いがよいものを選ぶ */
function flatten(m, I, shapes, weights, labels, views, marked) {
  const { id, tissue } = m.extras, P = shapes[0], dist = ruler(shapes, weights), T = I.length / 3, seen = new Float64Array(T), group = new Int32Array(T), kinds = [], heading = {};
  for (let t = 0; t < T; t++) {
    const [a, b, c] = [I[3 * t], I[3 * t + 1], I[3 * t + 2]], at = [0, 1, 2].map((k) => (P[3 * a + k] + P[3 * b + k] + P[3 * c + k]) / 3), u = [0, 1, 2].map((k) => P[3 * b + k] - P[3 * a + k]), w = [0, 1, 2].map((k) => P[3 * c + k] - P[3 * a + k]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n) || 1;
    for (const q of views) { const r = [0, 1, 2].map((k) => q.eye[k] - at[k]), d = Math.hypot(...r) || 1, front = -(r[0] * q.dir[0] + r[1] * q.dir[1] + r[2] * q.dir[2]) / d; seen[t] += (Math.max(0, (n[0] * r[0] + n[1] * r[1] + n[2] * r[2]) / (l * d)) * (front > 0.7 ? 1 : 0.1)) / (d * d); }
    if (marked) { const [x, y, z] = [a, b, c].map((v) => m.mix[4 * v + 3]), name = labels[(y === z ? y : x) - 1], g = `${tissueOfPart(name)} ${GRAIN[name] ?? ''} ${GRAIN[name] && at[0] < 0}`; let k = kinds.indexOf(g); if (k < 0) { k = kinds.push(g) - 1; if (GRAIN[name]) heading[k] = GRAIN[name]; } group[t] = k; }
  }
  if (marked) tidy(P, I, group, (a, b) => kinds[a].split(' ')[0] === kinds[b].split(' ')[0]);
  if (GRAIN[id]) heading[0] = GRAIN[id]; let best = null;
  for (const [radius, slack] of [[5, 0.6], [5, 1.1], [6.5, 0.6], [6.5, 1.1], [8.5, 0.6], [8.5, 1.1]]) { const r = unwrap(P, I, { id: m.name, dist, group, heading, long: tissue === 'vessel' || LONG.has(id), seen, radius, slack }), q = quality(r, P, I), cost = q.cut + 20 * q.bad; if (!best || cost < best.cost) best = { ...r, q, cost, radius }; }
  best.q.each = shapes.map((S) => { const q = quality({ ...best, flat: plane(I, ruler([S])) }, S, I); return [q.bad, q.area]; });      // 形ごとの、歪みの大きい面積と全体の面積
  return relieve(best, P);
}

function build(proc) {
  const conf = PACKS[proc], glb = readGLB(path.join(ROOT, 'geometry/abdomen.glb')), views = JSON.parse(fs.readFileSync(path.join(ROOT, 'geometry/viewpoints.json')))[proc], names = conf.states.map((s) => proc + '.' + s);
  joinRims(...['stomach', 'duodenum'].map((k) => glb.meshes.find((m) => m.extras.id === k)));
  for (const s of names) { const [outer, inner] = ['pelvis', 'pelvisOpen'].map((k) => glb.meshes.find((m) => m.extras.id === k && s in m.extras.shape)); if (inner) tuck(inner, outer, views.map((w) => w.eye)); }
  const done = new Set(), eyes = views.map((w) => w.eye); for (const s of names) for (const [from, to] of [['retroperitoneum', 'pelvis'], ['abdominalWall', 'pelvis'], ['abdominalWall', 'retroperitoneum'], ['pelvis', 'retroperitoneum'], ['pelvis', 'abdominalWall'], ['retroperitoneum', 'abdominalWall']]) { const [a, b, opened] = [from, to, 'pelvisOpen'].map((k) => glb.meshes.find((m) => m.extras.id === k && s in m.extras.shape)), key = `${a?.name} ${b?.name}`; if (a && b && !done.has(key)) { done.add(key); graft(a, b, opened, from === 'pelvis' && opened, eyes); } }
  const shape = (id, s) => { const m = glb.meshes.find((q) => q.extras.id === id && s in q.extras.shape), k = m?.extras.shape[s]; return m && { pos: k ? m.targets[k - 1].pos : m.pos, idx: m.idx }; };
  // 重なった膜の奥のほうを沈める。開いた面が骨盤の腹膜とずれて重なり、刺さり合って見えるのは、S 状結腸の開窓だけである
  for (const s of names) for (const [id, over] of [...(proc === 'sigm' ? [['pelvisOpen', ['pelvis']]] : []), ['retroperitoneum', ['pelvis', 'pelvisOpen']]]) { const back = shape(id, s), covers = over.map((k) => shape(k, s)).filter(Boolean); if (back && covers.length) submerge(back.pos, back.idx, covers, eyes, 0.1, id === 'pelvisOpen' ? 0.15 : 0.3); }
  const labels = glb.extras.parts.map((p) => p.id), list = []; for (const m of glb.meshes) {
    const X = m.extras, st = names.map((s) => (s in X.shape ? X.shape[s] : -1)); if (st.every((k) => k < 0)) continue;
    const deep = X.hidden === true || (Array.isArray(X.hidden) && names.every((s) => !(s in X.shape) || X.hidden.includes(s))); if (deep && !conf.deep.includes(X.id)) continue; grade(m, labels);
    const used = [...new Set(st.filter((k) => k >= 0))], at = (k) => (k ? m.targets[k - 1] : m); list.push({ m, deep, of: st.map((k) => used.indexOf(k)), P: used.map((k) => at(k).pos), C: used.map((k) => at(k).col || m.col) });
  }
  // 腸間膜の折れ目を丸め、根を後腹膜へつなぐ
  const sheet = list.find((q) => q.m.extras.id === 'mesentery'); let root = []; if (sheet) {
    const at = (test, s) => list.filter((q) => test.test(q.m.extras.id) && q.of[s] >= 0).map((q) => ({ id: q.m.name, pos: q.P[q.of[s]], idx: q.m.idx, col: q.C[q.of[s]] })), of = (k) => names.map((_, s) => s).filter((s) => sheet.of[s] === k), walls = (k) => at(WALLS, of(k)[0]), opened = (k) => of(k).flatMap((s) => at(/^pelvisOpen$/, s)), w = { idx: sheet.m.idx, nrm: sheet.m.nrm, mix: sheet.m.mix, P: sheet.P, C: sheet.C }, bright = Array.from({ length: w.C[0].length / 4 }, (_, v) => (w.C[0][4 * v] + w.C[0][4 * v + 1] + w.C[0][4 * v + 2]) / 765).sort((x, y) => x - y);
    const start = w.P.map((p) => p.slice()); relax(w, opened); root = skirt(w, walls, opened, eyes, { sheet: bright[Math.floor(0.7 * bright.length)], wall: 0.45 }); clear(w, start, walls, eyes); Object.assign(sheet, { P: w.P, C: w.C, m: { ...sheet.m, idx: w.idx, nrm: w.nrm, mix: w.mix, pos: w.P[0], col: w.C[0] } });
    if (root.length) for (const q of list) if (/Ridge[LR]$/.test(q.m.extras.id)) for (const p of q.P) submerge(p, q.m.idx, [{ pos: w.P[0], idx: w.idx }], eyes, 0.05);
  }
  // ほかの構造との距離（どの状態でも、いちばん近いとき）
  const gap = list.map((q) => new Float32Array(q.P[0].length / 3).fill(GAP)); for (let s = 0; s < names.length; s++) { const here = list.filter((q) => q.of[s] >= 0 && !q.deep), G = surfaceGrid(here.map((q) => ({ id: q.m.extras.id, pos: q.P[q.of[s]], idx: q.m.idx })), GAP); list.forEach((q, i) => { if (q.of[s] < 0 || q.deep) return; const P = q.P[q.of[s]], D = gap[i]; for (let v = 0; v < D.length; v++) D[v] = Math.min(D[v], G.distance(P[3 * v], P[3 * v + 1], P[3 * v + 2], q.m.extras.id, D[v])); }); }
  list.forEach((q, i) => { if (/^(omentum|transverseMesocolon)$/.test(q.m.extras.id)) plump(q.P, q.m.idx, gap[i], OMENTUM); });
  // 近くに見えるのに粗い所を、なめらかに割る。部分の標識がある骨盤の面、器具、奥に隠れた構造は、そのまま使う
  const seen = list.map((q) => new Uint8Array(q.P[0].length / 3)); for (let s = 0; s < names.length; s++) { const here = list.map((q, i) => ({ i, P: q.P[q.of[s]], idx: q.m.idx, deep: q.deep })).filter((q) => q.P && !q.deep); for (const w of views) for (const screen of SCREENS) { const { of, tri } = raster(here, w, screen); for (let k = 0; k < of.length; k++) if (of[k] >= 0) { const { i, idx } = here[of[k]]; for (let v = 0; v < 3; v++) seen[i][idx[3 * tri[k] + v]] = 1; } } }
  const reachOf = (x, y, z) => { let t = 1e9; for (const w of views) { const r = [x - w.eye[0], y - w.eye[1], z - w.eye[2]], d = Math.hypot(...r), c = (r[0] * w.dir[0] + r[1] * w.dir[1] + r[2] * w.dir[2]) / (d || 1); t = Math.min(t, d * (c > 0.57 ? Math.min(1, c / 0.8) : c > 0 ? 2 : 3)); } return t; }, split = {};
  list.forEach((q, i) => { q.seen = seen[i]; const { m } = q, { id, tissue, group } = m.extras; if (q.deep || tissue === 'steel' || tissue === 'zone' || (m.mix && group === 'peritoneum')) return; const w = { idx: m.idx, nrm: m.nrm, mix: m.mix, P: q.P, C: q.C, gap: gap[i], seen: seen[i] }, k = refine(w, (x, y, z) => ANGLE * reachOf(x, y, z)); if (!k) return; split[id] = (split[id] || 0) + k; q.m = { ...m, idx: w.idx, nrm: w.nrm, mix: w.mix, pos: w.P[0], col: w.C[0] }; q.P = w.P; q.C = w.C; q.seen = w.seen; gap[i] = w.gap; });
  // 腸間膜の根のまわりの腹膜では、下の脂肪が透けて見える
  if (root.length) for (const { m, P } of list) if (WALLS.test(m.extras.id)) { const p = P[0], n = p.length / 3; m.mix ??= new Uint8Array(4 * n); for (let v = 0; v < n; v++) { let d = 9; for (const o of root) d = Math.min(d, Math.hypot(p[3 * v] - o[0], p[3 * v + 1] - o[1], p[3 * v + 2] - o[2])); const t = Math.max(0, Math.min(1, (1.1 - d) / 0.9)); m.mix[4 * v] = Math.max(m.mix[4 * v], Math.round(255 * t * t * (3 - 2 * t))); } }
  const S = streams(), head = [], count = names.map(() => 0), off = [], flat = []; let turned = 0;
  list.forEach((q, li) => {
    const { m, P } = q, n = P[0].length / 3, tol = new Float32Array(n), thick = thickness(P[0], m.idx), steel = m.extras.tissue === 'steel' || m.extras.tissue === 'zone', slim = /^(vessel|areolar|gallbladder)$/.test(m.extras.tissue) ? 0.15 : 0.4;
    for (let v = 0; v < n; v++) { const t = Math.min(...P.map((p) => reachOf(p[3 * v], p[3 * v + 1], p[3 * v + 2]))); tol[v] = Math.max(LEVELS[0], Math.min(LEVELS.at(-1), ANGLE * t * (q.deep ? 1.5 : q.seen[v] ? 1 : 2), slim * thick[v], steel || q.deep ? 1 : Math.max(TOUCH, 0.35 * gap[li][v]))); }
    const extra = P.length - 1, width = 3 * extra + 5 + extra, A = new Float32Array(n * width), W = [...Array(3 * extra).fill(WEIGHT.shape), ...Array(3).fill(WEIGHT.facing), ...Array(1 + extra).fill(WEIGHT.light), WEIGHT.fat], lum = (c, v) => Math.sqrt((c[4 * v] + c[4 * v + 1] + c[4 * v + 2]) / 765);
    for (let v = 0; v < n; v++) { const look = q.seen[v] ? 1 : WEIGHT.unseen; for (let k = 1; k <= extra; k++) for (let a = 0; a < 3; a++) A[v * width + 3 * (k - 1) + a] = P[k][3 * v + a] - P[0][3 * v + a]; for (let a = 0; a < 3; a++) A[v * width + 3 * extra + a] = look * m.nrm[3 * v + a]; for (let k = 0; k <= extra; k++) A[v * width + 3 * extra + 3 + k] = look * lum(q.C[k], v); if (m.mix) A[(v + 1) * width - 1] = (look * m.mix[4 * v]) / 255; }
    const lock = new Uint8Array(n), edge = new Map(); for (let i = 0; i < m.idx.length; i += 3) for (let k = 0; k < 3; k++) { const a = m.idx[i + k], b = m.idx[i + ((k + 1) % 3)], h = Math.min(a, b) * n + Math.max(a, b); edge.set(h, (edge.get(h) || 0) + 1); }
    for (const [h, c] of edge) if (c === 1) for (const v of [Math.floor(h / n), h % n]) if (gap[li][v] < 0.004) lock[v] = 1;                       // ほかの構造と縁を共有する頂点（腹膜の切開縁など）は動かさない
    let I = m.idx; for (const e of LEVELS) { for (let v = 0; v < n; v++) if (tol[v] < e * 0.999) lock[v] = 1; I = SIMP.simplifyWithAttributes(I, P[0], 3, A, width, W, lock, 0, e, ['ErrorAbsolute', ...(e > 0.05 ? ['Prune'] : [])])[0]; }
    Object.assign(q, { I, tol, steel });
  });
  // 間引いたあとで、膜の縁を隣の膜の上へ合わせ直す
  for (const q of list) if (SHEETS.test(q.m.extras.id)) q.P.forEach((p, k) => { const others = list.filter((o) => o !== q && SHEETS.test(o.m.extras.id)).flatMap((o) => { const s = q.of.findIndex((j, i) => j === k && o.of[i] >= 0); return s < 0 ? [] : [{ pos: o.P[o.of[s]], idx: o.I, nrm: o.of[s] ? undefined : o.m.nrm }]; }); if (others.length) seat(p, q.I, others, eyes, k ? undefined : q.m.nrm); });
  list.forEach((q) => {
    const { m, P, I, tol, steel } = q, n = P[0].length / 3; if (!I.length) return;
    const share = P.map((_, k) => q.of.filter((o) => o === k).length / q.of.filter((o) => o >= 0).length), marked = m.mix && m.extras.group === 'peritoneum' && m.mix.some((v, i) => i % 4 === 3 && v), fat = m.mix && m.mix.some((v, i) => i % 4 === 0 && v), plan = steel ? null : flatten(m, I, P, share, labels, views, marked), J = plan ? plan.index : Uint32Array.from(I), whole = plan ? plan.from.length : n, [remap, unique] = ENC.reorderMesh(J, true, true), src = new Int32Array(unique), uv = plan && new Int16Array(2 * unique);
    for (let v = 0; v < whole; v++) if (remap[v] !== 0xffffffff) { src[remap[v]] = plan ? plan.from[v] : v; if (uv) for (let k = 0; k < 2; k++) uv[2 * remap[v] + k] = Math.round(plan.uv[2 * v + k] / UV_STEP); }
    const pick = (f, w, join = (a, b, c) => Math.round((a + b + c) / 3)) => { const o = new Array(unique * w); for (let i = 0; i < unique; i++) for (let k = 0; k < w; k++) o[i * w + k] = src[i] >= 0 ? f(src[i], k) : join(...plan.mid[-1 - src[i]].map((v) => f(v, k))); return o; };
    const out = { index: J, position: P.map((p) => pick((v, k) => Math.round(p[3 * v + k] / STEP), 3)), normal: pick((v, k) => m.nrm[3 * v + k], 3, (a, b, c) => (a + b + c) / 3), color: q.C.map((c) => pick((v, k) => c[4 * v + k], 3)), ...(marked ? { part: pick((v) => m.mix[4 * v + 3], 1, (a, b, c) => (b === c ? b : a)) } : {}), ...(fat ? { blend: pick((v) => m.mix[4 * v], 1) } : {}), ...(uv ? { uv } : {}) }; turned += settle(out.normal, J, out.position[0]); encodeMesh(out, S, STEP); if (plan) flat.push([plan.q, m.name, q.of]);
    head.push({ id: m.extras.id, v: unique, t: J.length / 3, s: P.length, of: q.of, ...(q.deep ? { deep: 1 } : {}), ...(marked ? { parts: 1, also: [...new Set(out.part.filter(Boolean).map((k) => tissueOfPart(labels[k - 1])))] } : {}), ...(fat ? { blend: 1 } : {}), ...(plan ? {} : { plain: 1 }) }); q.of.forEach((k, s) => { if (k >= 0 && !q.deep) count[s] += J.length / 3; }); q.out = out;
    // 間引く前の頂点から、間引いた面までの距離（許容誤差の何倍か）を抜き取りで確かめる
    const G = surfaceGrid([{ id: 'x', pos: Float32Array.from(out.position[0], (v) => v * STEP), idx: J }], 0.5); for (let v = 0; v < n; v += 7) { const d = G.distance(P[0][3 * v], P[0][3 * v + 1], P[0][3 * v + 2], '', 0.5); off.push([d / Math.max(tol[v], STEP), d, m.name]); }
  });
  const z = finish(S), marks = Object.fromEntries(conf.states.map((s) => [s, Object.fromEntries(Object.entries(conf.landmarks).flatMap(([k, id]) => { const p = glb.extras.landmarks[proc + '.' + s][k]; return p ? [[id, p]] : []; }))]));
  const file = { version: 1, id: proc, states: conf.states, step: STEP, parts: glb.extras.parts.map((p) => p.id), meshes: head, landmarks: marks, sizes: z.sizes, data: z.data };
  off.sort((a, b) => a[0] - b[0]); return { proc, file, each: z.each, count, off, flat, turned, split, full: names.map((s) => list.reduce((a, q) => a + (s in q.m.extras.shape && !q.deep ? q.m.idx.length / 3 : 0), 0)), kept: list.filter((q) => q.out).map((q) => q.out) };
}

async function run(proc) {
  await SIMP.ready; await ENC.ready; const r = build(proc), text = JSON.stringify(r.file), back = await unpack(JSON.parse(text)); let bad = 0, dn = 0;                // 書き出した内容を復元側で読み直し、元の値と比べる
  back.forEach((m, i) => { const o = r.kept[i]; for (let q = 0; q < o.position.length; q++) for (let v = 0; v < m.head.v; v++) for (let k = 0; k < 3; k++) if (m.position[q][4 * v + k] !== o.position[q][3 * v + k]) bad++; const T = new Set(); for (let t = 0; t < o.index.length; t += 3) T.add([0, 1, 2].map((k) => [o.index[t + k], o.index[t + ((k + 1) % 3)], o.index[t + ((k + 2) % 3)]]).sort((a, b) => a[0] - b[0])[0].join()); for (let t = 0; t < m.index.length; t += 3) if (!T.has([0, 1, 2].map((k) => [m.index[t + k], m.index[t + ((k + 1) % 3)], m.index[t + ((k + 2) % 3)]]).sort((a, b) => a[0] - b[0])[0].join())) bad++;
    for (let v = 0; v < m.head.v; v++) { const e = octDecode(...octEncode(o.normal[3 * v], o.normal[3 * v + 1], o.normal[3 * v + 2])), c = (m.normal[4 * v] * e[0] + m.normal[4 * v + 1] * e[1] + m.normal[4 * v + 2] * e[2]) / 127; dn = Math.max(dn, Math.acos(Math.min(1, c)) * 57.3); } if (o.part) o.part.forEach((p, v) => { if (m.part[v] !== p) bad++; }); if (o.blend) o.blend.forEach((p, v) => { if (m.color[0][4 * v + 3] !== p) bad++; }); if (o.uv) o.uv.forEach((p, v) => { if (m.uv[v] !== p) bad++; }); });
  fs.mkdirSync(path.join(ROOT, 'public/packs'), { recursive: true }); fs.writeFileSync(path.join(ROOT, `public/packs/${proc}.json`), text);
  return { proc, 三角形: r.count, 間引き前: r.full, 頂点: r.file.meshes.reduce((a, m) => a + m.v, 0), KB: Math.round(text.length / 1e3), 内訳KB: Object.fromEntries(Object.entries(r.each).map(([k, v]) => [k, +(v / 1e3).toFixed(1)])), 復元の不一致: bad, 展開: { 面積: Math.round(r.flat.reduce((a, [q]) => a + q.area, 0)), 切れ目cm: Math.round(r.flat.reduce((a, [q]) => a + q.cut, 0)), '状態ごとの、歪みの大きい面積（%）': r.file.states.map((_, s) => { const own = r.flat.filter(([, , of]) => of[s] >= 0).map(([q, , of]) => q.each[of[s]]); return +((100 * own.reduce((a, [bad]) => a + bad, 0)) / own.reduce((a, [, area]) => a + area, 0)).toFixed(2); }), 目立つ構造: r.flat.flatMap(([q, k]) => { const [bad, area] = q.each.toSorted((a, b) => b[0] / b[1] - a[0] / a[1])[0]; return bad > 0.04 * area && bad > 0.5 ? [`${k} ${((100 * bad) / area).toFixed(0)}%`] : []; }) }, 法線の最大誤差: +dn.toFixed(1), 向きを直した法線: r.turned, 割った辺: r.split, '間引きの誤差（許容誤差との比、99 %・99.9 %）': [0.99, 0.999].map((q) => +r.off[Math.floor(q * r.off.length)][0].toFixed(2)), '誤差の大きい構造（mm）': Object.entries(Object.groupBy(r.off.filter((o) => o[0] > 3 && o[1] > 0.02), (o) => o[2])).map(([k, a]) => `${k} ${a.length}点 ${(10 * Math.max(...a.map((o) => o[1]))).toFixed(1)}`) };
}

/** 構造の識別子の型と、名前・群・組織の表 */
function types() {
  const by = new Map(); for (const s of STRUCTURES) by.set(s.id, { ja: s.ja, group: s.group, tissue: s.tissue, drawn: s.drawn, lift: s.lift }); for (const p of Object.values(PARTS)) if (!by.has(p.id)) by.set(p.id, { ja: p.ja, group: 'peritoneum', tissue: tissueOfPart(p.id), part: true });
  const q = (v) => `'${v}'`, rows = [...by].map(([id, s]) => `  ${id}: { ja: ${q(s.ja)}, group: ${q(s.group)}, tissue: ${q(s.tissue)}${s.drawn ? ', drawn: true' : ''}${s.lift ? `, lift: ${s.lift}` : ''}${s.part ? ', part: true' : ''} },`);
  fs.mkdirSync(path.join(ROOT, 'src/generated'), { recursive: true }); fs.writeFileSync(path.join(ROOT, 'src/generated/structures.ts'), `// pipeline/geometry/pack.mjs が作る。手で書き換えない（もとの表は pipeline/geometry/structures.mjs）\n\nexport const GROUPS = {\n${Object.entries(GROUPS).map(([k, v]) => `  ${k}: ${q(v)},`).join('\n')}\n} as const;\nexport type GroupId = keyof typeof GROUPS;\nexport type SurfaceKind = ${[...new Set(STRUCTURES.map((s) => s.tissue))].map(q).join(' | ')};\n\nexport interface StructureInfo {\n  ja: string;\n  group: GroupId;\n  tissue: SurfaceKind;\n  /** 作図：元データに形がなく、周囲との位置関係から作った構造 */\n  drawn?: true;\n  /** 手前へ寄せて描く量（cm）。下の面に埋もれやすい、結腸ひもと細い血管 */\n  lift?: number;\n  /** 骨盤の腹膜などの、面の一部分 */\n  part?: true;\n}\n\nexport const STRUCTURES = {\n${rows.join('\n')}\n} as const satisfies Record<string, StructureInfo>;\nexport type StructureId = keyof typeof STRUCTURES;\n`);
}

if (isMainThread) {
  const want = process.argv.slice(2).filter((a) => a !== '--types'), jobs = process.argv.includes('--types') ? [] : want.length ? want : Object.keys(PACKS); types();
  const R = await Promise.all(jobs.map((proc) => new Promise((ok, ng) => { new Worker(new URL(import.meta.url), { workerData: proc, resourceLimits: { maxOldGenerationSizeMb: 3000 } }).on('message', ok).on('error', ng); }))); for (const r of R) console.log(JSON.stringify(r)); if (R.some((r) => r.復元の不一致)) process.exit(1);
} else parentPort.postMessage(await run(workerData));
