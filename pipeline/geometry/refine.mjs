// 原本の三角形が粗く、近くから見ると輪郭が折れ線に見える所を、なめらかな曲面に沿って割る。
//
// 辺の中点を、両端の法線に直交する 3 次曲線の上へ移す（Vlachos ら 2001 の PN 三角形）。薄い膜の縁や折れ目では、縁に沿った曲線の上へ移す。
// 元の頂点は動かさない。中点の動きが画面で見分けられない辺、どの視点からも見えない辺、ほかの構造に接している辺、開いた縁の辺は割らない。

/** 折れ目とみなす、隣り合う面の向きの差（cos 70°） */
const CREASE = 0.34;
const sub = (P, a, b) => [P[3 * a] - P[3 * b], P[3 * a + 1] - P[3 * b + 1], P[3 * a + 2] - P[3 * b + 2]], dot = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2], unit = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); };

/** どの形でも同じ位置にある頂点（模様や色の境目で分かれた写し）を、1 つの番号にまとめる */
function merge(P) {
  const n = P[0].length / 3, first = new Map(), at = new Int32Array(n);
  for (let i = 0; i < n; i++) { const k = P.map((p) => [0, 1, 2].map((q) => Math.round(p[3 * i + q] * 1e3)).join()).join(); if (!first.has(k)) first.set(k, i); at[i] = first.get(k); }
  return at;
}

/** 1 つの形での、辺の中点の動き。links：辺 → [両端、隣り合う 2 面]、around：頂点 → まわりの面 */
function moves(P, tri, links, around) {
  const T = tri.length / 3, face = new Float64Array(3 * T), size = new Float64Array(T);
  for (let t = 0; t < T; t++) { const u = sub(P, tri[3 * t + 1], tri[3 * t]), v = sub(P, tri[3 * t + 2], tri[3 * t]), c = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...c); size[t] = l; for (let k = 0; k < 3; k++) face[3 * t + k] = l > 1e-12 ? c[k] / l : 0; }
  const F = (t) => face.subarray(3 * t, 3 * t + 3), sharp = new Map(); for (const [h, [a, b, s, t]] of links) if (dot(F(s), F(t)) < CREASE) { sharp.set(h, true); for (const [x, y] of [[a, b], [b, a]]) { if (!sharp.has('v' + x)) sharp.set('v' + x, []); sharp.get('v' + x).push(y); } }
  /** 辺の両側の面と同じ側にある面だけで求めた、頂点の法線 */
  const normal = (v, toward) => { const n = [0, 0, 0]; for (const t of around[v]) { const f = F(t); if (dot(f, toward) > CREASE) for (let k = 0; k < 3; k++) n[k] += size[t] * f[k]; } return unit(n); };
  /** 縁に沿った接線（前後の頂点を通る円の接線）。縁が枝分かれするか、鋭く曲がる頂点では、辺の向きをそのまま使う */
  const tangent = (v, next) => { const e = sub(P, next, v), others = sharp.get('v' + v).filter((x) => x !== next); if (others.length !== 1) return unit(e); const o = sub(P, v, others[0]), le = Math.hypot(...e), lo = Math.hypot(...o); if (dot(e, o) < CREASE * le * lo) return unit(e); return unit([0, 1, 2].map((k) => (e[k] / le) * lo + (o[k] / lo) * le)); };
  return (h) => {
    const [a, b, s, t] = links.get(h), e = sub(P, b, a), l = Math.hypot(...e); let d;
    if (sharp.has(h)) { const u = tangent(a, b), w = tangent(b, a); d = [0, 1, 2].map((k) => ((u[k] + w[k]) * l) / 8); } else { const toward = unit([0, 1, 2].map((k) => F(s)[k] + F(t)[k])), na = normal(a, toward), nb = normal(b, toward), x = dot(e, na), y = dot(e, nb); d = [0, 1, 2].map((k) => (y * nb[k] - x * na[k]) / 8); }
    const r = Math.hypot(...d), most = 0.15 * l; return r > most ? d.map((v) => (v * most) / r) : d;
  };
}

/**
 * q：{ idx, nrm, mix, P（形ごとの位置 cm）, C（形ごとの色）, gap（ほかの構造との距離）, seen（どれかの視点から見えるか）}、allow(x, y, z)：その位置で見分けられない大きさ（cm）。
 * 割った辺の数を返し、q を書き換える
 */
export function refine(q, allow, rounds = 3) {
  let total = 0;
  for (let round = 0; round < rounds; round++) {
    const { idx, P, C, nrm, mix, gap, seen } = q, n = P[0].length / 3, at = merge(P), tri = Uint32Array.from(idx, (v) => at[v]), links = new Map(), around = Array.from({ length: n }, () => []), key = (a, b) => Math.min(a, b) * n + Math.max(a, b);
    for (let t = 0; t < tri.length; t += 3) for (let k = 0; k < 3; k++) { const a = tri[t + k], b = tri[t + ((k + 1) % 3)]; around[a].push(t / 3); if (a === b) continue; const h = key(a, b), o = links.get(h); if (o) o.push(t / 3); else links.set(h, [a, b, t / 3]); }
    for (const [h, o] of links) if (o.length !== 4) links.delete(h);
    const find = P.map((p) => moves(p, tri, links, around)), split = new Map();
    for (const [h, [a, b]] of links) {
      const free = 0.35 * Math.min(gap[a], gap[b]); if (free < 0.004 || !seen[a] || !seen[b]) continue;
      const d = find.map((f) => f(h)); let share = 1, big = false;
      d.forEach((v, k) => { const r = Math.hypot(...v), p = [0, 1, 2].map((i) => (P[k][3 * a + i] + P[k][3 * b + i]) / 2); if (r > free) share = Math.min(share, free / r); if (Math.min(r, free) > allow(...p)) big = true; });
      if (big) split.set(h, d.map((v) => v.map((x) => x * share)));
    }
    if (!split.size) break; total += split.size;
    // 割った辺に頂点を加える。模様や色の境目で分かれた写しは、それぞれに加える
    const made = new Map(), extra = [], mid = (a, b) => { const h = a < b ? a * n + b : b * n + a; if (!made.has(h)) { made.set(h, n + extra.length); extra.push([Math.min(a, b), Math.max(a, b)]); } return made.get(h); }, index = [];
    for (let t = 0; t < idx.length; t += 3) {
      const v = [idx[t], idx[t + 1], idx[t + 2]], m = [0, 1, 2].map((k) => (split.has(key(at[v[k]], at[v[(k + 1) % 3]])) ? mid(v[k], v[(k + 1) % 3]) : -1)), c = m.filter((x) => x >= 0).length;
      if (c === 0) index.push(...v); else if (c === 3) index.push(v[0], m[0], m[2], m[0], v[1], m[1], m[2], m[1], v[2], m[0], m[1], m[2]);
      else if (c === 1) { const k = m.findIndex((x) => x >= 0), [a, b, d] = [v[k], v[(k + 1) % 3], v[(k + 2) % 3]]; index.push(a, m[k], d, m[k], b, d); }
      else { const k = m.findIndex((x) => x < 0), [a, b, d] = [v[k], v[(k + 1) % 3], v[(k + 2) % 3]], x = m[(k + 1) % 3], y = m[(k + 2) % 3], far = (i, j) => { const p = i < n ? [0, 1, 2].map((z) => P[0][3 * i + z]) : [0, 1, 2].map((z) => (P[0][3 * extra[i - n][0] + z] + P[0][3 * extra[i - n][1] + z]) / 2), r = [0, 1, 2].map((z) => (P[0][3 * extra[j - n][0] + z] + P[0][3 * extra[j - n][1] + z]) / 2); return Math.hypot(p[0] - r[0], p[1] - r[1], p[2] - r[2]); }; index.push(x, d, y); if (far(a, x) < far(b, y)) index.push(a, b, x, a, x, y); else index.push(a, b, y, b, x, y); }
    }
    const grow = (a, w, f) => { const o = new a.constructor(a.length + w * extra.length); o.set(a); extra.forEach(([i, j], e) => { for (let k = 0; k < w; k++) o[a.length + w * e + k] = f(i, j, k); }); return o; }, sum = (a, w) => (i, j, k) => (a[w * i + k] + a[w * j + k]) / 2;
    q.P = P.map((p, s) => grow(p, 3, (i, j, k) => (p[3 * i + k] + p[3 * j + k]) / 2 + split.get(key(at[i], at[j]))[s][k]));
    q.C = C.map((c) => grow(c, 4, (i, j, k) => Math.round(sum(c, 4)(i, j, k)))); if (mix) q.mix = grow(mix, 4, (i, j, k) => (k === 3 ? mix[4 * i + 3] : Math.round(sum(mix, 4)(i, j, k)))); q.gap = grow(gap, 1, (i, j) => Math.min(gap[i], gap[j])); q.seen = grow(seen, 1, () => 1);
    const base = P[0]; q.nrm = grow(nrm, 3, (i, j, k) => { const e = sub(base, j, i), s = [0, 1, 2].map((x) => nrm[3 * i + x] + nrm[3 * j + x]), v = (2 * dot(e, s)) / (dot(e, e) || 1), m = [0, 1, 2].map((x) => s[x] / 2 + (s[x] - v * e[x]) / 2); return unit(m)[k]; });      // 法線は、曲がった面に合わせて 2 次で補間する
    q.idx = Uint32Array.from(index);
  }
  return total;
}
