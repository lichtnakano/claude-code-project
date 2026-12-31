// 腸管を、長さの変わらないひもとして動かし、2 つの形の間の形を作る。頂点を直線で補間すると、向きの変わる所の腸管が細くつぶれるため、中心線を先に決め、断面を回して合わせる
import { add, at, cross, dot, len, mix, sub, unit } from './mesh.mjs';

/** 中心線の節の間隔（cm） */
export const STEP = 0.5;

/** 頂点ごとの、腸管に沿った長さ geo（cm）を使って、形 P の中心線の節を、長さ end まで求める */
export function axis(P, geo, end) {
  const sum = Array.from({ length: Math.round(end / STEP) + 1 }, () => [0, 0, 0, 0]);
  geo.forEach((s, i) => { for (let k = Math.max(0, Math.ceil(s / STEP - 3)); k <= Math.min(sum.length - 1, s / STEP + 3); k++) { const w = Math.exp(-(((s - k * STEP) / 0.6) ** 2)), p = at(P, i); p.forEach((v, c) => { sum[k][c] += w * v; }); sum[k][3] += w; } });
  return sum.map(([x, y, z, w]) => [x / w, y / w, z / w]);
}

/** 節の列 nodes を、間隔 rest を保ったまま、なめらかな曲線にする。free(k) が false の節は動かさない。push は、節を障害物からよける関数 */
export function settle(nodes, rest, free, push = (p) => p, rounds = 500) {
  let q = nodes;
  for (let r = 0; r < rounds; r++) {
    q = q.map((p, k) => (free(k) ? push(add(p, sub(mix(q[k - 1], q[k + 1], 0.5), p), 0.3), k) : p));
    for (let m = 0; m < 8; m++) for (let k = 0; k + 1 < q.length; k++) { const d = sub(q[k + 1], q[k]), e = 1 - rest[k] / len(d), a = free(k), b = free(k + 1); if (a) q[k] = add(q[k], d, b ? e / 2 : e); if (b) q[k + 1] = add(q[k + 1], d, a ? -e / 2 : -e); }
  }
  return q;
}

/** 節の間隔 */
export const spacing = (c) => c.slice(1).map((p, k) => len(sub(p, c[k])));

/** 単位ベクトル a を b に重ねる最小の回転を、v に施す */
const turn = (a, b, v) => { const w = cross(a, b), c = dot(a, b), q = cross(w, v), k = dot(w, v) / (1 + c + 1e-9); return [0, 1, 2].map((i) => v[i] * c + q[i] + w[i] * k); };
/** v を、単位ベクトル t のまわりに角度 r だけ回す */
const roll = (t, r, v) => { const c = Math.cos(r), s = Math.sin(r), w = cross(t, v), k = dot(t, v) * (1 - c); return [0, 1, 2].map((i) => v[i] * c + w[i] * s + t[i] * k); };

/**
 * 形 A と B の間の形。中心線は rope に沿わせ、断面は、A と B の断面を rope の向きに回してから、割合 share(s) で混ぜる。
 * a・b：A と B の中心線。返す値は、頂点の番号から位置を求める関数。中心線より先（s が大きい側）は、B のまま
 */
export function sweep(A, B, geo, { a, b, rope, share }) {
  const n = rope.length - 1, way = (c) => c.map((_, k) => unit(sub(c[Math.min(n, k + 1)], c[Math.max(0, k - 1)]))), [ta, tb, t] = [a, b, rope].map(way), sin = new Float64Array(n + 1), cos = new Float64Array(n + 1);
  // A の断面と B の断面の、軸のまわりのずれ
  geo.forEach((s, i) => { if (s > n * STEP) return; const j = Math.round(s / STEP), u = turn(ta[j], t[j], sub(at(A, i), a[j])), v = turn(tb[j], t[j], sub(at(B, i), b[j])), x = dot(cross(u, v), t[j]), y = dot(u, v) - dot(u, t[j]) * dot(v, t[j]); for (let k = Math.max(0, j - 3); k <= Math.min(n, j + 3); k++) { sin[k] += x; cos[k] += y; } });
  const twist = Array.from(sin, (v, k) => Math.atan2(v, cos[k])); for (let k = 1; k <= n; k++) while (Math.abs(twist[k] - twist[k - 1]) > Math.PI) twist[k] += twist[k] < twist[k - 1] ? 2 * Math.PI : -2 * Math.PI;
  return (i) => {
    const s = geo[i]; if (s >= n * STEP) return at(B, i);
    const x = s / STEP, k = Math.min(n - 1, Math.floor(x)), f = x - k, on = (c) => mix(c[k], c[k + 1], f), to = unit(on(t)), w = share(s), r = twist[k] + (twist[k + 1] - twist[k]) * f;
    const u = roll(to, w * r, turn(unit(on(ta)), to, sub(at(A, i), on(a)))), v = roll(to, (w - 1) * r, turn(unit(on(tb)), to, sub(at(B, i), on(b))));
    return add(on(rope), mix(u, v, w));
  };
}
