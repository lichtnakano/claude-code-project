/* ================= スコープの動きの見方を助ける表示（V18） =================
   硬性鏡は腹壁の孔を支点にするので、体の外の手元と、体の中の先端は逆に動く。30° 斜視鏡の視線は軸から傾き、ライトガイドの付け根は視線の反対側にある。
   ・ダイヤル（画面右）：手元側から見たスコープ。視線の向きとライトガイドの位置を出し、つまんで回せる
   ・小窓：カメラヘッド・ライトガイド・光ケーブルと、手元・先端が動いている向きの矢印
   ・軸の先の印：押し進めたときに先端が向かう点（斜視鏡では画面の中央ではない） */
const SCOPE_L = 31, AID = { a: 0, dir: V3(0, 0, -1), prev: V3(), v: V3(), ph: 9, ob: 9, md: 9 };      // SCOPE_L：スコープの作動長（cm）
const KIT = (grp, set = {}) => {
  const M = (c, e = 0) => new THREE.MeshStandardMaterial({ color: c, metalness: 0.25, roughness: 0.5, emissive: e }), F = (c) => new THREE.MeshBasicMaterial({ color: c, transparent: true, depthTest: false }), cyl = (r, m, r2 = r) => new THREE.Mesh(new THREE.CylinderGeometry(r2, r, 1, 14), m);
  const k = { head: new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.6, 5.2), M(0x46507a, 0x141a30)), top: new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.7, 2.6), M(0xdfe4f2, 0x30364a)), post: cyl(0.5, M(0x7cc4ff, 0x1d4e86)), cable: cyl(0.32, M(0x7cc4ff, 0x16365c)), ...set };
  const arrow = (c) => { const g = new THREE.Group(), s = cyl(0.42, F(c)), h = cyl(1.25, s.material, 0.01); s.scale.y = 4.6; s.position.y = 2.3; h.scale.y = 2.6; h.position.y = 5.9; g.add(s, h); g.renderOrder = 9; s.renderOrder = h.renderOrder = 9; g.userData.m = s.material; return g; };
  k.aT = arrow(0xfbbf24); k.aH = arrow(0x38bdf8); grp.add(k.head, k.top, k.post, k.cable, k.aT, k.aH); return k;
};
const UPY = V3(0, 1, 0), _k0 = V3(), _k1 = V3(), _k2 = V3(), _kq = new THREE.Quaternion(), _km = new THREE.Matrix4();
function kitPut(k, port) {                                // 手元側：体外の長さは、入れた分だけ短くなる
  const Lo = Math.max(6, SCOPE_L - S.depth), h = _k0.copy(port).addScaledVector(_ax, -Lo); setCyl(k.rodOut, port, h);
  _km.makeBasis(_rt, _up, _k1.copy(_ax).negate()); _kq.setFromRotationMatrix(_km); k.head.quaternion.copy(_kq); k.top.quaternion.copy(_kq);
  k.head.position.copy(h).addScaledVector(_ax, -2.6); k.top.position.copy(k.head.position).addScaledVector(_up, 1.6);
  const o = _k1.copy(_up).multiplyScalar(Math.cos(S.phi)).addScaledVector(_rt, -Math.sin(S.phi)), a = _k2.copy(h).addScaledVector(_ax, 1.4).clone(), b = a.clone().addScaledVector(o, 2.8); setCyl(k.post, a, b); setCyl(k.cable, b, b.clone().addScaledVector(o, 3.2).addScaledVector(_ax, -3.4));
  AID.pts = [h.clone().addScaledVector(_ax, -5.2).addScaledVector(o, 2), k.cable.position.clone(), _tip.clone()];
  for (const [g, p, s] of [[k.aT, _tip, 1], [k.aH, h, -1]]) { g.visible = AID.a > 0.02; if (!g.visible) continue; g.position.copy(p); g.quaternion.setFromUnitVectors(UPY, _k1.copy(AID.dir).multiplyScalar(s)); g.userData.m.opacity = AID.a; }
}
/* 小窓の画角：見る向きは変えずに、体・先端・カメラヘッドがすべて入る位置へゆっくり動く */
const XF = { id: '', x: 0, y: 0, d: 0 }, _fx = V3(), _fy = V3(), _fz = V3(), corners = (a, b) => [0, 1, 2, 3, 4, 5, 6, 7].map((i) => V3(i & 1 ? a[0] : b[0], i & 2 ? a[1] : b[1], i & 4 ? a[2] : b[2])), BOXA = corners([-13, -4, -17], [13, 11, 16]);
function extFrame(id, pos, look, up, box) {
  extCam.up.copy(up); extCam.position.copy(pos); extCam.lookAt(look); extCam.updateMatrixWorld(); _fx.setFromMatrixColumn(extCam.matrixWorld, 0); _fy.setFromMatrixColumn(extCam.matrixWorld, 1); _fz.setFromMatrixColumn(extCam.matrixWorld, 2);
  const tv = Math.tan(extCam.fov * Math.PI / 360), th = tv * extCam.aspect * 0.94, tT = tv * 0.78, tB = tv * 0.9; let R = -1e9, L = -1e9, T = -1e9, B = -1e9;
  for (const p of [...box, ...(AID.pts || [])]) { _k1.subVectors(p, look); const x = _k1.dot(_fx), y = _k1.dot(_fy), z = _k1.dot(_fz); R = Math.max(R, x / th + z); L = Math.max(L, -x / th + z); T = Math.max(T, y / tT + z); B = Math.max(B, -y / tB + z); }
  const cx = th * (R - L) / 2, cy = (T - B) / (1 / tT + 1 / tB), D = Math.max((R + L) / 2, T - cy / tT), k = XF.id === id ? 1 - Math.exp(-5 * (AID.dt || 0)) : 1; XF.id = id; XF.x += (cx - XF.x) * k; XF.y += (cy - XF.y) * k; XF.d += (D - XF.d) * k;
  extCam.position.copy(look).addScaledVector(_fx, XF.x).addScaledVector(_fy, XF.y).addScaledVector(_fz, XF.d);
}
/* 矢印：先端の動く向き。動きが止まると消えていく */
function aidStep(dt) {
  AID.dt = dt;
  if (dt > 0) { AID.v.lerp(_k1.copy(_ax).sub(AID.prev).multiplyScalar(1 / dt), 1 - Math.exp(-9 * dt)); const v = AID.v.length(); if (v > 0.06) { AID.dir.copy(AID.v).multiplyScalar(1 / v); AID.a = Math.min(1, AID.a + dt * 6); } else AID.a = Math.max(0, AID.a - dt * 0.9); } AID.prev.copy(_ax);
  const E = $('dial'); if (AID.ph !== S.phi || AID.ob !== S.ob) { AID.ph = S.phi; const on = S.ob > 0.1; if (AID.ob !== S.ob) { E.classList.toggle('zero', !on); $('dialT').textContent = on ? '30° 斜視鏡' : '0° 直視鏡'; } AID.ob = S.ob; $('dialG').setAttribute('transform', `rotate(${(-S.phi * 180 / Math.PI).toFixed(1)} 50 50)`); }
  const A = $('axm'), sh = S.ob > 0.1 && !hudOff && (HK.axm || AXM); if (sh) { const q = toScreen(_k1.copy(camera.position).addScaledVector(_ax, Math.max(3, (S.lim ?? 9) - S.depth + 0.7))); A.style.display = q.z < 1 ? 'block' : 'none'; A.style.transform = `translate(${q.x.toFixed(1)}px,${q.y.toFixed(1)}px)`; } else if (A.style.display !== 'none') A.style.display = 'none';
}
let AXM = false;
/* 操作の向き。0 標準：ドラッグは映像をつかむ向き（手元を動かす向きと同じ）、キーは見たい方向　1 見たい方向へ：ドラッグもキーも視線の向き
   2 実機：ドラッグもキーも手元を動かす向き。てこの比（体外の長さ）に応じて、深く入れるほど大きく振れる */
const MODEN = ['標準（映像をつかむ）', '見たい方向へ', '実機（手元を動かす）'];
function dragTo(dx, dy, f = 1) { if (HK.lock) return; const px = Math.max(innerWidth, innerHeight), g = S.mode === 1 ? 1 : -1, k = f * (S.mode === 2 ? 66 / Math.max(8, SCOPE_L - S.depth) : 2.4) / px; S.ty += g * dx * k; S.tp = clamp(S.tp + g * dy * k, W.pmin, W.pmax); }
function setMode(v) { S.mode = v; $('segInv').querySelectorAll('button').forEach((b) => b.classList.toggle('on', +b.dataset.v === v)); $('modeN').textContent = ['ドラッグは映像をつかんで動かす向きで、体の外の手元を動かす向きと同じになります。キーは見たい方向へ向きます。', 'ドラッグした方向、押したキーの方向へ視線が向きます。', 'ドラッグもキーも、手元を動かす向きです。先端は逆へ動き、深く入れるほど大きく振れます。'][v]; SETS.mode = v; setSave(); }
const SETK = 'lapview.set.v1', SETS = { mode: 0 }; try { Object.assign(SETS, JSON.parse(localStorage.getItem(SETK) || '{}')); } catch { /* 保存できない環境 */ }
const setSave = () => { try { localStorage.setItem(SETK, JSON.stringify(SETS)); } catch { /* 同上 */ } };
/* 画面の点 → 描画に使った像の座標（レンズのゆがみを戻す。toScreen の逆） */
const fromScreen = (x, y) => { const cx = (x / innerWidth - 0.5) * LENS.a, cy = 0.5 - y / innerHeight, f = (1 + LENS.k * (cx * cx + cy * cy)) / LENS.m; return { x: 2 * cx * f / LENS.a, y: 2 * cy * f }; };
{
  const E = $('dial'), at = (e) => { const b = $('dialS').getBoundingClientRect(); return Math.atan2(e.clientX - (b.left + b.right) / 2, e.clientY - (b.top + b.bottom) / 2); }; let a0 = null, mv = 0;
  E.addEventListener('pointerdown', (e) => { if (e.target.id === 'dialA') return; e.preventDefault(); e.stopPropagation(); a0 = at(e); mv = 0; lookCancel(); try { E.setPointerCapture(e.pointerId); } catch { /* 合成イベント */ } });
  E.addEventListener('pointermove', (e) => { if (a0 === null || state !== 'run') return; const a = at(e); let d = a - a0; d -= 2 * Math.PI * Math.round(d / (2 * Math.PI)); a0 = a; mv += Math.abs(d); if (S.ob > 0.1) S.tphi += d; else if (mv > 0.4 && mv - Math.abs(d) <= 0.4) toast('0° の直視鏡は、回しても見える方向が変わりません'); });
  const up = () => { a0 = null; }; E.addEventListener('pointerup', up); E.addEventListener('pointercancel', up);
  $('dialA').onclick = () => { AXM = !AXM; $('dialA').classList.toggle('on', AXM); toast(AXM ? '軸の先を表示：押し進めると、先端は＋の点へ向かう' : '軸の先の表示を消した'); };
}
