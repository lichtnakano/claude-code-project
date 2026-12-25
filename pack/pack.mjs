// 形状データの圧縮（可逆）：腹腔（lx_all.json）と胸腔（tx.json）の形を 1 つの塊にする。使い方: node pack.mjs lx_all.json tx.json 出力.txt [zopfli] [fine] [atlas]
// 出力の名前が .t7 で終わるときは base64 の代わりに 7 ビット詰めの文字列にする（t7.mjs。モード別ビルド用）
// fine：モード別ビルド用に、見た目だけに使う値を粗くする（座標と三角形は変えない）。色・陰影・模様は 256 段階を 64 段階に、骨盤の面の法線は「面から計算した向きとの差」を 8/127 刻みにする
// atlas：3D アトラスで使わない形（胆嚢挙上・大網翻転・虫垂展開のあとの位置、子宮挙上の差分、女性の別の展開、三角の重ね、小腸のほかの位置）を外す
// 入力に - を渡すと、その領域を入れない（V20：腹腔だけ・胸腔だけの塊を別々に作り、使うモードの分だけを展開する）
// 三角形と頂点を並べ替えるので、頂点番号・三角形番号を使う欄（rm, ji, m1.i, pi, rr, omf）も新しい番号に直す
import fs from 'fs'; import zlib from 'zlib'; import path from 'path'; import { fileURLToPath } from 'url';
const HERE = path.dirname(fileURLToPath(import.meta.url)), src = fs.readFileSync(path.join(HERE, '../src/unpack.js'), 'utf8'), { openPack, inflateRaw, faceN } = new Function(src + '; return { openPack, inflateRaw, faceN };')();
import { enc7 } from './t7.mjs';
const [fL, fT, fO, ...OPT] = process.argv.slice(2), ZOP = OPT.includes('zopfli'), FINE = OPT.includes('fine'), ATLAS = OPT.includes('atlas'), D = fL === '-' ? {} : JSON.parse(fs.readFileSync(fL, 'utf8')), T = fT === '-' ? { meshes: {}, curves: {} } : JSON.parse(fs.readFileSync(fT, 'utf8')), TY = [Int8Array, Uint8Array, Int16Array, Uint16Array], I8 = 0, U8_ = 1, I16 = 2, U16 = 3;
const dec = (s, ty) => { const b = Buffer.from(s, 'base64'), C = TY[ty]; return new C(new Uint8Array(b).buffer, 0, Math.floor(b.length / C.BYTES_PER_ELEMENT)); };
if (FINE) for (const k in D) { const d = D[k]; if (!d || typeof d !== 'object') continue; const f = (s) => Buffer.from(dec(s, 1).map((v) => Math.min(255, (v + 2) >> 2 << 2))).toString('base64'); for (const q of ['ao', 'ao1', 'c', 'k']) if (typeof d[q] === 'string') d[q] = f(d[q]); if (d.m1) d.m1.ao = f(d.m1.ao); }
if (ATLAS) { for (const k of ['pw_fp', 'pw_fr']) delete D[k]; for (const k in D.pel) if (/^(x_fp|x_fr|tube_fp|tube_fr|ov_\w+)$/.test(k)) delete D.pel[k]; const n = D.sit.keys.length, b = Buffer.from(D.sit.p, 'base64'); D.sit = { ...D.sit, keys: D.sit.keys.slice(0, 1), p: b.subarray(0, b.length / n).toString('base64') };
  D.pvF.m1 = { i: '', d: '', n: '', ao: '' }; D.liver.pi = D.liver.pw = ''; }
const SAME = {};                                          // atlas：外した欄の代わりに、もとの位置・陰影を指す（変形の量が 0 になるので、組み立ての処理はそのまま使える）
if (ATLAS) for (const k in D) { const d = D[k]; if (!d || typeof d !== 'object' || typeof d.p !== 'string') continue; for (const [q, r] of [['q', 'p'], ['ao1', 'ao']]) if (typeof d[q] === 'string') { delete d[q]; (SAME[k] = SAME[k] || []).push([q, r]); } }
const S = { op: [], ex: [], p0: [], p1: [], q0: [], q1: [], ao: [], c: [], n: [], k: [], l: [], a0: [], a1: [] }, M = [], A = [], stat = {};      // 流れごとにまとめる（同じ性質の値が隣り合うほうが縮む）
const varint = (o, v) => { do { const b = v % 128; v = Math.floor(v / 128); o.push(v ? b | 128 : b); } while (v); };
const zz = (d, bits) => { const h = 1 << (bits - 1); d = ((d + h) & ((1 << bits) - 1)) - h; return ((d << 1) ^ (d >> 31)) & ((1 << bits) - 1); };      // 桁あふれは回り込ませる（復号でも同じ型に入れるので元に戻る）
function connect(I, nV) {      // 展開側（unpack.js の conn）と同じ手順をたどって、操作の列と並べ替えを作る
  const nT = I.length / 3, H = new Map(), used = new Uint8Array(nT), vm = new Int32Array(nV).fill(-1), order = [], tri = [], op = [], ex = [], cap = 3 * nT + 8, ea = new Int32Array(cap), eb = new Int32Array(cap), ec = new Int32Array(cap), ep = new Int32Array(cap), en = new Int32Array(cap), al = new Uint8Array(cap), vs = new Int32Array(nV).fill(-1), st = [];
  for (let t = 0; t < nT; t++) for (let k = 0; k < 3; k++) { const q = I[3 * t + k] * 65536 + I[3 * t + (k + 1) % 3]; const l = H.get(q); if (l === undefined) H.set(q, [t]); else l.push(t); }
  const find = (a, b) => { const l = H.get(a * 65536 + b); if (l) for (const t of l) if (!used[t]) return t; return -1; };
  let n = 0, ne = 0, g = -1, scan = 0; const nw = (v) => { vm[v] = order.length; order.push(v); return vm[v]; };
  const add = (a, b, c, p, q) => { const e = ne++; ea[e] = a; eb[e] = b; ec[e] = c; ep[e] = p; en[e] = q; al[e] = 1; if (p >= 0) en[p] = e; if (q >= 0) ep[q] = e; vs[a] = e; st.push(e); return e; };
  const zip = (e) => { let p = ep[e]; if (p >= 0 && al[p] && ea[p] === eb[e] && eb[p] === ea[e]) { const q = en[e], w = ep[p]; al[e] = al[p] = 0; if (w >= 0) en[w] = q; if (q >= 0) ep[q] = w; return q; }
    p = en[e]; if (p >= 0 && al[p] && ea[p] === eb[e] && eb[p] === ea[e]) { const q = en[p], w = ep[e]; al[e] = al[p] = 0; if (w >= 0) en[w] = q; if (q >= 0) ep[q] = w; return q; } return e; };
  while (n < nT) {
    if (g < 0 || !al[g]) { while (st.length && !al[st[st.length - 1]]) st.pop(); g = st.length ? st[st.length - 1] : -1; }
    if (g < 0) { while (used[scan]) scan++; const t = scan; used[t] = 1; let o = 5; const v = [0, 0, 0], e2 = []; for (let k = 0; k < 3; k++) { const x = I[3 * t + k]; if (vm[x] >= 0) { o |= 0; e2.push([k, order.length - 1 - vm[x]]); v[k] = vm[x]; } else { v[k] = nw(x); e2.push(null); } }
      let f = 0; e2.forEach((q, k) => { if (q) { f |= 1 << k; varint(ex, q[1]); } }); op.push(5 + f); tri.push(t); n++; const a = add(v[0], v[1], v[2], -1, -1), b = add(v[1], v[2], v[0], a, -1); g = add(v[2], v[0], v[1], b, a); continue; }
    const a = ea[g], b = eb[g], t = find(order[b], order[a]); if (t < 0) { op.push(3); al[g] = 0; g = en[g]; continue; }
    used[t] = 1; tri.push(t); n++; const k0 = [0, 1, 2].find((k) => I[3 * t + k] === order[b] && I[3 * t + (k + 1) % 3] === order[a]), X = I[3 * t + (k0 + 2) % 3], p = ep[g], q = en[g]; al[g] = 0; let x = vm[X];
    if (x < 0) { x = nw(X); op.push(0); const e = add(a, x, b, p, -1); g = add(x, b, a, e, q); }
    else if (q >= 0 && al[q] && ea[q] === b && eb[q] === x) { op.push(1); al[q] = 0; g = zip(add(a, x, b, p, en[q])); }
    else if (p >= 0 && al[p] && eb[p] === a && ea[p] === x) { op.push(2); al[p] = 0; g = zip(add(x, b, a, ep[p], q)); }
    else { op.push(4); varint(ex, order.length - 1 - x); let E = vs[x], F = -1; if (E < 0 || !al[E]) E = -1; else F = ep[E]; add(a, x, b, p, E); g = add(x, b, a, F, q); }
  }
  for (let v = 0; v < nV; v++) if (vm[v] < 0) nw(v);      // どの面にも使われない頂点（番号で参照される可能性があるので残す）
  return { op, ex, order, vm, tri };
}
const push = (k, a) => { const o = S[k].length; for (let i = 0; i < a.length; i++) S[k].push(a[i]); return [k, o]; };
function mesh(name, I, nV, att) {      // att: [欄, 型, 成分, 流れ, 基準の欄]。返り値は並べ替えと、欄ごとの参照
  const C = connect(I, nV), id = M.length, rec = { t: I.length / 3, v: nV, o: [push('op', C.op), push('ex', C.ex)], f: [] }, ref = { i: { m: id, f: 0 } };
  // 予測の元は、展開側の関数で求める
  const { PR, I: I2 } = predOf(rec, C); const cost = (z) => { const h = new Map(); for (const v of z) h.set(v, (h.get(v) || 0) + 1); let s = 0; for (const c of h.values()) s -= c * Math.log2(c / z.length); return s; };
  const news = {}; att.forEach(([k, ty, kc, sk, bk], q) => { const X = att[q][5], nw = new TY[ty](X.length); for (let v = 0; v < nV; v++) for (let j = 0; j < kc; j++) nw[v * kc + j] = X[C.order[v] * kc + j]; news[k] = nw; const bits = ty > 1 ? 16 : 8, base = bk ? news[bk] : null; let best = null;
    if (FINE && k === 'n' && ty === I8) { const G = faceN(news[att[0][0]], I2, nV), z = new Array(nw.length); for (let v = 0; v < nV; v++) for (let j = 0; j < 3; j++) z[j * nV + v] = zz(Math.round((nw[3 * v + j] - G[3 * v + j]) / 8), 8); rec.f.push([ty, kc, 4, push(sk, z), ['a1', 0], 1]); ref[k] = { m: id, f: q + 1 }; stat[k] = (stat[k] || 0) + cost(z) / 8; return; }
    for (const md of [0, 1, 2, 3]) { const z = new Array(nw.length); for (let v = 0, w = 0; v < nV; v++) { const a = PR[3 * v], b = PR[3 * v + 1], c = PR[3 * v + 2]; for (let j = 0; j < kc; j++, w++) { let p = 0; const P3 = (A) => (md === 0 ? A[a * kc + j] + A[b * kc + j] - A[c * kc + j] : md === 1 ? (A[a * kc + j] + A[b * kc + j]) >> 1 : md === 2 ? A[a * kc + j] : A[w - kc]); if (a >= 0) { p = P3(nw); if (base) p += base[w] - P3(base); } else if (base) p = base[w]; if (bits === 8) p = ty ? Math.max(0, Math.min(255, p)) : Math.max(-128, Math.min(127, p)); z[w] = zz(nw[w] - p, bits); } } const s = cost(z); if (!best || s < best.s) best = { s, z, md }; }
    const lo = push(sk + (bits > 8 ? '0' : ''), best.z.map((v) => v & 255)), hi = bits > 8 ? push(sk + '1', best.z.map((v) => v >> 8)) : ['a1', 0]; rec.f.push([ty, kc, best.md, lo, hi, bk ? 1 + att.findIndex((q) => q[0] === bk) : 0]); ref[k] = { m: id, f: q + 1 }; stat[k] = (stat[k] || 0) + best.s / 8; });
  M.push(rec); return { C, ref, id };
}
function predOf(rec, C) { // unpack.js の conn をそのまま動かして、予測の元を得る
  const ops = Uint8Array.from(C.op), exs = Uint8Array.from(C.ex), J = JSON.stringify({ D: 0, T: 0, M: [{ t: rec.t, v: rec.v, o: [0, ops.length], f: [[1, 3, 3, ops.length + exs.length, 0, 0]] }], A: [] }), j = Buffer.from(J), nz = rec.v * 3, U = new Uint8Array(4 + j.length + ops.length + exs.length + nz); new DataView(U.buffer).setUint32(0, j.length, true); U.set(j, 4); U.set(ops, 4 + j.length); U.set(exs, 4 + j.length + ops.length);
  return new Function(src.replace('return { D: J.D', 'return { conn, J, D: J.D') + '; return openPack;')()(U).conn({ t: rec.t, v: rec.v, o: [0, ops.length], f: [] }); }
const arr = (X, ty, s = 1, d = 0) => { const wide = ty > 1, bits = wide ? 16 : 8, z = new Array(X.length); for (let i = 0; i < X.length; i++) z[i] = d ? zz(i >= s ? X[i] - X[i - s] : X[i], bits) : X[i] & (wide ? 65535 : 255); const lo = push('a0', z.map((v) => v & 255)), hi = wide ? push('a1', z.map((v) => v >> 8)) : ['a1', 0]; A.push([ty, X.length, s, d, lo, hi]); return { a: A.length - 1 }; };
const barr = (s, ty, st = 1, d = 0) => arr(dec(s, ty), ty, st, d);
const bitsOf = (s, n, map) => { const b = dec(s, U8_), o = new Uint8Array(b.length); for (let i = 0; i < n; i++) { const q = map[i]; if ((b[q >> 3] >> (q & 7)) & 1) o[i >> 3] |= 1 << (i & 7); } return o; };
const KEEP = new Set(['app', 'mapp', 'appA']);      // 虫垂は 14 点ずつの輪、虫垂間膜は 20×34 の格子として番号で扱うので、並びを変えない
const out = {}, maps = {};
// --- 面をもつ臓器 ---
for (const k in D) { const d = D[k]; if (!d || typeof d !== 'object' || typeof d.i !== 'string' || typeof d.p !== 'string') { out[k] = d; continue; }
  if (KEEP.has(k)) { const o = out[k] = {}, F = { p: [I16, 3, 1], q: [I16, 3, 1], i: [U16, 3, 1], ao: [U8_, 1, 1], ao1: [U8_, 1, 1], c: [U8_, 3, 1] }; for (const q in d) o[q] = typeof d[q] === 'string' ? barr(d[q], ...F[q]) : d[q]; for (const [a, b] of SAME[k] || []) o[a] = o[b]; continue; }
  const p = dec(d.p, I16), nV = p.length / 3, at = [['p', I16, 3, 'p', 0, p]]; if (d.q) at.push(['q', I16, 3, 'q', 'p', dec(d.q, I16)]); if (k === 'omen' && D.omf && !ATLAS) { at.push(['fq', I16, 3, 'q', 0, dec(D.omf.q, I16)]); at.push(['fao', U8_, 1, 'ao', 'ao', dec(D.omf.ao, U8_)]); }
  if (d.ao) at.push(['ao', U8_, 1, 'ao', 0, dec(d.ao, U8_)]); if (d.ao1) at.push(['ao1', U8_, 1, 'ao', 'ao', dec(d.ao1, U8_)]); if (d.c) at.push(['c', U8_, 3, 'c', 0, dec(d.c, U8_)]); if (d.n && typeof d.n === 'string') at.push(['n', I8, 3, 'n', 0, dec(d.n, I8)]); if (d.k) at.push(['k', U8_, 3, 'k', 0, dec(d.k, U8_)]); if (d.l) at.push(['l', U8_, 1, 'l', 0, dec(d.l, U8_)]);
  at.sort((a, b) => (a[4] ? 1 : 0) - (b[4] ? 1 : 0)); const m = mesh(k, dec(d.i, U16), nV, at); maps[k] = m.C; const o = out[k] = {}; for (const q in d) if (m.ref[q]) o[q] = m.ref[q]; else if (typeof d[q] !== 'string') o[q] = d[q]; else if (q === 'line') o[q] = barr(d[q], I16, 3, 1); else if (!'pi pw'.includes(q)) throw new Error('未対応の欄 ' + k + '.' + q);
  if (typeof d.pi === 'string') { const i = dec(d.pi, U16), w = dec(d.pw, U8_), s = [...i.keys()].sort((a, b) => m.C.vm[i[a]] - m.C.vm[i[b]]); o.pi = arr(Uint16Array.from(s, (q) => m.C.vm[i[q]]), U16, 1, 1); o.pw = arr(Uint8Array.from(s, (q) => w[q]), U8_, 1, 1); }
  if (k === 'omen' && D.omf) maps.__omf = ATLAS ? { q: m.ref.p, ao: m.ref.ao } : { q: m.ref.fq, ao: m.ref.fao }; for (const [a, b] of SAME[k] || []) o[a] = m.ref[b];
  for (const q in d) if (/^m\d$/.test(q)) { const e = d[q], i = dec(e.i, U16), s = [...i.keys()].sort((a, b) => m.C.vm[i[a]] - m.C.vm[i[b]]), pk = (X, n, ty) => { const z = new TY[ty](X.length); s.forEach((a, b) => { for (let j = 0; j < n; j++) z[b * n + j] = X[a * n + j]; }); return arr(z, ty, n, 1); }; o[q] = { i: arr(Uint16Array.from(s, (a) => m.C.vm[i[a]]), U16, 1, 1), d: pk(dec(e.d, I16), 3, I16), n: pk(dec(e.n, I8), 3, I8), ao: pk(dec(e.ao, U8_), 1, U8_) }; } }
if (D.omf) out.omf = maps.__omf;
// --- 腹膜垂（番号の欄が j、座標の欄が e） ---
for (let e = 0; D['epi' + e]; e++) { const d = D['epi' + e], p = dec(d.e, I16), m = mesh('epi' + e, dec(d.j, U16), p.length / 3, [['e', I16, 3, 'p', 0, p], ['n', I8, 3, 'n', 0, dec(d.n, I8)], ['c', U8_, 3, 'c', 0, dec(d.c, U8_)], ['ao', U8_, 1, 'ao', 0, dec(d.ao, U8_)]]); out['epi' + e] = { e: m.ref.e, j: m.ref.i, n: m.ref.n, c: m.ref.c, ao: m.ref.ao }; }
// --- 血管の帯 ---
for (const k of ['veM', 'veF']) if (D[k]) { const d = D[k]; out[k] = { vp: barr(d.vp, I16, 3, 1), vn: barr(d.vn, I8, 3, 1), vr: barr(d.vr, U8_, 1, 1), vs: barr(d.vs, U16, 1, 1), vk: barr(d.vk, U8_) }; }
// --- 骨盤の展開（どの骨盤の面を抜くか・縁のなじませ） ---
const win = (x, base) => { const C = maps[base], I = dec(D[base].i, U16), ji = dec(x.ji, U16), ja = dec(x.ja, U8_), s = [...ji.keys()].sort((a, b) => C.vm[ji[a]] - C.vm[ji[b]]); return { ...x, rm: arr(bitsOf(x.rm, I.length / 3, C.tri), U8_), vk: barr(x.vk, U8_), ji: arr(Uint16Array.from(s, (a) => C.vm[ji[a]]), U16, 1, 1), ja: arr(Uint8Array.from(s, (a) => ja[a]), U8_, 1, 1) }; };
const tube = (L) => L.map((r) => r.map((v) => (typeof v === 'string' && v.length > 40 ? barr(v, I16, 3, 1) : v)));
if (D.pel) { const P = out.pel = { ...D.pel }; for (const k in P) { if (k.startsWith('x_')) P[k] = win(P[k], k[2] === 'f' ? 'pvF' : 'pvM'); else if (k.startsWith('tube_')) P[k] = tube(P[k]); else if (k.startsWith('ov_')) { const o = {}; for (const a in P[k]) { const [q, i, sd] = P[k][a], p = dec(q, I16), m = mesh('ov', dec(i, U16), p.length / 3, [['p', I16, 3, 'p', 0, p], ['s', I8, 1, 'n', 0, dec(sd, I8)]]); o[a] = [m.ref.p, m.ref.i, m.ref.s]; } P[k] = o; } } }
if (D.med) { const m = out.med = { ...D.med }; m.x = win(m.x, 'pvM'); m.tube = tube(m.tube); m.rr = barr(D.med.rr, U8_); /* 後腹膜の格子（アプリの中で作る面）の頂点番号なので、並べ替えない */ delete m.si; }
if (D.sit) out.sit = { keys: D.sit.keys, p: barr(D.sit.p, I16, 3, 0) };
if (D.hf) delete out.hf;
// --- 胸郭 ---
const TO = { ...T, meshes: {} }; for (const k in T.meshes) { const d = T.meshes[k], p = dec(d.p, I16), m = mesh('t_' + k, dec(d.i, U16), p.length / 3, [['p', I16, 3, 'p', 0, p]]); TO.meshes[k] = { p: m.ref.p, i: m.ref.i, n: d.n }; }
const left = []; (function chk(o, p) { if (typeof o === 'string') { if (o.length > 60 && /^[A-Za-z0-9+/]+=*$/.test(o)) left.push(p + ':' + o.length); } else if (o && typeof o === 'object') for (const k in o) chk(o[k], p + '.' + k); })({ out, TO }, ''); if (left.length) console.log('まだ文字列のままの欄', left.slice(0, 20));
// --- 並べて縮める ---
const keys = Object.keys(S), off = {}; let tot = 0; for (const k of keys) { off[k] = tot; tot += S[k].length; } const at = ([k, o]) => off[k] + o;
for (const r of M) { r.o = r.o.map(at); r.f = r.f.map((f) => [f[0], f[1], f[2], at(f[3]), at(f[4]), f[5]]); } const AA = A.map((a) => [a[0], a[1], a[2], a[3], at(a[4]), at(a[5])]);
const J = Buffer.from(JSON.stringify({ D: out, T: TO, M, A: AA })), U = new Uint8Array(4 + J.length + tot); new DataView(U.buffer).setUint32(0, J.length, true); U.set(J, 4); for (const k of keys) U.set(Uint8Array.from(S[k]), 4 + J.length + off[k]);
let z = zlib.deflateRawSync(U, { level: 9, memLevel: 9 }); if (ZOP) { const { default: zf } = await import('node-zopfli-es').catch(() => ({ default: null })); if (zf) z = zf.deflateSync(Buffer.from(U), { numiterations: 15 }); }
const H = Buffer.alloc(4); H.writeUInt32LE(U.length); const Z = Buffer.concat([H, z]); fs.writeFileSync(fO, /\.t7$/.test(fO) ? enc7(Z) : Z.toString('base64'));
const each = keys.map((k) => k + ' ' + S[k].length + '→' + zlib.deflateRawSync(Uint8Array.from(S[k]), { level: 9, memLevel: 9 }).length).join('  '); console.log('面', M.reduce((s, r) => s + r.t, 0), '点', M.reduce((s, r) => s + r.v, 0), 'メッシュ', M.length, ' 目次', J.length, '→', zlib.deflateRawSync(J, { level: 9 }).length); console.log(each); console.log('全体', U.length, '→', z.length, ' base64', Math.ceil((z.length + 4) / 3) * 4);
if (fL !== '-' && !FINE) fs.writeFileSync(path.join(HERE, 'maps.json'), JSON.stringify(Object.fromEntries(Object.entries(maps).filter(([k]) => k !== '__omf').map(([k, c]) => [k, c.order]))));
