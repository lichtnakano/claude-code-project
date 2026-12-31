// 視点の動ける範囲。見えている面を一辺 CELL cm の升目に写し、もとの視点から、面を越えず、面に近づきすぎずに行ける升目を求める。
import type { Vector3 } from 'three';
import type { Vec3 } from './codec.ts';

const CELL = 0.5;

/** step は、頂点の位置の 1 刻み（cm） */
export interface Wall { index: ArrayLike<number>; position: Int16Array }

export class Cavity {
  private readonly low: [number, number, number] = [Infinity, Infinity, Infinity];
  private readonly size: [number, number, number];
  /** 0：行けない、1：行ける */
  private readonly open: Uint8Array;
  /** 面のある升目 */
  private readonly solid: Uint8Array;

  constructor(walls: readonly Wall[], step: number, eye: Vec3) {
    const high = [-Infinity, -Infinity, -Infinity], scale = step / CELL, { low } = this;
    for (const { position: p } of walls) for (let i = 0; i < p.length; i += 4) for (let k = 0; k < 3; k++) { const v = p[i + k]! * scale; if (v < low[k]!) low[k] = v; if (v > high[k]!) high[k] = v; }
    for (let k = 0; k < 3; k++) low[k] = Math.floor(low[k]!) - 2;
    const [nx, ny, nz] = (this.size = high.map((v, k) => Math.ceil(v) - low[k]! + 3) as [number, number, number]), wall = (this.solid = new Uint8Array(nx * ny * nz));
    // 面を升目に写す。三角形を、一辺が升目の 0.7 倍より短くなるまで分けて、点を打つ
    for (const { index, position: p } of walls) for (let t = 0; t < index.length; t += 3) {
      const a = 4 * index[t]!, b = 4 * index[t + 1]!, c = 4 * index[t + 2]!, ax = p[a]! * scale - low[0], ay = p[a + 1]! * scale - low[1], az = p[a + 2]! * scale - low[2];
      const ux = (p[b]! - p[a]!) * scale, uy = (p[b + 1]! - p[a + 1]!) * scale, uz = (p[b + 2]! - p[a + 2]!) * scale, vx = (p[c]! - p[a]!) * scale, vy = (p[c + 1]! - p[a + 1]!) * scale, vz = (p[c + 2]! - p[a + 2]!) * scale;
      const n = Math.max(1, Math.ceil(Math.max(Math.hypot(ux, uy, uz), Math.hypot(vx, vy, vz), Math.hypot(ux - vx, uy - vy, uz - vz)) / 0.7));
      for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) { const s = i / n, r = j / n; wall[(Math.floor(az + s * uz + r * vz) * ny + Math.floor(ay + s * uy + r * vy)) * nx + Math.floor(ax + s * ux + r * vx)] = 1; }
    }
    // 面のある升目のまわりも塞ぎ、面に近づきすぎないようにする
    const open = (this.open = new Uint8Array(wall.length)), near = new Uint8Array(wall.length), jumps = [1, -1, nx, -nx, nx * ny, -nx * ny];
    for (let z = 1; z < nz - 1; z++) for (let y = 1; y < ny - 1; y++) for (let x = 1; x < nx - 1; x++) { const i = (z * ny + y) * nx + x; if (wall[i]) { near[i] = 1; for (const j of jumps) near[i + j] = 1; } }
    for (let i = 0; i < near.length; i++) { const x = i % nx, y = Math.floor(i / nx) % ny, z = Math.floor(i / (nx * ny)); if (x === 0 || y === 0 || z === 0 || x === nx - 1 || y === ny - 1 || z === nz - 1) near[i] = 1; }
    const start = this.nearest(near, eye);
    if (start < 0) return;
    const queue = [start];
    open[start] = 1;
    for (let at = queue.pop(); at !== undefined; at = queue.pop()) for (const j of jumps) if (!open[at + j] && !near[at + j]) { open[at + j] = 1; queue.push(at + j); }
    // もとの視点が面のすぐ近くにあるときは、そこから範囲までの間も動けるようにする
    const from = eye.map((v, k) => v / CELL - low[k]!), to = [start % nx, Math.floor(start / nx) % ny, Math.floor(start / (nx * ny))].map((v) => v + 0.5);
    for (let t = 0; t <= 1; t += 0.05) { const [x, y, z] = from.map((v, k) => Math.floor(v + t * (to[k]! - v))) as [number, number, number]; open[(z * ny + y) * nx + x] = 1; }
  }

  /** 視点が、動ける範囲にあるか */
  holds({ x, y, z }: Pick<Vector3, 'x' | 'y' | 'z'>): boolean {
    const [nx, ny, nz] = this.size, [i, j, k] = [x, y, z].map((v, q) => Math.floor(v / CELL - this.low[q]!)) as [number, number, number];
    return i >= 0 && j >= 0 && k >= 0 && i < nx && j < ny && k < nz && this.open[(k * ny + j) * nx + i] === 1;
  }

  /** 面のない升目か（鏡筒の途中の点を調べるのに使う） */
  free({ x, y, z }: Pick<Vector3, 'x' | 'y' | 'z'>): boolean {
    const [nx, ny, nz] = this.size, [i, j, k] = [x, y, z].map((v, q) => Math.floor(v / CELL - this.low[q]!)) as [number, number, number];
    return i >= 0 && j >= 0 && k >= 0 && i < nx && j < ny && k < nz && this.solid[(k * ny + j) * nx + i] === 0;
  }

  /** もとの視点の升目。面のすぐ近くにあるときは、2 cm 以内でいちばん近い、塞がっていない升目 */
  private nearest(near: Uint8Array, eye: Vec3): number {
    const [nx, ny] = this.size, c = eye.map((v, k) => v / CELL - this.low[k]!) as [number, number, number], r = Math.round(2 / CELL);
    let best = -1, least = Infinity;
    for (let k = -r; k <= r; k++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
      const x = Math.floor(c[0]) + i, y = Math.floor(c[1]) + j, z = Math.floor(c[2]) + k, q = (z * ny + y) * nx + x, d = Math.hypot(x + 0.5 - c[0], y + 0.5 - c[1], z + 0.5 - c[2]);
      if (near[q] === 0 && d < least) { least = d; best = q; }
    }
    return best;
  }
}
