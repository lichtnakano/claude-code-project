// 膜の動き：腹膜を、伸びと曲げに抵抗する薄い膜として、頂点の位置を少しずつ進めて求める（位置を直接直す方法。XPBD）。
// まだ剥離していない頂点は、もとの位置に固定する。剥離した頂点は、把持した所の動き、重力、膜の伸びと曲げ、下にある面との接触で決まる位置へ動く。
// 力の大きさや膜の硬さは測定値ではなく、手術で見える垂れ方と、しわの大きさに合わせた作図上の値である
import { at, len, sub } from './mesh.mjs';

/** 三角形の並び idx（粒子の番号）から、辺と、辺をはさんで向かい合う頂点の組を作る */
function web(idx) {
  const edges = new Map(), n = 1 + idx.reduce((a, b) => Math.max(a, b), 0); for (let t = 0; t < idx.length; t += 3) for (let k = 0; k < 3; k++) { const a = idx[t + k], b = idx[t + ((k + 1) % 3)], c = idx[t + ((k + 2) % 3)], h = Math.min(a, b) * n + Math.max(a, b); if (!edges.has(h)) edges.set(h, [Math.min(a, b), Math.max(a, b)]); edges.get(h).push(c); }
  const list = [...edges.values()]; return { edges: list.map(([a, b]) => [a, b]), bends: list.filter((q) => q.length === 4 && q[2] !== q[3]).map((q) => [q[2], q[3]]) };
}
/** 同じ頂点を含まない組へ分け、組ごとに続けて処理しても結果が偏らないように並べる */
function shuffle(list, seed = 7) { const o = list.slice(); let s = seed; for (let i = o.length - 1; i > 0; i--) { s = (s * 1103515245 + 12345) % 2147483648; const j = s % (i + 1); [o[i], o[j]] = [o[j], o[i]]; } return o; }

export class Cloak {
  /**
   * idx：粒子の番号で書いた三角形、rest：もとの位置（1 粒子 3 値）、floor(x, y, z)：下にある面からの符号付きの距離、slope：その勾配を入れる配列、
   * soft：曲げにくさ（小さいほど硬い）、stretch：伸びにくさ（小さいほど硬い）、down：重力（cm/s²）、ribs：形を保つ組（内側臍ひだの表裏など）、
   * gap：剥離した膜と下にある面との、最小のすき間（cm。頂点ごとに変えられる）、
   * apart：もとの形では離れている膜どうしの、最小のすき間（cm）。折れて重なった膜が、自分自身を突き抜けないようにする。twin：離れているかどうかを、rest とあわせて確かめる、もう一つの形
   */
  constructor({ idx, rest, floor, slope, soft = 2e-4, stretch = 2e-7, down = [0, -60, -20], ribs = [], gap = 0.1, apart = 0, twin = rest }) {
    const n = rest.length / 3, { edges, bends } = web(idx), all = shuffle([...edges.map((e) => [...e, 0]), ...bends.map((e) => [...e, 1]), ...ribs.map((e) => [...e, 2])]);
    this.n = n; this.x = Float64Array.from(rest); this.old = Float64Array.from(rest); this.v = new Float64Array(3 * n); this.free = new Uint8Array(n); this.age = new Float64Array(n); this.floor = floor; this.slope = slope; this.down = down; this.gap = new Float64Array(n).fill(gap); this.idx = idx; this.apart = apart; this.ribs = ribs.map(([i, j]) => [i, j, Math.hypot(...[0, 1, 2].map((c) => twin[3 * i + c] - twin[3 * j + c]))]); this.poses = [Float64Array.from(rest), Float64Array.from(twin)]; this.bars = []; // bars：膜を押しよけている鉗子のシャフト { a、b：両端、m：押しよける向き（軸に垂直）、r：太さ }
    this.a = Int32Array.from(all, (e) => e[0]); this.b = Int32Array.from(all, (e) => e[1]); this.kind = Uint8Array.from(all, (e) => e[2]); this.long = new Float64Array(all.length); this.flex = [stretch, soft, 2e-5]; this.measure(rest);
  }
  /** 伸びていない長さを、形 shape から決める（share は、いまの値との混ぜ合わせの割合） */
  measure(shape, share = 1) { for (let c = 0; c < this.a.length; c++) { const i = 3 * this.a[c], j = 3 * this.b[c], d = Math.hypot(shape[i] - shape[j], shape[i + 1] - shape[j + 1], shape[i + 2] - shape[j + 2]); this.long[c] += share * (d - this.long[c]); } }
  /** いま近くにあり、もとの形では離れている粒子の組（少なくとも一方は、剥離した粒子） */
  close(reach) {
    const { n, x, free, poses, apart } = this, cell = new Map(), key = (i, j, k) => ((i + 512) * 1024 + j + 512) * 1024 + k + 512, at = (i, c) => Math.floor(x[3 * i + c] / reach), out = [], wide = (1.6 * apart) ** 2, gap2 = (p, i, j) => (p[3 * i] - p[3 * j]) ** 2 + (p[3 * i + 1] - p[3 * j + 1]) ** 2 + (p[3 * i + 2] - p[3 * j + 2]) ** 2;
    for (let i = 0; i < n; i++) { const k = key(at(i, 0), at(i, 1), at(i, 2)), q = cell.get(k); if (q) q.push(i); else cell.set(k, [i]); }
    for (let i = 0; i < n; i++) if (free[i]) for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) for (const j of cell.get(key(at(i, 0) + a, at(i, 1) + b, at(i, 2) + c)) ?? []) if (j !== i && !(free[j] && j < i) && gap2(x, i, j) < reach * reach && poses.every((p) => gap2(p, i, j) > wide)) out.push(i, j);
    return out;
  }
  /** ひだの表の粒子の、いまの法線（面積で重みづけた平均） */
  faces() {
    const { x, idx, ribs } = this, N = new Float64Array(x.length);
    for (let t = 0; t < idx.length; t += 3) { const [a, b, c] = [3 * idx[t], 3 * idx[t + 1], 3 * idx[t + 2]], ux = x[b] - x[a], uy = x[b + 1] - x[a + 1], uz = x[b + 2] - x[a + 2], wx = x[c] - x[a], wy = x[c + 1] - x[a + 1], wz = x[c + 2] - x[a + 2], nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx; for (const i of [a, b, c]) { N[i] += nx; N[i + 1] += ny; N[i + 2] += nz; } }
    for (const [i] of ribs) { const l = Math.hypot(N[3 * i], N[3 * i + 1], N[3 * i + 2]) || 1; for (let c = 0; c < 3; c++) N[3 * i + c] /= l; } return N;
  }
  /**
   * seconds 秒ぶん進める。pin(t) は、割合 t（0〜1）での固定のしかたを決める関数で、粒子 i ごとに、固定する位置を返すか、自由なら null を返す。
   * drag は、動きを抑える強さ（1 秒あたり）
   */
  run(seconds, pin, { drag = 5, rate = 60, sub: parts = 10 } = {}) {
    const { n, x, old, v, free, age, a, b, kind, long, flex, down, floor, slope, gap } = this, frames = Math.max(1, Math.round(seconds * rate)), h = 1 / rate / parts, calm = Math.exp(-drag * h);
    for (let f = 0; f < frames; f++) {
      const goal = pin((f + 1) / frames), from = x.slice(); for (let i = 0; i < n; i++) { const q = goal(i); if (q) { free[i] = 0; age[i] = 0; } else { free[i] = 1; age[i] += 1 / rate; } } const pairs = this.apart ? this.close(this.apart + 0.12) : [], d0 = this.apart, N = this.faces();
      for (let s = 1; s <= parts; s++) {
        for (let i = 0; i < n; i++) { const k = 3 * i; if (free[i]) for (let c = 0; c < 3; c++) { v[k + c] = (v[k + c] + down[c] * h) * calm; const w = v[k + c] * h; old[k + c] = x[k + c]; x[k + c] += Math.max(-0.05, Math.min(0.05, w)); } else { const q = goal(i); for (let c = 0; c < 3; c++) { old[k + c] = x[k + c]; x[k + c] = from[k + c] + ((q[c] - from[k + c]) * s) / parts; } } }
        for (let c = 0; c < a.length; c++) {
          const p = a[c], q = b[c], wp = free[p], wq = free[q]; if (!wp && !wq) continue; const i = 3 * p, j = 3 * q, dx = x[i] - x[j], dy = x[i + 1] - x[j + 1], dz = x[i + 2] - x[j + 2], l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-9, e = l - long[c], k = kind[c];
          // 曲げの組は、伸びる向きには抵抗しない（辺の側で抑える）。縮む向き（折れ曲がり）にだけ、やわらかく抵抗する
          const r = -e / (l * (wp + wq + flex[k] / (h * h))), mx = r * dx, my = r * dy, mz = r * dz; if (wp) { x[i] += mx; x[i + 1] += my; x[i + 2] += mz; } if (wq) { x[j] -= mx; x[j + 1] -= my; x[j + 2] -= mz; }
        }
        for (let c = 0; c < pairs.length; c += 2) {
          const p = pairs[c], q = pairs[c + 1], i = 3 * p, j = 3 * q, dx = x[i] - x[j], dy = x[i + 1] - x[j + 1], dz = x[i + 2] - x[j + 2], l = dx * dx + dy * dy + dz * dz; if (l >= d0 * d0) continue; const d = Math.sqrt(l) || 1e-6, m = Math.min(0.03, 0.5 * (d0 - d)) / d / (free[p] + free[q]);
          if (free[p]) { x[i] += m * dx; x[i + 1] += m * dy; x[i + 2] += m * dz; } if (free[q]) { x[j] -= m * dx; x[j + 1] -= m * dy; x[j + 2] -= m * dz; }
        }
        // ひだの表と裏が入れ替わらないように、裏の粒子を、表の粒子の法線の後ろ側にとどめる
        for (const [p, q, l] of this.ribs) {
          if (!free[p] && !free[q]) continue; const i = 3 * p, j = 3 * q, s = 0.35 * l - ((x[i] - x[j]) * N[i] + (x[i + 1] - x[j + 1]) * N[i + 1] + (x[i + 2] - x[j + 2]) * N[i + 2]); if (s <= 0) continue; const m = Math.min(0.02, 0.3 * s) / (free[p] + free[q]);
          for (let c = 0; c < 3; c++) { if (free[p]) x[i + c] += m * N[i + c]; if (free[q]) x[j + c] -= m * N[i + c]; }
        }
        // 下にある面の手前にとどめる。面に触れた頂点は、摩擦で滑りにくくする
        for (let i = 0; i < n; i++) if (free[i]) {
          const k = 3 * i, d = floor(x[k], x[k + 1], x[k + 2]), low = gap[i] * Math.min(1, age[i] / 0.4); if (d < low) { const m = Math.min(0.03, low - d); for (let c = 0; c < 3; c++) { const g = slope[c]; x[k + c] += m * g; } for (let c = 0; c < 3; c++) x[k + c] += 0.35 * (old[k + c] - x[k + c]) * (d < low - 0.01 ? 1 : 0.5); }
        }
        // 鉗子のシャフトに掛かった膜は、シャフトの m の側へ押しよける
        for (const { a: [ax, ay, az], b: tip, m, r } of this.bars) {
          const e = [tip[0] - ax, tip[1] - ay, tip[2] - az], all = e[0] ** 2 + e[1] ** 2 + e[2] ** 2; if (all < 1) continue;
          for (let i = 0; i < n; i++) if (free[i]) {
            const k = 3 * i, px = x[k] - ax, py = x[k + 1] - ay, pz = x[k + 2] - az, t = (px * e[0] + py * e[1] + pz * e[2]) / all; if (t < 0 || t > 1) continue;
            const dx = px - t * e[0], dy = py - t * e[1], dz = pz - t * e[2], high = dx * m[0] + dy * m[1] + dz * m[2], wide = dx * dx + dy * dy + dz * dz - high * high; if (wide >= r * r || high < -2.5) continue; const need = Math.sqrt(r * r - Math.max(0, wide)) - high; if (need > 0) { const w = Math.min(0.03, need); for (let c = 0; c < 3; c++) x[k + c] += w * m[c]; }
          }
        }
        for (let i = 0; i < 3 * n; i++) v[i] = (x[i] - old[i]) / h;
      }
    }
    return this;
  }
  /** 辺の伸び（1 が、もとの長さ）の分布：中央値、95 %、最大 */
  strain() { const o = []; for (let c = 0; c < this.a.length; c++) if (this.kind[c] === 0 && (this.free[this.a[c]] || this.free[this.b[c]])) { const i = 3 * this.a[c], j = 3 * this.b[c]; o.push(Math.hypot(this.x[i] - this.x[j], this.x[i + 1] - this.x[j + 1], this.x[i + 2] - this.x[j + 2]) / this.long[c]); } o.sort((p, q) => p - q); return o.length ? [0.05, 0.5, 0.95, 0.999].map((q) => +o[Math.floor(q * (o.length - 1))].toFixed(2)) : []; }
  at(i) { return at(this.x, i); }
  /** 点 p にいちばん近い粒子 */
  near(p, of = this.x) { let best = 0, least = Infinity; for (let i = 0; i < this.n; i++) { const d = len(sub(at(of, i), p)); if (d < least) { least = d; best = i; } } return best; }
}
