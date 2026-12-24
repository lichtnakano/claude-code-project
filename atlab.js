/* ---- アトラスの名前（V18 で作り直し） ----
   構造の範囲の中心ではなく、見えている面の点を指して引出線で結ぶ（左右一対の構造や枝分かれする血管では、中心に何もないことが多い）。
   指す点と置き方は 0.25 秒ごとに確かめ、位置は毎フレーム合わせる。骨盤の面は 1 枚なので、標識で分けた部分（膀胱・直腸・内鼠径輪など）ごとに名前を出す。 */
const ATLB = new Map(), _ar = new THREE.Raycaster(); _ar.firstHitOnly = true; let atCam = null, atT = 0, atSig = '', atPend = false;
const atXY = (p) => { _tv.copy(p).project(tCam); return { x: (_tv.x + 1) / 2 * innerWidth, y: (1 - _tv.y) / 2 * innerHeight, z: _tv.z }; };
const atSet = (e) => { const s = atXY(e._p); if (e._f) { e.style.transform = `translate(${s.x.toFixed(1)}px,${s.y.toFixed(1)}px) translate(-50%,-100%)`; return; }
  const [x, y] = labAt(e._o, s, e._W); e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-50%)`; };
/* 骨盤の面の部分：[標識または管の名前, 短い名前] を、選んでいる面について組にする。候補の点は、その標識の頂点から互いに離して 12 点えらぶ */
function atPelvis(it) { const v = PEL.vs[it.vk]; if (v.nm) return v.nm; const N = it.vk.length > 1 ? PEL.NM[it.vk] : [...PEL.NM[it.vk], ...PEL.NM.all], R = [], q = V3();
  for (const [k, ja] of N) { const tk = { lat: 'iea', gon: 'tesV' }[k.slice(0, -1)], id = tk ? tk + k.slice(-1) : k, t = v.tube.find((m) => m.userData.id === id), o = { k: `${it.id}_${k}`, ja: ja === '外側臍ひだ' ? '下腹壁動静脈' : ja, it, r: 1 };
    if (t) { R.push({ ...o, pts: () => altOf(t), ok: (h) => h.object === t }); continue; }
    const n = PEL.lab.findIndex((x) => x[0] === k), C = []; if (n < 0) continue; for (const m of v.surf) { const L = m.userData.L; for (let i = 0; i < L.length; i++) if (L[i] === n) C.push([m, i]); } if (C.length < 3) continue;
    const S = []; for (let j = 0; j < Math.min(150, C.length); j++) S.push(C[Math.floor((j + 0.5) / Math.min(150, C.length) * C.length)]); const P = S.map(([m, i]) => V3().fromBufferAttribute(m.geometry.attributes.position, i)), D = P.map(() => 1e9), B = []; for (const p of P) q.addScaledVector(p, 1 / P.length); let b = P.reduce((a, p, i) => (p.distanceToSquared(q) < P[a].distanceToSquared(q) ? i : a), 0); q.set(0, 0, 0);
    for (let j = 0; j < Math.min(12, S.length); j++) { B.push(S[b]); let c = 0; for (let i = 0; i < S.length; i++) { D[i] = Math.min(D[i], P[i].distanceToSquared(P[b])); if (D[i] > D[c]) c = i; } b = c; }
    R.push({ ...o, pts: () => B.map(([m, i]) => V3().fromBufferAttribute(m.geometry.attributes.position, i).applyMatrix4(m.matrixWorld)).filter((p) => !k.startsWith('medial') || p.y > 2.5), ok: (h) => { const L = h.object.userData.L; return !!L && [h.face.a, h.face.b, h.face.c].filter((i) => L[i] === n).length > 1; } }); }
  return (v.nm = R); }
const atPts = (it) => { const L = it.meshes.map((m) => altOf(m)), n = Math.max(3, Math.ceil(36 / L.length)), R = []; for (let i = 0; i < n; i++) for (const a of L) if (a[i]) R.push(a[i]); return R; };      // 左右・枝のそれぞれから、順に 1 点ずつ
/* 不透明な構造は、透かした構造の奥にあっても見えているとみなす。透かした構造は、いちばん手前にある所だけを指す。
   1. いま指している点が見えているかを確かめる → 2. 点のない構造について、見えている点を探す（画面上で大きいものから、時間を区切って） → 3. 小さい構造から順に名前を置く。
   カメラ・表示・画面の大きさが変わらず、探し終えていれば何もしない */
function atLabels() {
  const box = $('tlabels'), m = tCam.matrixWorldInverse.elements; if (!box.firstChild && ATLB.size) { ATLB.clear(); atSig = ''; }
  if (ATLB.size && !(atCam && atCam.every((v, i) => v === m[i]))) { atCam = m.slice(); for (const e of ATLB.values()) if (e._p) atSet(e); }
  const now = performance.now(); if (now - atT < 250) return; atT = now;
  const ui = ['tbarT', 'tlist', 'tinfo', 'tfoot'].map((id) => [id, $(id).getBoundingClientRect()]).filter((q) => q[1].width), sig = `${REST.sig} ${A.kind} ${A.labels} ${innerWidth} ${innerHeight} ${ui.map(([, b]) => `${b.left | 0},${b.top | 0},${b.width | 0},${b.height | 0}`).join(' ')}`, ch = sig !== atSig; if (!ch && !atPend) return; atSig = sig;
  const list = []; for (const [n, p] of A.extraLabels()) list.push({ k: '+' + n, ja: n, p, r: 0 });
  if (A.labels) { const S = []; for (const it of A.items) { if (!it.on || !it.meshes.length) continue; if (it.rad && it.id !== 'a_utero') { S.push(...atPelvis(it)); continue; }
      let r = 0; for (const x of it.meshes) { if (!x.geometry.boundingSphere) x.geometry.computeBoundingSphere(); r = Math.max(r, x.geometry.boundingSphere.radius); } S.push({ k: it.id, ja: it.ja, it, r, pts: () => atPts(it), ok: (h) => h.object.userData.item === it }); }
    S.sort((a, b) => a.r - b.r); list.push(...S); }
  if (!list.length) { if (ATLB.size) { box.innerHTML = ''; ATLB.clear(); } atPend = false; return; }
  labLn = []; labPut = []; labAnc = []; for (const [id, b] of ui) labPut.push({ x: (b.left + b.right) / 2, y: (b.top + b.bottom) / 2, w: b.width + 6, h: b.height + 4, hud: 1, ui: id !== 'tfoot' });
  const cp = tCam.position, d = V3(), q = V3(), BS = A.items.flatMap((it) => (it.on && it.op > 0.12 ? it.meshes.map((x) => [x, it.op >= 0.6]) : [])).filter((x) => x[0].visible).map(([x, o]) => { if (!x.geometry.boundingSphere) x.geometry.computeBoundingSphere(); const b = x.geometry.boundingSphere; return [x, b.center.clone().applyMatrix4(x.matrixWorld).sub(cp), b.radius + 0.05, o]; });
  const OF = [LEPS, LEPS.clone().multiplyScalar(-3), V3(0.024, -0.03, -0.012), V3(-0.03, 0.01, 0.03)], cast = (L, p, o) => { d.copy(p).add(o).sub(cp); const l = d.length(); d.divideScalar(l); _ar.set(cp, d); _ar.far = l + 0.5; const M = []; for (const [x, c, r, o] of BS) { const t = c.dot(d); if ((o || L.it.op < 0.6) && t > -r && t < l + 0.5 + r && q.copy(c).addScaledVector(d, -t).lengthSq() < r * r) M.push(x); }
    const h = _ar.intersectObjects(M, false)[0]; return !!h && L.ok(h) && h.distance > l - 0.6 && Math.abs(h.face.normal.dot(d)) > 0.12; };
  const see = (L, p, mg) => { const s = atXY(p); return labOn(s, mg) && !labPut.some((u) => u.ui && Math.abs(u.x - s.x) < u.w / 2 && Math.abs(u.y - s.y) < u.h / 2) && OF.every((o) => cast(L, p, o)) ? s : null; };
  for (const L of list) { let e = ATLB.get(L.k); if (!e) { e = document.createElement('div'); e.className = 'lab p' + (L.p ? ' medl' : ''); e.textContent = L.ja; e._W = labW(L.ja); e._f = !!L.p; e._o = -1; e._v = []; e._t = 1; if (!L.p) { e._i = document.createElement('i'); e._b = document.createElement('b'); e.append(e._i, e._b); } e.style.display = 'none'; box.appendChild(e); ATLB.set(L.k, e); } L.e = e; if (ch) e._t = 1;
    if (L.p) { const s = atXY(L.p), v = s.z < 1; e._p = L.p; e.style.display = v ? '' : 'none'; if (v) { atSet(e); labPut.push({ x: s.x, y: s.y - 10, w: e._W, h: 20 }); } continue; }
    L.P = L.pts(); if (ch) e._v = e._v.filter((n) => L.P[n] && see(L, L.P[n], 6)); if (e._v.length) e._t = 0; }
  const end = now + (ch ? 9 : 22), W0 = list.filter((L) => L.e._t && !L.p); for (const L of W0) { const s = atXY(L.P[0]); L.z = L.r / Math.max(1, L.P[0] ? L.P[0].distanceTo(cp) : 1) * (s.z < 1 ? 1 : 0); } W0.sort((a, b) => b.z - a.z); atPend = false;
  for (const L of W0) { if (performance.now() > end) { atPend = true; break; } const e = L.e, C = L.P.map((p, n) => [atXY(p), n, p, 0]).filter((c) => labOn(c[0], 16)); e._t = 0; if (!C.length) continue; const cx = C.reduce((a, c) => a + c[0].x, 0) / C.length, cy = C.reduce((a, c) => a + c[0].y, 0) / C.length;
    for (const c of C) c[3] = Math.hypot(c[0].x - cx, c[0].y - cy); C.sort((a, b) => a[3] - b[3]); let n = 0; for (const c of C) { if (++n > 20) break; if (see(L, c[2], 16)) { e._v.push(c[1]); if (e._v.length > 3) break; } } }
  for (const L of list) if (!L.p && L.e._v.length) { const s = atXY(L.P[L.e._v[0]]); labAnc.push({ x: s.x, y: s.y, e: L.e }); }
  for (const L of list) { const e = L.e; if (L.p) continue; let s = null, i = -1, n = 0; for (; n < e._v.length; n++) { s = atXY(L.P[e._v[n]]); i = labPlace(e, s, L.r > 5); if (i >= 0) break; }
    if (i < 0) { e.style.display = 'none'; e._p = null; continue; } if (n) e._v.unshift(...e._v.splice(n, 1));
    const [x, y] = labAt(i, s, e._W), dx = s.x - x, dy = s.y - y, l = Math.hypot(dx, dy), a = l * Math.min(1, 1 / Math.max(Math.abs(dx) / (e._W / 2), Math.abs(dy) / 10));
    if (e._o !== i || !e._p) { e._o = i; e._i.style.cssText = `width:${(l - a).toFixed(1)}px;transform:rotate(${Math.atan2(dy, dx).toFixed(4)}rad) translateX(${a.toFixed(1)}px)`; e._b.style.transform = `translate(${dx.toFixed(1)}px,${dy.toFixed(1)}px)`; }
    e._p = L.P[e._v[0]].clone(); e.style.display = ''; atSet(e); labPut.push({ x, y, w: e._W, h: 20 }, { x: s.x, y: s.y, w: 5, h: 5, dot: 1 }); labLn.push([s.x, s.y, x, y]); }
  const on = new Set(list.map((L) => L.k)); for (const [k, e] of ATLB) if (!on.has(k)) { e.remove(); ATLB.delete(k); }
  PROF.atl = Math.max(PROF.atl || 0, performance.now() - now);
}
