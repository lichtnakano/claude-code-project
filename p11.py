"""V19：術式解説の共通形式に要る表示（Rouvière溝と S4 の基部を結ぶ安全境界、ガイドの段階だけに出す名札）を main.js に加える（p10.py のあとに実行する）"""
import pathlib; ROOT=next(f'{d}/' for d in pathlib.Path(__file__).resolve().parents if (d/'all.sh').exists())      # このリポジトリの最上位（all.sh のある場所）
S=ROOT+'src/'; m=open(S+'main.js',encoding='utf-8').read()
def rep(a,b,n=1):
    global m; assert m.count(a)==n,(m.count(a),a[:90]); m=m.replace(a,b)
# ---- 胆嚢：安全境界の線と、その背側（総胆管・右肝動脈の側）を示す赤い帯。どちらも作図 ----
rep("function setGB(s, quiet) {","""/* 安全境界（V19、作図）：Rouvière溝の天井（GB.sul1）と S4 の基部を結ぶ線を、段階の視野（R4U.v）から見える面の上に張る。
   格子の点ごとに視点から光線を出して面へ落とし、奥行きが飛ぶ升目は 1/8 まで割って、手前の面と奥の面の縁をなめらかにする */
const R4U = { on: false, v: null, m: null, mid: null, s4: V3(-1.64, 5.95, -13.79) };      // s4：胆嚢を挙上した肝臓で、肝十二指腸間膜の上端に接する S4 の下面
function setR4U(on, v) {
  const o = R4U.v; if (v && R4U.m && (!o || Math.abs(o.yaw - v.yaw) + Math.abs(o.pitch - v.pitch) + Math.abs(o.depth - v.depth) > 1e-3)) { marks.remove(R4U.m); R4U.m.geometry.dispose(); R4U.m.material.dispose(); R4U.m = R4U.mid = null; }      // スマートフォンの向きが変わるなど、視野が変わったら線を張り直す
  R4U.on = on; if (v) R4U.v = v; if (R4U.m) R4U.m.visible = false;
}
function r4uStep() { const show = R4U.on && GB.stage === 1 && GB.a >= 1 && GB.b <= 0 && !GB.dirty; if (show && !R4U.m) r4uMake(); if (R4U.m) R4U.m.visible = show; }      // 挙上が終わってから出す
function r4uMake() {
  const v0 = R4U.v || VIEWS.find((v) => v.n === 'Calot三角（剥離前）').v, E = PORTS[v0.port || 0].p.clone().addScaledVector(axisOf(v0.yaw, v0.pitch, V3()), v0.depth), A = GB.sul1, B = R4U.s4, W0 = 1.3, NU = 56, NV = 12, GAP = 0.3, P = [], U = [], I = [], C = new Map(), q = V3(), d = V3();
  const dn = V3().crossVectors(V3().subVectors(B, A), V3().addVectors(A, B).multiplyScalar(0.5).sub(E)).normalize(); if (dn.y > 0) dn.negate();      // 線に直交する背側の向き
  const rc = new THREE.Raycaster(), T = ['liver', 'gb', 'cov', 'hdl', 'lomen', 'duod'].map((k) => ORG[k].mesh).filter((o) => o.geometry.boundsTree); rc.firstHitOnly = true; rc.far = 30;
  const at = (u, w) => { const k = Math.round(u * 1e5) * 1e6 + Math.round(w * 1e5); let c = C.get(k); if (c) return c; q.lerpVectors(A, B, -0.02 + 1.04 * u).addScaledVector(dn, W0 * w); d.subVectors(q, E).normalize(); rc.set(E, d); const h = rc.intersectObjects(T, false)[0]; if (h) q.copy(h.point).addScaledVector(d, -0.05); c = { i: P.length / 3, z: h ? h.distance : -99 }; P.push(q.x, q.y, q.z); U.push(u, w); C.set(k, c); return c; };
  const cell = (u, w, du, dw, n) => { const c = [at(u, w), at(u + du, w), at(u, w + dw), at(u + du, w + dw)], z = c.map((o) => o.z); if (Math.max(...z) - Math.min(...z) < GAP) { if (z[0] > 0) I.push(c[0].i, c[1].i, c[2].i, c[2].i, c[1].i, c[3].i); return; } if (n) for (let j = 0; j < 4; j++) cell(u + (j & 1) * du / 2, w + (j >> 1) * dw / 2, du / 2, dw / 2, n - 1); };
  for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) cell(i / NU, j / NV, 1 / NU, 1 / NV, 3);
  { const k = 3 * at(0.5, 0).i; R4U.mid = V3(P[k], P[k + 1], P[k + 2]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aU', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeBoundingSphere();
  const mt = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, uniforms: { uK: { value: 1 } }, vertexShader: 'attribute vec2 aU; varying vec2 vU; void main(){ vU = aU; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform float uK; varying vec2 vU; void main(){ float w = fwidth(vU.y), l = 1.0 - smoothstep(0.085 - w, 0.085 + w, vU.y), s = step(fract(vU.x * 13.0), 0.66), b = 0.72 * (1.0 - smoothstep(0.2, 1.0, vU.y)) * smoothstep(0.0, 0.06, vU.x) * smoothstep(1.0, 0.94, vU.x); vec3 c = mix(vec3(0.95, 0.05, 0.04), vec3(0.32, 0.95, 1.0), l); float a = mix(b, 0.96 * s, l); if (a < 0.02) discard; gl_FragColor = vec4(c * uK, a); }' });
  const o = R4U.m = new THREE.Mesh(g, mt); o.renderOrder = 3; o.raycast = () => {}; o.visible = false; o.onBeforeRender = (r) => { mt.uniforms.uK.value = 0.5 / Math.max(0.02, r.toneMappingExposure); }; marks.add(o);      // 自動露出で明るさが変わらないように、露出の分を割り戻す
}
function setGB(s, quiet) {""")
rep("pt: 1, t: 0.4, nm: 'Rouvière' }] : []);","pt: 1, t: 0.4, nm: 'Rouvière' }, ...(HK.lab && GB.stage === 1 ? [{ k: 's4b', ja: 'S4の基部', p: R4U.s4, m: ORG.liver.mesh, pt: 1, t: 0.7 }, ...(R4U.mid && R4U.on ? [{ k: 'r4u', ja: '安全境界', p: R4U.mid, m: null, t: 1.2 }] : [])] : [])] : []);")
# ---- 鼠径部：ガイドで指定した段階だけに出す名札（腹膜越しの Hesselbach三角と大腿輪、展開後の大腿神経） ----
rep("    return L; };\n}\n/* ================= 骨盤の面の部分ごとの表示","""    if (HK.lab && s === 'm') { const add = (k, ja, p, m, t = 0.5) => { if (HK.lab.includes(k) && p) L.push({ k, ja, p, m, t, alt: m ? () => m.userData.path || [] : undefined }); };
      if (w === '') { add('pv_mifR', 'Hesselbach三角', on ? null : PEL.mifR || (PEL.mifR = (() => { const Q = PEL.pts('mif', true).map(([q, i]) => V3().fromBufferAttribute(q.geometry.attributes.position, i)).filter((q) => q.x < 0), c = V3(); if (Q.length < 6) return null; for (const q of Q) c.addScaledVector(q, 1 / Q.length); return Q.reduce((a, b) => (a.distanceToSquared(c) <= b.distanceToSquared(c) ? a : b)); })()), null); add('pv_frngP', '大腿輪', PEL.frngP, null, 3.2); }
      if (w === 't') { const t = act().tube.find((m) => m.userData.id === 'xfnR'); add('pv_xfnR', '大腿神経', t && t.userData.mid, t); } }
    return L; };
  PEL.frngP = V3(-4.33, 3.68, 17.71);      // 腹膜越しの大腿輪（作図）：外腸骨静脈の内側で、腸恥靱帯の背側。腹膜の 3cm ほど奥にある
}
/* ================= 骨盤の面の部分ごとの表示""")
# ---- 確認項目を押したとき、その項目の名札（HK.labTop）を先に置く。狭い画面で、ほかの名札に場所を取られて消えないように ----
rep("if (HK.labPt[L.k]) L.p = L.fx = HK.labPt[L.k]; }","if (HK.labPt[L.k]) L.p = L.fx = HK.labPt[L.k]; if (HK.labTop) { const r = (L) => { const i = HK.labTop.indexOf(L.k); return i < 0 ? 99 : i; }; list.sort((a, b) => r(a) - r(b)); } }")
# ---- すべての名札が出た置き方は、視野が変わるまで固定する（HK.labKeep。固定と解除は learn.js） ----
rep("labR = 60; labLn = []; labPut = [];","if (HK.labKeep) { labMove(); return; } labR = 60; labLn = []; labPut = [];")
rep("window.__lv = {","window.__lv = { R4U, setR4U, r4uStep, setHDClear, HK,")      # 試験用
open(S+'main.js','w',encoding='utf-8').write(m); print('p11 ok',len(m))
