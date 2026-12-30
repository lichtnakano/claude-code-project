// 頂点の法線。配信データには基準の形の法線だけが入っているので、変形した形の法線は、面の向きの変化から求める。
import { areaNormals, type DecodedMesh } from './codec.ts';

/** 位置が同じ頂点（展開図の切れ目で分かれた写し）の代表の番号 */
export function twins(p: Int16Array, count: number): Int32Array {
  const first = new Map<number, number>(), twin = new Int32Array(count);
  for (let i = 0; i < count; i++) { const key = ((p[4 * i]! + 32768) * 65536 + p[4 * i + 1]! + 32768) * 65536 + p[4 * i + 2]! + 32768, j = first.get(key); if (j === undefined) first.set(key, i); twin[i] = j ?? i; }
  return twin;
}

/** 頂点のまわりの面の向き（単位ベクトル）。位置が同じ頂点どうしは、同じ向きにそろえる */
export function faceNormals(index: ArrayLike<number>, p: Int16Array, count: number, twin: Int32Array): Float64Array {
  const g = areaNormals(index, p, count);
  for (let i = 0; i < count; i++) { const t = twin[i]!; if (t !== i) for (let k = 0; k < 3; k++) g[3 * t + k] = g[3 * t + k]! + g[3 * i + k]!; }
  for (let i = 0; i < count; i++) { const t = twin[i]!, l = t === i ? Math.hypot(g[3 * i]!, g[3 * i + 1]!, g[3 * i + 2]!) || 1 : 1; for (let k = 0; k < 3; k++) g[3 * i + k] = g[3 * t + k]! / l; }
  return g;
}

/** 法線（v）が面の向き（face）から 78° より大きく外れているか。面積のない所（face が 0）は、比べられないので false */
export const strays = (v: ArrayLike<number>, face: ArrayLike<number>): boolean => (face[0] || face[1] || face[2] ? v[0]! * face[0]! + v[1]! * face[1]! + v[2]! * face[2]! < 0.2 * Math.hypot(v[0]!, v[1]!, v[2]!) : false);

/** 変形したあとの法線。面の向きから大きく外れた所は、面の向きをそのまま使う */
export function bent(m: DecodedMesh, shape: number): Int8Array {
  const n = m.head.v, twin = twins(m.position[0]!, n), from = faceNormals(m.index, m.position[0]!, n, twin), to = faceNormals(m.index, m.position[shape]!, n, twin), out = new Int8Array(m.normal.length);
  for (let i = 0; i < n; i++) {
    const face = to.subarray(3 * i, 3 * i + 3), sum = [0, 1, 2].map((k) => m.normal[4 * i + k]! / 127 + face[k]! - from[3 * i + k]!), v = strays(sum, face) ? face : sum, l = Math.hypot(v[0]!, v[1]!, v[2]!) || 1;
    for (let k = 0; k < 3; k++) out[4 * i + k] = Math.round((127 * v[k]!) / l);
    out[4 * i + 3] = m.normal[4 * i + 3]!;
  }
  return out;
}
