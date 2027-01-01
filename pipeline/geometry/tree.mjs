// 三角形を箱の木（重心の中央値で二分）に分け、視線が最初に当たる点と、いちばん近い点を求める。
// tri は 1 枚 9 値：1 番目の頂点、そこから 2・3 番目の頂点へのベクトル
export class Tree {
  /** 見つけた三角形の番号、2・3 番目の頂点の重み、距離 */
  t = -1; v = 0; w = 0; d = Infinity;
  constructor(tri) {
    const n = tri.length / 9, order = Uint32Array.from({ length: n }, (_, i) => i), mid = new Float64Array(3 * n), lo = new Float64Array(3 * n), hi = new Float64Array(3 * n), box = [], node = [];
    for (let t = 0; t < n; t++) for (let k = 0; k < 3; k++) { const a = tri[9 * t + k], b = a + tri[9 * t + 3 + k], c = a + tri[9 * t + 6 + k]; lo[3 * t + k] = Math.min(a, b, c); hi[3 * t + k] = Math.max(a, b, c); mid[3 * t + k] = (a + b + c) / 3; }
    const grow = (from, to) => {
      const id = node.length / 3, B = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity], M = B.slice(); node.push(from, to, 0); for (let j = from; j < to; j++) { const t = 3 * order[j]; for (let k = 0; k < 3; k++) { B[k] = Math.min(B[k], lo[t + k]); B[k + 3] = Math.max(B[k + 3], hi[t + k]); M[k] = Math.min(M[k], mid[t + k]); M[k + 3] = Math.max(M[k + 3], mid[t + k]); } } box.push(...B); if (to - from <= 4) return id;
      const size = [0, 1, 2].map((k) => M[k + 3] - M[k]), k = size.indexOf(Math.max(...size)), m = (from + to) >> 1; order.subarray(from, to).sort((x, y) => mid[3 * x + k] - mid[3 * y + k]); const left = grow(from, m), right = grow(m, to); node[3 * id] = left; node[3 * id + 1] = right; node[3 * id + 2] = 1; return id;
    };
    if (n) grow(0, n); this.tri = Float64Array.from(tri); this.order = order; this.box = Float64Array.from(box); this.node = Int32Array.from(node); this.n = n;
  }
  /** 点 e から単位ベクトル d の向きへ進んで、least より先で最初に当たる三角形。なければ false */
  ray(ex, ey, ez, dx, dy, dz, least = 0.05, most = Infinity) {
    const { tri: T, order, box: B, node } = this, ix = 1 / (dx || 1e-12), iy = 1 / (dy || 1e-12), iz = 1 / (dz || 1e-12), stack = this.n ? [0] : []; this.t = -1; this.d = most;
    while (stack.length) {
      const id = stack.pop(), b = 6 * id, x0 = (B[b] - 1e-6 - ex) * ix, x1 = (B[b + 3] + 1e-6 - ex) * ix, y0 = (B[b + 1] - 1e-6 - ey) * iy, y1 = (B[b + 4] + 1e-6 - ey) * iy, z0 = (B[b + 2] - 1e-6 - ez) * iz, z1 = (B[b + 5] + 1e-6 - ez) * iz;
      if (Math.max(Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1), 0) > Math.min(Math.max(x0, x1), Math.max(y0, y1), Math.max(z0, z1), this.d)) continue; if (node[3 * id + 2]) { stack.push(node[3 * id], node[3 * id + 1]); continue; }
      for (let j = node[3 * id]; j < node[3 * id + 1]; j++) {
        const t = order[j], i = 9 * t, ux = T[i + 3], uy = T[i + 4], uz = T[i + 5], vx = T[i + 6], vy = T[i + 7], vz = T[i + 8], hx = dy * vz - dz * vy, hy = dz * vx - dx * vz, hz = dx * vy - dy * vx, q = ux * hx + uy * hy + uz * hz; if (q > -1e-12 && q < 1e-12) continue;
        const wx = ex - T[i], wy = ey - T[i + 1], wz = ez - T[i + 2], s = (wx * hx + wy * hy + wz * hz) / q; if (s < 0 || s > 1) continue; const gx = wy * uz - wz * uy, gy = wz * ux - wx * uz, gz = wx * uy - wy * ux, r = (dx * gx + dy * gy + dz * gz) / q; if (r < 0 || s + r > 1) continue;
        const d = (vx * gx + vy * gy + vz * gz) / q; if (d > least && d < this.d) { this.d = d; this.t = t; this.v = s; this.w = r; }
      }
    }
    return this.t >= 0;
  }
  /** 点 (x, y, z) から limit cm 以内で、いちばん近い三角形。なければ false（Ericson, Real-Time Collision Detection 5.1.5） */
  near(x, y, z, limit = Infinity) {
    const { tri: T, order, box: B, node } = this, far = (id) => { const b = 6 * id, a = Math.max(B[b] - x, 0, x - B[b + 3]), c = Math.max(B[b + 1] - y, 0, y - B[b + 4]), e = Math.max(B[b + 2] - z, 0, z - B[b + 5]); return a * a + c * c + e * e; }, stack = this.n ? [0] : []; let best = limit * limit; this.t = -1;
    while (stack.length) {
      const id = stack.pop(); if (far(id) >= best) continue; if (node[3 * id + 2]) { const a = node[3 * id], b = node[3 * id + 1]; if (far(a) < far(b)) stack.push(b, a); else stack.push(a, b); continue; }
      for (let j = node[3 * id]; j < node[3 * id + 1]; j++) {
        const t = order[j], i = 9 * t, px = x - T[i], py = y - T[i + 1], pz = z - T[i + 2], bx = T[i + 3], by = T[i + 4], bz = T[i + 5], cx = T[i + 6], cy = T[i + 7], cz = T[i + 8], d1 = bx * px + by * py + bz * pz, d2 = cx * px + cy * py + cz * pz, bb = bx * bx + by * by + bz * bz, bc = bx * cx + by * cy + bz * cz, cc = cx * cx + cy * cy + cz * cz, d3 = d1 - bb, d4 = d2 - bc, d5 = d1 - bc, d6 = d2 - cc, vc = d1 * d4 - d3 * d2, vb = d5 * d2 - d1 * d6, va = d3 * d6 - d5 * d4; let v, w;
        if (d1 <= 0 && d2 <= 0) { v = 0; w = 0; } else if (d3 >= 0 && d4 <= d3) { v = 1; w = 0; } else if (vc <= 0 && d1 >= 0 && d3 <= 0) { v = d1 / (d1 - d3); w = 0; } else if (d6 >= 0 && d5 <= d6) { v = 0; w = 1; } else if (vb <= 0 && d2 >= 0 && d6 <= 0) { v = 0; w = d2 / (d2 - d6); } else if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { w = (d4 - d3) / (d4 - d3 + (d5 - d6)); v = 1 - w; } else { const q = 1 / (va + vb + vc); v = vb * q; w = vc * q; }
        const ax = px - v * bx - w * cx, ay = py - v * by - w * cy, az = pz - v * bz - w * cz, q = ax * ax + ay * ay + az * az; if (q < best) { best = q; this.t = t; this.v = v; this.w = w; }
      }
    }
    this.d = Math.sqrt(best); return this.t >= 0;
  }
}

/** 面の集まり list（shapes の返す値）を、木と、三角形の番号から面と頂点を引く表にする */
export function plant(list) {
  const count = list.reduce((s, m) => s + m.idx.length / 3, 0), tri = new Float64Array(9 * count), own = new Int32Array(2 * count); let t = 0;
  list.forEach(({ pos, idx }, k) => { for (let i = 0; i < idx.length; i += 3, t++) { own[2 * t] = k; own[2 * t + 1] = i; const a = 3 * idx[i], b = 3 * idx[i + 1], c = 3 * idx[i + 2]; for (let q = 0; q < 3; q++) { tri[9 * t + q] = pos[a + q]; tri[9 * t + 3 + q] = pos[b + q] - pos[a + q]; tri[9 * t + 6 + q] = pos[c + q] - pos[a + q]; } } });
  const tree = new Tree(tri);
  /** 見つけた点での法線（頂点の法線の補間。向きはそのまま） */
  const slope = () => { const { t: at, v, w } = tree, { idx, nrm } = list[own[2 * at]], i = own[2 * at + 1], a = 3 * idx[i], b = 3 * idx[i + 1], c = 3 * idx[i + 2], n = [0, 1, 2].map((q) => (1 - v - w) * nrm[a + q] + v * nrm[b + q] + w * nrm[c + q]), l = Math.hypot(...n) || 1; return n.map((x) => x / l); };
  return { tree, slope, own };
}

/**
 * 面の集まり list からの、符号付きの距離の格子。法線の側を正とする。lo・hi は範囲、step は刻み（cm）、reach より遠い所は ±reach。
 * at(x, y, z) は距離を返し、g に勾配を入れる
 */
export function field(list, lo, hi, step = 0.2, reach = 3) {
  const { tree, slope } = plant(list), N = [0, 1, 2].map((k) => Math.ceil((hi[k] - lo[k]) / step) + 1), D = new Float32Array(N[0] * N[1] * N[2]), g = [0, 0, 0];
  for (let i = 0, h = 0; i < N[0]; i++) for (let j = 0; j < N[1]; j++) for (let k = 0; k < N[2]; k++, h++) {
    const x = lo[0] + i * step, y = lo[1] + j * step, z = lo[2] + k * step; tree.near(x, y, z); const n = slope(), { tri, t, v, w } = tree, a = 9 * t, s = (x - tri[a] - v * tri[a + 3] - w * tri[a + 6]) * n[0] + (y - tri[a + 1] - v * tri[a + 4] - w * tri[a + 7]) * n[1] + (z - tri[a + 2] - v * tri[a + 5] - w * tri[a + 8]) * n[2]; D[h] = (s < 0 ? -1 : 1) * Math.min(reach, tree.d);
  }
  const at = (x, y, z) => {
    const u = Math.max(0, Math.min(N[0] - 1.001, (x - lo[0]) / step)), v = Math.max(0, Math.min(N[1] - 1.001, (y - lo[1]) / step)), w = Math.max(0, Math.min(N[2] - 1.001, (z - lo[2]) / step)), i = Math.floor(u), j = Math.floor(v), k = Math.floor(w), a = u - i, b = v - j, c = w - k, h = (i * N[1] + j) * N[2] + k, X = N[1] * N[2], Y = N[2], q0 = D[h], q1 = D[h + 1], q2 = D[h + Y], q3 = D[h + Y + 1], q4 = D[h + X], q5 = D[h + X + 1], q6 = D[h + X + Y], q7 = D[h + X + Y + 1];
    const e0 = q0 + c * (q1 - q0), e1 = q2 + c * (q3 - q2), e2 = q4 + c * (q5 - q4), e3 = q6 + c * (q7 - q6), f0 = e0 + b * (e1 - e0), f1 = e2 + b * (e3 - e2); g[0] = (f1 - f0) / step; g[1] = ((1 - a) * (e1 - e0) + a * (e3 - e2)) / step; g[2] = ((1 - a) * ((1 - b) * (q1 - q0) + b * (q3 - q2)) + a * ((1 - b) * (q5 - q4) + b * (q7 - q6))) / step; return f0 + a * (f1 - f0);
  };
  return { at, g };
}
