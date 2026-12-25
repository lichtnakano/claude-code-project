// 小腸の中心線の計算（src/main.js の crSpaced と siLine）が、もとの計算と 1 ビットも違わないかを、乱数で作った点列で調べる。使い方: node crv.mjs [点列の数]
// もとの計算：three.js の CatmullRomCurve3.getPointAt と、Version 19 の buildSI で折れをならしていた部分（下の ref）
import fs from 'node:fs'; import * as THREE from '../srv18/node_modules/three/build/three.module.js';
const src = fs.readFileSync(new URL('../src/main.js', import.meta.url), 'utf8'), a = src.indexOf('const CRS = '), b = src.indexOf('\n/* 管の輪の向き', a); if (a < 0 || b < 0) throw new Error('crSpaced が見つからない');
const SI = { sm: 14, km: 1.6, kn: 60, r: 1.3 }, { crSpaced, siLine } = new Function('V3', 'SI', src.slice(a, b) + '\nreturn { crSpaced, siLine };')((x, y, z) => new THREE.Vector3(x, y, z), SI);
const ref = (FC) => { const seg = FC.length - 1;
  for (let it = 0; it < SI.sm; it++) { let ax = FC[0].x, ay = FC[0].y, az = FC[0].z;
    for (let i = 1; i < seg; i++) { const b = FC[i], c = FC[i + 1], bx = b.x, by = b.y, bz = b.z; b.set(0.25 * ax + 0.5 * bx + 0.25 * c.x, 0.25 * ay + 0.5 * by + 0.25 * c.y, 0.25 * az + 0.5 * bz + 0.25 * c.z); ax = bx; ay = by; az = bz; } }
  const n = seg + 1, X = new Float64Array(3 * n), D = new Float64Array(3 * n), m = SI.km / SI.r; FC.forEach((p, i) => p.toArray(X, 3 * i));
  for (let it = 0; it < SI.kn; it++) { let bad = 0;
    for (let i = 1; i < seg; i++) { const k = 3 * i, ax = X[k] - X[k - 3], ay = X[k + 1] - X[k - 2], az = X[k + 2] - X[k - 1], bx = X[k + 3] - X[k], by = X[k + 4] - X[k + 1], bz = X[k + 5] - X[k + 2], A = Math.hypot(ax, ay, az) + 1e-9, B = Math.hypot(bx, by, bz) + 1e-9, t = m * 0.5 * (A + B), c = (ax * bx + ay * by + az * bz) / (A * B);
      if (c >= 1 - 0.5 * t * t) { D[k] = D[k + 1] = D[k + 2] = 0; continue; } bad++; D[k] = (bx - ax) * 0.25; D[k + 1] = (by - ay) * 0.25; D[k + 2] = (bz - az) * 0.25; }
    rounds = it + 1; if (!bad) break; for (let i = 3; i < 3 * seg; i++) X[i] += D[i]; }
  for (let i = 1; i < seg; i++) FC[i].fromArray(X, 3 * i); return FC; };
let rounds = 0; const N = +(process.argv[2] || 3000), R = {}; let seed = 1, n = 0, n2 = 0, bad = 0, bad2 = 0; const T = [0, 0, 0, 0], rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, now = () => performance.now();
for (let k = 0; k < N; k++) { const l = 3 + Math.floor(rnd() * (k % 3 ? 60 : 300)), P = [], step = [0.02, 0.5, 3][k % 3], w = new THREE.Vector3(rnd() * 20 - 10, rnd() * 20 - 10, rnd() * 40); for (let i = 0; i < l; i++) { if (rnd() > 0.02) w.add(new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(step)); P.push(w.clone()); }      // 2 % は、前と同じ点を続ける（three.js は距離 0 を別に扱う）
  const m = k % 5 ? 2 * l : 1 + Math.floor(rnd() * 90); SI.r = k % 2 ? 1.3 : 0.9; let q = now(); const c = new THREE.CatmullRomCurve3(P), A = []; for (let i = 0; i <= m; i++) A.push(c.getPointAt(i / m)); T[0] += now() - q; const X = Float64Array.from(P.flatMap((p) => [p.x, p.y, p.z])); q = now(); const B = crSpaced(X, l, m); T[1] += now() - q;
  if (3 * A.length !== B.length) bad++; A.forEach((p, i) => { n += 3; if (!Object.is(p.x, B[3 * i]) || !Object.is(p.y, B[3 * i + 1]) || !Object.is(p.z, B[3 * i + 2])) bad++; });
  q = now(); const E = ref(A); T[2] += now() - q; q = now(); const F = siLine(X, l, m); T[3] += now() - q; const g = rounds >= 60 ? '60' : rounds > 20 ? '21〜59' : rounds > 1 ? '2〜20' : '1'; R[g] = (R[g] || 0) + 1; if (3 * E.length !== F.length) bad2++; E.forEach((p, i) => { n2 += 3; if (p.x !== F[3 * i] || p.y !== F[3 * i + 1] || p.z !== F[3 * i + 2]) bad2++; }); }
console.log(`点列 ${N} 本　曲線：座標 ${n} 個、不一致 ${bad}（three.js ${T[0].toFixed(0)} ms → ${T[1].toFixed(0)} ms）　折れをならす：座標 ${n2} 個、不一致 ${bad2}（反復の回数 ${JSON.stringify(R)}、もとの計算 ${T[2].toFixed(0)} ms → 曲線を含めて ${T[3].toFixed(0)} ms）`); process.exit(bad || bad2 ? 1 : 0);
