// 外鼠径ヘルニアのヘルニア門：閉じた腹膜を、広がった内鼠径輪から鼠径管へ入る袋（ヘルニア嚢）の形に変形する。
// 袋の面は、「閉じた腹膜の腹腔側」と「内鼠径輪の軸に沿う管」を縁に丸みを付けて合わせ、そこから壁と、輪に入る精管・精巣動静脈を除いた立体の表面とする。
// 面は切り抜かず、輪のまわりの三角形を細かく割ってから、輪の中心からの距離に応じて、袋の縁・壁・底へ移す。
// 頂点の数と順序は平らな形と同じなので、ヘルニア嚢の還納（袋 → 平ら）を、同じ頂点の移動として描ける
import { field } from '../geometry/tree.mjs';
import { add, at, cross, dot, ease, len, mix, size, sub, unit } from './mesh.mjs';

const SIDES = 96, FINE = 96, TILT = 64, ARC = (2.25 * Math.PI) / 180;

/** 辺を割る。long(a, b, m, i, j) が真の辺（端の位置 a と b、頂点 i と j）の中点に頂点を加え、三角形のつながりを保つ。開いた縁の辺は割らない */
export function split(m, long, rounds = 7) {
  let q = { ...m, idx: Array.from(m.idx), P: m.P.map((p) => Array.from(p)), N: Array.from(m.N), C: m.C.map((c) => Array.from(c)), part: m.part && Array.from(m.part), blend: m.blend && Array.from(m.blend), uv: m.uv && Array.from(m.uv) };
  for (let r = 0; r < rounds; r++) {
    const n = size(q), first = new Map(), same = Int32Array.from({ length: n }, (_, i) => { const k = at(q.P[0], i).map((v) => Math.round(v * 2e3)).join(); if (!first.has(k)) first.set(k, i); return first.get(k); }), key = (a, b) => (same[a] < same[b] ? same[a] * n + same[b] : same[b] * n + same[a]), count = new Map(), verdict = new Map(); for (let t = 0; t < q.idx.length; t += 3) for (let k = 0; k < 3; k++) { const h = key(q.idx[t + k], q.idx[t + ((k + 1) % 3)]); count.set(h, (count.get(h) ?? 0) + 1); }
    const cut = (a, b) => { const k = key(a, b); if (!verdict.has(k)) verdict.set(k, same[a] !== same[b] && count.get(k) > 1 && long(at(q.P[0], a), at(q.P[0], b), q, a, b)); return verdict.get(k); }, made = new Map(), I = [];
    const mid = (a, b) => { const k = a < b ? a * n + b : b * n + a; if (!made.has(k)) { const i = size(q), w = (s, d) => { for (let c = 0; c < d; c++) s.push((s[d * a + c] + s[d * b + c]) / 2); }; q.P.forEach((p) => w(p, 3)); q.N.push(...unit(add(at(q.N, a), at(q.N, b)))); q.C.forEach((c) => w(c, 3)); if (q.uv) w(q.uv, 2); if (q.part) q.part.push(q.part[a]); if (q.blend) w(q.blend, 1); made.set(k, i); } return made.get(k); };
    let any = false; for (let t = 0; t < q.idx.length; t += 3) {
      const v = [q.idx[t], q.idx[t + 1], q.idx[t + 2]], e = [0, 1, 2].map((k) => cut(v[k], v[(k + 1) % 3])), c = e.filter(Boolean).length; if (!c) { I.push(...v); continue; } any = true; const M = e.map((x, k) => (x ? mid(v[k], v[(k + 1) % 3]) : -1));
      if (c === 3) I.push(v[0], M[0], M[2], M[0], v[1], M[1], M[2], M[1], v[2], M[0], M[1], M[2]);
      else if (c === 1) { const k = e.indexOf(true), [a, b, d] = [v[k], v[(k + 1) % 3], v[(k + 2) % 3]]; I.push(a, M[k], d, M[k], b, d); }
      else { const k = e.indexOf(false), [a, b, d] = [v[k], v[(k + 1) % 3], v[(k + 2) % 3]], x = M[(k + 1) % 3], y = M[(k + 2) % 3]; I.push(x, d, y); if (len(sub(at(q.P[0], a), at(q.P[0], x))) < len(sub(at(q.P[0], b), at(q.P[0], y)))) I.push(a, b, x, a, x, y); else I.push(a, b, y, b, x, y); }
    }
    q.idx = I; if (!any) break;
  }
  return q;
}

/** 面の向きの平均から、頂点の法線を求める。位置の同じ頂点（展開図の切れ目）は、同じ法線にする */
export function facing(m, shape = 0) {
  const n = size(m), P = m.P[shape], N = new Float64Array(3 * n), key = (i) => at(P, i).map((v) => Math.round(v * 1e3)).join(), first = new Map(), twin = Int32Array.from({ length: n }, (_, i) => { const k = key(i); if (!first.has(k)) first.set(k, i); return first.get(k); });
  for (let i = 0; i < m.idx.length; i += 3) { const [a, b, c] = [m.idx[i], m.idx[i + 1], m.idx[i + 2]], v = cross(sub(at(P, b), at(P, a)), sub(at(P, c), at(P, a))); for (const x of [a, b, c]) for (let k = 0; k < 3; k++) N[3 * twin[x] + k] += v[k]; }
  return Array.from({ length: 3 * n }, (_, i) => { const t = twin[Math.floor(i / 3)], l = Math.hypot(N[3 * t], N[3 * t + 1], N[3 * t + 2]) || 1; return N[3 * t + (i % 3)] / l; });
}

/** facing と同じ法線。ただし、deep が 0.02 をこえる頂点では、r cm 以内の三角形をまとめて平均する。陥凹を平らにした形のように、細かい三角形が折り重なる所でも、向きが乱れない */
export function steady(m, shape, deep, r = 0.4) {
  const N = facing(m, shape), P = m.P[shape], T = [], cell = new Map(), key = (p) => p.map((v) => Math.floor(v / r)); for (let i = 0; i < m.idx.length; i += 3) { const [a, b, c] = [0, 1, 2].map((k) => at(P, m.idx[i + k])), g = [0, 1, 2].map((k) => (a[k] + b[k] + c[k]) / 3), q = key(g).join(); T.push([g, cross(sub(b, a), sub(c, a))]); if (!cell.has(q)) cell.set(q, []); cell.get(q).push(T.length - 1); }
  for (let i = 0; i < size(m); i++) if (deep[i] > 0.02) { const p = at(P, i), c = key(p); let n = [0, 0, 0], all = 0; for (let x = -1; x < 2; x++) for (let y = -1; y < 2; y++) for (let z = -1; z < 2; z++) for (const t of cell.get(`${c[0] + x},${c[1] + y},${c[2] + z}`) ?? []) if (len(sub(T[t][0], p)) < r) { n = add(n, T[t][1]); all += len(T[t][1]); } if (len(n) > 0.3 * all) for (let k = 0; k < 3; k++) N[3 * i + k] = n[k] / len(n); } return N;
}

/** 折れ線を、弧長で n 等分した点の列 */
export function even(path, n) { const far = [0]; for (let i = 1; i < path.length; i++) far.push(far[i - 1] + len(sub(path[i], path[i - 1]))); const all = far.at(-1), out = []; let k = 1; for (let i = 0; i <= n; i++) { const d = (all * i) / n; while (k < far.length - 1 && far[k] < d) k++; out.push(mix(path[k - 1], path[k], (d - far[k - 1]) / (far[k] - far[k - 1] || 1))); } return { out, all }; }

/**
 * m：閉じた腹膜（形は 1 つ）、under：腹膜の裏にある壁と管（shapes の返す値。法線は腹腔の側）、ring：内鼠径輪の軸 { p：点の列、r：半径の列 }（入り口から奥へ）、gap：壁との間、deep：袋の深さ、cut：変形する範囲の半径、round：縁の丸み、edge：割ったあとの辺の長さの上限（cm）、part：袋の面の部分の番号。
 * 返す値：flat（細かく割った平らな形）、pit（袋のある形。頂点は flat と同じ）、follow（面にのった帯を、袋の面に沿わせる関数）、depth（点の、輪の入り口からの深さ）
 */
export function orifice(S, m, { under, ring, gap = 0.12, deep = 2.4, cut = 2.3, round = 0.45, edge = 0.17, part }) {
  const see = S.cast([{ pos: m.P[0], idx: m.idx, nrm: m.N }]), first = unit(sub(ring.p[Math.min(8, ring.p.length - 1)], ring.p[0])), C = see(add(ring.p[0], first, -4), ring.p[0]).p, own = Array.from({ length: size(m) }, (_, i) => i).filter((i) => len(sub(at(m.P[0], i), C)) < 1.4), n = unit(own.reduce((s, i) => add(s, at(m.N, i)), [0, 0, 0])), down = n.map((v) => -v), u = unit(sub([1, 0, 0], n.map((v) => v * n[0]))), w = cross(n, u); // u：内側（患者の左）、w：n と u に直交する向き
  // 軸：入り口（腹膜の面）から奥へ deep cm
  const raw = ring.p.map((p, i) => ({ p, r: ring.r[i], s: dot(sub(p, C), first) })).filter((q) => q.s > 0.05), axis = [{ p: add(C, first, -1.2), r: ring.r[0] - gap }, { p: C, r: ring.r[0] - gap }]; for (const q of raw) axis.push({ p: q.p, r: q.r - gap }); const far = [-1.2, 0]; for (let i = 2; i < axis.length; i++) far.push(far[i - 1] + len(sub(axis[i].p, axis[i - 1].p)));
  const spot = (s) => { let i = 1; while (i < far.length - 1 && far[i] < s) i++; const t = (s - far[i - 1]) / (far[i] - far[i - 1] || 1); return { p: mix(axis[i - 1].p, axis[i].p, t), t: unit(sub(axis[i].p, axis[i - 1].p)) }; }, balls = axis.filter((q, i) => far[i] + q.r <= deep + 0.02 || i < 2), end = Math.max(...balls.map((q) => far[axis.indexOf(q)] + q.r)), tip = spot(Math.min(end, far.at(-1))).p;
  const lo = C.map((v) => v - 4), hi = C.map((v) => v + 4), skin = field([{ pos: m.P[0], idx: m.idx, nrm: m.N }], lo, hi, 0.1, 2), back = field(under, C.map((v) => v - 2.6), C.map((v) => v + 2.6), 0.07, 0.7), tunnel = ([x, y, z]) => { let d = 9; for (const { p, r } of balls) d = Math.min(d, Math.hypot(x - p[0], y - p[1], z - p[2]) - r); return d; };
  /** 袋の面で 0 になる値（腹腔の側が負） */
  const solid = (p) => { const a = -skin.at(...p), b = tunnel(p), h = Math.max(0, round - Math.abs(a - b)) / round; return Math.min(a, b) - (h * h * round) / 4; }, slope = (p) => unit([0, 1, 2].map((k) => { const a = p.slice(), b = p.slice(); a[k] += 0.02; b[k] -= 0.02; return solid(a) - solid(b); }));
  const place = (p) => { let q = p; for (let i = 0; i < 4; i++) q = add(q, slope(q), -Math.max(-0.2, Math.min(0.2, solid(q)))); return q; };
  // 輪の中心の 1.25 cm 手前から放射状に見た、もとの面の上の道筋
  const apex = add(C, n, 1.25), side = (a) => add(u.map((v) => v * Math.cos(a)), w, Math.sin(a)), fan = Array.from({ length: SIDES }, (_, k) => { const e = side((2 * Math.PI * k) / SIDES), P = [C], L = [0]; for (let i = 1; i <= TILT; i++) { const t = i * ARC, h = see(apex, add(add(apex, down, Math.cos(t)), e, Math.sin(t))); if (!h || len(sub(h.p, P.at(-1))) > 0.7) break; P.push(h.p); L.push(L.at(-1) + len(sub(h.p, P.at(-2)))); } return { P, L }; });
  const wide = fan.map(({ P, L }) => { let i = 1; while (i < L.length && L[i] < cut && len(sub(P[i], P[i - 1])) < 0.3) i++; return Math.min(cut, L[i - 1]); }), low = wide.map((_, k) => Math.min(...[-3, -2, -1, 0, 1, 2, 3].map((d) => wide[(k + d + SIDES) % SIDES]))), reach = low.map((_, k) => { let t = 0, z = 0; for (let d = -5; d <= 5; d++) { const g = Math.exp(-((d / 2.5) ** 2)); t += g * low[(k + d + SIDES) % SIDES]; z += g; } return Math.min(wide[k], t / z); }), span = (f) => { const k = Math.floor(f) % SIDES; return reach[k] + (f % 1) * (reach[(k + 1) % SIDES] - reach[k]); };
  /** 点の座標：角度（区画の番号 f）、面に沿った中心からの距離 s、面からの高さ h */
  const polar = (p) => { const d = sub(p, apex), x = dot(d, u), y = dot(d, w), t = Math.atan2(Math.hypot(x, y), dot(d, down)) / ARC, f = ((Math.atan2(y, x) / (2 * Math.PI) + 1) % 1) * SIDES, k = Math.floor(f) % SIDES, i = Math.floor(t), on = (q) => { const g = fan[q % SIDES]; return i + 1 >= g.P.length ? null : { p: mix(g.P[i], g.P[i + 1], t - i), s: g.L[i] + (t - i) * (g.L[i + 1] - g.L[i]) }; }, A = on(k), B = on(k + 1); if (!A || !B) return null; return { f, k, s: A.s + (f % 1) * (B.s - A.s), h: len(sub(mix(A.p, B.p, f % 1), apex)) - len(d) }; };
  const ground = (k, s) => { const { P, L } = fan[k]; let i = 1; while (i < L.length - 1 && L[i] < s) i++; return mix(P[i - 1], P[i], Math.min(1, (s - L[i - 1]) / (L[i] - L[i - 1] || 1))); };
  // 袋の面の上の道筋：縁の外から輪の中心へ向かい、輪に入ったら軸に沿って奥へ進み、底の中心で終わる
  const lines = Array.from({ length: SIDES }, (_, k) => {
    let p = place(ground(k, reach[k])); const line = [p], aim = add(C, first, 0.3); let along = 0;
    for (let i = 0; i < 400 && len(sub(p, tip)) > 0.06; i++) { const inside = ease(0.5, -0.02, tunnel(p)); along = Math.max(along, Math.min(end, dot(sub(p, C), first))); const T = spot(Math.max(0, Math.min(far.at(-1), along))).t, last = ease(end - 0.75, end - 0.25, along), go = unit(mix(mix(unit(sub(aim, p)), T, inside * (1 - last)), unit(sub(tip, p)), last)), g = slope(p), f = dot(go, g); p = place(add(p, unit(sub(go, g.map((v) => v * f))), 0.05)); line.push(p); }
    line.push(tip); return even(line, FINE).out;
  });
  // 輪に入る精管と精巣動静脈、壁の手前で止める：軸から放射状に見て、裏にある面の 0.07 cm 手前までを袋の内腔とする
  const room = lines.map((line) => line.map((p) => { const s = dot(sub(p, C), first), o = spot(Math.max(-1.1, Math.min(far.at(-1), s))).p, e = sub(p, o), l = len(e); if (l > 1.7 || l < 0.05) return 1; for (let r = 0.12; r < l; r += 0.02) if (back.at(...add(o, e, r / l)) < 0.07) return r / l; return 1; }));
  const soft = room.map((q, k) => q.map((_, i) => { let v = 1; for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) v = Math.min(v, room[(k + a + SIDES) % SIDES][Math.max(0, Math.min(FINE, i + b))] + 0.02 * (Math.abs(a) + Math.abs(b))); return v; }));
  for (let turn = 0; turn < 3; turn++) { const old = soft.map((q) => q.slice()); for (let k = 0; k < SIDES; k++) for (let i = 1; i < FINE; i++) { let v = 0; for (const [a, b, g] of [[0, 0, 4], [1, 0, 2], [-1, 0, 2], [0, 1, 2], [0, -1, 2], [1, 1, 1], [1, -1, 1], [-1, 1, 1], [-1, -1, 1]]) v += (g / 16) * old[(k + a + SIDES) % SIDES][i + b]; soft[k][i] = v; } }
  const rows = lines.map((line, k) => { const out = line.map((p, i) => { const s = dot(sub(p, C), first), o = spot(Math.max(-1.1, Math.min(far.at(-1), s))).p; return i && i < FINE ? add(o, sub(p, o), soft[k][i]) : p; }); return { p: out, all: out.slice(1).reduce((a, p, i) => a + len(sub(p, out[i])), 0) }; });
  /** もとの面での中心からの距離 s（範囲 c の内側）が移る先の、道筋の上の割合。外側では面の上をそのまま進み、内側ほど大きく引き延ばす */
  const share = (s, c, all) => { const x = 1 - s / c, q = Math.min(1, c / all); return q * x + (1 - q) * x * x * (3 - 2 * x); };
  const depth = (p) => dot(sub(p, C), down), follow = (p) => {
    const c = polar(p); if (!c || c.h < -0.3 || c.s >= span(c.f)) return p; const { f, k, h, s } = c, limit = span(f), x = share(s, limit, rows[k].all + (f % 1) * (rows[(k + 1) % SIDES].all - rows[k].all)) * FINE, i = Math.min(FINE - 1, Math.floor(x)), on = (q) => { const L = rows[q % SIDES].p; return mix(L[i], L[i + 1], x - i); }, to = mix(on(k), on(k + 1), f % 1);
    return Math.abs(h) < 1e-3 ? to : add(to, slope(to), -h * (1 - 0.85 * ease(0.1, 0.9, depth(to))));
  };
  const near = (p) => { const c = polar(p); return !!c && c.s < span(c.f) && c.h > -0.3; }, memo = new Map(), F = (p) => { const k = p.join(); if (!memo.has(k)) memo.set(k, follow(p)); return memo.get(k); };
  const flat = split(m, (p, q) => (near(p) || near(q)) && len(sub(F(p), F(q))) > edge), N = size(flat), pit = { ...flat, P: [[]], C: [flat.C[0].slice()], part: flat.part?.slice() }; let deepest = 0;
  // 袋の中は、縁に光がさえぎられて、奥ほど暗い
  for (let i = 0; i < N; i++) {
    const p = at(flat.P[0], i), q = F(p), c = polar(p); pit.P[0].push(...q); if (!c || c.h < -0.3 || c.s >= span(c.f)) continue; const d = Math.max(0, depth(q)), dim = 0.2 + 0.8 * (1 - d / Math.sqrt(d * d + 1.6)), k = ease(span(c.f), span(c.f) - 0.5, c.s); deepest = Math.max(deepest, d);
    for (let a = 0; a < 3; a++) pit.C[0][3 * i + a] *= 1 + k * (dim - 1); if (pit.part && part && c.s < 1.3) pit.part[i] = flat.part[i] = part;
  }
  // 縁の角をならす。変形した範囲の外側の境目では、もとの面へなだらかに戻す
  const names = new Map(), same = Int32Array.from({ length: N }, (_, i) => { const k = at(flat.P[0], i).map((v) => Math.round(v * 2e3)).join(); if (!names.has(k)) names.set(k, i); return names.get(k); }), link = new Map(), soften = new Float64Array(N); for (let i = 0; i < flat.idx.length; i += 3) for (let k = 0; k < 3; k++) { const a = same[flat.idx[i + k]], b = same[flat.idx[i + ((k + 1) % 3)]]; for (const [x, y] of [[a, b], [b, a]]) { if (!link.has(x)) link.set(x, new Set()); link.get(x).add(y); } }
  for (const i of link.keys()) { const c = polar(at(flat.P[0], i)); if (!c || c.h < -0.4) continue; const e = c.s - span(c.f); soften[i] = 0.6 * ease(0.55, 0.15, e) * ease(-1.1, -0.6, e); }
  for (let turn = 0; turn < 24; turn++) { const old = pit.P[0].slice(); for (const [i, set] of link) if (soften[i] > 0.01) { let s = [0, 0, 0], z = 0; for (const j of set) { s = add(s, at(old, j)); z++; } for (let k = 0; k < 3; k++) pit.P[0][3 * i + k] = old[3 * i + k] + soften[i] * (s[k] / z - old[3 * i + k]); } }
  for (let i = 0; i < N; i++) if (same[i] !== i) for (let k = 0; k < 3; k++) pit.P[0][3 * i + k] = pit.P[0][3 * same[i] + k];
  const N1 = facing(pit); pit.N = flat.N.map((v, i) => { const p = at(flat.P[0], Math.floor(i / 3)), c = polar(p); return c && c.h > -0.4 && c.s < span(c.f) + 0.6 ? N1[i] : v; });
  return { flat, pit, follow, depth, polar, span, rows, C, n, u, w, first, tip, tunnel, solid, info: { 頂点: N, 加えた頂点: N - size(m), 深さ: +deepest.toFixed(2), 道筋の長さ: [Math.min(...rows.map((r) => r.all)), Math.max(...rows.map((r) => r.all))].map((v) => +v.toFixed(2)) } };
}
