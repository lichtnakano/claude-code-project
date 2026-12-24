/* ---- 名前の表示（V17 で作り直し） ----
   名前は構造に重ねず、指す点（白い点）と引出線で結ぶ。指す点は決めた点を使い、隠れているときや名前を置く所がないときは、
   同じ構造の見えている別の点へ移す。名前どうし・引出線・画面の表示（中央の構造名、向き、外から見た図など）とは重ねない。
   見えるかどうか（レイ）は 0.2 秒ごとに、位置は毎フレーム合わせる。 */
let labR = 0, labPut = [], labLn = [], labAnc = [], labCam = null;
const labW = (t) => { let w = 18; for (const c of t) w += c.charCodeAt(0) < 0x250 ? 7.2 : 12.2; return w; };
const labOn = (s, mg) => s.z < 1 && s.x > mg && s.x < innerWidth - mg && s.y > mg && s.y < innerHeight - mg;
/* 名札の点の真下に見えているのが、その構造か。前を横切る血管や神経、隣の領域、裏側にある部分の上には点を置かない（ほかの候補点がないときと、L.fx の点は調べない）。
   L.pt：臓器の一部を指す名札（Rouvière溝・虫垂根部など）。臓器の別の所が手前に見えているときは出さない　L.nm：真下の名前に含まれるはずの語 */
const LABA = { uter: /^(fund|cerv)$/, blad: /^(blad2|tvf)$/, tubeL: /^ampuL$/, tubeR: /^ampuR$/, colA: /^t(Free|Meso|Om)$/, colT: /^t(Free|Meso|Om)$/, colD: /^t(Free|Meso|Om)$/ };      // その構造の一部（子宮底・卵管膨大部・結腸ひもなど）
const labIs = (L, h) => { const o = h.object, u = o.userData; if (L.m && o === L.m && !L.nm) return !(u.labIn && !u.labIn(h.face.a)); const w = whatIs(h); if (L.nm) return w.ja.includes(L.nm);
  const k = L.k.replace(/^pv_/, ''); return w.k.includes(k) || (LABA[k] && w.k.some((q) => LABA[k].test(q))) || (/動脈|静脈|神経|尿管|精管/.test(L.ja) && w.ja.includes(L.ja.replace(/^[左右]/, '').replace(/動静脈.*|（.*/, ''))); };
/* 胸腔では、肺や横隔膜の陰にある構造の名前を出さない。候補の点は面の頂点なので、頂点をちょうど通る光線が三角形の境目をすり抜けないように、狙いを 0.02cm ずらす */
const LEPS = V3(0.011, 0.007, 0.013);
const labSee = (L, p, mg = 6) => { const s = toScreen(p), d = camera.position.distanceTo(p); if (!labOn(s, mg) || d > 30 || labPut.some((q) => q.ui && Math.abs(q.x - s.x) < q.w / 2 && Math.abs(q.y - s.y) < q.h / 2)) return null;
  ray.set(camera.position, p.clone().add(LEPS).sub(camera.position).normalize()); ray.far = d + 0.5; const h = ray.intersectObjects(live(W.pickables), false)[0]; if (!h) return L.alt && p !== L.fx ? null : s; if (!(L.m && h.object === L.m && !L.pt) && h.distance <= d - (W.labels && /^(lung|dia)/.test(h.object.userData.key || '') ? 0.05 : L.t ?? (L.m && !W.labels ? 0.15 : 1.2))) return null; if (!L.alt || p === L.fx) return s; if (Math.abs(h.face.normal.dot(ray.ray.direction)) < 0.1 || !labIs(L, h)) return null;
  ray.set(camera.position, p.clone().addScaledVector(LEPS, -3).sub(camera.position).normalize()); const g = ray.intersectObjects(live(W.pickables), false)[0]; return g && Math.abs(g.distance - h.distance) < 0.6 ? s : null; };      // 輪郭線の上（面が視線とほぼ平行な所、反対側へ 0.06cm ずらすと奥の面に抜ける所）は避ける
/* 指す点の候補：面の上の、互いに離れた 24 点（頂点番号で覚え、変形したあとの位置を使う） */
const altOf = (m, n = 24) => { const g = m.geometry, A = g.attributes.position, u = m.userData; if (!u.alt || u.altN !== A.count) { u.altN = A.count; const I = g.index && g.index.array, M = I ? I.length : A.count, K = Math.min(240, M), S = [], P = [];
    for (let q = 0; q < K; q++) { const i = Math.floor((q + 0.5) / K * M), v = I ? I[i] : i; if (u.labIn && !u.labIn(v)) continue; S.push(v); P.push(V3().fromBufferAttribute(A, v)); } const D = P.map(() => 1e9), R = []; let b = 0;
    for (let k = 0; k < Math.min(n, S.length); k++) { R.push(S[b]); let c = 0; for (let i = 0; i < S.length; i++) { D[i] = Math.min(D[i], P[i].distanceToSquared(P[b])); if (D[i] > D[c]) c = i; } b = c; } u.alt = R; }
  return u.alt.map((i) => V3().fromBufferAttribute(A, i).applyMatrix4(m.matrixWorld)); };
const LABO = [[0, -17], [0, 18], [1, -17], [-1, -17], [1, 18], [-1, 18], [1, 0], [-1, 0], [0, -39], [0, 40], [1, -39], [-1, -39], [1, 40], [-1, 40], [0, -61], [0, 62], [1, -61], [-1, -61], [1, 62], [-1, 62]];   // 指す点から見た名前の向き（近い順）
const labAt = (i, s, w) => [s.x + LABO[i][0] * (w / 2 + (LABO[i][1] ? 5 : 13)), s.y + LABO[i][1]];
const segBox = (x0, y0, x1, y1, q) => { let a = 0, b = 1; for (const [p, d, c, h] of [[x0, x1 - x0, q.x, q.w / 2], [y0, y1 - y0, q.y, q.h / 2]]) { if (Math.abs(d) < 1e-6) { if (Math.abs(p - c) > h) return false; continue; } let u = (c - h - p) / d, v = (c + h - p) / d; if (u > v) [u, v] = [v, u]; a = Math.max(a, u); b = Math.min(b, v); if (a > b) return false; } return true; };
const segSeg = (a, b, c, d, l) => { const f = (px, py, qx, qy, rx, ry) => (qx - px) * (ry - py) - (qy - py) * (rx - px); return f(a, b, c, d, l[0], l[1]) * f(a, b, c, d, l[2], l[3]) < 0 && f(l[0], l[1], l[2], l[3], a, b) * f(l[0], l[1], l[2], l[3], c, d) < 0; };
const labFree = (x, y, w, s) => { if (x - w / 2 < 4 || x + w / 2 > innerWidth - 4 || y < 13 || y > innerHeight - 13) return false;
  for (const q of labPut) if ((Math.abs(q.x - x) < (q.w + w) / 2 + 2 && Math.abs(q.y - y) < q.h / 2 + 11) || (!q.dot && !(q.hud && Math.abs(q.x - s.x) < q.w / 2 && Math.abs(q.y - s.y) < q.h / 2) && segBox(s.x, s.y, x, y, q))) return false;
  const B = { x, y, w, h: 20 }; for (const l of labLn) if (segSeg(s.x, s.y, x, y, l) || segBox(...l, B)) return false; return true; };
/* 置き方を選ぶ：重ならない置き方のうち、ほかの名前の指す点をなるべく隠さないもの。いまの置き方で足りていれば動かさない */
const labPlace = (e, s, big) => { if (big && labPut.some((q) => q.dot && Math.hypot(q.x - s.x, q.y - s.y) < 46)) return -1; let b = -1, c = 1e9;
  const cost = (i) => { const [x, y] = labAt(i, s, e._W); if (!labFree(x, y, e._W, s)) return 1e9; let n = i > 7 ? 1.5 : 0; for (const a of labAnc) if (a.e !== e && Math.abs(a.x - x) < e._W / 2 + 3 && Math.abs(a.y - y) < 13) n++; return n; };
  if (e._o >= 0) { c = cost(e._o); if (c < 1e9) b = e._o; if (c === 0) return b; } for (let i = 0; i < LABO.length && c > 0; i++) { const n = cost(i); if (n < c) { b = i; c = n; } } return b; };
const labSet = (e) => { const s = toScreen(e._p), [x, y] = labAt(e._o, s, e._W); e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-50%)`; };
function labMove() { const m = camera.matrixWorld.elements; if (labCam && labCam.every((v, i) => v === m[i])) return; labCam = m.slice(); for (const k in labelEls) if (labelEls[k]._p) labSet(labelEls[k]); }
function drawLabels() {
  const box = $('labels');
  if (!showLabels) { box.innerHTML = ''; for (const k in labelEls) delete labelEls[k]; return; }
  labR = 60; labLn = []; labPut = []; for (const e of [...document.querySelectorAll('.hud,#inset,#center,#tbar,#plist'), ...dirEls]) { if (+(e.style.opacity || 1) < 0.25) continue; const b = e.getBoundingClientRect(); if (b.width && b.width * b.height < 0.5 * innerWidth * innerHeight) labPut.push({ x: (b.left + b.right) / 2, y: (b.top + b.bottom) / 2, w: b.width + 6, h: b.height + 4, hud: 1, ui: /^(inset|tbar|plist)$/.test(e.id) }); }
  let list; if (W.labels) { list = W.labels(); for (const L of list) if (L.m && !L.alt && !/^rib/.test(L.k)) { L.alt = () => altOf(L.m); L.r = 9; L.p = null; } }   // 胸腔：肺葉と横隔膜は、面の上の見えている点を指す
  else {
    const R = (m) => { const g = m.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); return g.boundingSphere.radius; };   // 小さい構造から先に置く（大きい臓器は、ほかの場所を選びやすい）
    list = Object.entries(ORG).filter(([k, o]) => o.mesh && !o.deep && !o.mesh.userData.off && !o.mesh.userData.gone && !['tFree', 'tMeso', 'tOm'].includes(k)).map(([k, o]) => ({ k, ja: o.ja, p: o.anchor, m: o.mesh, alt: () => altOf(o.mesh), r: R(o.mesh) })).sort((a, b) => a.r - b.r);
    if (SIG.C && !SIG.mesh.userData.off) { const at = (u) => SIG.C[Math.round(u * (SIG.C.length - 1))]; list.push({ k: 'sig', ja: 'S状結腸', p: at(0.5), m: SIG.mesh, alt: () => [0.15, 0.28, 0.4, 0.6, 0.72, 0.84].map(at) }); }
    list.push({ k: 'si', ja: '小腸', p: SI.fc[SI.fc.length >> 1].clone().add(V3(0, SI.r, 0)), m: SI.mesh }, { k: 'siT', pt: 1, t: 0.9, ja: '回腸末端', p: SI.fc[14].clone().add(V3(0, SI.r, 0)), m: SI.mesh }, { k: 'teres', ja: '肝円索', p: teresPts[8], m: null }); list.unshift(...GB.labels(), ...PEL.labels()); }
  labAnc = []; for (const L of list) if (L.p) { const s = toScreen(L.p); if (labOn(s, 6)) labAnc.push({ x: s.x, y: s.y, e: labelEls[L.k] }); }
  for (const L of list) {
    let e = labelEls[L.k]; if (!e) { e = labelEls[L.k] = document.createElement('div'); e.className = 'lab p'; e.textContent = L.ja; e._W = labW(L.ja); e._i = document.createElement('i'); e._b = document.createElement('b'); e.append(e._i, e._b); box.appendChild(e); }
    const big = L.r > 3; let p = L.p, s = p && labSee(L, p), i = s ? labPlace(e, s, big) : -1;   // 大きい臓器の指す点は、ほかの指す点から離す
    if (i < 0 && L.alt) { const A = L.alt(), t = e._a >= 0 && A[e._a] ? labSee(L, A[e._a]) : null; if (t) i = labPlace(e, t, big);
      if (i >= 0) { s = t; p = A[e._a]; } else if (e._w > 0 || labR <= 0) e._w = (e._w || 0) - 1;
      else { e._a = -1; e._w = 4; const C = A.map((q, n) => [toScreen(q), n, q]).filter((q) => labOn(q[0], 24)), N = Math.min(2, A.length), c = s || { x: C.reduce((a, q) => a + q[0].x, 0) / C.length, y: C.reduce((a, q) => a + q[0].y, 0) / C.length }, G = []; for (const q of C) q[3] = Math.hypot(q[0].x - c.x, q[0].y - c.y); C.sort((a, b) => a[3] - b[3]);
        if (C.length >= N) for (const q of C.slice(0, 12)) { labR--; if (!labSee(L, q[2], 24)) continue; G.push(q); if (G.length < N) continue; const g = (G.length === N ? G : [q]).find((v) => (i = labPlace(e, v[0], big)) >= 0); if (g) { s = g[0]; e._a = g[1]; p = g[2]; break; } } } }
    if (i < 0) { e.style.display = 'none'; e._p = null; continue; }
    const [x, y] = labAt(i, s, e._W), dx = s.x - x, dy = s.y - y, l = Math.hypot(dx, dy), a = l * Math.min(1, 1 / Math.max(Math.abs(dx) / (e._W / 2), Math.abs(dy) / 10));
    if (e._o !== i || !e._p) { e._o = i; e._i.style.cssText = `width:${(l - a).toFixed(1)}px;transform:rotate(${Math.atan2(dy, dx).toFixed(4)}rad) translateX(${a.toFixed(1)}px)`; e._b.style.transform = `translate(${dx.toFixed(1)}px,${dy.toFixed(1)}px)`; }
    e._p = p.clone(); e.style.display = ''; labSet(e); labPut.push({ x, y, w: e._W, h: 20 }, { x: s.x, y: s.y, w: 5, h: 5, dot: 1 }); labLn.push([s.x, s.y, x, y]);
  }
  const on = new Set(list.map((L) => L.k)); for (const k in labelEls) if (!on.has(k)) { labelEls[k].style.display = 'none'; labelEls[k]._p = null; }
}
