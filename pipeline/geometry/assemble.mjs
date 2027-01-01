// 間引きと展開を済ませた中間データの保存・読み込みと、配信用データ（packs/*.json）の書き出し・確認
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { deserialize, serialize } from 'node:v8';
import { encodeMesh, finish, streams } from './encode.mjs';
import { octDecode, octEncode, unpack } from '../../src/scene/codec.ts'; import { faceNormals, strays, twins } from '../../src/scene/normals.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), CACHE = path.join(ROOT, 'pipeline/geometry/out'), TARGET = path.join(ROOT, 'packs');
/** 位置の 1 刻み（cm） */
export const STEP = 0.005;

/**
 * 中間データ：{ id, states, parts, landmarks, meshes }。
 * meshes の要素は { id, of, deep, parts, also, blend, plain, tint, out }。out は整数の列（index、position（形ごと）、normal、color（形ごと）、part、blend、uv）で、頂点は三角形の並びに初めて現れる順に並ぶ
 */
export const stash = (base) => { fs.mkdirSync(CACHE, { recursive: true }); fs.writeFileSync(path.join(CACHE, `${base.id}.bin`), serialize(base)); };
export const unstash = (proc) => deserialize(fs.readFileSync(path.join(CACHE, `${proc}.bin`)));

/** 間引きや面の折り返しのために、面の向きから大きく外れた法線を、面の向きに置き換える */
export function settle(N, index, position) {
  const n = N.length / 3, P = new Int16Array(4 * n); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) P[4 * i + k] = position[3 * i + k];
  const F = faceNormals(index, P, n, twins(P, n)); let count = 0; for (let i = 0; i < n; i++) if (strays(N.slice(3 * i, 3 * i + 3), F.subarray(3 * i, 3 * i + 3))) { count++; for (let k = 0; k < 3; k++) N[3 * i + k] = F[3 * i + k]; } return count;
}

/** 三角形を、いちばん小さい番号から始まる並びにした文字列 */
const key = (I, t) => { const [a, b, c] = [I[t], I[t + 1], I[t + 2]]; return a <= b && a <= c ? `${a},${b},${c}` : b <= a && b <= c ? `${b},${c},${a}` : `${c},${a},${b}`; };

/** 復元した構造 m と、書き出す前の値 o を比べ、食い違う値の数と、法線の最大の差（度）を返す */
function compare(m, o) {
  const n = m.head.v; let bad = 0, tilt = 0;
  o.position.forEach((p, q) => { for (let v = 0; v < n; v++) for (let k = 0; k < 3; k++) if (m.position[q][4 * v + k] !== p[3 * v + k]) bad++; });
  const own = new Set(); for (let t = 0; t < o.index.length; t += 3) own.add(key(o.index, t)); for (let t = 0; t < m.index.length; t += 3) if (!own.has(key(m.index, t))) bad++;
  for (let v = 0; v < n; v++) { const e = octDecode(...octEncode(o.normal[3 * v], o.normal[3 * v + 1], o.normal[3 * v + 2])), c = (m.normal[4 * v] * e[0] + m.normal[4 * v + 1] * e[1] + m.normal[4 * v + 2] * e[2]) / 127; tilt = Math.max(tilt, Math.acos(Math.min(1, c)) * 57.3); }
  o.part?.forEach((p, v) => { if (m.part[v] !== p) bad++; }); o.blend?.forEach((p, v) => { if (m.color[0][4 * v + 3] !== p) bad++; }); o.uv?.forEach((p, v) => { if (m.uv[v] !== p) bad++; });
  return { bad, tilt };
}

/** 圧縮して packs に書き出し、読み直して元の値と比べる */
export async function assemble(base) {
  const S = streams(), meshes = base.meshes.map(({ out, id, of, deep, parts, also, blend, plain, tint }) => {
    encodeMesh(out, S, STEP, tint);
    return { id, v: out.position[0].length / 3, t: out.index.length / 3, s: out.position.length, of, ...(deep ? { deep: 1 } : {}), ...(parts ? { parts: 1, also } : {}), ...(blend ? { blend: 1 } : {}), ...(plain ? { plain: 1 } : {}), ...(tint ? { tint: 1 } : {}) };
  });
  const z = finish(S), text = JSON.stringify({ version: 1, id: base.id, states: base.states, step: STEP, parts: base.parts, meshes, landmarks: base.landmarks, sizes: z.sizes, data: z.data });
  const checks = (await unpack(JSON.parse(text))).map((m, i) => compare(m, base.meshes[i].out));
  fs.mkdirSync(TARGET, { recursive: true }); fs.writeFileSync(path.join(TARGET, `${base.id}.json`), text);
  return {
    KB: Math.round(text.length / 1e3), 内訳KB: Object.fromEntries(Object.entries(z.each).map(([k, v]) => [k, +(v / 1e3).toFixed(1)])), 頂点: meshes.reduce((a, m) => a + m.v, 0),
    三角形: Object.fromEntries(base.states.map((s, i) => [s, meshes.reduce((a, m) => a + (m.of[i] >= 0 && !m.deep ? m.t : 0), 0)])),
    復元の不一致: checks.reduce((a, c) => a + c.bad, 0), 法線の最大誤差: +Math.max(...checks.map((c) => c.tilt)).toFixed(1),
  };
}
