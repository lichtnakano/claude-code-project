/* ---- 形状データの展開（tools: pack/pack.mjs と対。座標・色・法線・ラベルは元のデータと 1 つも変わらない） ----
   面はすでに読んだ三角形の辺（口）から隣へたどる順に並べてある。操作は 0 新しい頂点、1 次の辺とつなぐ、2 前の辺とつなぐ、3 縁、4 既出の頂点を番号で指定、5〜 新しいかたまり。
   新しい頂点の値は、口の向かいの三角形からの平行四辺形（a+b−c）または辺の中点から予測し、残差だけを入れてある */
const TY = [Int8Array, Uint8Array, Int16Array, Uint16Array];
/* 面から計算した頂点の向き（三角形の面積の平方根で重みづけし、127 倍して整数にする）。モード別ビルド（pack.mjs の fine）では、法線をこれとの差で持つ */
function faceN(P, I, nV) {
  const G = new Float64Array(3 * nV), O = new Int16Array(3 * nV);
  for (let t = 0; t < I.length; t += 3) { const a = 3 * I[t], b = 3 * I[t + 1], c = 3 * I[t + 2], ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, w = 1 / (Math.sqrt(Math.sqrt(x * x + y * y + z * z)) || 1);
    for (const k of [a, b, c]) { G[k] += x * w; G[k + 1] += y * w; G[k + 2] += z * w; } }
  for (let v = 0; v < 3 * nV; v += 3) { const w = 127 / (Math.sqrt(G[v] * G[v] + G[v + 1] * G[v + 1] + G[v + 2] * G[v + 2]) || 1); for (let j = 0; j < 3; j++) O[v + j] = Math.round(G[v + j] * w); }
  return O;
}
function openPack(U8) {
  const dv = new DataView(U8.buffer, U8.byteOffset), nJ = dv.getUint32(0, true), J = JSON.parse(new TextDecoder().decode(U8.subarray(4, 4 + nJ))), B = 4 + nJ, last = [];
  const varint = (c) => { let v = 0, s = 0, b; do { b = U8[c.o++]; v += (b & 127) * 2 ** s; s += 7; } while (b & 128); return v; };
  // 接続：三角形の番号列と、新しい頂点ごとの予測の元（a, b, c）
  function conn(r) {
    const nT = r.t, nV = r.v, I = new Uint16Array(3 * nT), PR = new Int32Array(3 * nV).fill(-1), cap = 3 * nT + 8, ea = new Int32Array(cap), eb = new Int32Array(cap), ec = new Int32Array(cap), ep = new Int32Array(cap), en = new Int32Array(cap), al = new Uint8Array(cap), vs = new Int32Array(nV).fill(-1), st = new Int32Array(cap);
    let o = B + r.o[0], n = 0, nv = 0, ne = 0, sp = 0, g = -1; const x4 = { o: B + r.o[1] };
    const add = (a, b, c, p, q) => { const e = ne++; ea[e] = a; eb[e] = b; ec[e] = c; ep[e] = p; en[e] = q; al[e] = 1; if (p >= 0) en[p] = e; if (q >= 0) ep[q] = e; vs[a] = e; st[sp++] = e; return e; };
    const zip = (e) => { // 新しい辺が隣の辺と向かい合っていれば、両方とも閉じる
      let p = ep[e]; if (p >= 0 && al[p] && ea[p] === eb[e] && eb[p] === ea[e]) { const q = en[e], w = ep[p]; al[e] = al[p] = 0; if (w >= 0) en[w] = q; if (q >= 0) ep[q] = w; return q; }
      p = en[e]; if (p >= 0 && al[p] && ea[p] === eb[e] && eb[p] === ea[e]) { const q = en[p], w = ep[e]; al[e] = al[p] = 0; if (w >= 0) en[w] = q; if (q >= 0) ep[q] = w; return q; } return e; };
    while (n < nT) {
      if (g < 0 || !al[g]) { while (sp && !al[st[sp - 1]]) sp--; g = sp ? st[sp - 1] : -1; }
      const op = U8[o++];
      if (op >= 5) { const v = [0, 0, 0]; for (let k = 0; k < 3; k++) if ((op - 5) >> k & 1) v[k] = nv - 1 - varint(x4); else { v[k] = nv; if (nv) { PR[3 * nv] = PR[3 * nv + 1] = PR[3 * nv + 2] = k ? v[k - 1] : nv - 1; } nv++; }
        I[3 * n] = v[0]; I[3 * n + 1] = v[1]; I[3 * n + 2] = v[2]; n++; const a = add(v[0], v[1], v[2], -1, -1), b = add(v[1], v[2], v[0], a, -1); g = add(v[2], v[0], v[1], b, a); continue; }
      if (op === 3) { al[g] = 0; g = en[g]; continue; }
      const a = ea[g], b = eb[g], c = ec[g], p = ep[g], q = en[g]; al[g] = 0; let x;
      if (op === 0) { x = nv++; PR[3 * x] = a; PR[3 * x + 1] = b; PR[3 * x + 2] = c; const e = add(a, x, b, p, -1); g = add(x, b, a, e, q); }
      else if (op === 1) { x = eb[q]; al[q] = 0; g = zip(add(a, x, b, p, en[q])); }
      else if (op === 2) { x = ea[p]; al[p] = 0; g = zip(add(x, b, a, ep[p], q)); }
      else { x = nv - 1 - varint(x4); let E = vs[x], F = -1; if (E < 0 || !al[E]) E = -1; else F = ep[E]; add(a, x, b, p, E); g = add(x, b, a, F, q); }
      I[3 * n] = b; I[3 * n + 1] = a; I[3 * n + 2] = x; n++;
    }
    for (; nv < nV; nv++) if (nv) PR[3 * nv] = PR[3 * nv + 1] = PR[3 * nv + 2] = nv - 1;
    return { I, PR };
  }
  // 値：k 成分ずつ。予測は 0 平行四辺形、1 辺の中点、2 辺の片端、3 直前の値、4 面から計算した向き（モード別ビルドの法線。8 刻み）。基準（b）があるときは、その配列との差を予測する
  function vals(r, f, PR, base, I) {
    if (f[2] === 4) { const nV = r.v, A = faceN(base, I, nV), O = new Int8Array(3 * nV), l = B + f[3]; for (let v = 0; v < nV; v++) for (let j = 0; j < 3; j++) { const z = U8[l + j * nV + v]; O[3 * v + j] = Math.max(-127, Math.min(127, A[3 * v + j] + 8 * ((z >>> 1) ^ -(z & 1)))); } return O; }
    const [ty, k, md, lo, hi] = f, nV = r.v, A = new TY[ty](nV * k), wide = ty > 1; let l = B + lo, h = B + hi;
    for (let v = 0, w = 0; v < nV; v++) { const a = PR[3 * v], b = PR[3 * v + 1], c = PR[3 * v + 2];
      for (let j = 0; j < k; j++, w++) { let p = 0; if (a >= 0) { const x = A[a * k + j], y = A[b * k + j]; p = md === 0 ? x + y - A[c * k + j] : md === 1 ? (x + y) >> 1 : md === 2 ? x : A[w - k]; if (base) p += base[w] - (md === 0 ? base[a * k + j] + base[b * k + j] - base[c * k + j] : md === 1 ? (base[a * k + j] + base[b * k + j]) >> 1 : md === 2 ? base[a * k + j] : base[w - k]); } else if (base) p = base[w];
        const z = wide ? U8[l++] | U8[h++] << 8 : U8[l++], d = (z >>> 1) ^ -(z & 1); if (!wide) p = ty ? (p < 0 ? 0 : p > 255 ? 255 : p) : (p < -128 ? -128 : p > 127 ? 127 : p); A[w] = p + d; } }
    return A;
  }
  function mesh(i) { let c = last.find((q) => q.i === i); if (c) return c; const r = J.M[i], { I, PR } = conn(r); c = { i, f: [I] }; r.f.forEach((f, k) => c.f.push(vals(r, f, PR, f[5] ? c.f[f[5]] : null, I))); last.unshift(c); if (last.length > 2) last.pop(); return c; }
  // 単独の配列：[型, 個数, 1組の数, 差分, 下位, 上位]
  function arr(i) { const [ty, n, s, d, lo, hi] = J.A[i], A = new TY[ty](n); for (let k = 0; k < n; k++) { let z = U8[B + lo + k]; if (ty > 1) z |= U8[B + hi + k] << 8; const e = d ? (z >>> 1) ^ -(z & 1) : z; A[k] = d && k >= s ? A[k - s] + e : e; } return A; }
  return { D: J.D, TD: J.T, get: (x) => (x.a !== undefined ? arr(x.a) : mesh(x.m).f[x.f].slice()), free: () => { last.length = 0; } };
}
/* 生の deflate の展開。標準の DecompressionStream が使えない環境でだけ使う */
function inflateRaw(S, size) {
  const O = new Uint8Array(size), LB = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258], LX = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0], DB = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577], DX = DB.map((v, i) => (i < 4 ? 0 : (i >> 1) - 1)), CO = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];
  let p = 0, bb = 0, bn = 0, o = 0; const need = (n) => { while (bn < n) { bb |= (p < S.length ? S[p++] : 0) << bn; bn += 8; } }, bits = (n) => { if (!n) return 0; need(n); const v = bb & ((1 << n) - 1); bb >>>= n; bn -= n; return v; };
  const table = (L) => { let mx = 1; for (const l of L) if (l > mx) mx = l; const T = new Uint16Array(1 << mx), c = new Uint16Array(17), nx = new Uint16Array(17); for (const l of L) if (l) c[l]++; for (let i = 1, q = 0; i <= mx; i++) { nx[i] = q; q = (q + c[i]) << 1; }
    L.forEach((l, s) => { if (!l) return; let q = nx[l]++, r = 0; for (let i = 0; i < l; i++) { r = r << 1 | q & 1; q >>= 1; } for (; r < 1 << mx; r += 1 << l) T[r] = s << 4 | l; }); return { T, m: (1 << mx) - 1, mx }; };
  const sym = (t) => { if (bn < t.mx) need(t.mx); const e = t.T[bb & t.m], l = e & 15; bb >>>= l; bn -= l; return e >> 4; }; let fl, fd;
  for (let end = 0; !end;) { end = bits(1); const ty = bits(2); if (ty === 0) { p -= bn >> 3; bb = 0; bn = 0; const n = S[p] | S[p + 1] << 8; p += 4; O.set(S.subarray(p, p + n), o); o += n; p += n; continue; }
    let tl, td; if (ty === 1) { fl = fl || table(Array.from({ length: 288 }, (_, i) => (i < 144 ? 8 : i < 256 ? 9 : i < 280 ? 7 : 8))); fd = fd || table(new Array(30).fill(5)); tl = fl; td = fd; }
    else { const nl = bits(5) + 257, nd = bits(5) + 1, nc = bits(4) + 4, cl = new Array(19).fill(0); for (let i = 0; i < nc; i++) cl[CO[i]] = bits(3); const tc = table(cl), L = []; while (L.length < nl + nd) { const s = sym(tc); if (s < 16) L.push(s); else { const v = s === 16 ? L[L.length - 1] : 0; let n = s === 16 ? 3 + bits(2) : s === 17 ? 3 + bits(3) : 11 + bits(7); while (n--) L.push(v); } } tl = table(L.slice(0, nl)); td = table(L.slice(nl)); }
    for (;;) { let s = sym(tl); if (s < 256) { O[o++] = s; continue; } if (s === 256) break; s -= 257; let n = LB[s] + bits(LX[s]); const q = sym(td), d = DB[q] + bits(DX[q]); let f = o - d; while (n--) O[o++] = O[f++]; } }
  return O;
}
async function readPack(txt) {
  if (window.__rp) return window.__rp(txt);                 // モード別ビルド：読み込みの部品（src/boot7.js）と同じ 7 ビット詰めの文字列
  const s = atob(txt.trim()), n = s.length, b = new Uint8Array(n); for (let i = 0; i < n; i++) b[i] = s.charCodeAt(i); const size = new DataView(b.buffer).getUint32(0, true), z = b.subarray(4);
  try { const q = new Response(new Blob([z]).stream().pipeThrough(new DecompressionStream('deflate-raw'))); const u = new Uint8Array(await q.arrayBuffer()); if (u.length === size) return u; } catch (e) { /* 下の展開を使う */ }
  return inflateRaw(z, size);
}
