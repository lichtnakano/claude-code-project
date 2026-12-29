// geometry/abdomen.glb（原本）から、術式ごとの配信用データ public/packs/<術式>.json と、構造の型 src/generated/structures.ts を作る。
// 使い方：node pipeline/geometry/pack.mjs [術式 …]
//
// 間引きの許容誤差は頂点ごとに変える。
// ・術式ごとの視点（geometry/viewpoints.json。V20 の術式ガイドの視野）から見て、約 1.4 画素（画角 70°・800 px）に当たる大きさまで許す。画角の外は 2 倍、視点の後ろは 3 倍
// ・ほかの構造との距離の 0.35 倍と 0.15 mm のうち、大きいほうを超えない（重なりの順が入れ替わったり、接した臓器の間が開いたりしないようにするため）
// ・管や薄い板の厚みの 0.4 倍（血管・胆管・神経などの細い管は 0.15 倍）を超えない（つぶれないようにするため）
// 細かい誤差から順に間引き、許容誤差の小さい頂点を固定しながら次の段へ進むので、境目に段差やすき間ができない。
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { MeshoptSimplifier as SIMP, MeshoptEncoder as ENC } from 'meshoptimizer';
import { readGLB } from './glb.mjs'; import { PACKS } from './packs.mjs'; import { STRUCTURES, PARTS, GROUPS } from './structures.mjs'; import { encodeMesh, finish, streams } from './encode.mjs'; import { surfaceGrid } from './near.mjs'; import { octDecode, octEncode, unpack } from '../../src/scene/codec.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), STEP = 0.005, ANGLE = 0.0025, TOUCH = 0.015, LEVELS = [0.005, 0.01, 0.02, 0.04, 0.08, 0.16], GAP = 0.45;

/** 閉じた塊（管を含む）ごとの厚みの目安：体積 ÷ 表面積 × 2（円柱なら半径、薄い板なら厚み）。開いた膜は Infinity */
function thickness(P, I) {
  const n = P.length / 3, up = Int32Array.from({ length: n }, (_, i) => i), top = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }; for (let i = 0; i < I.length; i += 3) { const a = top(I[i]); up[top(I[i + 1])] = a; up[top(I[i + 2])] = a; }
  const edge = new Map(), V = new Map(), add = (r, k, v) => { let q = V.get(r); if (!q) V.set(r, q = [0, 0, 0, P[3 * r], P[3 * r + 1], P[3 * r + 2]]); q[k] += v; return q; };
  for (let i = 0; i < I.length; i += 3) { const r = top(I[i]), o = add(r, 0, 0), [a, b, c] = [0, 1, 2].map((k) => [0, 1, 2].map((x) => P[3 * I[i + k] + x] - o[3 + x])), u = b.map((v, k) => v - a[k]), w = c.map((v, k) => v - a[k]), x = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; add(r, 0, (a[0] * x[0] + a[1] * x[1] + a[2] * x[2]) / 6); add(r, 1, Math.hypot(...x) / 2); for (let k = 0; k < 3; k++) { const p = I[i + k], q = I[i + ((k + 1) % 3)], h = Math.min(p, q) * n + Math.max(p, q); edge.set(h, (edge.get(h) || 0) + 1); } }
  for (const [h, c] of edge) if (c === 1) { const a = Math.floor(h / n), b = h % n; add(top(a), 2, Math.hypot(P[3 * a] - P[3 * b], P[3 * a + 1] - P[3 * b + 1], P[3 * a + 2] - P[3 * b + 2])); }
  return Float32Array.from({ length: n }, (_, i) => { const q = V.get(top(i)); return !q || q[2] * q[2] > 0.5 * q[1] ? Infinity : (2 * Math.abs(q[0])) / q[1]; });
}

function build(proc) {
  const conf = PACKS[proc], glb = readGLB(path.join(ROOT, 'geometry/abdomen.glb')), views = JSON.parse(fs.readFileSync(path.join(ROOT, 'geometry/viewpoints.json')))[proc], names = conf.states.map((s) => proc + '.' + s);
  const list = []; for (const m of glb.meshes) {
    const X = m.extras, st = names.map((s) => (s in X.shape ? X.shape[s] : -1)); if (st.every((k) => k < 0)) continue;
    const deep = X.hidden === true || (Array.isArray(X.hidden) && names.every((s) => !(s in X.shape) || X.hidden.includes(s))); if (deep && !conf.deep.includes(X.id)) continue;
    const used = [...new Set(st.filter((k) => k >= 0))], at = (k) => (k ? m.targets[k - 1] : m); list.push({ m, deep, of: st.map((k) => used.indexOf(k)), P: used.map((k) => at(k).pos), C: used.map((k) => at(k).col || m.col) });
  }
  // ほかの構造との距離（どの状態でも、いちばん近いとき）
  const gap = list.map((q) => new Float32Array(q.P[0].length / 3).fill(GAP)); for (let s = 0; s < names.length; s++) { const here = list.filter((q) => q.of[s] >= 0 && !q.deep), G = surfaceGrid(here.map((q) => ({ id: q.m.extras.id, pos: q.P[q.of[s]], idx: q.m.idx })), GAP); list.forEach((q, i) => { if (q.of[s] < 0 || q.deep) return; const P = q.P[q.of[s]], D = gap[i]; for (let v = 0; v < D.length; v++) D[v] = Math.min(D[v], G.distance(P[3 * v], P[3 * v + 1], P[3 * v + 2], q.m.extras.id, D[v])); }); }
  const S = streams(), head = [], count = names.map(() => 0), off = [];
  list.forEach((q, li) => {
    const { m, P } = q, n = P[0].length / 3, tol = new Float32Array(n), thick = thickness(P[0], m.idx), steel = m.extras.tissue === 'steel' || m.extras.tissue === 'zone', slim = /^(vessel|areolar|gallbladder)$/.test(m.extras.tissue) ? 0.15 : 0.4;
    for (let v = 0; v < n; v++) { let t = 1e9; for (const p of P) for (const w of views) { const x = p[3 * v] - w.eye[0], y = p[3 * v + 1] - w.eye[1], z = p[3 * v + 2] - w.eye[2], d = Math.hypot(x, y, z), c = (x * w.dir[0] + y * w.dir[1] + z * w.dir[2]) / (d || 1); t = Math.min(t, d * (c > 0.7 ? 1 : c > 0 ? 2 : 3)); } tol[v] = Math.max(LEVELS[0], Math.min(LEVELS.at(-1), ANGLE * t * (q.deep ? 1.5 : 1), slim * thick[v], steel || q.deep ? 1 : Math.max(TOUCH, 0.35 * gap[li][v]))); }
    // ほかの状態の位置・法線・明るさも、位置と同じ重みで誤差に数える
    const ext = SIMP.getScale(P[0], 3), extra = P.length - 1, width = 3 * extra + 4 + extra, A = new Float32Array(n * width), W = [...Array(3 * extra).fill(1 / ext), 0.05 / ext, 0.05 / ext, 0.05 / ext, ...Array(1 + extra).fill(0.12 / ext)], lum = (c, v) => Math.sqrt((c[4 * v] + c[4 * v + 1] + c[4 * v + 2]) / 765);
    for (let v = 0; v < n; v++) { for (let k = 1; k <= extra; k++) for (let a = 0; a < 3; a++) A[v * width + 3 * (k - 1) + a] = P[k][3 * v + a] - P[0][3 * v + a]; for (let a = 0; a < 3; a++) A[v * width + 3 * extra + a] = m.nrm[3 * v + a]; for (let k = 0; k <= extra; k++) A[v * width + 3 * extra + 3 + k] = lum(q.C[k], v); }
    const lock = new Uint8Array(n), edge = new Map(); for (let i = 0; i < m.idx.length; i += 3) for (let k = 0; k < 3; k++) { const a = m.idx[i + k], b = m.idx[i + ((k + 1) % 3)], h = Math.min(a, b) * n + Math.max(a, b); edge.set(h, (edge.get(h) || 0) + 1); }
    for (const [h, c] of edge) if (c === 1) for (const v of [Math.floor(h / n), h % n]) if (gap[li][v] < 0.004) lock[v] = 1;                       // ほかの構造と縁を共有する頂点（腹膜の切開縁など）は動かさない
    let I = m.idx; for (const e of LEVELS) { for (let v = 0; v < n; v++) if (tol[v] < e * 0.999) lock[v] = 1; I = SIMP.simplifyWithAttributes(I, P[0], 3, A, width, W, lock, 0, e, ['ErrorAbsolute', ...(e > 0.05 ? ['Prune'] : [])])[0]; } if (!I.length) return;
    const J = Uint32Array.from(I), [remap, unique] = ENC.reorderMesh(J, true, true), src = new Uint32Array(unique); for (let v = 0; v < n; v++) if (remap[v] !== 0xffffffff) src[remap[v]] = v;
    const pick = (f, w) => { const o = new Array(unique * w); for (let i = 0; i < unique; i++) for (let k = 0; k < w; k++) o[i * w + k] = f(src[i], k); return o; }, labels = m.mix && m.extras.group === 'peritoneum' && m.mix.some((v, i) => i % 4 === 3 && v), fat = m.mix && m.mix.some((v, i) => i % 4 === 0 && v);
    const out = { index: J, position: P.map((p) => pick((v, k) => Math.round(p[3 * v + k] / STEP), 3)), normal: pick((v, k) => m.nrm[3 * v + k], 3), color: q.C.map((c) => pick((v, k) => c[4 * v + k], 3)), ...(labels ? { part: pick((v) => m.mix[4 * v + 3], 1) } : {}), ...(fat ? { blend: pick((v) => m.mix[4 * v], 1) } : {}) }; encodeMesh(out, S);
    head.push({ id: m.extras.id, v: unique, t: J.length / 3, s: P.length, of: q.of, ...(q.deep ? { deep: 1 } : {}), ...(labels ? { parts: 1 } : {}), ...(fat ? { blend: 1 } : {}) }); q.of.forEach((k, s) => { if (k >= 0 && !q.deep) count[s] += J.length / 3; }); q.out = out;
    // 間引く前の頂点から、間引いた面までの距離（許容誤差の何倍か）を抜き取りで確かめる
    const G = surfaceGrid([{ id: 'x', pos: Float32Array.from(out.position[0], (v) => v * STEP), idx: J }], 0.5); for (let v = 0; v < n; v += 7) { const d = G.distance(P[0][3 * v], P[0][3 * v + 1], P[0][3 * v + 2], '', 0.5); off.push([d / Math.max(tol[v], STEP), d, m.name]); }
  });
  const z = finish(S), marks = Object.fromEntries(conf.states.map((s) => [s, Object.fromEntries(Object.entries(conf.landmarks).flatMap(([k, id]) => { const p = glb.extras.landmarks[proc + '.' + s][k]; return p ? [[id, p]] : []; }))]));
  const file = { version: 1, id: proc, states: conf.states, step: STEP, parts: glb.extras.parts.map((p) => p.id), meshes: head, landmarks: marks, sizes: z.sizes, data: z.data };
  off.sort((a, b) => a[0] - b[0]); return { proc, file, each: z.each, count, off, full: names.map((s) => list.reduce((a, q) => a + (s in q.m.extras.shape && !q.deep ? q.m.idx.length / 3 : 0), 0)), kept: list.filter((q) => q.out).map((q) => q.out) };
}

async function run(proc) {
  await SIMP.ready; await ENC.ready; const r = build(proc), text = JSON.stringify(r.file), back = await unpack(JSON.parse(text)); let bad = 0, dn = 0;                // 書き出した内容を復元側で読み直し、元の値と比べる
  back.forEach((m, i) => { const o = r.kept[i]; for (let q = 0; q < o.position.length; q++) for (let v = 0; v < m.head.v; v++) for (let k = 0; k < 3; k++) if (m.position[q][4 * v + k] !== o.position[q][3 * v + k]) bad++; const T = new Set(); for (let t = 0; t < o.index.length; t += 3) T.add([0, 1, 2].map((k) => [o.index[t + k], o.index[t + ((k + 1) % 3)], o.index[t + ((k + 2) % 3)]]).sort((a, b) => a[0] - b[0])[0].join()); for (let t = 0; t < m.index.length; t += 3) if (!T.has([0, 1, 2].map((k) => [m.index[t + k], m.index[t + ((k + 1) % 3)], m.index[t + ((k + 2) % 3)]]).sort((a, b) => a[0] - b[0])[0].join())) bad++;
    for (let v = 0; v < m.head.v; v++) { const e = octDecode(...octEncode(o.normal[3 * v], o.normal[3 * v + 1], o.normal[3 * v + 2])), c = (m.normal[4 * v] * e[0] + m.normal[4 * v + 1] * e[1] + m.normal[4 * v + 2] * e[2]) / 127; dn = Math.max(dn, Math.acos(Math.min(1, c)) * 57.3); } if (o.part) o.part.forEach((p, v) => { if (m.part[v] !== p) bad++; }); if (o.blend) o.blend.forEach((p, v) => { if (m.color[0][4 * v + 3] !== p) bad++; }); });
  fs.mkdirSync(path.join(ROOT, 'public/packs'), { recursive: true }); fs.writeFileSync(path.join(ROOT, `public/packs/${proc}.json`), text);
  return { proc, 三角形: r.count, 間引き前: r.full, 頂点: r.file.meshes.reduce((a, m) => a + m.v, 0), KB: Math.round(text.length / 1e3), 内訳KB: Object.fromEntries(Object.entries(r.each).map(([k, v]) => [k, +(v / 1e3).toFixed(1)])), 復元の不一致: bad, 法線の最大誤差: +dn.toFixed(1), '間引きの誤差（許容誤差との比、99 %・99.9 %）': [0.99, 0.999].map((q) => +r.off[Math.floor(q * r.off.length)][0].toFixed(2)), '誤差の大きい構造（mm）': Object.entries(Object.groupBy(r.off.filter((o) => o[0] > 3 && o[1] > 0.02), (o) => o[2])).map(([k, a]) => `${k} ${a.length}点 ${(10 * Math.max(...a.map((o) => o[1]))).toFixed(1)}`) };
}

/** 構造の識別子の型と、名前・群・組織の表 */
function types() {
  const by = new Map(); for (const s of STRUCTURES) by.set(s.id, { ja: s.ja, group: s.group, tissue: s.tissue, drawn: s.drawn, thin: s.thin }); for (const p of Object.values(PARTS)) if (!by.has(p.id)) by.set(p.id, { ja: p.ja, group: 'peritoneum', tissue: 'peritoneum', part: true });
  const q = (v) => `'${v}'`, rows = [...by].map(([id, s]) => `  ${id}: { ja: ${q(s.ja)}, group: ${q(s.group)}, tissue: ${q(s.tissue)}${s.drawn ? ', drawn: true' : ''}${s.thin ? ', thin: true' : ''}${s.part ? ', part: true' : ''} },`);
  fs.mkdirSync(path.join(ROOT, 'src/generated'), { recursive: true }); fs.writeFileSync(path.join(ROOT, 'src/generated/structures.ts'), `// pipeline/geometry/pack.mjs が作る。手で書き換えない（もとの表は pipeline/geometry/structures.mjs）\n\nexport const GROUPS = {\n${Object.entries(GROUPS).map(([k, v]) => `  ${k}: ${q(v)},`).join('\n')}\n} as const;\nexport type GroupId = keyof typeof GROUPS;\nexport type SurfaceKind = ${[...new Set(STRUCTURES.map((s) => s.tissue))].map(q).join(' | ')};\n\nexport interface StructureInfo {\n  ja: string;\n  group: GroupId;\n  tissue: SurfaceKind;\n  /** 作図：元データに形がなく、周囲との位置関係から作った構造 */\n  drawn?: true;\n  /** ほかの臓器の表面に貼りつく薄い層（結腸ひも） */\n  thin?: true;\n  /** 骨盤の腹膜などの、面の一部分 */\n  part?: true;\n}\n\nexport const STRUCTURES = {\n${rows.join('\n')}\n} as const satisfies Record<string, StructureInfo>;\nexport type StructureId = keyof typeof STRUCTURES;\n`);
}

if (isMainThread) {
  const want = process.argv.slice(2), jobs = want.length ? want : Object.keys(PACKS); types();
  const R = await Promise.all(jobs.map((proc) => new Promise((ok, ng) => { new Worker(new URL(import.meta.url), { workerData: proc, resourceLimits: { maxOldGenerationSizeMb: 3000 } }).on('message', ok).on('error', ng); }))); for (const r of R) console.log(JSON.stringify(r)); if (R.some((r) => r.復元の不一致)) process.exit(1);
} else parentPort.postMessage(await run(workerData));
