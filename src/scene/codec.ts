// 配信用の形データ（packs/*.json）の復元。書き出し側は pipeline/geometry/pack.mjs。
//
// 1 つのファイルに、その術式で使う構造すべての頂点と三角形が入っている。値は種類ごとの「列」に分け、
// 予測との差だけを残して deflate で圧縮し、Base64 の文字列として JSON に収めた。
// ・三角形：直前の 15 本の辺のどれかを共有していれば、その番号と残りの 1 頂点だけを書く
// ・位置：辺を共有する三角形から平行四辺形で予測し、差を書く（1 刻み = step cm）
// ・法線：復元した三角形から計算した法線との差を、八面体写像の 8 ビット × 2 で書く
// ・色：明るさと 2 つの色比に分け、隣の頂点との差を書く
// ・展開図の座標：辺を共有する三角形を、形を保ったまま平面へ開いて予測し、差を書く（1 刻み = UV_STEP cm）

export type Vec3 = readonly [number, number, number];

/** 1 つの構造の、1 通りの面のつながり。同じつながりのまま変形する状態は shapes に並ぶ */
export interface MeshHeader {
  /** 構造の識別子（src/generated/structures.ts） */
  id: string;
  /** 頂点の数 */
  v: number;
  /** 三角形の数 */
  t: number;
  /** 形の数。0 番が基準で、1 番以降は基準との差で入っている */
  s: number;
  /** 状態ごとの形の番号。その状態に現れないときは −1 */
  of: number[];
  /** ふだんは腹膜や臓器の奥に隠れていて、周囲を消したときだけ見える構造 */
  deep?: 1;
  /** 部分の番号の列をもつ（骨盤の腹膜） */
  parts?: 1;
  /** 部分のうち、面の全体と違う組織で描くものの組織 */
  also?: string[];
  /** 2 つ目の組織（脂肪）の割合の列をもつ */
  blend?: 1;
  /** 展開図の座標をもたない（器具と領域。テクスチャを貼らない） */
  plain?: 1;
  /** 明るさだけでなく、色合いも形ごとに変わる（剥離した腹膜から、腹膜越しに見えていた血管の色が消えるなど） */
  tint?: 1;
}

export interface PackFile {
  version: 1;
  id: string;
  states: string[];
  /** 位置の 1 刻み（cm） */
  step: number;
  /** 部分の番号（1 から）→ 識別子 */
  parts: string[];
  meshes: MeshHeader[];
  /** 状態 → 目印の点（cm） */
  landmarks: Record<string, Record<string, Vec3>>;
  /** 圧縮前の列の長さ（STREAMS の順） */
  sizes: number[];
  data: string;
}

/** 列の並び。i：三角形、p：位置、n：法線、c：色、d：状態ごとの差、b：2 つ目の組織、k：部分、u：展開図の座標 */
export const STREAMS = ['iCode', 'iData', 'pLo', 'pHi', 'n', 'cY', 'cA', 'cB', 'dLo', 'dHi', 'dY', 'b', 'k', 'uLo', 'uHi'] as const;
export type StreamName = (typeof STREAMS)[number];

export interface DecodedMesh {
  head: MeshHeader;
  index: Uint16Array | Uint32Array;
  /** 形ごとの位置（x, y, z, 予備）。単位は step */
  position: Int16Array[];
  /** 基準の形の法線（x, y, z, 予備） */
  normal: Int8Array;
  /** 形ごとの色（線形の赤・緑・青、2 つ目の組織の割合） */
  color: Uint8Array[];
  part: Uint8Array | null;
  /** 展開図の座標（u, v）。単位は UV_STEP */
  uv: Int16Array;
}

/** 展開図の座標の 1 刻み（cm）。テクスチャの約 1 画素に当たる */
export const UV_STEP = 0.01;

/** 辺と頂点の履歴の長さ。書き出し側と共通 */
export const EDGES = 15, VERTS = 14;

/** 読み取り位置を進めながら 1 バイトずつ読む */
export class Reader {
  at = 0;
  readonly bytes: Uint8Array;
  constructor(bytes: Uint8Array) { this.bytes = bytes; }
  u8(): number { return this.bytes[this.at++]!; }
  /** 可変長の整数（7 ビットずつ） */
  varint(): number { let v = 0, s = 0, b: number; do { b = this.u8(); v |= (b & 127) << s; s += 7; } while (b & 128); return v >>> 0; }
}

export const unzig = (v: number): number => (v >>> 1) ^ -(v & 1);

/**
 * 三角形の復元。pred には、頂点ごとに予測に使う 3 頂点（a, b, c：a + b − c）が入る。
 * 辺を共有する三角形がなければ b = c = −1 で a だけ（それもなければ a = −1）になる。
 */
export function decodeIndex(code: Reader, data: Reader, triangles: number, vertices: number): { index: Uint16Array | Uint32Array; pred: Int32Array } {
  const index = vertices > 65535 ? new Uint32Array(triangles * 3) : new Uint16Array(triangles * 3), pred = new Int32Array(vertices * 3).fill(-1);
  const edge = new Int32Array(EDGES * 3).fill(-1), vert = new Int32Array(VERTS).fill(-1); let e = 0, w = 0, next = 0, last = 0;
  const pushEdge = (a: number, b: number, c: number): void => { edge[3 * e] = a; edge[3 * e + 1] = b; edge[3 * e + 2] = c; e = (e + 1) % EDGES; };
  const pushVert = (v: number): void => { vert[w] = v; w = (w + 1) % VERTS; };
  const far = (): number => { last += unzig(data.varint()); return last; };
  for (let t = 0; t < triangles; t++) {
    const c = code.u8(), hi = c >> 4, lo = c & 15; let a: number, b: number, v: number;
    if (hi < EDGES) {
      const q = 3 * ((e - 1 - hi + 2 * EDGES) % EDGES); a = edge[q]!; b = edge[q + 1]!;
      if (lo === 0) { v = next++; pred[3 * v] = a; pred[3 * v + 1] = b; pred[3 * v + 2] = edge[q + 2]!; pushVert(v); } else if (lo <= VERTS) v = vert[(w - lo + 2 * VERTS) % VERTS]!; else { v = far(); pushVert(v); }
      pushEdge(v, b, a); pushEdge(a, v, b);
    } else {
      const one = (bit: number, near: number): number => { let q: number; if (lo & bit) { q = next++; pred[3 * q] = near; } else q = far(); pushVert(q); return q; };
      a = one(1, next - 1); b = one(2, a); v = one(4, a); pushEdge(b, a, v); pushEdge(v, b, a); pushEdge(a, v, b);
    }
    index[3 * t] = a; index[3 * t + 1] = b; index[3 * t + 2] = v;
  }
  return { index, pred };
}

/** 三角形の面積で重みをつけた頂点の法線（長さはそろえない）。位置は整数なので、どの環境でも同じ値になる */
export function areaNormals(index: ArrayLike<number>, p: Int16Array, vertices: number): Float64Array {
  const n = new Float64Array(vertices * 3);
  for (let i = 0; i < index.length; i += 3) {
    const a = index[i]!, b = index[i + 1]!, c = index[i + 2]!, ax = p[4 * a]!, ay = p[4 * a + 1]!, az = p[4 * a + 2]!, ux = p[4 * b]! - ax, uy = p[4 * b + 1]! - ay, uz = p[4 * b + 2]! - az, vx = p[4 * c]! - ax, vy = p[4 * c + 1]! - ay, vz = p[4 * c + 2]! - az;
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    for (const q of [a, b, c]) { n[3 * q] = n[3 * q]! + x; n[3 * q + 1] = n[3 * q + 1]! + y; n[3 * q + 2] = n[3 * q + 2]! + z; }
  }
  return n;
}

/** 八面体写像（−127〜127 の整数 2 つ） */
export function octEncode(x: number, y: number, z: number): [number, number] {
  const s = Math.abs(x) + Math.abs(y) + Math.abs(z); if (s === 0) return [0, 0];
  let u = x / s, v = y / s; if (z < 0) { const q = u; u = (1 - Math.abs(v)) * (u < 0 ? -1 : 1); v = (1 - Math.abs(q)) * (v < 0 ? -1 : 1); }
  return [Math.round(u * 127), Math.round(v * 127)];
}
export function octDecode(u: number, v: number): Vec3 {
  let x = u / 127, y = v / 127; const z = 1 - Math.abs(x) - Math.abs(y); if (z < 0) { const q = x; x = (1 - Math.abs(y)) * (x < 0 ? -1 : 1); y = (1 - Math.abs(q)) * (y < 0 ? -1 : 1); }
  const l = Math.sqrt(x * x + y * y + z * z); return [x / l, y / l, z / l];
}

/** 色 ⇔ 明るさと色比。明るさは平方根で 7 ビット、色比（赤・青の、緑との比の対数）は 1 刻み約 7 % で、128 を 0 とする */
export const RATIO = 10, ZERO = 128;
export function rgbFromCode(y: number, a: number, b: number): Vec3 {
  const l = (y / 127) ** 2 * 255, r = 2 ** ((a - ZERO) / RATIO), q = 2 ** ((b - ZERO) / RATIO), g = (3 * l) / (r + q + 1);
  return [Math.min(255, r * g), Math.min(255, g), Math.min(255, q * g)];
}

/** 辺を共有する三角形からの平行四辺形予測（位置） */
export function near(q: ArrayLike<number>, size: number, pred: Int32Array, i: number, k: number): number {
  const a = pred[3 * i]!, b = pred[3 * i + 1]!, c = pred[3 * i + 2]!; return a < 0 ? 0 : b < 0 ? q[size * a + k]! : q[size * a + k]! + q[size * b + k]! - q[size * c + k]!;
}
/** 辺の両端の平均からの予測（色、変形の差、割合） */
export function mean(q: ArrayLike<number>, size: number, pred: Int32Array, i: number, k: number): number {
  const a = pred[3 * i]!, b = pred[3 * i + 1]!; return a < 0 ? 0 : b < 0 ? q[size * a + k]! : (q[size * a + k]! + q[size * b + k]!) >> 1;
}

/** 展開図の座標の予測。i を含む三角形を、辺 ab を共有する三角形（c）の反対側へ、形を保ったまま開く */
export function unfold(uv: Int16Array, p: Int16Array, pred: Int32Array, i: number, scale: number): [number, number] {
  const a = pred[3 * i]!, b = pred[3 * i + 1]!, c = pred[3 * i + 2]!; if (a < 0) return [0, 0];
  const au = uv[2 * a]!, av = uv[2 * a + 1]!; if (b < 0) return [au, av];
  const far = (m: number, n: number): number => { const x = p[4 * m]! - p[4 * n]!, y = p[4 * m + 1]! - p[4 * n + 1]!, z = p[4 * m + 2]! - p[4 * n + 2]!; return x * x + y * y + z * z; };
  const eu = uv[2 * b]! - au, ev = uv[2 * b + 1]! - av, e = Math.sqrt(eu * eu + ev * ev), l2 = far(a, b), l = Math.sqrt(l2); if (e === 0 || l === 0) return [au, av];
  const d2 = far(i, a), s = (d2 - far(i, b) + l2) / (2 * l), h = Math.sqrt(Math.max(d2 - s * s, 0)) * (eu * (uv[2 * c + 1]! - av) - ev * (uv[2 * c]! - au) > 0 ? -1 : 1), x = eu / e, y = ev / e, along = (s - l / 2) * scale, up = h * scale;
  return [Math.round(au + eu / 2 + x * along - y * up), Math.round(av + ev / 2 + y * along + x * up)];
}

const bytesFromBase64 = (s: string): Uint8Array<ArrayBuffer> => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };

export async function unpack(file: PackFile): Promise<DecodedMesh[]> {
  const body = new Blob([bytesFromBase64(file.data)]).stream().pipeThrough(new DecompressionStream('deflate')), all = new Uint8Array(await new Response(body).arrayBuffer());
  const S = {} as Record<StreamName, Reader>; let off = 0; STREAMS.forEach((k, i) => { S[k] = new Reader(all.subarray(off, (off += file.sizes[i]!))); });
  return file.meshes.map((h) => decodeMesh(h, S, file.step / UV_STEP));
}

function decodeMesh(head: MeshHeader, S: Record<StreamName, Reader>, scale: number): DecodedMesh {
  const { v: n, t, s } = head, { index, pred } = decodeIndex(S.iCode, S.iData, t, n), base = new Int16Array(n * 4), normal = new Int8Array(n * 4), code = [S.cY, S.cA, S.cB].map(() => new Uint8Array(n)), position = [base], color: Uint8Array[] = [];
  for (let k = 0; k < 3; k++) for (let i = 0; i < n; i++) base[4 * i + k] = near(base, 4, pred, i, k) + unzig(S.pLo.u8() | (S.pHi.u8() << 8));
  const g = areaNormals(index, base, n);
  for (let i = 0; i < n; i++) { const [u, v] = octEncode(g[3 * i]!, g[3 * i + 1]!, g[3 * i + 2]!), q = octDecode(((u + S.n.u8()) << 24) >> 24, ((v + S.n.u8()) << 24) >> 24); for (let k = 0; k < 3; k++) normal[4 * i + k] = Math.round(q[k]! * 127); }
  for (const [k, r] of [S.cY, S.cA, S.cB].entries()) for (let i = 0; i < n; i++) code[k]![i] = mean(code[k]!, 1, pred, i, 0) + r.u8();
  const paint = (y: Uint8Array, a = code[1]!, b = code[2]!): void => { const out = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { const c = rgbFromCode(y[i]!, a[i]!, b[i]!); for (let k = 0; k < 3; k++) out[4 * i + k] = Math.round(c[k]!); } color.push(out); };
  /** 基準の形の値 from からの差で入っている、形ごとの色の値 */
  const shift = (from: Uint8Array): Uint8Array<ArrayBuffer> => { const d = new Uint8Array(n); for (let i = 0; i < n; i++) d[i] = mean(d, 1, pred, i, 0) + S.dY.u8(); return d.map((v, i) => from[i]! + v - ZERO); };
  paint(code[0]!);
  for (let q = 1; q < s; q++) {
    const d = new Int16Array(n * 3), p = new Int16Array(n * 4);
    for (let k = 0; k < 3; k++) for (let i = 0; i < n; i++) { d[3 * i + k] = mean(d, 3, pred, i, k) + unzig(S.dLo.u8() | (S.dHi.u8() << 8)); p[4 * i + k] = base[4 * i + k]! + d[3 * i + k]!; }
    position.push(p); paint(shift(code[0]!), ...(head.tint ? [shift(code[1]!), shift(code[2]!)] : []));
  }
  if (head.blend) { const b = new Uint8Array(n); for (let i = 0; i < n; i++) { b[i] = mean(b, 1, pred, i, 0) + S.b.u8(); for (const c of color) c[4 * i + 3] = b[i]!; } }
  let part: Uint8Array | null = null; if (head.parts) { part = new Uint8Array(n); for (let i = 0; i < n; i++) { const a = pred[3 * i]!; part[i] = (a < 0 ? 0 : part[a]!) ^ S.k.u8(); } }
  const uv = new Int16Array(n * 2); if (!head.plain) for (let i = 0; i < n; i++) { const q = unfold(uv, base, pred, i, scale); for (let k = 0; k < 2; k++) uv[2 * i + k] = q[k]! + unzig(S.uLo.u8() | (S.uHi.u8() << 8)); }
  return { head, index, position, normal, color, part, uv };
}
