// 配信用の形データの書き出し。復元側は src/scene/codec.ts で、履歴の長さと予測の式を共有する。
import { deflateSync } from 'node:zlib';
import { EDGES, VERTS, STREAMS, RATIO, ZERO, Reader, UV_STEP, areaNormals, decodeIndex, mean, near, octEncode, unfold } from '../../src/scene/codec.ts';

const zig = (v) => ((v << 1) ^ (v >> 31)) >>> 0;
class Bytes { constructor() { this.a = []; } u8(v) { this.a.push(v & 255); } varint(v) { while (v > 127) { this.a.push((v & 127) | 128); v >>>= 7; } this.a.push(v); } }
export const streams = () => Object.fromEntries(STREAMS.map((k) => [k, new Bytes()]));

/** 頂点の番号が、三角形の並びに初めて現れる順になっていること（MeshoptEncoder.reorderMesh の出力） */
function encodeIndex(index, S) {
  const E = Array.from({ length: EDGES }, () => [-1, -1, -1]), V = Array(VERTS).fill(-1); let e = 0, w = 0, next = 0, last = 0;
  const pushEdge = (a, b, c) => { E[e] = [a, b, c]; e = (e + 1) % EDGES; }, pushVert = (v) => { V[w] = v; w = (w + 1) % VERTS; }, far = (v) => { S.iData.varint(zig(v - last)); last = v; };
  for (let t = 0; t < index.length; t += 3) {
    const T = [index[t], index[t + 1], index[t + 2]]; let best = null;
    for (let r = 0; r < 3; r++) { const [a, b, v] = [T[r], T[(r + 1) % 3], T[(r + 2) % 3]]; for (let i = 0; i < EDGES; i++) { const q = E[(e - 1 - i + 2 * EDGES) % EDGES]; if (q[0] !== a || q[1] !== b) continue; let lo = 15; if (v === next) lo = 0; else for (let j = 1; j <= VERTS; j++) if (V[(w - j + 2 * VERTS) % VERTS] === v) { lo = j; break; } const cost = lo === 0 ? 0 : lo < 15 ? 1 : 2; if (!best || cost < best.cost) best = { cost, i, lo, a, b, v }; break; } }
    if (best) { const { i, lo, a, b, v } = best; S.iCode.u8((i << 4) | lo); if (lo === 0) { next++; pushVert(v); } else if (lo === 15) { far(v); pushVert(v); } pushEdge(v, b, a); pushEdge(a, v, b); continue; }
    let n = next, bits = 0; const rot = [0, 1, 2].find((r) => T[r] === next) ?? 0, [a, b, v] = [T[rot], T[(rot + 1) % 3], T[(rot + 2) % 3]]; [a, b, v].forEach((q, k) => { if (q === n) { bits |= 1 << k; n++; } });
    S.iCode.u8(240 | bits); [a, b, v].forEach((q, k) => { if (!(bits & (1 << k))) far(q); pushVert(q); }); next = n; pushEdge(b, a, v); pushEdge(v, b, a); pushEdge(a, v, b);
  }
}

/** mesh：index、position（形ごとの整数 x, y, z、1 刻み step cm）、normal、color（形ごとの線形の赤・緑・青 0〜255）、blend・part・uv（あれば）。tint なら、色合いも形ごとに書く */
export function encodeMesh(mesh, S, step, tint) {
  const n = mesh.position[0].length / 3, from = [S.iCode.a.length, S.iData.a.length]; encodeIndex(mesh.index, S);
  const { index, pred } = decodeIndex(new Reader(Uint8Array.from(S.iCode.a.slice(from[0]))), new Reader(Uint8Array.from(S.iData.a.slice(from[1]))), mesh.index.length / 3, n), base = new Int16Array(4 * n);
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) base[4 * i + k] = mesh.position[0][3 * i + k];
  const i16 = (lo, hi, v) => { const z = zig((v << 16) >> 16); lo.u8(z); hi.u8(z >> 8); };
  for (let k = 0; k < 3; k++) for (let i = 0; i < n; i++) i16(S.pLo, S.pHi, base[4 * i + k] - near(base, 4, pred, i, k));
  const g = areaNormals(index, base, n); for (let i = 0; i < n; i++) { const [u, v] = octEncode(g[3 * i], g[3 * i + 1], g[3 * i + 2]), [a, b] = octEncode(mesh.normal[3 * i], mesh.normal[3 * i + 1], mesh.normal[3 * i + 2]); S.n.u8(a - u); S.n.u8(b - v); }
  // 暗い所では 8 ビットの丸めで色比が乱れるので、その構造の平均の色へ寄せて求める
  const code = [0, 1, 2].map(() => new Uint8Array(n)), C = mesh.color[0], avg = [0, 0, 0]; for (let i = 0; i < C.length; i++) avg[i % 3] += C[i]; const s = 24 / Math.max(1, avg[0] + avg[1] + avg[2]), pr = avg.map((v) => v * s + 0.01), Y = (r, q, b) => Math.round(Math.sqrt((r + q + b) / 765) * 127), cl = (v) => Math.max(1, Math.min(255, v));
  const hue = (D, i) => [0, 2].map((k) => cl(ZERO + Math.round(RATIO * Math.log2((D[3 * i + k] + pr[k]) / (D[3 * i + 1] + pr[1])))));
  for (let i = 0; i < n; i++) { code[0][i] = Y(C[3 * i], C[3 * i + 1], C[3 * i + 2]); [code[1][i], code[2][i]] = hue(C, i); }
  [S.cY, S.cA, S.cB].forEach((st, k) => { for (let i = 0; i < n; i++) st.u8(code[k][i] - mean(code[k], 1, pred, i, 0)); });
  for (let q = 1; q < mesh.position.length; q++) {
    const d = new Int16Array(3 * n), y = new Uint8Array(n), P = mesh.position[q], D = mesh.color[q]; for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) d[3 * i + k] = P[3 * i + k] - base[4 * i + k]; y[i] = ZERO + Y(D[3 * i], D[3 * i + 1], D[3 * i + 2]) - code[0][i]; }
    for (let k = 0; k < 3; k++) for (let i = 0; i < n; i++) i16(S.dLo, S.dHi, d[3 * i + k] - mean(d, 3, pred, i, k)); for (let i = 0; i < n; i++) S.dY.u8(y[i] - mean(y, 1, pred, i, 0));
    if (tint) { const a = new Uint8Array(n), b = new Uint8Array(n); for (let i = 0; i < n; i++) { const h = hue(D, i); a[i] = ZERO + h[0] - code[1][i]; b[i] = ZERO + h[1] - code[2][i]; } for (const v of [a, b]) for (let i = 0; i < n; i++) S.dY.u8(v[i] - mean(v, 1, pred, i, 0)); }
  }
  if (mesh.blend) for (let i = 0; i < n; i++) S.b.u8(mesh.blend[i] - mean(mesh.blend, 1, pred, i, 0));
  if (mesh.part) for (let i = 0; i < n; i++) { const a = pred[3 * i]; S.k.u8((a < 0 ? 0 : mesh.part[a]) ^ mesh.part[i]); }
  if (mesh.uv) { const uv = Int16Array.from(mesh.uv); for (let i = 0; i < n; i++) { const q = unfold(uv, base, pred, i, step / UV_STEP); for (let k = 0; k < 2; k++) i16(S.uLo, S.uHi, uv[2 * i + k] - q[k]); } }
}

export function finish(S) {
  const all = STREAMS.map((k) => Buffer.from(S[k].a)), z = deflateSync(Buffer.concat(all), { level: 9, memLevel: 9 });
  return { sizes: all.map((b) => b.length), data: z.toString('base64'), each: Object.fromEntries(STREAMS.map((k, i) => [k, deflateSync(all[i], { level: 9 }).length])) };
}
