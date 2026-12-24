
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { computeBoundsTree, disposeBoundsTree, acceleratedRaycast } from 'three-mesh-bvh';
// レイの当たり判定を空間分割で速くする（全三角形を調べると1本 約19ms かかり、先端の当たり判定・露出・中心の名前で重くなっていた）
THREE.BufferGeometry.prototype.computeBoundsTree = computeBoundsTree; THREE.BufferGeometry.prototype.disposeBoundsTree = disposeBoundsTree; THREE.Mesh.prototype.raycast = acceleratedRaycast;
const $ = (id) => document.getElementById(id);
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const live = (a) => a.filter((m) => !m.userData.off);              // 一覧で非表示にした構造は、名前・当たり判定・露出の対象から外す
const D = JSON.parse($('lx').textContent);

/* ================= レンダラ ================= */
const TOUCH = matchMedia('(pointer: coarse)').matches || ('ontouchstart' in window && navigator.maxTouchPoints > 0) || /[?&]touch\b/.test(location.search);
if (TOUCH) document.body.classList.add('touch');
const canvas = $('view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
let QUALITY = 1;
let DYN = 1;                                                  // 解像度の自動調整（遅い端末では 0.6 まで下げる。画質「標準」のときだけ）
const prFor = () => Math.min(QUALITY === 2 ? 2 : TOUCH ? 1.25 : 1.5, devicePixelRatio) * (QUALITY === 2 ? 1 : DYN);
renderer.setPixelRatio(prFor());
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
renderer.autoClear = false;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x000000);
scene.fog = new THREE.Fog(0x1a0604, 16, 46);                 // 奥は光が届かず暗く沈む
const camera = new THREE.PerspectiveCamera(70, 1, 0.05, 200);
const extCam = new THREE.PerspectiveCamera(32, 300 / 220, 1, 400);

/* ---- 内視鏡カメラの後処理：色調・樽型歪み・色収差・ビネット・シャープ・ノイズ・くもり ---- */
// 後処理を通す画面は、キャンバスのアンチエイリアスが効かない。臓器の輪郭が点線状にギザギザになり、輪郭強調で目立っていた。
// 描画先にマルチサンプル（PC 4、スマホ 2）を指定する。画素ごとのシェーダー計算は増えない
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(innerWidth, innerHeight, { type: THREE.HalfFloatType, samples: TOUCH ? 2 : 4 }));
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(512, 512), 0.32, 0.35, 0.82);
composer.addPass(bloom);
const LapCam = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, uRes: { value: new THREE.Vector2(1, 1) }, uTime: { value: 0 }, uSmear: { value: 0 }, uAspect: { value: 1 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform vec2 uRes; uniform float uTime, uSmear, uAspect; varying vec2 vUv;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    vec2 barrel(vec2 uv, float k){ vec2 c = uv - 0.5; c.x *= uAspect; float r2 = dot(c, c); c *= 1.0 + k * r2; c.x /= uAspect; return c + 0.5; }
    vec3 tap(vec2 uv){ return texture2D(tDiffuse, clamp(uv, 0.001, 0.999)).rgb; }
    void main(){
      float k = 0.045;
      vec2 c = vUv - 0.5; float r = length(c * vec2(uAspect, 1.0));
      float ca = 0.0028 * smoothstep(0.15, 0.75, r);                       // 周辺ほど色がずれる
      vec3 col;
      col.r = tap(barrel(vUv, k + ca * 6.0)).r;
      col.g = tap(barrel(vUv, k)).g;
      col.b = tap(barrel(vUv, k - ca * 6.0)).b;
      vec2 uv = barrel(vUv, k), px = 1.0 / uRes;
      vec3 nb = tap(uv + vec2(px.x, 0.0)) + tap(uv - vec2(px.x, 0.0)) + tap(uv + vec2(0.0, px.y)) + tap(uv - vec2(0.0, px.y));
      col += (col - nb * 0.25) * 0.55;                                    // 内視鏡カメラの輪郭強調
      if (uSmear > 0.0) {                                                 // レンズのくもり・血液の付着
        vec3 bl = vec3(0.0); for (int i = 0; i < 8; i++) { float a = float(i) * 0.785; bl += tap(uv + vec2(cos(a), sin(a)) * 0.018 * uSmear); }
        col = mix(col, bl / 8.0 * vec3(1.1, 0.75, 0.7), clamp(uSmear, 0.0, 1.0));
      }
      col *= vec3(1.04, 0.97, 0.95);                                        // 色温度（暖色寄り）
      float l = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(vec3(l), col, 1.0);                                        // 彩度（参考の腹腔鏡画像と比べ、1.18 倍では全体に彩度が高すぎた）
      col = clamp(col, 0.0, 1.0); col = mix(col, col * col * (3.0 - 2.0 * col), 0.25);   // コントラスト
      col *= 1.0 - 0.75 * smoothstep(0.45, 0.95, r);                       // ビネット（周辺減光）
      col += (hash(vUv * uRes + fract(uTime * 7.0) * 100.0) - 0.5) * 0.028; // センサーのノイズ
      gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    }`,
});
composer.addPass(new OutputPass());
composer.addPass(LapCam);                      // 色調の調整はトーンマッピング後（表示の色空間）で行う
function resize() {
  renderer.setPixelRatio(prFor());
  renderer.setSize(innerWidth, innerHeight, false); composer.setPixelRatio(prFor()); composer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  LapCam.uniforms.uRes.value.set(innerWidth * prFor(), innerHeight * prFor()); LapCam.uniforms.uAspect.value = innerWidth / innerHeight;
  bloom.resolution.set(innerWidth / 2, innerHeight / 2);
}
addEventListener('resize', resize); resize();

// 光：スコープ先端のライトガイド（レンズのまわり2か所）＋ごく弱い拡散光
const scopeLight = new THREE.SpotLight(0xfff4ea, 36, 90, 1.05, 0.65, 1.55);
const scopeLight2 = new THREE.PointLight(0xffeedd, 6, 30, 1.8);
scene.add(scopeLight, scopeLight.target, scopeLight2);
const fill = new THREE.AmbientLight(0xffe0d8, 0.05); scene.add(fill);
const extLight = new THREE.HemisphereLight(0xffffff, 0x302020, 1.6), extDir = new THREE.DirectionalLight(0xffffff, 1.4); extDir.position.set(-20, 40, 10);
scene.add(extLight, extDir);

/* ================= 組織のシェーダー ================= */
const GLSL = `
uniform int uOne;   // = 1。ループの上限を uniform にして、シェーダーコンパイラにループを展開させない（展開するとコンパイルに数秒かかった）
float h3(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float vn(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
// 4オクターブの雑音。以前は4回分を書き下していたが、呼び出しが25か所あり、展開したコードの最適化でコンパイルに十数秒かかった。
// 同じ計算をループにして、上限を uniform にする（展開させない）
const float FQ[4] = float[4](1.0, 2.03, 4.11, 8.3), FO[4] = float[4](0.0, 7.1, 3.7, 1.3), FW[4] = float[4](0.5, 0.27, 0.15, 0.08);
float fbm(vec3 p){ float s = 0.0; for (int i = 0; i < 3 + uOne; i++) s += FW[i] * vn(p * FQ[i] + FO[i]); return s; }
vec2 vor(vec3 p){ vec3 i = floor(p), f = fract(p); float d1 = 8.0, d2 = 8.0;
  for (int x = -1; x <= uOne; x++) for (int y = -1; y <= uOne; y++) for (int z = -1; z <= uOne; z++) {
    vec3 g = vec3(float(x), float(y), float(z)); vec3 o = vec3(h3(i + g), h3(i + g + 17.3), h3(i + g + 41.7));
    float d = length(g + o - f); if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
  return vec2(d1, d2); }
vec3 vor3(vec3 p){ vec3 i = floor(p), f = fract(p); float d1 = 8.0, d2 = 8.0, id = 0.0;   // ボロノイ＋最近傍セルの乱数
  for (int x = -1; x <= uOne; x++) for (int y = -1; y <= uOne; y++) for (int z = -1; z <= uOne; z++) {
    vec3 g = vec3(float(x), float(y), float(z)); vec3 o = vec3(h3(i + g), h3(i + g + 17.3), h3(i + g + 41.7));
    float d = length(g + o - f); if (d < d1) { d2 = d1; d1 = d; id = h3(i + g + 71.1); } else if (d < d2) d2 = d; }
  return vec3(d1, d2, id); }
// 漿膜下の血管：x = 芯（くっきり）、y = にじみ（漿膜越しのぼやけ）、z = 静脈らしさ
// 太い枝はまばらに現れて途切れ、細い枝は太い枝の近くからだけ分かれる（等高線に見えないように）
vec3 vessel(vec3 p, float s){
  vec3 q = p * s;
  vec3 w = q + 1.15 * vec3(fbm(q * 0.45 + 2.0), fbm(q * 0.45 + 6.0), fbm(q * 0.45 + 13.0));
  float a = abs(fbm(w) - 0.5);
  float wA = 0.005 + 0.011 * fbm(q * 0.27 + 11.0);
  float mA = smoothstep(0.36, 0.6, fbm(q * 0.3 + 21.0));
  float A = smoothstep(wA, wA * 0.2, a) * mA;
  float b = abs(fbm(w * 2.6 + 5.0) - 0.5);
  float wB = 0.0035 + 0.004 * fbm(q * 0.9 + 3.0);
  float mB = smoothstep(0.5, 0.72, fbm(q * 0.85 + 9.0)) * (0.35 + 0.65 * smoothstep(0.1, 0.0, a) * mA);
  float B = smoothstep(wB, wB * 0.2, b) * mB * 0.7;
  float halo = smoothstep(wA * 4.5, 0.0, a) * mA;
  return vec3(max(A, B), halo, step(0.5, fbm(q * 0.18 + 31.0))); }
// 高さ h の面に沿った勾配（視点座標）。隣の画素との差から求めるので、雑音を1回計算するだけで済む
vec3 sgrad(float h, vec3 n, vec3 vp){ vec3 px = dFdx(vp), py = dFdy(vp);
  vec3 r1 = cross(py, n), r2 = cross(n, px); float det = dot(px, r1);
  return abs(det) < 1e-12 ? vec3(0.0) : (dFdx(h) * r1 + dFdy(h) * r2) / det; }`;
// type: 0 漿膜（小腸・胃） 1 肝臓 2 脂肪（大網・間膜） 3 壁側腹膜 4 胆嚢 5 結腸 6 後腹膜 7 実質（脾臓） 8 血管 9 膀胱 10 肺（胸腔鏡）
function tissue(color, type, o = {}) {
  const mat = new THREE.MeshPhysicalMaterial({ color, roughness: o.rough ?? 0.42, clearcoat: o.cc ?? 0.85, clearcoatRoughness: o.ccr ?? 0.07,
    sheen: o.sheen ?? 0.35, sheenRoughness: 0.55, sheenColor: new THREE.Color(o.sheenColor ?? 0xff6a50), vertexColors: true,
    side: o.side ?? THREE.FrontSide, transparent: !!o.op, opacity: o.op ?? 1 });
  const SS = { 0: 0.5, 1: 0.25, 2: 0.42, 3: 0.35, 4: 0.3, 5: 0.45, 6: 0.35, 7: 0.25, 8: 0.35, 9: 0.4 };
  const U = { uT: { value: type }, uS: { value: o.scale ?? 1 }, uV: { value: o.vessel ?? 0.5 }, uB: { value: o.bump ?? 0.5 }, uSS: { value: o.ss ?? SS[type] ?? 0.4 }, uOne: { value: 1 } };
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    const om = o.om ? '#define OMEN\nvarying vec2 vOm;\n' : '';
    sh.vertexShader = 'varying vec3 vWP;\n' + (o.om ? 'attribute vec2 aOm;\n' : '') + om + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP = (modelMatrix * vec4(position, 1.0)).xyz;' + (o.om ? '\nvOm = aOm;' : ''));
    sh.fragmentShader = 'varying vec3 vWP;\nuniform float uT, uS, uV, uB, uSS;\n' + om + GLSL + '\n' + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 P = vWP * uS; float t = uT;
        float n1 = fbm(P * 1.7), n2 = fbm(P * 6.0 + 3.0);
        vec3 c = diffuseColor.rgb; float hB = 0.0;              // hB：凹凸の高さ（法線は画面上の微分から作る。以前は同じ雑音を4回ずつ計算していた）
        if (t == 1.0) { vec2 v = vor(P * 7.0); float lob = smoothstep(0.0, 0.3, v.y - v.x); c *= 0.94 + 0.05 * lob + 0.1 * (n2 - 0.5); c = mix(c, c * vec3(0.92, 0.8, 1.0), 0.3 * smoothstep(0.45, 0.7, n1)); }
        else if (t == 2.0) { vec3 Q = P * 2.6 + 0.8 * vec3(fbm(P * 1.3), fbm(P * 1.3 + 4.0), fbm(P * 1.3 + 8.0)); vec3 v = vor3(Q);
          vec2 u = vor(Q * 2.3 + 5.0);                                                 // 小葉の中の、さらに小さな脂肪の粒（2〜3mm）
          hB = -v.x - 0.35 * u.x; float edge = (1.0 - smoothstep(0.0, 0.14, v.y - v.x)) * (0.45 + 0.55 * n1); float dome = 1.0 - v.x, grain = 1.0 - smoothstep(0.0, 0.1, u.y - u.x);
          c *= 0.82 + 0.2 * dome + 0.08 * (n2 - 0.5);
          c *= mix(vec3(1.05, 1.0, 0.9), vec3(1.0, 0.84, 0.56), v.z);                // 小葉ごとの色の個体差（淡黄色〜山吹色）
          c = mix(c, c * vec3(0.88, 0.66, 0.42), 0.38 * edge + 0.12 * grain); }       // 小葉・粒の間の溝（影と結合組織で橙褐色）
        else if (t == 10.0) { // 肺：小葉の境に沿った炭粉沈着（途切れがちな点の並び）と、まだらな斑点。ところどころ赤み（うっ血）
          vec3 Q = P * 1.3 + 0.5 * vec3(fbm(P * 0.9), fbm(P * 0.9 + 5.0), fbm(P * 0.9 + 9.0)); vec2 v = vor(Q);
          float edge = (1.0 - smoothstep(0.0, 0.05, v.y - v.x)) * smoothstep(0.45, 0.7, fbm(P * 7.0 + 3.0));
          c *= 0.88 + 0.2 * (n2 - 0.5);
          c = mix(c, c * vec3(1.05, 0.82, 0.86), 0.35 * smoothstep(0.5, 0.75, n1));
          c = mix(c, vec3(0.2, 0.17, 0.19), edge * (0.25 + 0.4 * smoothstep(0.35, 0.75, n1)));
          c = mix(c, vec3(0.16, 0.14, 0.16), 0.45 * smoothstep(0.74, 0.82, fbm(P * 3.1 + 11.0))); }
        else c *= 0.9 + 0.2 * (n1 - 0.5) * 2.0 * 0.5 + 0.06 * (n2 - 0.5);
        if (t == 0.0 || t == 5.0 || t == 4.0) {                                       // 漿膜下の毛細血管網：ゆがめたボロノイの境界を細い線にし、所々だけ見せる
          vec3 R = P * 2.2 + 0.9 * vec3(fbm(P * 0.8 + 1.0), fbm(P * 0.8 + 5.0), fbm(P * 0.8 + 9.0)); vec2 r = vor(R);
          float net = (1.0 - smoothstep(0.0, 0.045, r.y - r.x)) * smoothstep(0.4, 0.65, fbm(P * 1.1 + 23.0)) * uV;
          c = mix(c, c * vec3(0.8, 0.36, 0.42), clamp(net * 0.5 * smoothstep(0.35, 0.6, fbm(P * 4.0 + 7.0)), 0.0, 0.4)); }
        vec3 vs = uV > 0.0 ? vessel(P, t == 3.0 ? 0.55 : t == 2.0 ? 0.7 : 1.1) : vec3(0.0);
        float ves = vs.x * uV;
        if (t == 4.0) { c = mix(c, c * vec3(0.8, 0.36, 0.38), ves * 0.85); c = mix(c, c * vec3(0.97, 0.88, 0.92), clamp(vs.y * uV * 0.4, 0.0, 0.3)); }
        else { vec3 vc = mix(vec3(0.66, 0.19, 0.16), vec3(0.46, 0.27, 0.42), vs.z);  // 動脈は赤、静脈は紫がかる
          c = mix(c, c * vc, clamp(ves * 1.15, 0.0, 0.92));
          c = mix(c, c * vec3(0.92, 0.66, 0.62), clamp(vs.y * uV * 0.45, 0.0, 0.4)); }
        if (t == 3.0 || t == 6.0) c = mix(c, vec3(0.93, 0.83, 0.78), 0.12 * smoothstep(0.55, 0.8, n1));
        #ifdef OMEN
        { // 大網：vOm = (横方向 x, 胃大彎の付着線からの距離 d)。大網が動いても模様は組織に貼りついたまま
          float xo = vOm.x, d = vOm.y;
          // 胃大網動静脈のアーケード：大彎から約1cm、横に走る
          float wob = (fbm(vec3(xo * 0.12, 1.0, 2.0)) - 0.5) * 1.4;
          float arc = smoothstep(0.42, 0.12, abs(d - 1.3 - wob));
          // 大網枝：アーケードから尾側へほぼ平行に下り、下へ行くほど蛇行して枝分かれする
          float wx = xo + (fbm(vec3(xo * 0.25, d * 0.16, 3.0)) - 0.5) * (1.0 + d * 0.25);
          float sp = 2.8, cl = floor(wx / sp), fx = fract(wx / sp) - 0.5;
          float has = step(0.2, h3(vec3(cl, 1.0, 7.0)));
          float wv = 0.036 - 0.014 * smoothstep(2.0, 16.0, d);
          float ep = smoothstep(wv, wv * 0.3, abs(fx)) * has * smoothstep(1.4, 2.2, d) * (1.0 - 0.6 * smoothstep(12.0, 18.0, d));
          float c2 = floor(wx / sp + 0.5), fx2 = fract(wx / sp + 0.5) - 0.5, st = 3.0 + 7.0 * h3(vec3(c2, 3.0, 1.0));
          float br = smoothstep(wv * 0.7, wv * 0.2, abs(fx2)) * step(0.45, h3(vec3(c2, 2.0, 5.0))) * smoothstep(st, st + 1.0, d);
          float ves = max(max(arc, ep), br * 0.75);
          // 脂肪：血管に沿って厚く、アーケード付近は厚い。血管の間は薄い膜の「窓」になる
          float fat = clamp(0.45 - 0.2 * smoothstep(6.0, 16.0, d) + 0.75 * max(smoothstep(0.38, 0.05, abs(fx)) * has, smoothstep(3.2, 0.8, d)) + 0.5 * (fbm(vec3(xo * 0.45, d * 0.45, 9.0)) - 0.5), 0.0, 1.0);
          vec3 win = vec3(0.9, 0.7, 0.46) * 0.85;                 // 薄い所：漿膜2枚だけで、うすく桃色
          c = mix(win * (0.9 + 0.2 * n2), c, fat);
          vec3 vc = mix(vec3(0.7, 0.12, 0.1), vec3(0.44, 0.2, 0.32), step(0.5, fract(cl * 0.37 + 0.2)));   // 動脈と伴走静脈
          c = mix(c, c * vc, ves * mix(0.92, 0.72, fat));       // 薄い所ではくっきり、脂肪の中ではぼやけて透ける
          diffuseColor.a *= mix(0.9, 1.0, max(fat, ves * 0.6));   // 透けすぎると裏の葉の三角形が角ばって見えた
        }
        #endif
        diffuseColor.rgb = c;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { float sq = uS * (uT == 2.0 ? 2.6 : uT == 1.0 ? 4.5 : 2.4);
          if (uT != 2.0) hB = fbm(vWP * sq);
          normal = normalize(normal - uB * (uT == 2.0 ? 0.072 : 0.06) / sq * sgrad(hB, normal, -vViewPosition)); }`)
      .replace('#include <clearcoat_normal_fragment_maps>', `#include <clearcoat_normal_fragment_maps>
        { // 濡れた表面の細かな照り返し（fbm）＋漿液の膜の細かなさざ波（小さなきらめき）
          clearcoatNormal = normalize(clearcoatNormal - sgrad(0.06 / 9.0 * fbm(vWP * 9.0) + 0.055 / 30.0 * vn(vWP * 30.0), clearcoatNormal, -vViewPosition)); }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor *= 0.75 + 0.5 * fbm(vWP * 2.2 + 17.0);`)            // 乾いた所と濡れた所のむら
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        { // 表面下散乱の近似：光源（スコープ先端＝視点）から見て裏に回る面も、組織の中を通った赤い光でほんのり明るい
          vec3 Lv = normalize(-vViewPosition); float d = length(vViewPosition);
          float nl = dot(normal, Lv), wrap = clamp((nl + 0.7) / 1.7, 0.0, 1.0);
          float att = 36.0 / pow(max(d, 0.8), 1.55);
          vec3 tint = uT == 2.0 ? vec3(1.0, 0.74, 0.28) : uT == 1.0 ? vec3(0.5, 0.25, 0.31) : uT == 4.0 ? vec3(0.75, 0.7, 0.5) : vec3(0.92, 0.42, 0.45);
          reflectedLight.directDiffuse += diffuseColor.rgb * tint * att * uSS * (max(wrap - max(nl, 0.0), 0.0) + 0.08) * RECIPROCAL_PI; }`);
  };
  mat.customProgramCacheKey = () => 'tissue' + (o.om ? 'om' : '');   // 臓器の種類は uniform で切り替える。種類ごとに分けると同じ重いシェーダーを十数回コンパイルしていた
  mat.userData.tissue = true;
  return mat;
}

/* ================= モデル ================= */
const b64 = (s, T) => { const bin = atob(s), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return new T(u.buffer); };
function geoOf(k, hex) {
  const d = D[k], q = b64(d.p, Int16Array), p = new Float32Array(q.length);
  for (let i = 0; i < q.length; i++) p[i] = q[i] / 100;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setIndex(new THREE.BufferAttribute(b64(d.i, Uint16Array), 1));
  const ao = b64(d.ao, Uint8Array), col = new Float32Array(p.length), c = new THREE.Color(hex);
  for (let i = 0; i < ao.length; i++) { const a = Math.pow(ao[i] / 255, 1.25); col[3 * i] = c.r * a; col[3 * i + 1] = c.g * a; col[3 * i + 2] = c.b * a; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals(); g.computeBoundingSphere(); return g;
}
const ART = 0xa8382c, VEIN = 0x4c3868;
const ORG = {
  liver:  { ja: '肝臓', en: 'Liver', c: 0x7a4654, t: 1, o: { rough: 0.35, cc: 1, ccr: 0.08, sheen: 0.2, vessel: 0 } },
  gb:     { ja: '胆嚢', en: 'Gallbladder', c: 0xa6a283, t: 4, o: { vessel: 0.55 } },
  stom:   { ja: '胃', en: 'Stomach', c: 0xd08c98, t: 0, o: { vessel: 0.45, scale: 1.2 } },
  spleen: { ja: '脾臓', en: 'Spleen', c: 0x6a2c42, t: 7, o: { vessel: 0 } },
  panc:   { ja: '膵臓', en: 'Pancreas', c: 0xe3bb8c, t: 2, o: { vessel: 0.2, bump: 0.8 } },
  duod:   { ja: '十二指腸', en: 'Duodenum', c: 0xd69896, t: 0, o: { vessel: 0.4 } },
  colA:   { ja: '上行結腸・盲腸', en: 'Ascending colon / cecum', c: 0xcc9c92, t: 5, o: { vessel: 0.4 } },
  colT:   { ja: '横行結腸', en: 'Transverse colon', c: 0xcc9c92, t: 5, o: { vessel: 0.4 } },
  colD:   { ja: '下行結腸', en: 'Descending colon', c: 0xcc9c92, t: 5, o: { vessel: 0.4 } },
  colS:   { ja: 'S状結腸', en: 'Sigmoid colon', c: 0xcc9c92, t: 5, o: { vessel: 0.4 } },
  tFree:  { ja: '自由ひも（結腸ひも）', en: 'Free taenia', c: 0xe6cdb6, t: 5, o: { vessel: 0 } },
  tMeso:  { ja: '間膜ひも（結腸ひも）', en: 'Mesocolic taenia', c: 0xe6cdb6, t: 5, o: { vessel: 0 } },
  tOm:    { ja: '大網ひも（結腸ひも）', en: 'Omental taenia', c: 0xe6cdb6, t: 5, o: { vessel: 0 } },
  app:    { ja: '虫垂', en: 'Vermiform appendix', c: 0xd08c8c, t: 0, o: { vessel: 0.4 } },
  mapp:   { ja: '虫垂間膜', en: 'Meso-appendix', c: 0xd89a24, t: 2, o: { vessel: 0.3, side: THREE.DoubleSide } },
  omen:   { ja: '大網', en: 'Greater omentum', c: 0xd89a24, t: 2, o: { vessel: 0.4, side: THREE.DoubleSide, bump: 0.9, om: true, op: 1 } },
  lomen:  { ja: '小網', en: 'Lesser omentum', c: 0xe4c47a, t: 2, o: { vessel: 0.15, side: THREE.DoubleSide, op: 0.8 } },
  mcol:   { ja: '横行結腸間膜', en: 'Transverse mesocolon', c: 0xd89a24, t: 2, o: { vessel: 0.3, side: THREE.DoubleSide } },
  blad:   { ja: '膀胱', en: 'Urinary bladder', c: 0xead0b8, t: 9, o: { vessel: 0.35 } },
  kidL:   { ja: '左腎（後腹膜）', en: 'Left kidney', c: 0xc79a7e, t: 6, o: { vessel: 0.3 } },
  kidR:   { ja: '右腎（後腹膜）', en: 'Right kidney', c: 0xc79a7e, t: 6, o: { vessel: 0.3 } },
  adrL:   { ja: '左副腎', en: 'Left suprarenal gland', c: 0xd9a84e, t: 2, o: {} },
  adrR:   { ja: '右副腎', en: 'Right suprarenal gland', c: 0xd9a84e, t: 2, o: {} },
  psL:    { ja: '左大腰筋（後腹膜越し）', en: 'Left psoas major', c: 0xbf7e6c, t: 6, o: { vessel: 0.4 } },
  psR:    { ja: '右大腰筋（後腹膜越し）', en: 'Right psoas major', c: 0xbf7e6c, t: 6, o: { vessel: 0.4 } },
  ilL:    { ja: '左腸骨筋（後腹膜越し）', en: 'Left iliacus', c: 0xbf7e6c, t: 6, o: { vessel: 0.4 } },
  ilR:    { ja: '右腸骨筋（後腹膜越し）', en: 'Right iliacus', c: 0xbf7e6c, t: 6, o: { vessel: 0.4 } },
  ingL:   { ja: '左の鼠径靱帯', en: 'Inguinal ligament', c: 0xe9dccb, t: 6, o: { vessel: 0 }, wall: true },
  ingR:   { ja: '右の鼠径靱帯', en: 'Inguinal ligament', c: 0xe9dccb, t: 6, o: { vessel: 0 }, wall: true },
  aorta:  { ja: '腹部大動脈', en: 'Abdominal aorta', c: 0xc2867a, t: 8, o: {} },
  ivc:    { ja: '下大静脈', en: 'Inferior vena cava', c: 0x6d5a8a, t: 8, o: {} },
  ciaL:   { ja: '左総腸骨動脈', en: 'Left common iliac a.', c: 0xc2867a, t: 8, o: {} },
  ciaR:   { ja: '右総腸骨動脈', en: 'Right common iliac a.', c: 0xc2867a, t: 8, o: {} },
  civL:   { ja: '左総腸骨静脈', en: 'Left common iliac v.', c: 0x6d5a8a, t: 8, o: {} },
  civR:   { ja: '右総腸骨静脈', en: 'Right common iliac v.', c: 0x6d5a8a, t: 8, o: {} },
  eiaL:   { ja: '左外腸骨動脈', en: 'Left external iliac a.', c: 0xc2867a, t: 8, o: {} },
  eiaR:   { ja: '右外腸骨動脈', en: 'Right external iliac a.', c: 0xc2867a, t: 8, o: {} },
  eivL:   { ja: '左外腸骨静脈', en: 'Left external iliac v.', c: 0x6d5a8a, t: 8, o: {} },
  eivR:   { ja: '右外腸骨静脈', en: 'Right external iliac v.', c: 0x6d5a8a, t: 8, o: {} },
  ureL:   { ja: '左尿管', en: 'Left ureter', c: 0xeadac0, t: 8, o: {} },
  ureR:   { ja: '右尿管', en: 'Right ureter', c: 0xeadac0, t: 8, o: {} },
  ieaL:   { ja: '左の下腹壁動脈（外側臍ひだ）', en: 'Inferior epigastric a.', c: ART, t: 8, o: {}, wall: true },
  ieaR:   { ja: '右の下腹壁動脈（外側臍ひだ）', en: 'Inferior epigastric a.', c: ART, t: 8, o: {}, wall: true },
  ievL:   { ja: '左の下腹壁静脈（外側臍ひだ）', en: 'Inferior epigastric v.', c: VEIN, t: 8, o: {}, wall: true },
  ievR:   { ja: '右の下腹壁静脈（外側臍ひだ）', en: 'Inferior epigastric v.', c: VEIN, t: 8, o: {}, wall: true },
  ddL:    { ja: '左の精管', en: 'Ductus deferens', c: 0xf0e6d2, t: 8, o: {}, wall: true },
  ddR:    { ja: '右の精管', en: 'Ductus deferens', c: 0xf0e6d2, t: 8, o: {}, wall: true },
  tesAL:  { ja: '左精巣動脈', en: 'Testicular a.', c: ART, t: 8, o: {}, wall: true },
  tesVL:  { ja: '左精巣静脈', en: 'Testicular v.', c: VEIN, t: 8, o: {}, wall: true },
  tesAR:  { ja: '右精巣動脈', en: 'Testicular a.', c: ART, t: 8, o: {}, wall: true },
  tesVR:  { ja: '右精巣静脈', en: 'Testicular v.', c: VEIN, t: 8, o: {}, wall: true },
  sma:    { ja: '上腸間膜動脈と枝', en: 'Superior mesenteric a.', c: ART, t: 8, o: {} },
  smv:    { ja: '上腸間膜静脈', en: 'Superior mesenteric v.', c: VEIN, t: 8, o: {} },
  ima:    { ja: '下腸間膜動脈', en: 'Inferior mesenteric a.', c: ART, t: 8, o: {} },
  imv:    { ja: '下腸間膜静脈', en: 'Inferior mesenteric v.', c: VEIN, t: 8, o: {} },
  ica:    { ja: '回結腸動脈', en: 'Ileocolic a.', c: ART, t: 8, o: {} },
  icaC:   { ja: '回結腸動脈の結腸枝', en: 'Colic branch of ileocolic a.', c: ART, t: 8, o: {} },
  icaI:   { ja: '回結腸動脈の回腸枝', en: 'Ileal branch of ileocolic a.', c: ART, t: 8, o: {} },
  rca:    { ja: '右結腸動脈', en: 'Right colic a.', c: ART, t: 8, o: {} },
  rcv:    { ja: '右結腸静脈', en: 'Right colic v.', c: VEIN, t: 8, o: {} },
  mca:    { ja: '中結腸動脈', en: 'Middle colic a.', c: ART, t: 8, o: {} },
  mcv:    { ja: '中結腸静脈', en: 'Middle colic v.', c: VEIN, t: 8, o: {} },
  lca:    { ja: '左結腸動脈', en: 'Left colic a.', c: ART, t: 8, o: {} },
  lcaA:   { ja: '左結腸動脈の上行枝', en: 'Left colic a.', c: ART, t: 8, o: {} },
  lcaD:   { ja: '左結腸動脈の下行枝', en: 'Left colic a.', c: ART, t: 8, o: {} },
  marg:   { ja: '辺縁動脈', en: 'Marginal artery', c: ART, t: 8, o: {} },
  sga:    { ja: 'S状結腸動脈', en: 'Sigmoid arteries', c: ART, t: 8, o: {} },
  sgv:    { ja: 'S状結腸静脈', en: 'Sigmoid veins', c: VEIN, t: 8, o: {} },
  appA:   { ja: '虫垂動脈', en: 'Appendicular a.', c: ART, t: 8, o: {} },
  rgev:   { ja: '右胃大網静脈', en: 'Right gastro-omental v.', c: VEIN, t: 8, o: {} },
  lgev:   { ja: '左胃大網静脈', en: 'Left gastro-omental v.', c: VEIN, t: 8, o: {} },
  spa:    { ja: '脾動脈', en: 'Splenic a.', c: ART, t: 8, o: {} },
  spv:    { ja: '脾静脈', en: 'Splenic v.', c: VEIN, t: 8, o: {} },
  pv:     { ja: '門脈', en: 'Portal vein', c: VEIN, t: 8, o: {} },
  bd:     { ja: '総胆管', en: 'Bile duct', c: 0x9fae6a, t: 8, o: {} },
  lga:    { ja: '左胃動脈', en: 'Left gastric a.', c: ART, t: 8, o: {} },
  pha:    { ja: '固有肝動脈', en: 'Proper hepatic a.', c: ART, t: 8, o: {} },
  sar:    { ja: '上直腸動脈', en: 'Superior rectal a.', c: ART, t: 8, o: {} },
};
const organs = new THREE.Group(); scene.add(organs);
const pickables = [];

/* ---- 気腹した腹壁（断面の超楕円をつなげた面） ---- */
const WZ = D.wall.z, WP = D.wall.p, WL = D.wall.lift, NE = 2.6;
function prof(z) { const t = clamp((z - WZ[0]) / (WZ[1] - WZ[0]), 0, WZ.length - 1.0001), i = Math.floor(t), f = t - i; return WP[i].map((v, j) => v + (WP[i + 1][j] - v) * f); }
function liftAt(z) { const t = clamp((z - WZ[0]) / (WZ[1] - WZ[0]), 0, WZ.length - 1.0001), i = Math.floor(t), f = t - i; return WL[i] + (WL[i + 1] - WL[i]) * f; }
const ZTOP = WZ[0] + 1.5, ZBOT = WZ[WZ.length - 1] - 1.5;
function wallTop(x, z) {                                   // 大網・小腸の全頂点で毎フレーム呼ぶので、配列を作らずに補間する
  const t = clamp((z - WZ[0]) / (WZ[1] - WZ[0]), 0, WZ.length - 1.0001), i = Math.floor(t), f = t - i, A = WP[i], B = WP[i + 1];
  const xc = A[0] + (B[0] - A[0]) * f, a = A[1] + (B[1] - A[1]) * f, y0 = A[2] + (B[2] - A[2]) * f, y1 = A[3] + (B[3] - A[3]) * f, yc = y0 + 0.42 * (y1 - y0), bt = y1 - yc;
  const u = Math.min(0.999, Math.abs((x - xc) / a));
  return yc + bt * Math.pow(1 - Math.pow(u, NE), 1 / NE);
}

for (const [k, o] of Object.entries(ORG)) {
  if (!D[k]) continue;
  const g = geoOf(k, o.c);
  if (o.wall) {                                   // 腹壁に埋まった構造は、気腹で持ち上がった腹壁と一緒に動かす
    const P = g.attributes.position;
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i), y = P.getY(i), z = P.getZ(i), top0 = wallTop(x, z) - liftAt(z) * (1 - Math.pow(Math.min(0.999, Math.abs(x) / prof(z)[1]), 2.6));
      const w = sm(top0 - 6, top0 - 1.2, y);
      P.setY(i, y + (wallTop(x, z) - top0) * w);
    }
    g.computeVertexNormals(); g.computeBoundingSphere();
  }
  const m = new THREE.Mesh(g, tissue(0xffffff, o.t, o.o));
  m.userData = { key: k, ja: o.ja, en: o.en };
  organs.add(m); pickables.push(m); o.mesh = m;
  const p = g.attributes.position; let best = 0, by = -1e9;
  for (let i = 0; i < p.count; i++) if (p.getY(i) > by) { by = p.getY(i); best = i; }
  o.anchor = V3(p.getX(best), p.getY(best), p.getZ(best));
}

/* ---- メッシュの欠損を埋める ----
   Z-Anatomy の胃は、間引き（簡略化）で前壁に直径約5cmの穴が開いていた（裏側が透けて「胃壁の穴」に見えた）。
   縁が閉じていない輪を調べ、生理的な開口（幽門＝十二指腸とつながる輪）は残し、それ以外を面の丸みに沿ったドームでふさぐ。
   噴門の輪（周長約4cm）は本来は食道へ続くが、食道がデータにないので閉じる（報告書に記載）。 */
function boundaryLoops(g) {
  const I = g.index.array, P = g.attributes.position, E = new Map(), key = (a, b) => (a < b ? a + '_' + b : b + '_' + a);
  for (let t = 0; t < I.length; t += 3) for (const [a, b] of [[I[t], I[t + 1]], [I[t + 1], I[t + 2]], [I[t + 2], I[t]]]) { const k = key(a, b), e = E.get(k); if (e) e.n++; else E.set(k, { a, b, n: 1 }); }
  const nb = new Map(), dir = new Set();
  for (const e of E.values()) if (e.n === 1) { (nb.get(e.a) || nb.set(e.a, []).get(e.a)).push(e.b); (nb.get(e.b) || nb.set(e.b, []).get(e.b)).push(e.a); dir.add(e.a + '>' + e.b); }
  const seen = new Set(), loops = [];
  for (const s of nb.keys()) { if (seen.has(s)) continue; const lp = [s]; seen.add(s); let cur = s, prev = -1;
    for (;;) { const nx = nb.get(cur).find((v) => v !== prev && !seen.has(v)); if (nx === undefined) break; lp.push(nx); seen.add(nx); prev = cur; cur = nx; }
    const c = V3(); let per = 0; lp.forEach((v, i) => { const w = lp[(i + 1) % lp.length]; c.x += P.getX(v); c.y += P.getY(v); c.z += P.getZ(v); per += Math.hypot(P.getX(v) - P.getX(w), P.getY(v) - P.getY(w), P.getZ(v) - P.getZ(w)); });
    c.multiplyScalar(1 / lp.length);
    if (dir.has(lp[0] + '>' + lp[1])) lp.reverse();       // ふさぐ面の向きを、まわりの三角形とそろえる
    loops.push({ v: lp, c, per }); }
  return loops;
}
function fillLoops(g, loops) {
  const P = g.attributes.position, C = g.attributes.color, N = g.attributes.normal;
  const pos = Array.from(P.array), col = Array.from(C.array), idx = Array.from(g.index.array), RINGS = 4;
  for (const L of loops) {
    const n = L.v.length, nrm = V3(), r = L.per / (2 * Math.PI), cc = [0, 0, 0];
    for (const v of L.v) { nrm.x += N.getX(v); nrm.y += N.getY(v); nrm.z += N.getZ(v); for (let q = 0; q < 3; q++) cc[q] += C.array[3 * v + q] / n; }
    nrm.normalize();
    let prev = L.v;
    for (let k = 1; k <= RINGS; k++) {                     // 縁から中心へ輪を縮めながら、丸く盛り上げる（胃壁の曲率に近いドーム）
      const t = k / (RINGS + 1), lift = r * 0.22 * (1 - (1 - t) * (1 - t)), ring = [];
      for (const v of L.v) { const i = pos.length / 3; ring.push(i);
        pos.push(P.getX(v) + (L.c.x - P.getX(v)) * t + nrm.x * lift, P.getY(v) + (L.c.y - P.getY(v)) * t + nrm.y * lift, P.getZ(v) + (L.c.z - P.getZ(v)) * t + nrm.z * lift); col.push(...cc); }
      for (let j = 0; j < n; j++) { const a = prev[j], b = prev[(j + 1) % n], c2 = ring[j], d = ring[(j + 1) % n]; idx.push(a, b, c2, b, d, c2); }
      prev = ring; }
    const ci = pos.length / 3; pos.push(L.c.x + nrm.x * r * 0.22, L.c.y + nrm.y * r * 0.22, L.c.z + nrm.z * r * 0.22); col.push(...cc);
    for (let j = 0; j < n; j++) idx.push(prev[j], prev[(j + 1) % n], ci);
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
  g.deleteAttribute('normal');                            // 古い法線（頂点数が少ない）を残すと、足した頂点の法線が0になり黒く写った
  g.computeVertexNormals(); g.computeBoundingSphere();
}
const HOLES = {};
{
  const ls = boundaryLoops(ORG.stom.mesh.geometry), ld = boundaryLoops(ORG.duod.mesh.geometry);
  const junction = (L, others) => others.some((o) => o.c.distanceTo(L.c) < 0.6 && Math.abs(o.per - L.per) < 1.5);   // 胃と十二指腸の輪が重なる所＝幽門
  const fs = ls.filter((L) => !junction(L, ld)), fd = ld.filter((L) => !junction(L, ls));
  fillLoops(ORG.stom.mesh.geometry, fs); fillLoops(ORG.duod.mesh.geometry, fd);
  HOLES.stomFilled = fs.map((L) => L.per.toFixed(1)); HOLES.duodFilled = fd.map((L) => L.per.toFixed(1)); HOLES.kept = ls.filter((L) => junction(L, ld)).map((L) => L.per.toFixed(1));
}

/* ---- 下行結腸と S状結腸の境：Z-Anatomy の「下行結腸」は左腸骨窩（x≈9）をまっすぐ下ったあと、
   z≈7（総腸骨動脈の分岐＝骨盤縁の高さ）から内側へ曲がって骨盤へ入る。骨盤縁より先は S状結腸として扱う ---- */
const Z_BRIM = 7;
{
  const g = ORG.colD.mesh.geometry, P = g.attributes.position, C = g.attributes.color, I = g.index.array;
  const keepD = [], toS = [];
  for (let t = 0; t < I.length; t += 3) { const zc = (P.getZ(I[t]) + P.getZ(I[t + 1]) + P.getZ(I[t + 2])) / 3; (zc > Z_BRIM ? toS : keepD).push(I[t], I[t + 1], I[t + 2]); }
  g.setIndex(keepD); g.computeBoundingSphere();
  const gs = new THREE.BufferGeometry(); gs.setAttribute('position', P); gs.setAttribute('color', C); gs.setAttribute('normal', g.attributes.normal); gs.setIndex(toS); gs.computeBoundingSphere();
  const ms = new THREE.Mesh(gs, ORG.colS.mesh.material); ms.userData = { key: 'colS2', ja: 'S状結腸', en: 'Sigmoid colon' };
  organs.add(ms); pickables.push(ms);
  ORG.colS2 = { ja: 'S状結腸', en: 'Sigmoid colon', mesh: ms, anchor: ORG.colD.anchor.clone(), t: 5 };
  let by = -1e9; for (const i of toS) if (P.getY(i) > by) { by = P.getY(i); ORG.colS2.anchor.set(P.getX(i), P.getY(i), P.getZ(i)); }
  by = -1e9; for (const i of keepD) if (P.getY(i) > by) { by = P.getY(i); ORG.colD.anchor.set(P.getX(i), P.getY(i), P.getZ(i)); }
}
/* ---- 腹腔鏡で直接は見えない構造：腹膜・腹膜前脂肪・腸間膜・後腹膜の下にある。
   本画面には描かず（腹膜越しの色と隆起として後腹膜・腹壁に描く）、体外図の小窓にだけ出す ---- */
const DEEP = ['aorta', 'ivc', 'ciaL', 'ciaR', 'civL', 'civR', 'eiaL', 'eiaR', 'eivL', 'eivR', 'ureL', 'ureR', 'ieaL', 'ieaR', 'ievL', 'ievR', 'ddL', 'ddR',
  'tesAL', 'tesVL', 'tesAR', 'tesVR', 'ingL', 'ingR', 'sma', 'smv', 'ima', 'imv', 'ica', 'icaC', 'icaI', 'rca', 'rcv', 'mca', 'mcv', 'lca', 'lcaA', 'lcaD', 'marg', 'sga', 'sgv',
  'appA', 'rgev', 'lgev', 'spa', 'spv', 'pv', 'bd', 'lga', 'pha', 'sar', 'blad', 'kidL', 'kidR', 'adrL', 'adrR', 'psL', 'psR', 'ilL', 'ilR', 'ipfL', 'ipfR'];
const deepMeshes = [];
for (const k of DEEP) { const o = ORG[k]; if (!o || !o.mesh) continue; o.deep = true; deepMeshes.push(o.mesh); const i = pickables.indexOf(o.mesh); if (i >= 0) pickables.splice(i, 1); }
/* ---- 小網：肝胃間膜と肝十二指腸間膜 ----
   Z-Anatomy の小網は1枚の膜で、門脈・総胆管はその 1〜1.5cm 背側にあり、膜に包まれていなかった。
   肝十二指腸間膜：肝門（肝の門脈・肝動脈・胆管の入口＝z≈−13.7）から十二指腸上部（z≈−10）までの、門脈三つ組を包む薄い鞘として作る（小網の右の自由縁）。
   肝胃間膜：小網のうち、肝十二指腸間膜の部分を除いた残り（肝と胃の小彎をつなぐ薄い膜）。 */
const LOMEN = {};
{
  const tri = ['pv', 'bd', 'pha'].map((k) => ORG[k].mesh.geometry.attributes.position);
  const Z0 = -13.7, Z1 = -9.9, NZ = 16, RS = 28, sec = [];
  for (let s = 0; s <= NZ; s++) {                        // 各高さで三つ組（肝の中へ入る右の枝は除く）を囲む楕円
    const z = Z0 + (Z1 - Z0) * s / NZ; let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
    // まず門脈と総胆管で中心を決め、固有肝動脈はその近く（肝門で左右に分かれて肝へ入る枝は除く）だけを含める
    for (const P of tri.slice(0, 2)) for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i); if (Math.abs(P.getZ(i) - z) > 0.6 || x < -3.6) continue; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    if (x0 < 8) { const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, P = tri[2];
      for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i); if (Math.abs(P.getZ(i) - z) > 0.6 || Math.abs(x - cx) > 2.2 || Math.abs(y - cy) > 1.6) continue; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } }
    // 太さは実物の範囲に：幅 約3cm、厚さ 約2cm まで
    sec.push(x0 < 8 ? { z, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, hw: Math.min(1.6, (x1 - x0) / 2 + 0.35), hh: Math.min(1.0, (y1 - y0) / 2 + 0.3) } : null);
  }
  for (let s = 0; s <= NZ; s++) if (!sec[s]) sec[s] = { ...(sec[s - 1] || sec.find(Boolean)), z: Z0 + (Z1 - Z0) * s / NZ };
  for (let it = 0; it < 2; it++) for (let s = 1; s < NZ; s++) for (const k of ['cx', 'cy', 'hw', 'hh']) sec[s][k] = (sec[s - 1][k] + sec[s][k] * 2 + sec[s + 1][k]) / 4;   // 高さ方向になめらかに
  const pos = [], col = [], idx = [], c = new THREE.Color(0xe9d2a6);
  for (const q of sec) for (let j = 0; j < RS; j++) { const a = j / RS * Math.PI * 2; pos.push(q.cx + Math.cos(a) * q.hw, q.cy + Math.sin(a) * q.hh, q.z); col.push(c.r, c.g, c.b); }
  for (let s = 0; s < NZ; s++) for (let j = 0; j < RS; j++) { const a = s * RS + j, b = s * RS + (j + 1) % RS; idx.push(a, b, a + RS, b, b + RS, a + RS); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); g.computeBoundingSphere();
  const mat = tissue(0xffffff, 2, { vessel: 0.2, side: THREE.DoubleSide, op: 0.92 });
  LOMEN.hd = new THREE.Mesh(g, mat); LOMEN.hd.userData = { key: 'lomenHD', ja: '肝十二指腸間膜（小網の右の自由縁）', en: 'Hepatoduodenal ligament' };
  organs.add(LOMEN.hd); pickables.push(LOMEN.hd); LOMEN.sec = sec;
  // 肝胃間膜：小網から、肝十二指腸間膜の範囲（三つ組を囲む楕円の右半分より右）を除く
  const at = (z) => sec[Math.round(clamp((z - Z0) / (Z1 - Z0), 0, 1) * NZ)];
  const lg = ORG.lomen.mesh.geometry, LP = lg.attributes.position, LI = lg.index.array, keep = [];
  for (let t = 0; t < LI.length; t += 3) { let cx = 0, cz = 0; for (let q = 0; q < 3; q++) { cx += LP.getX(LI[t + q]) / 3; cz += LP.getZ(LI[t + q]) / 3; }
    const q = at(cz); if (cz > Z0 - 0.3 && cz < Z1 + 0.3 && cx < q.cx + q.hw * 0.3) continue; keep.push(LI[t], LI[t + 1], LI[t + 2]); }
  lg.setIndex(keep); lg.computeBoundingSphere();
  ORG.lomen.ja = '肝胃間膜（小網）'; ORG.lomen.en = 'Hepatogastric ligament'; ORG.lomen.mesh.userData.ja = ORG.lomen.ja; ORG.lomen.mesh.userData.en = ORG.lomen.en; ORG.lomen.mesh.userData.key = 'lomen';
  LOMEN.inside = ['pv', 'pha', 'bd'].map((k) => ORG[k].mesh);   // 半透明にしたときだけ本画面に出す中身
}
function setHDClear(on) {                                 // 肝十二指腸間膜を半透明にして中の門脈・固有肝動脈・総胆管を見る
  LOMEN.clear = on; const m = LOMEN.hd.material; m.opacity = on ? 0.28 : 0.92; m.depthWrite = !on; m.needsUpdate = true;
  for (const v of LOMEN.inside) v.userData.show = on;
}
function wallBot(x, z) {
  const [xc, a, y0, y1] = prof(z), yc = y0 + 0.42 * (y1 - y0), bb = yc - y0;
  const u = Math.min(0.999, Math.abs((x - xc) / a));
  return yc - bb * Math.pow(1 - Math.pow(u, NE), 1 / NE);
}
/* ---- 後腹膜（壁側腹膜）：後腹膜の構造の上にかぶさる膜。下の血管・尿管・筋は隆起と透けた色でだけ分かる ----
   高さの格子：各格子で一番腹側にある構造の高さ＋被覆の厚さ。結腸（上行・下行）はこの膜に半分埋まり（後腹膜に固定）、
   S状結腸は膜の上に乗る（腸間膜をもつ）。 */
const RET = { x0: -16, z0: -11, d: 0.4, nx: 81, nz: 96 };
{
  const { x0, z0, d, nx, nz } = RET, N = nx * nz;
  const KIND = { aorta: 'art', ivc: 'vein', ciaL: 'art', ciaR: 'art', civL: 'vein', civR: 'vein', eiaL: 'art', eiaR: 'art', eivL: 'vein', eivR: 'vein', ureL: 'ure', ureR: 'ure',
    tesAL: 'art', tesAR: 'art', tesVL: 'vein', tesVR: 'vein', ddL: 'dd', ddR: 'dd', psL: 'mus', psR: 'mus', ilL: 'mus', ilR: 'mus', ipfL: 'mus', ipfR: 'mus',
    kidL: 'kid', kidR: 'kid', adrL: 'kid', adrR: 'kid', blad: 'blad' };
  // 色と、腹膜越しにどれだけ透けるか（腎は腎周囲脂肪が厚いのでほとんど透けない）
  const LOOK = { art: [0xd08a78, 0.45], vein: [0x7a6a92, 0.42], ure: [0xf2e6d0, 0.5], dd: [0xf4ecde, 0.55], mus: [0xb4685a, 0.3], kid: [0xb07860, 0.1], blad: [0xecd2bc, 0.3] };
  const keys = Object.keys(KIND).filter((k) => ORG[k] && ORG[k].mesh);
  const top = new Float32Array(N).fill(-1e9), topK = new Int16Array(N).fill(-1), cTop = new Float32Array(N).fill(-1e9), cMin = new Float32Array(N).fill(1e9), cSig = new Uint8Array(N);
  const cell = (x, z) => { const i = Math.round((x - x0) / d), j = Math.round((z - z0) / d); return i < 0 || j < 0 || i >= nx || j >= nz ? -1 : j * nx + i; };
  keys.forEach((k, ki) => { const P = ORG[k].mesh.geometry.attributes.position;
    for (let v = 0; v < P.count; v++) { const x = P.getX(v), y = P.getY(v), z = P.getZ(v);
      if (wallTop(x, z) - y < 2.5) continue;                                   // 前腹壁に埋まった部分は前腹壁側で扱う
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const g = cell(x + a * d, z + b * d); if (g >= 0 && y > top[g]) { top[g] = y; topK[g] = ki; } } } });
  for (const [k, sig] of [['colA', 0], ['colD', 0], ['colS2', 1], ['colS', 1]]) { const m = ORG[k].mesh, P = m.geometry.attributes.position, I = m.geometry.index.array;
    for (let t = 0; t < I.length; t++) { const v = I[t], g = cell(P.getX(v), P.getZ(v)); if (g < 0) continue; cTop[g] = Math.max(cTop[g], P.getY(v)); cMin[g] = Math.min(cMin[g], P.getY(v)); if (sig) cSig[g] = 1; } }
  // 包絡面：被覆の厚さを足して、ぼかす（膜越しには輪郭がなだらかになる）
  let H = new Float32Array(N);
  for (let g = 0; g < N; g++) H[g] = top[g] > -1e8 ? top[g] + 0.35 : -1e9;
  for (let it = 0; it < 3; it++) { const H2 = new Float32Array(N);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { let s = 0, w = 0, mx = -1e9;
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const ii = i + a, jj = j + b; if (ii < 0 || jj < 0 || ii >= nx || jj >= nz) continue; const h = H[jj * nx + ii]; if (h < -1e8) continue; s += h; w++; mx = Math.max(mx, h); }
      H2[j * nx + i] = w ? Math.max(s / w, mx - 0.25) : -1e9; }
    H = H2; }
  const Y = new Float32Array(N), ok = new Uint8Array(N), col = new Float32Array(N * 3), base = new THREE.Color(0xe4bca4), tmp = new THREE.Color();
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const g = j * nx + i, x = x0 + i * d, z = z0 + j * d, [xc, a] = prof(z);
    if (Math.abs(x - xc) > a * 0.97) continue; ok[g] = 1;
    const F = wallBot(x, z) + 0.25; let y = Math.max(F, H[g]);
    if (cTop[g] > -1e8 && cTop[g] >= top[g] - 1.5) y = Math.min(y, cSig[g] ? cMin[g] - 0.25 : (cMin[g] + cTop[g]) / 2);
    y = Math.max(y, F - 0.5);
    y = F + (y - F) * sm(-10.5, -6.5, z);                                       // 頭側（胃・横行結腸の裏）はなだらかに後腹壁へ
    Y[g] = y;
    tmp.copy(base);
    if (topK[g] >= 0 && top[g] > -1e8) { const [hex, s] = LOOK[KIND[keys[topK[g]]]], dep = y - top[g]; tmp.lerp(new THREE.Color(hex), s * Math.exp(-Math.max(0, dep - 0.3) / 0.45)); }
    col[3 * g] = tmp.r; col[3 * g + 1] = tmp.g; col[3 * g + 2] = tmp.b; }
  for (let it = 0; it < 3; it++) { const c2 = col.slice(), y2 = Y.slice();       // 透けた色はにじみ、結腸との境はなめらかに（格子の段が見えないように）
    for (let j = 1; j < nz - 1; j++) for (let i = 1; i < nx - 1; i++) { const g = j * nx + i; if (!ok[g]) continue; let sy = 0, w = 0; const s = [0, 0, 0];
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const gg = (j + b) * nx + i + a; if (!ok[gg]) continue; w++; sy += y2[gg]; for (let q = 0; q < 3; q++) s[q] += c2[3 * gg + q]; }
      for (let q = 0; q < 3; q++) col[3 * g + q] = s[q] / w; if (it < 2) Y[g] = sy / w; } }
  Object.assign(RET, { Y, ok, col, top, topK, keys });
  RET.y = (x, z) => { const fi = clamp((x - x0) / d, 0, nx - 1.001), fj = clamp((z - z0) / d, 0, nz - 1.001), i = Math.floor(fi), j = Math.floor(fj), a = fi - i, b = fj - j;
    return Y[j * nx + i] * (1 - a) * (1 - b) + Y[j * nx + i + 1] * a * (1 - b) + Y[(j + 1) * nx + i] * (1 - a) * b + Y[(j + 1) * nx + i + 1] * a * b; };
  RET.under = (x, z, y) => { const g = cell(x, z); if (g < 0 || topK[g] < 0 || y - top[g] > 1.6) return null; return ORG[keys[topK[g]]]; };
}

/* ---- 体位：小腸と大網は重力で低い側へ寄る ---- */
const POSES = [
  { n: '水平位', s: '水平', f: () => [0, 0, 0] },
  { n: '頭低位（トレンデレンブルグ）', s: '頭低', f: (x, y, z) => { const w = sm(-8, 10, z); return [0, -0.8 * w, -4.5 * w]; } },
  { n: '頭低位＋左下（右側を上げる）', s: '頭低左下', f: (x, y, z) => { const w = sm(-8, 10, z), u = 1 - sm(-3, 8, x); return [4.0 * u, -0.8 * w - 0.6 * u, -3.8 * w]; } },
  { n: '頭低位＋右下（左側を上げる）', s: '頭低右下', f: (x, y, z) => { const w = sm(-8, 10, z), u = sm(-8, 3, x); return [-4.0 * u, -0.8 * w - 0.6 * u, -3.8 * w]; } },
  { n: '頭高位（逆トレンデレンブルグ）', s: '頭高', f: (x, y, z) => { const w = 1 - sm(-10, 4, z); return [0, -0.8 * w, 3.0 * w]; } },
];
let pose = 0;

/* ---- 小腸：Z-Anatomy の小腸の中心線から作り直した管（漿膜・腸間膜） ---- */
const SI = { base: D.si.map((p) => V3(...p)), r: 1.3 };
SI.n = SI.base.length; SI.cur = SI.base.map(() => V3()); SI.tgt = SI.base.map(() => V3()); SI.dirty = true;
/* ループ同士のめり込みをほどく（交わる所に硬い継ぎ目ができていた）。
   離れた区間どうしを 2r 弱まで押し離し、隣どうしの間隔（＝腸の長さ）と滑らかさを保つ。両端（回盲部・十二指腸空腸曲）は固定。 */
SI.D = SI.r * 2 * 0.94; SI.skip = Math.ceil(SI.D * 2.4 / 0.6);
SI.rest = SI.base.slice(1).map((p, i) => p.distanceTo(SI.base[i]));
const _rv = V3();
function relaxSI(P, iters, home) {
  const n = P.length, D = SI.D, D2 = D * D, R = SI.rest, fixed = (i) => i < 3 || i > n - 4;
  for (let it = 0; it < iters; it++) {
    for (let i = 0; i < n; i++) { const a = P[i];
      for (let j = i + SI.skip; j < n; j++) { const b = P[j];
        const dx = b.x - a.x; if (dx > D || dx < -D) continue; const dy = b.y - a.y; if (dy > D || dy < -D) continue; const dz = b.z - a.z; if (dz > D || dz < -D) continue;
        const d2 = dx * dx + dy * dy + dz * dz; if (d2 >= D2 || d2 < 1e-8) continue;
        const d = Math.sqrt(d2), k = (D - d) / d * 0.4, fx = dx * k, fy = dy * k * 0.6, fz = dz * k;   // 上下へは控えめに逃がす
        if (!fixed(i)) { a.x -= fx; a.y -= fy; a.z -= fz; } if (!fixed(j)) { b.x += fx; b.y += fy; b.z += fz; }
      } }
    for (let i = 1; i < n; i++) { const a = P[i - 1], b = P[i]; _rv.subVectors(b, a); const d = _rv.length(); if (d < 1e-6) continue;
      const c = (d - R[i - 1]) / d * 0.5; if (!fixed(i - 1)) a.addScaledVector(_rv, c); if (!fixed(i)) b.addScaledVector(_rv, -c); }
    // 曲げの制限：急に折れると管の内側が自分自身にめり込んで折り目になる。1つおきの点の間隔に下限をつける（曲率半径 ≥ 約1.5cm）
    for (let i = 1; i < n - 1; i++) { const a = P[i - 1], b = P[i + 1]; _rv.subVectors(b, a); const d = _rv.length(), mn = (R[i - 1] + R[i]) * 0.975;
      if (d >= mn || d < 1e-6) continue; const c = (d - mn) / d * 0.5; if (!fixed(i - 1)) a.addScaledVector(_rv, c); if (!fixed(i + 1)) b.addScaledVector(_rv, -c); }
    for (let i = 1; i < n; i++) { const a = P[i - 1], b = P[i]; _rv.subVectors(b, a); const d = _rv.length(); if (d < 1e-6) continue;
      const c = (d - R[i - 1]) / d * 0.5; if (!fixed(i - 1)) a.addScaledVector(_rv, c); if (!fixed(i)) b.addScaledVector(_rv, -c); }
    for (let i = 3; i < n - 3; i++) { const p = P[i];
      if (home) p.lerp(home[i], 0.01);
      const fl = RET.y(p.x, p.z) + SI.r * 0.9; if (p.y < fl) p.y = fl;                 // 後腹膜より下へは沈まない
      const top = wallTop(p.x, p.z) - SI.r - 0.5; if (p.y > top) p.y = top; }
  }
  return P;
}
{ const home = SI.base.map((p) => p.clone()); relaxSI(SI.base, 80, home); }
const _sp = V3();
// 各点の近くにある「別のループ」の点（接する所を暗くするのに使う）
function contactLists(P) {
  const n = P.length, L = P.map(() => []), lim = (SI.D + SI.r * 1.4) ** 2;
  for (let i = 0; i < n; i++) for (let j = i + SI.skip; j < n; j++) if (P[i].distanceToSquared(P[j]) < lim) { L[i].push(j); L[j].push(i); }
  return L;
}
SI.mesh = new THREE.Mesh(new THREE.BufferGeometry(), tissue(0xffffff, 0, { vessel: 0.32, scale: 1.6 }));
SI.mesh.userData = { key: 'si', ja: '小腸（空腸・回腸）', en: 'Small intestine' }; organs.add(SI.mesh); pickables.push(SI.mesh);
const ROOT = [V3(...D.root[1]), V3(...D.root[0])];        // 十二指腸空腸曲 → 回盲部
ROOT[0].y = Math.min(ROOT[0].y, 2.4); ROOT[1].y = Math.min(ROOT[1].y, 1.6);
const MES = { M: 6 };
MES.mesh = new THREE.Mesh(new THREE.BufferGeometry(), tissue(0xffffff, 2, { vessel: 0.25, side: THREE.DoubleSide }));
MES.mesh.userData = { key: 'mes', ja: '小腸間膜', en: 'Mesentery' }; organs.add(MES.mesh); pickables.push(MES.mesh);
// 形が変わるたびに新しい形を作ると、GPU の静的なバッファを作り直すことになり 1フレーム 80ms 以上かかった。
// 最初に「頻繁に書き換える」バッファを作り、以降は中身だけ書き換える。当たり判定（BVH）は作り直さず refit で追従させる
// 書き換えるバッファは3組用意して順に使う。GPU がまだ前のフレームで使っているバッファへ書くと、描き終わるまで待たされた（1フレーム +25ms）
function ringAttrs(g, names) { g.userData.ring = { names, i: 0, sets: names.map((k) => { const a = g.attributes[k].setUsage(THREE.DynamicDrawUsage); return [a, a.clone(), a.clone()]; }) }; }
function nextAttrs(g) { const r = g.userData.ring; if (!r) return; r.i = (r.i + 1) % 3; r.names.forEach((k, j) => g.setAttribute(k, r.sets[j][r.i])); }
function updGeo(mesh, pos, col, idx) {
  let g = mesh.geometry;
  if (!g.userData.dyn) {
    g.dispose(); g = new THREE.BufferGeometry(); g.userData.dyn = true;
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3).setUsage(THREE.DynamicDrawUsage));
    g.setIndex(idx); g.computeVertexNormals(); g.attributes.normal.setUsage(THREE.DynamicDrawUsage); ringAttrs(g, ['position', 'color', 'normal']);
    g.computeBoundingSphere(); g.computeBoundsTree(); mesh.geometry = g; return;
  }
  nextAttrs(g); g.attributes.position.array.set(pos); g.attributes.color.array.set(col); g.attributes.position.needsUpdate = g.attributes.color.needsUpdate = true;
  g.computeVertexNormals(); g.computeBoundingSphere(); g.boundsTree.refit();
}
function buildSI() {
  const pts = SI.base.map((p, i) => p.clone().add(SI.cur[i]));
  if (pose !== 0 || SI.cur.some((c) => c.lengthSq() > 1e-4)) relaxSI(pts, SI.dirty ? 3 : SI.retract ? 40 : 14, null);   // 体位で寄ったループもめり込ませない
  const fast = SI.dirty && SI.col, CL = fast ? null : contactLists(pts), np = pts.length;   // 動いている間は、接する所の陰（重い）を前の結果のまま使う
  const curve = new THREE.CatmullRomCurve3(pts), seg = pts.length * 2, RS = 22;
  const pos = [], idx = [], base = new THREE.Color(0xc68c98); let col = [];
  // 平行移動フレーム（フレネ枠は変曲点で急にねじれ、輪が斜めに裂けたような継ぎ目になった）
  const FN = [], FB = [], nrm = V3(0, 1, 0);
  for (let i = 0; i <= seg; i++) {
    const T = curve.getTangentAt(i / seg).normalize();
    if (i === 0 && Math.abs(T.y) > 0.9) nrm.set(1, 0, 0);
    nrm.addScaledVector(T, -nrm.dot(T)).normalize(); FN.push(nrm.clone()); FB.push(V3().crossVectors(T, nrm));
  }
  for (let i = 0; i <= seg; i++) {
    const u = i / seg, c = curve.getPointAt(u), N = FN[i], B = FB[i];
    const rr = SI.r * (1 + 0.06 * Math.sin(u * 310) + 0.04 * Math.sin(u * 97));          // ところどころ太さが変わる（蠕動・内容物）
    for (let j = 0; j < RS; j++) {
      const a = (j / RS) * Math.PI * 2, nx = Math.cos(a), ny = Math.sin(a);
      const p = _sp.copy(c).addScaledVector(N, nx * rr).addScaledVector(B, ny * rr); pos.push(p.x, p.y, p.z);
      if (fast) continue;
      let shade = 0.78 + 0.22 * clamp((p.y - c.y) / rr * 0.5 + 0.6, 0, 1);                  // 下側は他のループに挟まれて暗い
      const ci = Math.round(u * (np - 1));                                                    // 別のループに接する所は、すきまに光が入らず暗い
      let g2 = 81; for (const j of CL[ci]) { const q = pts[j], dx = p.x - q.x, dy = p.y - q.y, dz = p.z - q.z, d2 = dx * dx + dy * dy + dz * dz; if (d2 < g2) g2 = d2; }
      shade *= 0.42 + 0.58 * sm(-0.1, 1.1, Math.sqrt(g2) - SI.r);
      col.push(base.r * shade, base.g * shade, base.b * shade);
    }
  }
  for (let i = 0; i < seg; i++) for (let j = 0; j < RS; j++) { const a = i * RS + j, b = i * RS + (j + 1) % RS, c = a + RS, d = b + RS; idx.push(a, b, c, b, d, c); }
  if (fast) col = SI.col; else SI.col = col;
  updGeo(SI.mesh, pos, col, idx);
  // 小腸間膜：根部から各ループの腸間膜縁へ扇状に広がる（空腸・回腸動静脈が通る）
  const M = MES.M, n = pts.length, mp = [], mc = [], mi = [], fat = new THREE.Color(0xd89a24), art = new THREE.Color(0xa8382c);
  for (let i = 0; i < n; i++) {
    const u = 1 - i / (n - 1), r = ROOT[0].clone().lerp(ROOT[1], u);              // 中心線は回盲部→十二指腸空腸曲の順
    const b = pts[i].clone().add(r.clone().sub(pts[i]).setLength(SI.r * 0.85));
    for (let m = 0; m <= M; m++) {
      const t = m / M, p = r.clone().lerp(b, t); p.y += Math.sin(Math.PI * t) * 0.8; mp.push(p.x, p.y, p.z);
      // 空腸・回腸動静脈は腸間膜の脂肪の中：露出した赤い筋ではなく、脂肪越しにうっすら透ける程度
      const v = (i % 5 === 0) ? 0.24 : (i % 5 === 1 || i % 5 === 4) ? 0.07 : 0, cc = fat.clone().lerp(art, v * (0.5 + 0.5 * t)); mc.push(cc.r, cc.g, cc.b);
    }
  }
  for (let i = 0; i < n - 1; i++) for (let m = 0; m < M; m++) { const a = i * (M + 1) + m, b = a + 1, c = a + M + 1, d = c + 1; mi.push(a, c, b, b, c, d); }
  updGeo(MES.mesh, mp, mc, mi);
}
buildSI();

/* ---- 大網：Z-Anatomy の大網を下垂（0）⇄ 頭側へめくった状態（1）で動かす ---- */
const HF = D.hf;
function hfAt(x, z) { const i = clamp((x - HF.x0) / HF.d, 0, HF.nx - 1.001), j = clamp((z - HF.z0) / HF.d, 0, HF.nz - 1.001), i0 = Math.floor(i), j0 = Math.floor(j), fi = i - i0, fj = j - j0, h = HF.h, nx = HF.nx;
  return h[j0 * nx + i0] * (1 - fi) * (1 - fj) + h[j0 * nx + i0 + 1] * fi * (1 - fj) + h[(j0 + 1) * nx + i0] * (1 - fi) * fj + h[(j0 + 1) * nx + i0 + 1] * fi * fj; }
const OM = { mesh: ORG.omen.mesh, a: 0, flipped: false, dirty: true };
ringAttrs(OM.mesh.geometry, ['position', 'normal']);   // 動くたびに書き換える（静的なバッファのままだと 1フレーム 85ms かかった）
{
  const P = OM.mesh.geometry.attributes.position, n = P.count;
  OM.hang = Float32Array.from(P.array); OM.flip = new Float32Array(P.array.length); OM.cur = new Float32Array(P.array.length); OM.tgt = new Float32Array(P.array.length);
  // 付着線：x ごとの最も頭側の z（胃の大彎・横行結腸）
  const bins = {}; for (let i = 0; i < n; i++) { const b = Math.round(P.getX(i)); bins[b] = Math.min(bins[b] ?? 1e9, P.getZ(i)); }
  OM.za = (x) => { const b0 = Math.floor(x), f = x - b0, a = bins[b0] ?? bins[b0 + 1] ?? -8, b = bins[b0 + 1] ?? a; return a + (b - a) * f; };
  // 小腸の上面の高さ（格子）を作り、大網が小腸を前から覆うように持ち上げる（2葉の厚みは保つ）
  const G = { x0: -16, z0: -12, d: 0.5, nx: 65, nz: 72 }, siTop = new Float32Array(G.nx * G.nz).fill(-1e9), omMin = new Float32Array(G.nx * G.nz).fill(1e9);
  for (const p of SI.base) { const R = SI.r + 0.2;
    for (let gi = Math.floor((p.x - R - G.x0) / G.d); gi <= Math.ceil((p.x + R - G.x0) / G.d); gi++) for (let gj = Math.floor((p.z - R - G.z0) / G.d); gj <= Math.ceil((p.z + R - G.z0) / G.d); gj++) {
      if (gi < 0 || gj < 0 || gi >= G.nx || gj >= G.nz) continue; const dx = G.x0 + gi * G.d - p.x, dz = G.z0 + gj * G.d - p.z, q = R * R - dx * dx - dz * dz;
      if (q > 0) siTop[gj * G.nx + gi] = Math.max(siTop[gj * G.nx + gi], p.y + Math.sqrt(q)); } }
  const gidx = (x, z) => { const gi = Math.round((x - G.x0) / G.d), gj = Math.round((z - G.z0) / G.d); return gi < 0 || gj < 0 || gi >= G.nx || gj >= G.nz ? -1 : gj * G.nx + gi; };
  for (let i = 0; i < n; i++) { const g = gidx(P.getX(i), P.getZ(i)); if (g >= 0) omMin[g] = Math.min(omMin[g], P.getY(i)); }
  let L = new Float32Array(G.nx * G.nz);
  for (let g = 0; g < L.length; g++) L[g] = siTop[g] > -1e8 && omMin[g] < 1e8 ? Math.max(0, siTop[g] + 0.55 - omMin[g]) : 0;
  for (let it = 0; it < 4; it++) { const L2 = new Float32Array(L.length);       // ぼかして滑らかなかぶさり方にする
    for (let gj = 0; gj < G.nz; gj++) for (let gi = 0; gi < G.nx; gi++) { let s0 = 0, w0 = 0, mx = L[gj * G.nx + gi];
      for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) { const ii = gi + a, jj = gj + b; if (ii < 0 || jj < 0 || ii >= G.nx || jj >= G.nz) continue; s0 += L[jj * G.nx + ii]; w0++; }
      L2[gj * G.nx + gi] = Math.max(mx, s0 / w0); } L = L2; }
  const Lat = (x, z) => { const fi = clamp((x - G.x0) / G.d, 0, G.nx - 1.001), fj = clamp((z - G.z0) / G.d, 0, G.nz - 1.001), i0 = Math.floor(fi), j0 = Math.floor(fj), a = fi - i0, b = fj - j0;
    return L[j0 * G.nx + i0] * (1 - a) * (1 - b) + L[j0 * G.nx + i0 + 1] * a * (1 - b) + L[(j0 + 1) * G.nx + i0] * (1 - a) * b + L[(j0 + 1) * G.nx + i0 + 1] * a * b; };
  for (let i = 0; i < n; i++) { const x = P.getX(i), z = P.getZ(i), w = sm(0.5, 3, z - OM.za(x)); let y = P.getY(i) + Lat(x, z) * w; y = Math.min(y, wallTop(x, z) - 0.45 - 1.6 * w); OM.hang[3 * i + 1] = y; P.setY(i, y); }
  OM.d = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = P.getX(i), y = OM.hang[3 * i + 1], z = P.getZ(i), za = OM.za(x), d = Math.max(0, z - za);
    OM.d[i] = d;
    const zf = za - d * 0.8, yf = Math.min(hfAt(x, zf) + 0.45 + (y - hfAt(x, z)) * 0.15, wallTop(x, zf) - 0.35);
    OM.flip[3 * i] = x; OM.flip[3 * i + 1] = d < 0.4 ? y : yf; OM.flip[3 * i + 2] = d < 0.4 ? z : zf;
  }
}
OM.mesh.material.forceSinglePass = true;                // 半透明の両面は既定で2回描かれ、重いシェーダーが倍の負担になった（49→19fps）
{ // 大網の模様の座標（静止時の x と、大彎の付着線からの距離）
  const n = OM.d.length, a = new Float32Array(n * 2); for (let i = 0; i < n; i++) { a[2 * i] = OM.hang[3 * i]; a[2 * i + 1] = OM.d[i]; }
  OM.mesh.geometry.setAttribute('aOm', new THREE.BufferAttribute(a, 2));
}
function setOmentum(f, quiet) { OM.flipped = f; if (!quiet) toast(f ? '大網を頭側へめくった' : '大網を戻した'); syncBar(); }
function updateOmentum(dt) {
  const ta = OM.flipped ? 1 : 0, da = ta - OM.a; let moving = Math.abs(da) > 1e-4;
  OM.a += Math.sign(da) * Math.min(Math.abs(da), dt * 0.8);
  const kk = 1 - Math.exp(-2.5 * dt);
  for (let i = 0; i < OM.cur.length; i++) { const dd = (OM.tgt[i] - OM.cur[i]) * kk; if (Math.abs(dd) > 1e-4) moving = true; OM.cur[i] += dd; }
  if (!moving && !OM.dirty) return;
  nextAttrs(OM.mesh.geometry);
  const P = OM.mesh.geometry.attributes.position, a = P.array, e = OM.a * OM.a * (3 - 2 * OM.a);
  for (let i = 0, n = P.count; i < n; i++) {
    const k = 3 * i, d = OM.d[i], lift = Math.sin(Math.PI * e) * Math.min(7, 1.0 + d * 0.45), wt = Math.min(1, d / 3);
    for (let q = 0; q < 3; q++) a[k + q] = OM.hang[k + q] + (OM.flip[k + q] - OM.hang[k + q]) * e + OM.cur[k + q] * (1 - e) * wt;
    a[k + 1] += lift;
    const top = wallTop(a[k], a[k + 2]) - 0.45; if (a[k + 1] > top) a[k + 1] = top;
  }
  P.needsUpdate = true; OM.mesh.geometry.computeVertexNormals(); OM.mesh.geometry.computeBoundingSphere();
  if (OM.mesh.geometry.boundsTree && (!moving || (OM.rf = (OM.rf || 0) + 1) % 6 === 0)) OM.mesh.geometry.boundsTree.refit();   // 当たり判定：動いている間は6フレームごと、止まったら必ず更新
  OM.dirty = moving;
}
/* 小腸をよける（助手が腸鉗子で骨盤から掻き出す）：骨盤側のループほど頭側・腹側（気腹でできた腹壁下の空間）・患者の右へ寄せ、
   S状結腸・膀胱・骨盤側壁を見えるようにする。頭側へ押し込むだけだとループが詰まって重なったため、腹側へ積み上げる */
const RETRACT = (x, y, z) => { const w = sm(-3, 12, z); return [-2.5 * w, 3.0 * w, -8.0 * w]; };
function setRetract(on, quiet) {
  SI.retract = on; setPose(pose, true);
  if (!quiet) toast(on ? '小腸を頭側へよけた（骨盤が見える）' : '小腸を戻した');
}
function setPose(i, quiet) {
  pose = i;
  SI.base.forEach((p, k) => { SI.tgt[k].set(...POSES[i].f(p.x, p.y, p.z)); if (SI.retract) SI.tgt[k].add(V3(...RETRACT(p.x, p.y, p.z))); });
  for (let k = 0, n = OM.hang.length / 3; k < n; k++) { const d = POSES[i].f(OM.hang[3 * k], OM.hang[3 * k + 1], OM.hang[3 * k + 2]); OM.tgt[3 * k] = d[0]; OM.tgt[3 * k + 1] = d[1] * 0.6; OM.tgt[3 * k + 2] = d[2] * 0.8; }
  SI.dirty = true;
  if (!quiet) toast(`体位：${POSES[i].n}`);
  syncBar();
}
let siT = 0;
function updateSI(dt) {
  if (!SI.dirty) return;
  const kk = 1 - Math.exp(-2.5 * dt); let moving = false;
  SI.cur.forEach((c, k) => { const d = SI.tgt[k].clone().sub(c); if (d.lengthSq() > 1e-6) moving = true; c.addScaledVector(d, kk); });
  SI.dirty = moving;
  siT -= dt; if (siT <= 0 || !moving) { buildSI(); siT = 0.15; }
}

/* ---- 腹壁 ---- */
const wallMat = tissue(0xffffff, 3, { vessel: 0.4, rough: 0.4, cc: 0.9, ccr: 0.14, side: THREE.DoubleSide, scale: 1 });
let wall;
{
  const NA = 160, zs = [], rings = [];
  for (let z = ZTOP; z <= ZBOT + 1e-6; z += 0.5) zs.push(z);
  const ring = (z, s) => {
    const [xc, a, y0, y1] = prof(z), yc = y0 + 0.42 * (y1 - y0), bt = y1 - yc, bb = yc - y0, pts = [];
    for (let j = 0; j < NA; j++) {
      const th = (j / NA) * Math.PI * 2, c = Math.cos(th), sn = Math.sin(th);
      pts.push(xc + s * a * Math.sign(c) * Math.pow(Math.abs(c), 2 / NE), yc + s * (sn >= 0 ? bt : bb) * Math.sign(sn) * Math.pow(Math.abs(sn), 2 / NE), z);
    }
    return pts;
  };
  for (let k = 6; k >= 1; k--) { const s = Math.sqrt(1 - (k / 6.5) ** 2); rings.push(ring(ZTOP, s).map((v, i) => (i % 3 === 2 ? ZTOP - (k / 6) * 3.2 : v))); }
  for (const z of zs) rings.push(ring(z, 1));
  for (let k = 1; k <= 6; k++) { const s = Math.sqrt(1 - (k / 6.5) ** 2); rings.push(ring(ZBOT, s).map((v, i) => (i % 3 === 2 ? ZBOT + (k / 6) * 2.4 : v))); }
  const pos = [], idx = [], col = [], c0 = new THREE.Color(0xe0ada0);
  rings.forEach((r) => { pos.push(...r); for (let j = 0; j < r.length / 3; j++) col.push(c0.r, c0.g, c0.b); });
  /* 腹膜前腔の構造を腹膜越しに：下腹壁動静脈（外側臍ひだの隆起になる）、精管・精巣動静脈（内鼠径輪へ集まる）。
     血管そのものは描かず、壁側腹膜の色のにじみと、なだらかな隆起で表す */
  {
    const AK = { ieaL: 'art', ieaR: 'art', ievL: 'vein', ievR: 'vein', ddL: 'dd', ddR: 'dd', tesAL: 'art', tesAR: 'art', tesVL: 'vein', tesVR: 'vein' };
    const AC = { art: [new THREE.Color(0xc87262), 0.42], vein: [new THREE.Color(0x6c6492), 0.5], dd: [new THREE.Color(0xf4ecde), 0.5] };
    const grid = new Map(), key = (x, z) => Math.floor(x) + ',' + Math.floor(z);
    for (const [k, kind] of Object.entries(AK)) { if (!ORG[k] || !ORG[k].mesh) continue; const P = ORG[k].mesh.geometry.attributes.position, fold = k.startsWith('ie');
      for (let v = 0; v < P.count; v += 2) { const x = P.getX(v), y = P.getY(v), z = P.getZ(v), dep = wallTop(x, z) - y; if (dep > 3) continue;
        const kk = key(x, z); if (!grid.has(kk)) grid.set(kk, []); grid.get(kk).push(x, z, Math.max(0, dep - 0.2), kind === 'art' ? 0 : kind === 'vein' ? 1 : 2, fold ? 1 : 0); } }
    const KS = ['art', 'vein', 'dd'], ringP = [];
    for (const k of ['ddL', 'ddR']) { const P = ORG[k].mesh.geometry.attributes.position; let bi = 0, by = -1e9; for (let i = 0; i < P.count; i++) if (P.getY(i) > by) { by = P.getY(i); bi = i; } ringP.push([P.getX(bi), P.getZ(bi)]); }
    const cc = new THREE.Color();
    /* 臍ひだ：腹膜の下の索が腹膜を持ち上げた、控えめな隆起（太い索が腹膜から突き出すのではない）。
       盛り上がりは一律にしない：内側臍ひだ（臍動脈索）＞正中臍ひだ（尿膜管索）＞外側臍ひだ（下腹壁動静脈）。
       内側は膀胱の外側を下って骨盤へ、正中は膀胱の頂へ、外側は内鼠径輪の内側を上る（外側は下の血管データの位置から）。 */
    const BLz = ORG.blad.anchor.z, fpath = (x0, z0, x1, z1, bow) => { const p = []; for (let i = 0; i <= 60; i++) { const t = i / 60; p.push([x0 + (x1 - x0) * t + bow * Math.sin(Math.PI * t), z0 + (z1 - z0) * t, t]); } return p; };
    const FOLDS = [{ p: fpath(0, 1.0, 0, BLz - 1.5, 0), h: 0.2, s2: 0.25, c: new THREE.Color(0xecd6c6) }];
    for (const s of [-1, 1]) FOLDS.push({ p: fpath(0.5 * s, 1.0, 4.6 * s, BLz + 0.5, 0.9 * s), h: 0.34, s2: 0.4, c: new THREE.Color(0xeedacb) });
    for (let v = 0; v < pos.length / 3; v++) { const x = pos[3 * v], y = pos[3 * v + 1], z = pos[3 * v + 2]; if (Math.abs(wallTop(x, z) - y) > 0.05) continue;
      let fdy = 0; const fc = [];
      for (const F of FOLDS) { let d2 = 1e9, tt = 0; for (const [px, pz, t] of F.p) { const e = (px - x) ** 2 + (pz - z) ** 2; if (e < d2) { d2 = e; tt = t; } }
        if (d2 > 4) continue; const w = Math.exp(-d2 / F.s2) * sm(0, 0.12, tt) * (1 - 0.6 * sm(0.82, 1, tt)); fdy -= F.h * w; fc.push([F.c, 0.35 * w]); }
      const inf = [0, 0, 0]; let ridge = 0;
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const L = grid.get(key(x + a, z + b)); if (!L) continue;
        for (let q = 0; q < L.length; q += 5) { const dx = L[q] - x, dz = L[q + 1] - z, w = Math.exp(-(dx * dx + dz * dz) / 0.16) * Math.exp(-L[q + 2] / 1.0);
          if (w > inf[L[q + 3]]) inf[L[q + 3]] = w; if (L[q + 4]) ridge = Math.max(ridge, Math.exp(-(dx * dx + dz * dz) / 0.7)); } }
      cc.copy(c0); KS.forEach((s, i) => cc.lerp(AC[s][0], AC[s][1] * inf[i])); for (const [c2, w] of fc) cc.lerp(c2, w);
      let dy = -0.15 * ridge + fdy;                                              // 外側臍ひだ：下腹壁動静脈が腹膜をわずかに持ち上げる（3つの中でいちばん低い）
      for (const [rx, rz] of ringP) { const r = Math.hypot(x - rx, z - rz); if (r < 1.2) { const w = (1 - r / 1.2) ** 2; dy += 0.3 * w; cc.multiplyScalar(1 - 0.22 * w); } }   // 内鼠径輪：浅いくぼみ
      pos[3 * v + 1] = y + dy; col[3 * v] = cc.r; col[3 * v + 1] = cc.g; col[3 * v + 2] = cc.b; }
  }
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < NA; j++) { const a = i * NA + j, b = i * NA + ((j + 1) % NA), c = (i + 1) * NA + j, d = (i + 1) * NA + ((j + 1) % NA); idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  wall = new THREE.Mesh(g, wallMat); wall.userData = { key: 'wall', ja: '腹壁（壁側腹膜）', en: 'Parietal peritoneum' }; scene.add(wall); pickables.push(wall);
}
{ // 後腹膜の膜（高さの格子から面を作る）
  const { x0, z0, d, nx, nz, Y, ok, col } = RET, pos = new Float32Array(nx * nz * 3), idx = [];
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const g = j * nx + i; pos[3 * g] = x0 + i * d; pos[3 * g + 1] = Y[g]; pos[3 * g + 2] = z0 + j * d; }
  for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, b = a + 1, c = a + nx, e = c + 1; if (ok[a] && ok[b] && ok[c] && ok[e]) idx.push(a, c, b, b, c, e); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); g.computeBoundingSphere();
  RET.mesh = new THREE.Mesh(g, tissue(0xffffff, 6, { vessel: 0.22, scale: 1 })); RET.mesh.userData = { key: 'ret', ja: '後腹膜（壁側腹膜）', en: 'Posterior parietal peritoneum' };
  organs.add(RET.mesh); pickables.push(RET.mesh);
}
{ // 結腸ひも：帯が結腸の表面から 0.1〜0.15cm 浮いていて、隙間から奥の暗がりが黒い筋に見えた。結腸の面へ寄せる（厚みは 4 割に）
  const cols = ['colA', 'colT', 'colD', 'colS'].map((k) => ORG[k] && ORG[k].mesh).filter(Boolean), v = V3(), tgt = {};
  for (const c of cols) if (!c.geometry.boundsTree) c.geometry.computeBoundsTree();
  for (const k of ['tFree', 'tMeso', 'tOm']) { const m = ORG[k] && ORG[k].mesh; if (!m) continue; const P = m.geometry.attributes.position;
    for (let i = 0; i < P.count; i++) { v.set(P.getX(i), P.getY(i), P.getZ(i)); let best = null, bd = 0.8;
      for (const c of cols) { const r = c.geometry.boundsTree.closestPointToPoint(v, tgt); if (r && r.distance < bd) { bd = r.distance; best = r.point.clone(); } }
      if (!best) continue; const nd = 0.015 + 0.4 * bd; v.sub(best).setLength(nd).add(best); P.setXYZ(i, v.x, v.y, v.z); }
    P.needsUpdate = true; m.geometry.computeVertexNormals(); m.geometry.computeBoundingSphere(); if (m.geometry.boundsTree) m.geometry.computeBoundsTree(); }
}
const solids = [...pickables];
const wallPt = (x, z, inset = 0.12) => V3(x, wallTop(x, z) - inset, z);

/* ---- 腹壁の指標（作図）：肝円索・肝鎌状間膜・正中／内側臍ひだ・内鼠径輪 ---- */
const marks = new THREE.Group(); scene.add(marks);
const colorize = (g, hex) => { const n = g.attributes.position.count, c = new THREE.Color(hex), a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[3 * i] = c.r; a[3 * i + 1] = c.g; a[3 * i + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
const tube = (pts, r, hex, type, info) => { const m = new THREE.Mesh(colorize(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 64, r, 12), hex), tissue(0xffffff, type, { vessel: 0.2 })); if (info) { m.userData = info; pickables.push(m); } marks.add(m); return m; };
const along = (x0, z0, x1, z1, n = 16, inset = 0.12, bow = 0) => { const p = []; for (let i = 0; i <= n; i++) { const t = i / n; p.push(wallPt(x0 + (x1 - x0) * t + bow * Math.sin(Math.PI * t), z0 + (z1 - z0) * t, inset)); } return p; };
const UMB = wallPt(0, 0, 0);
const LT = (() => { const v = ORG.liver.mesh.geometry.attributes.position; let best = null, s = -1e9;
  for (let i = 0; i < v.count; i++) { const x = v.getX(i), y = v.getY(i), z = v.getZ(i); const sc = z - Math.abs(x + 0.8) * 1.6 + y * 0.3; if (y > 3 && sc > s) { s = sc; best = V3(x, y, z); } } return best; })();
const teresPts = [];
// 肝円索：臍から肝鎌状間膜の自由縁の中を通って肝の臍静脈索切痕へ。臍の近くは腹壁にほぼ沿って細く（臍部ポートの視野をふさがない）、
// 頭側へ行くほど腹壁から離れて肝へ下り、まわりの脂肪で少し太くなる
for (let i = 0; i <= 20; i++) { const t = i / 20, z = -1.5 + (LT.z + 1.5) * t, x = -0.3 + (LT.x + 0.3) * t, yW = wallTop(x, z) - 0.3, yL = LT.y + 0.3;
  teresPts.push(V3(x, yW + (yL - yW) * Math.pow(sm(0.3, 1.0, t), 1.4), z)); }
{
  const curve = new THREE.CatmullRomCurve3(teresPts), TS = 64, RS = 12, g = new THREE.TubeGeometry(curve, TS, 1, RS), P = g.attributes.position, c = V3();
  for (let i = 0; i <= TS; i++) { const u = i / TS, r = 0.12 + 0.2 * sm(0.0, 0.6, u); curve.getPointAt(u, c);
    for (let j = 0; j <= RS; j++) { const k = i * (RS + 1) + j; P.setXYZ(k, c.x + (P.getX(k) - c.x) * r, c.y + (P.getY(k) - c.y) * r, c.z + (P.getZ(k) - c.z) * r); } }
  g.computeVertexNormals(); colorize(g, 0xf0cf8c);
  const m = new THREE.Mesh(g, tissue(0xffffff, 2, { vessel: 0.15 })); m.userData = { key: 'teres', ja: '肝円索（臍静脈の遺残）', en: 'Ligamentum teres' }; pickables.push(m); marks.add(m);
}
{
  const pos = [], idx = [], col = [], c = new THREE.Color(0xf0d0b4);
  teresPts.forEach((p) => { const w = wallPt(p.x, p.z, 0.05); pos.push(p.x, p.y, p.z, w.x, w.y, w.z); });
  for (let i = 1; i <= 8; i++) { const z = LT.z - (i / 8) * 6, x = LT.x - 0.3 * (i / 8), w = wallPt(x, z, 0.05), yl = LT.y + 0.3 + i * 0.25; pos.push(x, Math.min(yl, w.y - 0.3), z, w.x, w.y, w.z); }
  for (let i = 0; i < pos.length / 3; i++) col.push(c.r, c.g, c.b);
  for (let i = 0; i < pos.length / 6 - 1; i++) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, tissue(0xffffff, 3, { vessel: 0.25, side: THREE.DoubleSide, op: 0.6 })); m.material.depthWrite = false;
  m.userData = { key: 'falci', ja: '肝鎌状間膜', en: 'Falciform ligament' }; marks.add(m); pickables.push(m);
}
const BL = ORG.blad.anchor;
tube(along(0, 1.0, 0, BL.z - 1.5, 18, 0.2), 0.26, 0xe2b9a6, 3, { key: 'median', ja: '正中臍ひだ（尿膜管）', en: 'Median umbilical fold' }).visible = false;   // 隆起は腹壁に作った。名前を出す当たり判定だけ残す
const RINGS = {};
for (const s of [-1, 1]) {
  tube(along(0.5 * s, 1.0, 4.6 * s, BL.z + 0.5, 18, 0.2, 0.9 * s), 0.28, 0xe2b9a6, 3, { key: 'medial' + s, ja: (s < 0 ? '右' : '左') + 'の内側臍ひだ（臍動脈索）', en: 'Medial umbilical fold' }).visible = false;
  // 内鼠径輪：精管が腹壁に入るところ（精管の最も腹側の点）
  const dd = ORG[s < 0 ? 'ddR' : 'ddL'].mesh.geometry.attributes.position; let bi = 0, by = -1e9;
  for (let i = 0; i < dd.count; i++) if (dd.getY(i) > by) { by = dd.getY(i); bi = i; }
  const rp = V3(dd.getX(bi), dd.getY(bi), dd.getZ(bi)), ring = wallPt(rp.x, rp.z, 0.16);
  const r = new THREE.Mesh(new THREE.CircleGeometry(0.85, 28), new THREE.MeshStandardMaterial({ color: 0x2a0d0a, roughness: 0.9, transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false }));
  r.visible = false;                                    // 穴ではない：腹壁の浅いくぼみとして腹壁側に描いた（名前を出すための当たり判定だけ残す）
  r.position.copy(ring); r.lookAt(V3(0, 1.5, 6)); r.userData = { key: 'ring' + s, ja: (s < 0 ? '右' : '左') + 'の内鼠径輪', en: 'Deep inguinal ring' }; marks.add(r); pickables.push(r);
  RINGS[s] = ring;
}

/* ================= スコープ ================= */
const PORTS = [
  { name: '臍部', p: UMB.clone(), yaw: 0, pitch: 0.42, depth: 3 },
  { name: '左側腹部', p: wallPt(9.5, -2.0, 0), yaw: -1.25, pitch: 0.22, depth: 1.5 },
  { name: '心窩部', p: wallPt(-0.6, -15.5, 0), yaw: Math.PI, pitch: 0.55, depth: 3 },
];
// いまスコープを入れている空間（腹腔／胸腔）。胸腔鏡（src/vats.js）はこれを差し替える。
// up：画面の上になる向き（手術台で天井の向き）、fwd：ヨー0・ピッチ0のときの軸（頭側）。ピッチを増やすと up の逆（床の側）へ傾く
const W = { kind: 'abd', scene, ports: PORTS, solids, pickables, wall, up: V3(0, 1, 0), fwd: V3(0, 0, -1), pmin: -0.05, pmax: 1.52 };
const S = { port: 0, yaw: 0, pitch: 0.42, depth: 3, phi: 0, ty: 0, tp: 0.42, td: 3, tphi: 0, ob: Math.PI / 6, inv: false, contact: 0 };
const _ax = V3(), _tip = V3(), _vw = V3(), _up = V3(), _rt = V3();
const _sd = V3();
const axisOf = (yaw, pitch, out) => { _sd.crossVectors(W.fwd, W.up);
  return out.copy(W.fwd).multiplyScalar(Math.cos(pitch) * Math.cos(yaw)).addScaledVector(_sd, Math.cos(pitch) * Math.sin(yaw)).addScaledVector(W.up, -Math.sin(pitch)); };
function setPort(i, quiet) { const P = W.ports[i]; S.port = i; S.yaw = S.ty = P.yaw; S.pitch = S.tp = P.pitch; S.depth = S.td = P.depth; S.phi = S.tphi = 0; if (!quiet) toast(`ポート：${P.name}`); syncBar(); }
const ray = new THREE.Raycaster();
const keys = new Set(); let slow = false;
function scopeInput(dt) {
  const f = slow ? 0.35 : 1, ang = 0.6 * f * dt, lin = 5 * f * dt, h = S.inv ? -1 : 1;
  if (keys.has('KeyW')) S.tp -= ang; if (keys.has('KeyS')) S.tp += ang;
  if (keys.has('KeyA')) S.ty -= ang * h; if (keys.has('KeyD')) S.ty += ang * h;
  if (keys.has('KeyQ')) S.td += lin; if (keys.has('KeyE')) S.td -= lin;
  if (keys.has('KeyZ')) S.tphi -= 1.4 * f * dt; if (keys.has('KeyC')) S.tphi += 1.4 * f * dt;
  S.tp = clamp(S.tp, W.pmin, W.pmax); S.td = clamp(S.td, 0.5, 28);
}
let touchT = 0, colT = 0;
function updateScope(dt, t) {
  const k = 1 - Math.exp(-10 * dt);
  S.yaw += (S.ty - S.yaw) * k; S.pitch += (S.tp - S.pitch) * k; S.phi += (S.tphi - S.phi) * k;
  const port = W.ports[S.port].p; axisOf(S.yaw, S.pitch, _ax);
  colT -= dt;
  if (colT <= 0) {                                   // 先端が臓器・腹壁に当たるところまでしか入らない
    colT = 0.05;
    ray.set(port.clone().addScaledVector(_ax, 0.3), _ax); ray.far = 40;
    const h = ray.intersectObjects(live(W.solids), false).find((x) => x.object !== W.wall || x.distance > 0.6);
    S.lim = h ? h.distance + 0.3 - 0.7 : 28;
  }
  if (S.td > S.lim) { if ((keys.has('KeyQ') || pinch || pushT > 0) && S.td - S.lim > 0.25 && touchT <= 0) { S.contact++; touchT = 2.4; toast('レンズが臓器に触れた — 視野がくもった', 'warn'); } S.td = Math.max(0.5, S.lim); }
  S.depth += (S.td - S.depth) * k;
  _tip.copy(port).addScaledVector(_ax, S.depth);
  _up.copy(W.up).addScaledVector(_ax, -_ax.dot(W.up)); if (_up.lengthSq() < 1e-4) _up.copy(W.fwd); _up.normalize();
  _rt.crossVectors(_ax, _up).normalize();
  _vw.copy(_ax).multiplyScalar(Math.cos(S.ob)).addScaledVector(_up, -Math.cos(S.phi) * Math.sin(S.ob)).addScaledVector(_rt, Math.sin(S.phi) * Math.sin(S.ob)).normalize();
  // 助手が持つスコープのわずかな揺れ（呼吸・手ぶれ）
  camera.position.copy(_tip).add(V3(Math.sin(t * 0.7) * 0.03 + Math.sin(t * 2.3) * 0.008, Math.sin(t * 0.25) * 0.05 + Math.sin(t * 1.9 + 1) * 0.01, Math.sin(t * 0.25 + 0.5) * 0.03));
  camera.up.copy(_up); camera.lookAt(camera.position.clone().add(_vw));
  scopeLight.position.copy(camera.position).addScaledVector(_up, 0.15); scopeLight.target.position.copy(camera.position).addScaledVector(_vw, 10);
  scopeLight2.position.copy(camera.position).addScaledVector(_up, -0.15);
  touchT = Math.max(0, touchT - dt); pushT = Math.max(0, pushT - dt);
  LapCam.uniforms.uSmear.value = touchT > 0 ? Math.min(1, touchT / 1.4) : 0;
}

/* ================= 体外図 ================= */
const ext = new THREE.Group(); scene.add(ext); ext.visible = false;
ext.add(new THREE.Mesh(wall.geometry, new THREE.MeshStandardMaterial({ color: 0x9fb4ff, transparent: true, opacity: 0.12, depthWrite: false })));
const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 1, 12), new THREE.MeshStandardMaterial({ color: 0x4ade80, emissive: 0x1d6b3a }));
const rodOut = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 1, 12), new THREE.MeshStandardMaterial({ color: 0xcfd4db, metalness: 0.6, roughness: 0.3 }));
const cone = new THREE.Mesh(new THREE.ConeGeometry(2.6, 6, 24, 1, true), new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false }));
const portDots = PORTS.map((P) => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.45, 12, 8), new THREE.MeshBasicMaterial({ color: 0xa78bfa })); m.position.copy(P.p); ext.add(m); return m; });
ext.add(rod, rodOut, cone);
const UPV = V3(0, 1, 0);
function setCyl(m, a, b) { const d = b.clone().sub(a), L = d.length(); m.position.copy(a).addScaledVector(d, 0.5); m.scale.set(1, Math.max(L, 1e-3), 1); m.quaternion.setFromUnitVectors(UPV, d.normalize()); }
let extView = 0;
const EXT_VIEWS = [{ p: V3(-62, 34, 2), n: '右側から（患者の右に立つ）' }, { p: V3(0, 66, 2), n: '真上から（腹側）' }, { p: V3(-22, 26, 56), n: '足側から' }];
function drawExt() {
  const port = PORTS[S.port].p; setCyl(rod, port, _tip); setCyl(rodOut, port, port.clone().addScaledVector(_ax, -14));
  cone.position.copy(_tip).addScaledVector(_vw, 3); cone.quaternion.setFromUnitVectors(V3(0, -1, 0), _vw);
  portDots.forEach((m, i) => m.material.color.setHex(i === S.port ? 0x4ade80 : 0x8a84b8));
  extCam.position.copy(EXT_VIEWS[extView].p); extCam.up.set(0, extView === 1 ? 0 : 1, extView === 1 ? -1 : 0); extCam.lookAt(0, 1, 0);
  $('insetCap').textContent = TOUCH ? '外から見たスコープ' : '体の外から見たスコープ · ' + EXT_VIEWS[extView].n;
}

/* ================= 方向表示・ラベル・中心の構造 ================= */
const DIRS = [{ n: '頭側', d: V3(0, 0, -1) }, { n: '尾側', d: V3(0, 0, 1) }, { n: '患者の右', d: V3(-1, 0, 0) }, { n: '患者の左', d: V3(1, 0, 0) }, { n: '腹壁側', d: V3(0, 1, 0) }, { n: '背側', d: V3(0, -1, 0) }];
const dirEls = DIRS.map((x) => { const e = document.createElement('div'); e.className = 'dir'; e.textContent = x.n; $('dirs').appendChild(e); return e; });
function toScreen(p) { const v = p.clone().project(camera); return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight, z: v.z }; }
function drawDirs() {
  const c = camera.position.clone().addScaledVector(_vw, 8), s0 = toScreen(c);
  DIRS.forEach((x, i) => {
    const s1 = toScreen(c.clone().addScaledVector(x.d, 1.2)); let dx = s1.x - s0.x, dy = s1.y - s0.y; const L = Math.hypot(dx, dy), e = dirEls[i];
    if (L < 18 || s1.z > 1) { e.style.display = 'none'; return; }
    dx /= L; dy /= L; const rx = innerWidth * 0.5 - (TOUCH ? 48 : 70), ry = innerHeight * 0.5 - (TOUCH ? 100 : 40), kk = Math.min(rx / Math.abs(dx || 1e-6), ry / Math.abs(dy || 1e-6));
    e.style.display = ''; e.style.left = innerWidth / 2 + dx * kk + 'px'; e.style.top = innerHeight / 2 + dy * kk + 'px'; e.style.opacity = clamp((L - 18) / 40, 0.25, 1);
  });
}
const _c = new THREE.Vector2(0, 0);
let centerObj = null, expoT = 1;
function senseCenter() {
  ray.setFromCamera(_c, camera); ray.far = 60;
  const h = ray.intersectObjects(live(W.pickables), false)[0];
  centerObj = h ? h.object : null;
  let ja = centerObj ? centerObj.userData.ja : '', en = centerObj ? centerObj.userData.en : '';
  if (centerObj && centerObj.userData.under) { const u = centerObj.userData.under(h); if (u) { ja = u.ja; en = u.en; } }   // 胸腔鏡：膜の下にある構造の名前
  if (centerObj === RET.mesh) { const u = RET.under(h.point.x, h.point.z, h.point.y); if (u) { ja = `後腹膜越しに${u.ja}`; en = `${u.en} (under peritoneum)`; } }
  $('center').innerHTML = centerObj ? `${ja}<small>${en} · ${h.distance.toFixed(1)} cm</small>` : '';
}
/* 内視鏡の自動露出（AGC）：画面の9点（中央を重く）へレイを飛ばし、距離・面の向き・組織の明るさから映る明るさを見積もる。
   中央重点の平均で全体を合わせ、いちばん明るい点が飛ばないよう上限をかける。
   （以前は縮小画面を描いて GPU から読み出していたが、読み出しのたびに描画が止まり 57→20fps に落ちたのでやめた） */
const ALB = { liver: 0.13, spleen: 0.12, gb: 0.25, omen: 0.86, mes: 0.84, mapp: 0.84, mcol: 0.84, lomen: 0.8, teres: 0.75, falci: 0.6, wall: 0.5, ret: 0.55, si: 0.42 };
const AGC = { target: 0.22, corr: 1, mt: 0, px: new Uint8Array(4), meas: 0, clip: 0, key: 0.0375, hi: 0.08, pts: [[0, 0, 3]], L: [], i: 0, mean: 0, max: 0 };
for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; AGC.pts.push([Math.cos(a) * 0.42, Math.sin(a) * 0.42, 1]); }
const _ag = new THREE.Vector2(), _fn = V3(), agRay = new THREE.Raycaster(); agRay.firstHitOnly = true;
function agcStep() {
  for (let s = 0; s < 3; s++) {                          // 1フレームに3本ずつ（9点を3フレームで一巡）
    const i = AGC.i++ % AGC.pts.length; _ag.set(AGC.pts[i][0], AGC.pts[i][1]);
    agRay.setFromCamera(_ag, camera); agRay.far = 60;
    const h = agRay.intersectObjects(W.pickables.filter((m) => m.geometry.boundsTree && !m.userData.off), false)[0];   // 動いている最中（空間分割なし）の物は飛ばす
    let L = 0;
    if (h) { _fn.copy(h.face.normal).transformDirection(h.object.matrixWorld);
      L = (ALB[h.object.userData.key] ?? 0.5) * Math.max(0.2, Math.abs(_fn.dot(agRay.ray.direction))) / Math.pow(Math.max(0.5, h.distance), 1.55); }
    AGC.L[i] = L;
  }
  let sw = 0, sl = 0, mx = 0; AGC.pts.forEach((p, i) => { const l = AGC.L[i] ?? 0; sw += p[2]; sl += p[2] * l; mx = Math.max(mx, l); });
  AGC.mean = sl / sw; AGC.max = mx;
  expoT = clamp(Math.min(AGC.key / (AGC.mean + 1e-5), AGC.hi / (mx + 1e-5)) * AGC.corr, 0.01, 5);
}
/* 実測による補正：上の見積りは組織の反射率と距離だけを使い、表面下散乱・照り返しを含まないので、場面によって
   画面の明るさが大きくずれた（中央の線形輝度 0.03〜0.53。参考の腹腔鏡画像は 0.16〜0.35）。
   描いた画面の中央付近 25 点の明るさを 0.2 秒ごとに読み、目標との比で補正係数をゆっくり動かす。白飛びが多いときは下げる */
function agcMeasure(dt) {
  AGC.mt -= dt; if (AGC.mt > 0) return; AGC.mt = 0.2;
  const gl = renderer.getContext(), W0 = gl.drawingBufferWidth, H0 = gl.drawingBufferHeight, px = AGC.px;
  renderer.setRenderTarget(null);
  let s = 0, n = 0, clip = 0;
  for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) {
    gl.readPixels(Math.round(W0 / 2 + i * 0.11 * H0), Math.round(H0 / 2 + j * 0.11 * H0), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    s += 0.2126 * (px[0] / 255) ** 2.2 + 0.7152 * (px[1] / 255) ** 2.2 + 0.0722 * (px[2] / 255) ** 2.2; n++;
    if (Math.max(px[0], px[1], px[2]) > 250) clip++; }
  AGC.meas = s / n; AGC.clip = clip / n;
  let r = AGC.target / Math.max(AGC.meas, 0.004); if (AGC.clip > 0.12) r = Math.min(r, 0.7);
  AGC.corr = clamp(AGC.corr * Math.pow(r, 0.45), 0.2, 5);
}
let showLabels = false; const labelEls = {};
function drawLabels() {
  const box = $('labels');
  if (!showLabels) { box.innerHTML = ''; for (const k in labelEls) delete labelEls[k]; return; }
  const list = W.labels ? W.labels() : Object.entries(ORG).filter(([k, o]) => o.mesh && !o.deep && !o.mesh.userData.off && !['tFree', 'tMeso', 'tOm'].includes(k)).map(([k, o]) => ({ k, ja: o.ja, p: o.anchor, m: o.mesh }));
  if (!W.labels) list.push({ k: 'si', ja: '小腸', p: SI.base[Math.floor(SI.n / 2)].clone().add(V3(0, SI.r, 0)), m: SI.mesh }, { k: 'teres', ja: '肝円索', p: teresPts[8], m: null }, { k: 'ringR', ja: '右内鼠径輪', p: RINGS[-1], m: null }, { k: 'ringL', ja: '左内鼠径輪', p: RINGS[1], m: null });
  for (const L of list) {
    let e = labelEls[L.k]; if (!e) { e = labelEls[L.k] = document.createElement('div'); e.className = 'lab'; e.textContent = L.ja; box.appendChild(e); }
    const s = toScreen(L.p), dist = camera.position.distanceTo(L.p);
    let vis = s.z < 1 && s.x > 0 && s.x < innerWidth && s.y > 0 && s.y < innerHeight && dist < 30;
    if (vis) { ray.set(camera.position, L.p.clone().sub(camera.position).normalize()); ray.far = dist + 0.5; const h = ray.intersectObjects(live(W.pickables), false)[0]; vis = !h || h.distance > dist - 1.2 || (L.m && h.object === L.m); }
    e.style.display = vis ? '' : 'none'; if (vis) { e.style.left = s.x + 'px'; e.style.top = s.y - 6 + 'px'; }
  }
}

/* ================= UI ================= */
const show = (id, on) => $(id).classList.toggle('hidden', !on);
let toastT = 0, state = 'menu', hudOff = false;
function toast(msg, kind = '') { const e = $('toast'); e.textContent = msg; e.className = 'show ' + kind; toastT = 2.2; }
function syncBar() {
  if (!$('tbScope')) return;
  $('tbScope').firstChild.textContent = S.ob > 0.1 ? '30°' : '0°';
  $('tbPort').firstChild.textContent = W.ports[S.port].short ?? W.ports[S.port].name;
  $('tbPose').firstChild.textContent = POSES[pose].s;
  $('tbOm').lastChild.textContent = OM.flipped ? '戻す' : 'めくる';
  $('tbSI').lastChild.textContent = SI.retract ? '戻す' : 'よける';
  try { const V = VS[VS.side]; if (V && V.lr) $('tbLungV').lastChild.textContent = LUNGPOS[V.lr.i].s; } catch (e) { /* 胸腔鏡の部分はまだ読み込まれていない */ }
  $('tbLab').style.background = showLabels ? 'var(--accent)' : '';
  $('tbHud').style.background = hudOff ? 'var(--accent)' : '';
}
function setHud(off) { hudOff = off; document.body.classList.toggle('clean', off); syncBar(); }
function start() {
  if (W.kind !== 'abd') leaveVats();                      // 胸腔鏡から腹腔へ戻す（src/vats.js）
  document.body.classList.add('running'); state = 'run';
  SI.retract = false; setPort(0, true); setPose(0, true); setOmentum(false, true); S.contact = 0;
  show('menu', false); showLabels = false; syncBar();
  if (TOUCH) { $('ghint').classList.add('on'); setTimeout(() => $('ghint').classList.remove('on'), 4500); }
  toast(TOUCH ? '臍部から挿入 — スワイプで向き、2本指で出し入れ' : '臍部から挿入 — ドラッグで向き、スクロールで出し入れ');
}
function toMenu() { document.body.classList.remove('running'); state = 'menu'; show('menu', true); }
$('goFree').onclick = start;
for (const [id, fn] of [['segScope', (v) => { S.ob = +v * Math.PI / 180; }], ['segInv', (v) => { S.inv = v === '1'; }], ['segQ', (v) => { QUALITY = +v; resize(); }]]) {
  $(id).querySelectorAll('button').forEach((b) => b.onclick = () => { $(id).querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); fn(b.dataset.v); });
}
addEventListener('keydown', (e) => {
  if (e.code === 'Tab') { e.preventDefault(); extView = (extView + 1) % EXT_VIEWS.length; return; }
  keys.add(e.code); slow = e.shiftKey;
  if (state !== 'run') return;
  if (e.code === 'Escape') { toMenu(); return; }
  if (e.code === 'KeyR') { S.ob = S.ob > 0.1 ? 0 : Math.PI / 6; toast(S.ob > 0 ? '30° 斜視鏡' : '0° 直視鏡'); syncBar(); }
  if (e.code === 'KeyL') { showLabels = !showLabels; syncBar(); }
  if (e.code === 'KeyH') setHud(!hudOff);
  if (['Digit1', 'Digit2', 'Digit3'].includes(e.code) && +e.code.slice(-1) <= W.ports.length) setPort(+e.code.slice(-1) - 1);
  if (W.kind !== 'abd') return;                       // ここから下は腹腔だけ（大網・小腸・体位）
  if (e.code === 'KeyO') setOmentum(!OM.flipped);
  if (e.code === 'KeyB') setRetract(!SI.retract);
  if (['Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9'].includes(e.code)) setPose(+e.code.slice(-1) - 5);
});
addEventListener('keyup', (e) => { keys.delete(e.code); slow = e.shiftKey; });
addEventListener('blur', () => keys.clear());
/* ---- マウス・タッチパッド（PC の主な操作） ----
   左ドラッグ：向き　縦スクロール・ホイール・ピンチ：挿入／引く　横スクロール・Shift＋ホイール・右ドラッグ：斜視の向き */
let mouseDrag = null, pushT = 0;
canvas.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'touch' || state !== 'run') return;
  mouseDrag = { x: e.clientX, y: e.clientY, b: e.button }; try { canvas.setPointerCapture(e.pointerId); } catch {}
  canvas.classList.add('drag');
});
canvas.addEventListener('pointermove', (e) => {
  if (!mouseDrag || e.pointerType === 'touch' || state !== 'run') return;
  const dx = e.clientX - mouseDrag.x, dy = e.clientY - mouseDrag.y; mouseDrag.x = e.clientX; mouseDrag.y = e.clientY;
  const k = (e.shiftKey ? 0.35 : 1) * 2.4 / Math.max(innerWidth, innerHeight);
  if (mouseDrag.b === 2) S.tphi += dx * 0.008;
  else { S.ty -= dx * k * (S.inv ? -1 : 1); S.tp = clamp(S.tp - dy * k, W.pmin, W.pmax); }
});
const mUp = (e) => { mouseDrag = null; canvas.classList.remove('drag'); };
canvas.addEventListener('pointerup', mUp); canvas.addEventListener('pointercancel', mUp);
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('wheel', (e) => {
  if (state !== 'run') return;
  e.preventDefault();                                                        // ピンチ（ctrl＋ホイール）でページが拡大されないように
  const u = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1;
  let dx = e.deltaX * u, dy = e.deltaY * u; if (e.shiftKey && !e.deltaX) { dx = dy; dy = 0; }   // Shift＋ホイールは横スクロール扱い
  if (dy) { const d = -dy * (e.ctrlKey ? 0.05 : 0.012); S.td = clamp(S.td + d, 0.5, 28); if (d > 0) pushT = 0.25; }
  if (dx) S.tphi += dx * 0.004;
}, { passive: false });
/* ---- タッチ操作（スワイプ・ピンチ・ひねり） ---- */
const tp = new Map(); let pinch = null, lastTap = 0; const tl = $('touch');
function two() { const [a, b] = [...tp.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y), a: Math.atan2(b.y - a.y, b.x - a.x) }; }
tl.addEventListener('pointerdown', (e) => {
  try { tl.setPointerCapture(e.pointerId); } catch {} tp.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (tp.size === 2) pinch = two();
  if (tp.size === 1) { const now = performance.now(); if (now - lastTap < 280) { extView = (extView + 1) % EXT_VIEWS.length; toast('小窓：' + EXT_VIEWS[extView].n); } lastTap = now; }
  $('ghint').classList.remove('on');
});
tl.addEventListener('pointermove', (e) => {
  const p = tp.get(e.pointerId); if (!p || state !== 'run') return;
  const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
  if (tp.size === 1) { const k = 2.4 / Math.max(innerWidth, innerHeight); S.ty -= dx * k * (S.inv ? -1 : 1); S.tp = clamp(S.tp - dy * k, W.pmin, W.pmax); }
  else if (tp.size === 2 && pinch) {
    const n = two(); S.td = clamp(S.td + (n.d - pinch.d) * 0.045, 0.5, 28);
    let da = n.a - pinch.a; if (da > Math.PI) da -= 2 * Math.PI; if (da < -Math.PI) da += 2 * Math.PI; S.tphi += da * 1.4; pinch = n;
  }
});
const tUp = (e) => { tp.delete(e.pointerId); pinch = tp.size === 2 ? two() : null; };
tl.addEventListener('pointerup', tUp); tl.addEventListener('pointercancel', tUp);
document.addEventListener('gesturestart', (e) => e.preventDefault());
$('tbScope').onclick = () => { S.ob = S.ob > 0.1 ? 0 : Math.PI / 6; toast(S.ob > 0 ? '30° 斜視鏡' : '0° 直視鏡'); syncBar(); };
$('tbPort').onclick = () => setPort((S.port + 1) % W.ports.length);
$('tbPose').onclick = () => setPose((pose + 1) % POSES.length);
$('tbOm').onclick = () => setOmentum(!OM.flipped);
$('tbSI').onclick = () => setRetract(!SI.retract);
$('tbLab').onclick = () => { showLabels = !showLabels; syncBar(); };
$('tbHud').onclick = () => setHud(!hudOff);
$('tbMenu').onclick = toMenu;

/* ================= ループ ================= */
// 解像度の自動調整：遅いフレーム（約38fps未満）が続いたら描く画素数を減らし、余裕が続いたら戻す
const ADAPT = { slow: 0, fast: 0, told: false };
function adaptRes(dt) {
  if (QUALITY !== 1 || state !== 'run') return;
  if (dt > 0.026) { ADAPT.slow += dt; ADAPT.fast = 0; } else { ADAPT.slow = Math.max(0, ADAPT.slow - dt * 0.5); if (dt < 0.0185) ADAPT.fast += dt; }
  if (ADAPT.slow > 1.5 && DYN > 0.6) {
    DYN = Math.max(0.6, DYN * 0.8); ADAPT.slow = 0; ADAPT.fast = 0; resize();
    if (!ADAPT.told) { ADAPT.told = true; toast('動作を軽くするため、画面の解像度を自動で下げました'); }
  } else if (ADAPT.fast > 6 && DYN < 1) { DYN = Math.min(1, DYN / 0.8); ADAPT.fast = 0; resize(); }
}
const extMats = new Map();                               // 組織の材質 → 小窓用の軽い材質（色・頂点色・透明度は同じ）
function extMatOf(m) {
  let e = extMats.get(m);
  if (!e) { e = new THREE.MeshLambertMaterial({ color: m.color, vertexColors: m.vertexColors, side: m.side }); extMats.set(m, e); }
  if (e.transparent !== m.transparent) { e.transparent = m.transparent; e.needsUpdate = true; }
  e.opacity = m.opacity; e.depthWrite = m.depthWrite; return e;
}
let last = performance.now(), senseT = 0, labT = 0;
const PROF = { si: 0, om: 0, scope: 0, agc: 0, render: 0, ext: 0, sense: 0, frame: 0, f0: 0, n: 0 };                // 開発用：各処理の時間（window.__lv.PROF）
function frame(now) {
  const raw = Math.min(0.25, (now - last) / 1000), dt = Math.min(0.05, raw); last = now; const t = now / 1000;   // raw：解像度の自動調整用（打ち切ると、とても遅い端末でなかなか下がらない）
  if (MODE === 'atlas') { atlasFrame(dt); toastT -= dt; if (toastT <= 0) $('toast').classList.remove('show'); requestAnimationFrame(frame); return; }   // アトラス表示（胸腔・腹腔、src/thorax.js）
  if (state === 'run') { scopeInput(dt); adaptRes(raw); }
  PROF.f0 = performance.now(); const p0 = PROF.f0; updateSI(dt); const p1 = performance.now(); updateOmentum(dt); const p2 = performance.now();
  updateScope(dt, t); const p3 = performance.now();
  PROF.si += p1 - p0; PROF.om += p2 - p1; PROF.scope += p3 - p2; PROF.n++;
  { const e = renderer.toneMappingExposure; renderer.toneMappingExposure += (expoT - e) * (1 - Math.exp(-(expoT < e ? 9 : 3) * dt)); }   // 暗くするのは速く、明るくするのはゆっくり（実機の AGC に近い）
  if (state === 'run') {
    senseT -= dt; if (senseT <= 0) { senseT = 0.12; const q = performance.now(); senseCenter(); PROF.sense += performance.now() - q; }
    labT -= dt; if (labT <= 0) { labT = 0.2; drawLabels(); }
    drawDirs();
    $('hudTR').innerHTML = `${Math.round(S.ob * 180 / Math.PI)}° SCOPE · PORT: ${W.ports[S.port].name}<br>${W.hud2 ? W.hud2() : `体位：${POSES[pose].n}${OM.flipped ? ' · 大網めくり' : ''}`}<br>挿入 ${S.depth.toFixed(1)} cm · 斜視の向き ${((((S.phi * 180 / Math.PI) % 360) + 540) % 360 - 180).toFixed(0)}°`;
  }
  toastT -= dt; if (toastT <= 0) $('toast').classList.remove('show');
  // 本画面（後処理つき）
  renderer.setScissorTest(false); renderer.setViewport(0, 0, innerWidth, innerHeight);
  scopeLight.visible = scopeLight2.visible = true; fill.intensity = 0.05; scene.fog.far = 46; composer.passes[0].scene = W.scene;
  if (W.kind === 'abd') { wall.visible = !wall.userData.off; ext.visible = false; extLight.visible = extDir.visible = false;
    for (const m of deepMeshes) m.visible = !!m.userData.show; RET.mesh.visible = !RET.mesh.userData.off; }   // 本画面：深部の構造は腹膜の下（見えない）。肝十二指腸間膜を半透明にしたときだけ中身を出す
  else if (W.pre) W.pre(dt, t);
  { const q = performance.now(); if (state === 'run') agcStep(); PROF.agc += performance.now() - q; }
  LapCam.uniforms.uTime.value = t;
  { const q = performance.now(); composer.render(dt); PROF.render += performance.now() - q; }
  if (state === 'run') agcMeasure(dt);
  // 体外図
  if (state === 'run' && !hudOff && W.inset) { const q = performance.now(); W.inset(); PROF.ext += performance.now() - q; }
  else if (state === 'run' && !hudOff) {
    drawExt();
    const ib = $('inset').getBoundingClientRect(), w = ib.width, h = ib.height, x = ib.left, y = innerHeight - ib.bottom;
    if (extCam.aspect !== w / h) { extCam.aspect = w / h; extCam.updateProjectionMatrix(); }
    renderer.setViewport(x, y, w, h); renderer.setScissor(x, y, w, h); renderer.setScissorTest(true);
    renderer.setClearColor(0x0a0b18, 1); renderer.clear(); renderer.setClearColor(0x000000, 1);
    const ex = renderer.toneMappingExposure; renderer.toneMappingExposure = 1;
    wall.visible = false; ext.visible = true; extLight.visible = extDir.visible = true; scopeLight.visible = scopeLight2.visible = false; fill.intensity = 0.4; scene.fog.far = 1e4;
    for (const m of deepMeshes) m.visible = !m.userData.off; RET.mesh.visible = false;      // 小窓：解剖の確認用に深部も出す
    { const q = performance.now(); const sw = [];                                         // 小窓は小さいので、組織の重いシェーダーの代わりに軽い材質で描く
      scene.traverse((o) => { if (o.isMesh && o.material.userData.tissue) { sw.push(o, o.material); o.material = extMatOf(o.material); } });
      renderer.render(scene, extCam); for (let i = 0; i < sw.length; i += 2) sw[i].material = sw[i + 1];
      PROF.ext += performance.now() - q; }
    renderer.toneMappingExposure = ex; renderer.setScissorTest(false);
  }
  PROF.frame += performance.now() - PROF.f0;
  requestAnimationFrame(frame);
}
/* ================= 構造の一覧（分類ごとの表示・非表示、選択、半透明） ================= */
const byKey = (k) => (ORG[k] && ORG[k].mesh) || null, markBy = (k) => marks.children.find((m) => m.userData.key === k) || null;
const IT = (ja, meshes, x = {}) => ({ ja, meshes: meshes.filter(Boolean), on: true, ...x });
const GROUPS = [
  ['腹膜・間膜', [IT('大網', [byKey('omen')]), IT('肝胃間膜（小網）', [byKey('lomen')]), IT('肝十二指腸間膜（小網）', [LOMEN.hd], { clear: true }),
    IT('肝円索', [markBy('teres')], { id: 'teres' }), IT('肝鎌状間膜', [markBy('falci')]), IT('横行結腸間膜', [byKey('mcol')]), IT('小腸間膜', [MES.mesh]), IT('虫垂間膜', [byKey('mapp')])]],
  ['消化管', [IT('胃', [byKey('stom')]), IT('十二指腸', [byKey('duod')]), IT('小腸（空腸・回腸）', [SI.mesh]), IT('上行結腸・盲腸', [byKey('colA')]), IT('横行結腸', [byKey('colT')]),
    IT('下行結腸', [byKey('colD')]), IT('S状結腸', [byKey('colS'), byKey('colS2')]), IT('虫垂', [byKey('app')]), IT('結腸ひも', [byKey('tFree'), byKey('tMeso'), byKey('tOm')])]],
  ['実質臓器', [IT('肝臓', [byKey('liver')]), IT('胆嚢', [byKey('gb')]), IT('脾臓', [byKey('spleen')]), IT('膵臓', [byKey('panc')])]],
  ['腹壁・後腹膜', [IT('腹壁（壁側腹膜）', [wall]), IT('後腹膜（壁側腹膜）', [RET.mesh])]],
];
const ITEMS = GROUPS.flatMap((g) => g[1]);
function setItem(it, on) { it.on = on; for (const m of it.meshes) { m.visible = on; m.userData.off = !on; } const cb = $('pl' + ITEMS.indexOf(it)); if (cb) cb.checked = on; }
function selectItem(it) {                                 // 選んだ構造を一瞬光らせて名前を出す
  for (const m of it.meshes) { const mt = m.material; if (!mt.emissive) continue; mt.emissive.setHex(0x5a3a10); clearTimeout(m.userData.hl); m.userData.hl = setTimeout(() => mt.emissive.setHex(0x000000), 1200); }
  toast(it.on ? it.ja : `${it.ja}（非表示中）`);
}
function setTeres(on, quiet) { setItem(ITEMS.find((i) => i.id === 'teres'), on); if (!quiet) toast(on ? '肝円索を表示' : '肝円索を非表示'); }
function resetItems() { for (const it of ITEMS) setItem(it, true); setHDClear(false); const c = $('plClear'); if (c) c.checked = false; toast('すべての構造を表示に戻した'); }
{
  const box = $('plist');
  box.innerHTML = '<div class="plh">構造の一覧<button id="plClose" aria-label="閉じる">×</button></div>' + GROUPS.map(([g, list]) => `<div class="plg">${g}</div>` + list.map((it) => { const i = ITEMS.indexOf(it);
    return `<div class="plr"><input type="checkbox" id="pl${i}" checked><span class="pln" data-i="${i}">${it.ja}</span>${it.clear ? '<label class="plx"><input type="checkbox" id="plClear">中を透かす</label>' : ''}</div>`; }).join('')).join('')
    + '<button id="plReset">すべて表示に戻す</button><div class="pln2">名前を押すと、その構造が光ります。肝十二指腸間膜の「中を透かす」で門脈・固有肝動脈・総胆管が見えます。</div>';
  ITEMS.forEach((it, i) => { $('pl' + i).onchange = (e) => setItem(it, e.target.checked); });
  box.querySelectorAll('.pln').forEach((e) => { e.onclick = () => selectItem(ITEMS[+e.dataset.i]); });
  $('plClear').onchange = (e) => { setHDClear(e.target.checked); toast(e.target.checked ? '肝十二指腸間膜を半透明に（門脈・固有肝動脈・総胆管）' : '肝十二指腸間膜を元に戻した'); };
  $('plReset').onclick = resetItems; $('plClose').onclick = () => togglePanel(false);
}
function togglePanel(on) { $('plist').classList.toggle('on', on ?? !$('plist').classList.contains('on')); }
$('btnList').onclick = () => togglePanel();
$('tbList').onclick = () => togglePanel();
addEventListener('keydown', (e) => { if (state !== 'run' || W.kind !== 'abd') return; if (e.code === 'KeyV') togglePanel(); if (e.code === 'KeyT') { const t = ITEMS.find((i) => i.id === 'teres'); setTeres(!t.on); } });

for (const m of new Set([...pickables, ...solids, LOMEN.hd])) if (m.geometry && !m.geometry.boundsTree) m.geometry.computeBoundsTree();
setPort(0, true); updateScope(0.016, 0);
// 組織のシェーダーを先に（描画を止めずに）コンパイルしておく。最初の描画でまとめてコンパイルすると、数十秒画面が固まった
async function prewarm() {
  const t0 = performance.now(), mats = new Set();
  scene.traverse((o) => { if (o.material && o.material.userData.tissue) mats.add(o.material); });
  ext.visible = false; extLight.visible = extDir.visible = false; scopeLight.visible = scopeLight2.visible = true;   // 本画面と同じ光の組み合わせ
  renderer.setRenderTarget(composer.readBuffer);                                   // 本画面は後処理の描画先（線形の色）に描く
  const flip = () => { for (const m of mats) { m.transparent = !m.transparent; m.needsUpdate = true; } };
  try { await renderer.compileAsync(scene, camera); flip(); await renderer.compileAsync(scene, camera); }   // 不透明・半透明の両方（透明度を変えると別のプログラムになる）
  catch (e) { console.warn('prewarm', e); }
  finally { flip(); renderer.setRenderTarget(null); }
  PROF.warm = Math.round(performance.now() - t0);
}
const READY = prewarm().finally(() => { $('loading').remove(); requestAnimationFrame(frame); });
window.__lv = { get W() { return W; }, get DYN() { return DYN; }, ADAPT, READY, renderer, composer, scene, pickables, ray, THREE, S, PORTS, ORG, OM, SI, setPose, setOmentum, setRetract, setPort, start, camera, wallTop, AGC, RET, PROF, HOLES, LOMEN, ITEMS, setItem, setHDClear, setTeres, resetItems, togglePanel, get expo() { return renderer.toneMappingExposure; }, get state() { return state; }, get centerObj() { return centerObj; } };

/* ================= 胸腔モード（3D アトラス） =================
   データ：Z-Anatomy（CC BY-SA 4.0、BodyParts3D 由来）を tools/export_thorax.py で書き出した data/tz.json。
   データにない構造（心膜・胸管・横隔神経・反回神経・壁側胸膜と陥凹・葉間裂・縦隔の区分）は、
   データの構造どうしの位置関係と標準的な解剖学の記載から作図し、一覧と説明に「作図」と明記する。
   座標は腹腔と同じ（cm、x=患者の左+、y=腹側+、z=尾側+）。 */
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

let MODE = 'abd';
const TX = { built: false, items: [], byId: {}, sel: null, labels: false, labT: 0 };
const TD = JSON.parse($('tx').textContent);

/* ---- 形の読み込み ---- */
function tMeshGeo(key) {
  const d = TD.meshes[key]; if (!d) return null;
  const q = b64(d.p, Int16Array), p = new Float32Array(q.length); for (let i = 0; i < q.length; i++) p[i] = q[i] / 100;
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setIndex(new THREE.BufferAttribute(b64(d.i, Uint16Array), 1));
  g.computeVertexNormals(); return g;
}
const tPts = (key) => { const g = tMeshGeo(key), P = g.attributes.position, a = []; for (let i = 0; i < P.count; i++) a.push(V3(P.getX(i), P.getY(i), P.getZ(i))); return a; };
// 中心線（[x,y,z,r]）→ 管。半径は最小値 rmin を下回らないようにする（神経などが見えるように）
function tubeGeo(lines, rmin = 0.1, rscale = 1) {
  const gs = [];
  for (const L of lines) {
    if (L.length < 2) continue;
    const pts = L.map((p) => V3(p[0], p[1], p[2])), rr = L.map((p) => Math.max(rmin, (p[3] ?? rmin) * rscale));
    const curve = new THREE.CatmullRomCurve3(pts), seg = Math.max(8, pts.length * 3), RS = 10, pos = [], idx = [];
    const nrm = V3(0, 0, 1);
    for (let i = 0; i <= seg; i++) {
      const u = i / seg, c = curve.getPointAt(u), T = curve.getTangentAt(u).normalize();
      if (i === 0 && Math.abs(T.z) > 0.9) nrm.set(1, 0, 0);
      nrm.addScaledVector(T, -nrm.dot(T)).normalize(); const B = V3().crossVectors(T, nrm);
      const f = u * (rr.length - 1), k = Math.floor(f), r = rr[Math.min(k, rr.length - 1)] * (1 - (f - k)) + rr[Math.min(k + 1, rr.length - 1)] * (f - k);
      for (let j = 0; j < RS; j++) { const a = j / RS * Math.PI * 2; pos.push(c.x + (nrm.x * Math.cos(a) + B.x * Math.sin(a)) * r, c.y + (nrm.y * Math.cos(a) + B.y * Math.sin(a)) * r, c.z + (nrm.z * Math.cos(a) + B.z * Math.sin(a)) * r); }
    }
    for (let i = 0; i < seg; i++) for (let j = 0; j < RS; j++) { const a = i * RS + j, b = i * RS + (j + 1) % RS; idx.push(a, a + RS, b, b, a + RS, b + RS); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); gs.push(g);
  }
  return gs.length ? mergeGeometries(gs) : null;
}
const cLines = (key) => TD.curves[key] || [];
const cMain = (key, i = 0) => (TD.curves[key] && TD.curves[key][i] ? TD.curves[key][i].map((p) => V3(p[0], p[1], p[2])) : []);
// 折れ線上で z が与えた値になる点（なければいちばん近い点）
function atZ(line, z) {
  let best = null, bd = 1e9;
  for (let i = 0; i < line.length - 1; i++) { const a = line[i], b = line[i + 1];
    if ((a.z - z) * (b.z - z) <= 0 && a.z !== b.z) return a.clone().lerp(b, (z - a.z) / (b.z - a.z));
    const d = Math.abs(a.z - z); if (d < bd) { bd = d; best = a; } }
  return (best || line[line.length - 1]).clone();
}
const nearest = (line, p) => line.reduce((b, q) => (q.distanceToSquared(p) < b.distanceToSquared(p) ? q : b), line[0]).clone();
const lineOf = (pts, r) => pts.map((p) => [p.x, p.y, p.z, r]);
const smoothLine = (pts, it = 2) => { let a = pts.map((p) => p.clone()); for (let k = 0; k < it; k++) a = a.map((p, i) => (i === 0 || i === a.length - 1 ? p : p.clone().add(a[i - 1]).add(a[i + 1]).multiplyScalar(1 / 3))); return a; };

/* ---- 作図：葉間裂（となりの葉と接する面）---- */
function fissureGeo(key, otherKeys, tol = 0.45) {
  const g = tMeshGeo(key), P = g.attributes.position, I = g.index.array, grid = new Map(), cs = 0.6, kk = (x, y, z) => `${Math.floor(x / cs)},${Math.floor(y / cs)},${Math.floor(z / cs)}`;
  for (const ok of otherKeys) for (const p of tPts(ok)) { const k = kk(p.x, p.y, p.z); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(p); }
  const near = new Uint8Array(P.count), t2 = tol * tol;
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), bx = Math.floor(x / cs), by = Math.floor(y / cs), bz = Math.floor(z / cs);
    out: for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) { const L = grid.get(`${bx + a},${by + b},${bz + c}`); if (!L) continue;
      for (const q of L) if ((q.x - x) ** 2 + (q.y - y) ** 2 + (q.z - z) ** 2 < t2) { near[i] = 1; break out; } } }
  const idx = []; for (let t = 0; t < I.length; t += 3) if (near[I[t]] && near[I[t + 1]] && near[I[t + 2]]) idx.push(I[t], I[t + 1], I[t + 2]);
  const f = new THREE.BufferGeometry(); f.setAttribute('position', P); f.setIndex(idx); f.computeVertexNormals(); return f;
}

/* ---- 作図：心膜（心臓4腔と大血管の根部を包む袋。底は横隔膜の腱中心に載る）---- */
function pericardGeo() {
  const pts = []; for (const k of ['RA', 'RV', 'LA', 'LV', 'ptrunk']) pts.push(...tPts(k));
  const LAc = tPts('LA').reduce((a, p) => a.add(p), V3()).multiplyScalar(1 / tPts('LA').length);
  for (const p of cMain('aoAsc')) pts.push(p);
  for (const k of ['pbif']) for (const L of cLines(k)) for (const q of L) pts.push(V3(q[0], q[1], q[2]));
  for (const p of cMain('svc')) if (p.z > -32.6) pts.push(p);
  for (const p of cMain('ivcT')) pts.push(p);
  for (const k of ['lspv', 'lipv', 'rspv', 'ripv']) for (const L of cLines(k)) for (const q of L) { const v = V3(q[0], q[1], q[2]); if (v.distanceTo(LAc) < 5.5) pts.push(v); }
  const c = pts.reduce((a, p) => a.add(p), V3()).multiplyScalar(1 / pts.length);
  const dirs = pts.map((p) => { const d = p.clone().sub(c); const L = d.length(); return [d.multiplyScalar(1 / (L || 1)), L]; });
  const W = 64, H = 40, g = new THREE.SphereGeometry(1, W, H), P = g.attributes.position, n = P.count, r = new Float32Array(n), cosA = Math.cos(14 * Math.PI / 180);
  for (let i = 0; i < n; i++) { const d = V3(P.getX(i), P.getY(i), P.getZ(i)); let m = 0; for (const [u, L] of dirs) if (u.dot(d) > cosA && L > m) m = L; r[i] = m; }
  for (let it = 0; it < 5; it++) { const r2 = r.slice();          // なめらかに（格子の隣と平均。空いた方向は埋める）
    for (let y = 0; y <= H; y++) for (let x = 0; x <= W; x++) { const i = y * (W + 1) + x; let s = 0, w = 0;
      for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) { const yy = Math.min(H, Math.max(0, y + dy)), xx = (x + dx + W) % W, j = yy * (W + 1) + xx; if (r2[j] > 0) { s += r2[j]; w++; } }
      r[i] = w ? Math.max(it < 2 ? r2[i] : 0, s / w) : 0; } }
  const D = tPts('diaph');
  const dTop = (x, y) => { let m = 1e9; for (const q of D) if (Math.abs(q.x - x) < 1.2 && Math.abs(q.y - y) < 1.2 && q.z < m) m = q.z; return m; };
  for (let i = 0; i < n; i++) { const d = V3(P.getX(i), P.getY(i), P.getZ(i)), p = c.clone().addScaledVector(d, r[i] + 0.45);
    if (d.z > 0.2) { const zt = dTop(p.x, p.y); if (p.z > zt - 0.1) p.z = zt - 0.1; }
    P.setXYZ(i, p.x, p.y, p.z); }
  g.computeVertexNormals(); TX.heartC = c; return g;
}

/* ---- 作図：壁側胸膜と陥凹・反転線 ----
   各側の肺の軸のまわりを角度θ・高さzで調べ、外側・前・後ろでは肋骨（肋軟骨・胸骨・椎体を含む）の内面に、内側（縦隔側）では肺の縦隔面に沿わせる。
   下縁（肋骨線）は「肺の下縁よりおよそ2肋骨低い」という記載にもとづき、その角度での肋骨の高さから決め、横隔膜の付着線より下へは出さない。 */
function pleuraGeo(o = {}) {                               // o.NT・o.DZ：格子の細かさ（胸腔鏡では細かくする）。o.sides に各側の格子も返す
  const out = { par: [], cdr: [], cmr: [], refl: [], sides: {} };
  const wallKeys = []; for (let i = 1; i <= 12; i++) for (const s of 'lr') { wallKeys.push(`rib${i}${s}`); if (i <= 10) wallKeys.push(`cc${i}${s}`); }
  wallKeys.push('manub', 'sternum', 'xiph'); for (let i = 1; i <= 12; i++) wallKeys.push(`T${i}`);
  const WALL = []; for (const k of wallKeys) if (TD.meshes[k]) WALL.push(...tPts(k));
  const RIBZ = []; for (let i = 1; i <= 12; i++) RIBZ.push({ l: [...tPts(`rib${i}l`), ...(i <= 10 ? tPts(`cc${i}l`) : [])], r: [...tPts(`rib${i}r`), ...(i <= 10 ? tPts(`cc${i}r`) : [])] });
  const DIA = tPts('diaph');
  const NT = o.NT ?? 96, Z0 = -40.5, DZ = o.DZ ?? 0.4, NZ = Math.ceil((-6 - Z0) / DZ) + 1;
  for (const side of ['r', 'l']) {
    const LUNG = side === 'r' ? [...tPts('rlS'), ...tPts('rlM'), ...tPts('rlI')] : [...tPts('llS'), ...tPts('llI')];
    const cx = LUNG.reduce((a, p) => a + p.x, 0) / LUNG.length, cy = LUNG.reduce((a, p) => a + p.y, 0) / LUNG.length;
    const pol = (p) => { const dx = p.x - cx, dy = p.y - cy; let t = Math.atan2(dy, dx); if (t < 0) t += 2 * Math.PI; return [Math.floor(t / (2 * Math.PI) * NT) % NT, Math.hypot(dx, dy)]; };
    const zi = (z) => Math.round((z - Z0) / DZ);
    const lungR = new Float32Array(NT * NZ), wallR = new Float32Array(NT * NZ).fill(1e9), lungLow = new Float32Array(NT).fill(-1e9); let apex = 1e9;
    for (const p of LUNG) { const [t, r] = pol(p), z = zi(p.z); if (z < 0 || z >= NZ) continue; const k = z * NT + t; if (r > lungR[k]) lungR[k] = r; if (p.z > lungLow[t]) lungLow[t] = p.z; if (p.z < apex) apex = p.z; }
    for (const p of WALL) { const [t, r] = pol(p), z = zi(p.z); if (z < 0 || z >= NZ) continue; const k = z * NT + t; if (r > lungR[k] - 0.6 && r < wallR[k]) wallR[k] = r; }
    const diaR = new Float32Array(NT * NZ);                 // 横隔膜の外周（陥凹では胸膜をその外側、肋骨の内側に置く）
    for (const p of DIA) { const [t, r] = pol(p), z = zi(p.z); if (z < 0 || z >= NZ) continue; const k = z * NT + t; if (r > diaR[k]) diaR[k] = r; }
    // 高さ方向のすきま（肋間）を埋める：各θで上下の値から補間
    const fillZ = (A, bad) => { for (let t = 0; t < NT; t++) { let last = -1; for (let z = 0; z < NZ; z++) { const k = z * NT + t; if (bad(A[k])) continue;
      if (last >= 0 && z - last > 1) for (let q = last + 1; q < z; q++) A[q * NT + t] = A[last * NT + t] + (A[k] - A[last * NT + t]) * (q - last) / (z - last);
      last = z; } } };
    fillZ(lungR, (v) => v <= 0); fillZ(wallR, (v) => v > 1e8);
    // 肋骨の内面が肺の外 3cm 以内にある所を肋骨面、ない所（縦隔に面する側）を縦隔面とする
    const cost = new Float32Array(NT);
    for (let t = 0; t < NT; t++) { let a = 0, b = 0; for (let z = 0; z < NZ; z++) { const k = z * NT + t; if (lungR[k] <= 0) continue; b++; if (wallR[k] < lungR[k] + 3) a++; } cost[t] = b ? a / b : 0; }
    for (let it = 0; it < 3; it++) { const c2 = cost.slice(); for (let t = 0; t < NT; t++) cost[t] = (c2[(t + NT - 1) % NT] + 2 * c2[t] + c2[(t + 1) % NT]) / 4; }
    // 下縁：その角度での肺の下縁の肋骨番号＋2 の肋骨の高さ（横隔膜の付着より上）
    const ribAt = (t) => RIBZ.map((R) => { let s = 0, n = 0; for (const p of R[side]) { const [tt, r] = pol(p); if (tt === t || (tt + 1) % NT === t || (t + 1) % NT === tt) { s += p.z; n++; } } return n ? s / n : null; });
    const diaAtt = new Float32Array(NT).fill(-1e9);
    for (const p of DIA) { const [t, r] = pol(p), z = zi(p.z); if (z < 0 || z >= NZ) continue; const w = wallR[z * NT + t]; if (w < 1e8 && r > w - 2.0 && p.z > diaAtt[t]) diaAtt[t] = p.z; }
    const low = new Float32Array(NT);
    for (let t = 0; t < NT; t++) {
      const rz = ribAt(t), L = lungLow[t] > -1e8 ? lungLow[t] : -14;
      let k = -1; for (let i = 0; i < 11; i++) if (rz[i] !== null && rz[i + 1] !== null && L >= rz[i] && L <= rz[i + 1]) { k = i + (L - rz[i]) / (rz[i + 1] - rz[i]); break; }
      let zl = L + 4.0;                                              // 肋骨が見つからない角度は 4cm 下
      if (k >= 0) { const k2 = Math.min(11, k + 2), a = Math.floor(k2), f = k2 - a; const za = rz[a], zb = rz[Math.min(11, a + 1)]; if (za !== null && zb !== null) zl = za + (zb - za) * f; }
      if (diaAtt[t] > -1e8) zl = Math.min(zl, diaAtt[t] - 0.2);
      low[t] = cost[t] > 0.5 ? Math.max(L + 0.5, zl) : L + 0.4;
    }
    for (let it = 0; it < 4; it++) { const l2 = low.slice(); for (let t = 0; t < NT; t++) low[t] = (l2[(t + NT - 1) % NT] + 2 * l2[t] + l2[(t + 1) % NT]) / 4; }
    // 面を作る（各θの柱で、上端=胸膜頂、下端=low に高さを押し込む）
    const pos = [], cls = [], top = apex - 0.5, RR = new Float32Array(NT * NZ), ZZ = new Float32Array(NT * NZ);
    for (let z = 0; z < NZ; z++) for (let t = 0; t < NT; t++) {
      const zz = clamp(Z0 + z * DZ, top, low[t]), k = clamp(zi(zz), 0, NZ - 1) * NT + t;
      const lr = lungR[k] > 0 ? lungR[k] : 0.2, wr = wallR[k] < 1e8 ? wallR[k] : lr + 0.4, w = cost[t];
      let rc = Math.max(lr + 0.12, wr - 0.35);
      if (w > 0.5 && zz > lungLow[t]) rc = Math.min(wr - 0.08, Math.max(rc, diaR[k] + 0.25));   // 陥凹：横隔膜の外、肋骨の内
      let r = lr + 0.25 + (rc - lr - 0.25) * w; if (zz - top < 1.2) r *= sm(0, 1.2, zz - top) * 0.7 + 0.3;     // 胸膜頂はすぼまる
      RR[z * NT + t] = r; ZZ[z * NT + t] = zz;
      cls.push(w > 0.5 && zz > lungLow[t] + 0.4 ? 1 : (w > 0.3 && w < 0.8 && r - lr > 1.2 && Math.sin((t + 0.5) / NT * 2 * Math.PI) > 0.3 ? 2 : 0));
    }
    for (let it = 0; it < 3; it++) { const R2 = RR.slice();      // 半径をθと高さの方向になめらかに（点がまばらな所のとげを消す）
      for (let z = 0; z < NZ; z++) for (let t = 0; t < NT; t++) { let s = 0, n = 0;
        for (const [dz, dt] of [[0, 0], [0, 1], [0, -1], [1, 0], [-1, 0]]) { const zz = z + dz; if (zz < 0 || zz >= NZ) continue; s += R2[zz * NT + (t + dt + NT) % NT]; n++; }
        RR[z * NT + t] = s / n; } }
    for (let z = 0; z < NZ; z++) for (let t = 0; t < NT; t++) { const th = (t + 0.5) / NT * 2 * Math.PI, r = RR[z * NT + t]; pos.push(cx + Math.cos(th) * r, cy + Math.sin(th) * r, ZZ[z * NT + t]); }
    out.sides[side] = { pos: Float32Array.from(pos), NT, NZ, cost: cost.slice(), low: low.slice(), lungLow: lungLow.slice(), cx, cy, top };
    const tri = { 0: [], 1: [], 2: [] };
    for (let z = 0; z < NZ - 1; z++) for (let t = 0; t < NT; t++) { const a = z * NT + t, b = z * NT + (t + 1) % NT, c = a + NT, d = b + NT;
      for (const T of [[a, c, b], [b, c, d]]) { const k = [cls[T[0]], cls[T[1]], cls[T[2]]].sort()[1]; tri[k].push(...T); } }
    for (const [k, arr] of [['par', tri[0]], ['cdr', tri[1]], ['cmr', tri[2]]]) { if (!arr.length) continue; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(arr); g.computeVertexNormals(); out[k].push(g); }
    // 反転線：肋骨線（下縁）と、肋骨面と縦隔面の境（胸骨線・脊柱線）
    const P = (t, z) => V3(pos[3 * (z * NT + t)], pos[3 * (z * NT + t) + 1], pos[3 * (z * NT + t) + 2]);
    const costal = []; for (let t = 0; t <= NT; t++) { const tt = t % NT; if (cost[tt] > 0.5) costal.push(P(tt, NZ - 1)); else if (costal.length > 1) { out.refl.push(lineOf(costal.splice(0), 0.07)); } else costal.length = 0; }
    if (costal.length > 1) out.refl.push(lineOf(costal, 0.07));
    for (let t = 0; t < NT; t++) { const a = cost[t], b = cost[(t + 1) % NT]; if ((a - 0.5) * (b - 0.5) < 0) { const L = []; for (let z = 0; z < NZ; z += 2) L.push(P(t, z)); out.refl.push(lineOf(L, 0.07)); } }
  }
  const m = (arr) => (arr.length ? mergeGeometries(arr) : null);
  return { par: m(out.par), cdr: m(out.cdr), cmr: m(out.cmr), refl: tubeGeo(out.refl, 0.07), sides: out.sides };
}

/* ---- 作図：胸管・横隔神経・反回神経 ---- */
function ductLines() {
  const ao = [...cMain('aoThor'), ...cMain('aoAbd')], az = cMain('azy'), es = cMain('eso');
  const pts = [];
  for (let z = -14.5; z >= -29.5; z -= 1) { const a = atZ(ao, z), b = atZ(az, z); pts.push(V3((a.x + b.x) / 2, Math.min(a.y, b.y) - 0.1, z)); }   // 大動脈と奇静脈の間、食道の後ろ
  for (let z = -30.5; z >= -40; z -= 1) { const e = atZ(es, z), w = sm(-29.5, -33, z); const prev = pts[pts.length - 1]; pts.push(V3(prev.x + (e.x + 1.2 - prev.x) * w, prev.y + (e.y - 0.6 - prev.y) * w, z)); }   // 第5胸椎付近で左へ、食道の左を上がる
  // 左静脈角（左内頸静脈と左鎖骨下静脈の合流）へ弓を描いて注ぐ
  const ij = cMain('ijvL'), sc = cMain('lscv'); let J = ij[0], bd = 1e9; for (const p of ij) for (const q of sc) { const d = p.distanceToSquared(q); if (d < bd) { bd = d; J = p.clone().lerp(q, 0.5); } }
  const s = pts[pts.length - 1]; pts.push(V3(s.x + (J.x - s.x) * 0.35, s.y + (J.y - s.y) * 0.3, Math.min(s.z, J.z) - 1.6), V3(s.x + (J.x - s.x) * 0.75, s.y + (J.y - s.y) * 0.7, Math.min(s.z, J.z) - 1.2), J);
  return [lineOf(smoothLine(pts), 0.16)];
}
function phrenicLines(G) {
  const P = G.attributes.position, slice = (z) => { const a = []; for (let i = 0; i < P.count; i++) if (Math.abs(P.getZ(i) - z) < 0.35) a.push(V3(P.getX(i), P.getY(i), P.getZ(i))); return a; };
  let zt = 1e9, zb = -1e9; for (let i = 0; i < P.count; i++) { zt = Math.min(zt, P.getZ(i)); zb = Math.max(zb, P.getZ(i)); }
  const hilR = cMain('rpa').reduce((a, p) => a + p.y, 0) / cMain('rpa').length, hilL = cMain('lpa').reduce((a, p) => a + p.y, 0) / cMain('lpa').length;
  const res = [];
  for (const s of [-1, 1]) {
    const pts = [], hil = s < 0 ? hilR : hilL;
    // 頸の付け根：内頸静脈の下端のすぐ外側・後ろ（前斜角筋の前）
    const ij = cMain(s < 0 ? 'ijvR' : 'ijvL'), j0 = atZ(ij, -41); pts.push(V3(j0.x + s * 1.2, j0.y - 0.6, -41));
    // 上縦隔：右は腕頭静脈・上大静脈の外側、左は大動脈弓の外側前
    for (let z = -39; z < zt + 1.5; z += 1.2) {
      if (s < 0) { const v = z < -34 ? atZ(cMain('rbcv'), z) : atZ(cMain('svc'), z); pts.push(V3(v.x - 1.6, v.y + 0.2, z)); }
      else { const v = z < -34.5 ? atZ(cMain('lsca'), z) : atZ(cMain('aoArch'), z); pts.push(V3(Math.max(v.x, 1.5) + 2.0, v.y + 1.2, z)); }
    }
    // 心膜の外側面（肺門より前）を下る
    for (let z = zt + 1.5; z <= zb - 0.4; z += 0.8) {
      const S = slice(z).filter((p) => p.y > hil + 0.6); if (!S.length) continue;
      const e = S.reduce((b, p) => (s * p.x > s * b.x ? p : b), S[0]); pts.push(V3(e.x + s * 0.3, e.y, z));
    }
    const last = pts[pts.length - 1]; pts.push(V3(last.x, last.y, last.z + 1.0));    // 横隔膜へ
    res.push(lineOf(smoothLine(pts, 3), 0.13));
  }
  return res;
}
function rlnLines() {
  const es = cMain('eso'), tr = tPts('trachea'), trY = (z) => { let s = 0, n = 0; for (const p of tr) if (Math.abs(p.z - z) < 0.6) { s += p.y; n++; } return n ? s / n : 0.2; };
  const groove = (s, z) => { const e = atZ(es, Math.max(z, -43)); const ty = trY(Math.max(z, -41.5)); return V3(e.x + s * 0.95, (e.y + ty) / 2, z); };
  const res = [];
  // 左：大動脈弓の外側で迷走神経から分かれ、弓の下（動脈管索の外側）をくぐって後ろへ回り、左の気管食道溝を上がる
  { const vg = cMain('vagL', 2), arch = cMain('aoArch'); const v0 = vg.filter((p) => p.z > -34.6 && p.z < -32).reduce((b, p) => (nearest(arch, p).distanceTo(p) < nearest(arch, b).distanceTo(b) ? p : b), vg[vg.length - 1]);
    const zl = arch.reduce((m, p) => Math.max(m, p.z), -1e9) + 1.8;            // 弓の下縁より下
    const pts = [v0, V3(v0.x, v0.y - 0.3, (v0.z + zl) / 2), V3(v0.x - 0.4, v0.y - 0.8, zl), V3((v0.x + groove(1, zl - 1).x) / 2, groove(1, zl - 1).y - 0.5, zl - 0.8)];
    for (let z = zl - 2; z >= -46; z -= 1.5) pts.push(groove(1, z));
    res.push(lineOf(smoothLine(pts), 0.1)); }
  // 右：右鎖骨下動脈の前で迷走神経から分かれ、動脈の下をくぐって後ろへ回り、右の気管食道溝を上がる
  { const vg = cMain('vagR', 2), sc = cMain('rsca'); const v0 = vg.filter((p) => p.z < -36 && p.z > -40).reduce((b, p) => (nearest(sc, p).distanceTo(p) < nearest(sc, b).distanceTo(b) ? p : b), vg[0]);
    const zs = sc.reduce((m, p) => Math.max(m, p.z), -1e9) + 1.2;
    const pts = [v0, V3(v0.x, v0.y - 0.2, (v0.z + zs) / 2), V3(v0.x + 0.2, v0.y - 1.0, zs), V3((v0.x + groove(-1, zs - 1).x) / 2, groove(-1, zs - 1).y - 0.4, zs - 0.8)];
    for (let z = zs - 2; z >= -46; z -= 1.5) pts.push(groove(-1, z));
    res.push(lineOf(smoothLine(pts), 0.1)); }
  return res;
}
/* ---- 作図：縦隔の区分（胸骨角と第4/5胸椎間を結ぶ面） ---- */
function mediastGeo() {
  const zSA = tPts('manub').reduce((m, p) => Math.max(m, p.z), -1e9);        // 胸骨柄の下端＝胸骨角
  const yS = tPts('sternum').filter((p) => Math.abs(p.z - zSA) < 1.5).reduce((m, p) => Math.min(m, p.y), 1e9), yV = tPts('T4').reduce((m, p) => Math.max(m, p.y), -1e9);
  const g = new THREE.PlaneGeometry(9, yS - yV, 1, 1); g.rotateX(Math.PI / 2); g.translate(0.5, (yS + yV) / 2, zSA);
  TX.zSA = zSA; TX.medY = [yV, yS]; return g;
}

/* ---- 一覧（分類・名前・色・説明）---- */
const C = { bone: 0xe9dfc9, cart: 0xbfd6e4, lung: [0xeaa5a0, 0xe39a9a, 0xdc9095], pleura: 0x9fd3f2, heartR: 0x7b6aa8, heartL: 0xc0524a, art: 0xd23a32, vein: 0x4f62b8, pulA: 0x5a6fd0, pulV: 0xd8504a,
  nerve: 0xf1d24a, eso: 0xd99a7d, duct: 0xf2ead2, thy: 0xe8c39a, mus: 0xb5584c, air: 0xd9e4ea };
const ORDN = ['第1', '第2', '第3', '第4', '第5', '第6', '第7', '第8', '第9', '第10', '第11', '第12'];
const RIBDESC = (i) => (i <= 7 ? '真肋：自分の肋軟骨で胸骨に直接つく。' : i <= 10 ? '仮肋：肋軟骨が上の肋軟骨につき、肋骨弓をつくる。' : '浮遊肋：前端が自由で、腹壁の筋の中に終わる。')
  + (i === 1 ? ' 最も短く平たい。上面を鎖骨下動脈・静脈が越え、前斜角筋が付く。' : i === 2 ? ' 胸骨角の高さで胸骨につくので、肋骨を数える起点になる。' : '') + ' 下縁の肋骨溝を肋間静脈・動脈・神経が上から順に走る。';
function T(id, ja, en, src, color, desc, o = {}) { return { id, ja, en, src, color, desc, op: o.op ?? 1, on: o.on ?? true, kind: o.kind ?? 'data', rmin: o.rmin, rs: o.rs, build: o.build, side: o.side }; }
const TGROUPS = [
  ['胸壁の骨格', [
    T('manub', '胸骨柄', 'Manubrium of sternum', ['manub'], C.bone, '胸骨の上部。鎖骨と第1肋軟骨がつく。胸骨体との結合部（胸骨角）は第2肋軟骨の高さで、背側の第4/第5胸椎間に対応し、上縦隔と下縦隔の境の目安になる。'),
    T('sternum', '胸骨体', 'Body of sternum', ['sternum'], C.bone, '第2〜第7肋軟骨がつく。心臓の前にあり、胸骨正中切開で縦に切られる部位。'),
    T('xiph', '剣状突起', 'Xiphoid process', ['xiph'], C.bone, '胸骨の下端。横隔膜と腹直筋鞘がつく。胸骨体との結合はおよそ第9胸椎の高さ。'),
    ...ORDN.map((n, i) => T('rib' + (i + 1), n + '肋骨', `Rib ${i + 1}`, [`rib${i + 1}l`, `rib${i + 1}r`], C.bone, RIBDESC(i + 1))),
    T('cc', '肋軟骨（第1〜第10）', 'Costal cartilages', Array.from({ length: 10 }, (_, i) => [`cc${i + 1}l`, `cc${i + 1}r`]).flat(), C.cart, '肋骨の前端を胸骨（第1〜7）または上の肋軟骨（第8〜10）につなぐ硝子軟骨。第7〜10の肋軟骨がつくる下縁が肋骨弓。'),
    ...Array.from({ length: 12 }, (_, i) => T('T' + (i + 1), `第${i + 1}胸椎（T${i + 1}）`, `Thoracic vertebra T${i + 1}`, [`T${i + 1}`], C.bone,
      `椎体と横突起が肋骨と関節をつくる（肋骨頭関節・肋横突関節）。椎体の前を、胸大動脈（左前）・奇静脈（右前）・胸管（その間）が縦に走り、肋骨頭の前を交感神経幹が下る。` + (i === 3 ? ' 第4/第5胸椎間は胸骨角の高さで、気管分岐・大動脈弓の始まりと終わりの目安。' : i === 7 ? ' およそこの高さで下大静脈が横隔膜（大静脈孔）を通る。' : i === 9 ? ' およそこの高さで食道が横隔膜（食道裂孔）を通る。' : i === 11 ? ' およそこの高さで大動脈が横隔膜（大動脈裂孔）を通り、胸管も伴う。' : ''))),
  ]],
  ['横隔膜', [T('diaph', '横隔膜', 'Diaphragm', ['diaph'], C.mus, '胸腔と腹腔を分けるドーム状の筋。右の円蓋は肝臓のため左より高い。大静脈孔（第8胸椎）・食道裂孔（第10胸椎）・大動脈裂孔（第12胸椎）を通る構造がある。横隔神経（C3〜C5）が支配する主な吸気筋。')]],
  ['肺・気道', [
    T('rlS', '右肺 上葉', 'Right upper lobe', ['rlS'], C.lung[0], '右肺の上の葉。水平裂で中葉と、斜裂で下葉と分かれる。肺尖・後・前の3区域（S1〜S3）。'),
    T('rlM', '右肺 中葉', 'Right middle lobe', ['rlM'], C.lung[1], '水平裂と斜裂にはさまれた、前下の葉。外側・内側の2区域（S4・S5）。右心房の外側に接し、聴診では前胸部で聞く。'),
    T('rlI', '右肺 下葉', 'Right lower lobe', ['rlI'], C.lung[2], '斜裂より後下の葉。上・内側肺底・前肺底・外側肺底・後肺底の5区域（S6〜S10）。背部の聴診はおもにこの葉。'),
    T('llS', '左肺 上葉', 'Left upper lobe', ['llS'], C.lung[0], '斜裂より前上の葉。前縁に心切痕があり、その下に舌状の小舌（舌区：S4・S5）が出る。左肺は2葉で、右の中葉に当たるのが舌区。'),
    T('llI', '左肺 下葉', 'Left lower lobe', ['llI'], C.lung[2], '斜裂より後下の葉。肺底の区域は右と同様だが、内側肺底区は前肺底区と合わさることが多い（S7+8）。'),
    T('fisRO', '右肺の斜裂', 'Oblique fissure (right)', null, 0xffffff, '右肺の下葉を、上葉・中葉から分ける裂。後上方（およそ第4胸椎の棘突起の高さ）から前下方（第6肋軟骨の付近）へ斜めに走る。臓側胸膜が裂の奥まで入り込む。', { kind: 'derived', on: false, build: () => fissureGeo('rlI', ['rlS', 'rlM']) }),
    T('fisRH', '右肺の水平裂', 'Horizontal fissure', null, 0xffffff, '右肺の上葉と中葉を分ける裂。斜裂から前方へ、ほぼ第4肋骨・肋軟骨に沿って水平に走る。', { kind: 'derived', on: false, build: () => fissureGeo('rlM', ['rlS']) }),
    T('fisLO', '左肺の斜裂', 'Oblique fissure (left)', null, 0xffffff, '左肺の上葉と下葉を分ける裂。右の斜裂と同じく後上方から前下方へ走る。左肺に水平裂はない。', { kind: 'derived', on: false, build: () => fissureGeo('llI', ['llS']) }),
    T('trachea', '気管', 'Trachea', ['trachea'], C.air, '輪状軟骨（第6頸椎）から始まり、胸骨角の高さ（第4/第5胸椎）で左右の主気管支に分かれる。前に大動脈弓・腕頭動脈・左腕頭静脈、後ろに食道がある。'),
    T('mb', '主気管支（右・左）', 'Main bronchi', ['rmb', 'lmb'], C.air, '右は太く短く垂直に近いので、誤嚥した異物は右に入りやすい。右主気管支の上を奇静脈弓が、左主気管支の上を大動脈弓が越える。左主気管支の後ろには食道と胸大動脈がある。', { rs: 1 }),
    T('lb', '葉気管支', 'Lobar bronchi', ['rslb', 'rib_int', 'rmlb', 'rilb', 'lslb', 'lilb'], C.air, '各肺葉へ行く気管支。右は上葉気管支を出したあと中間気管支幹となり、中葉・下葉気管支に分かれる（計3本）。左は上葉・下葉の2本。'),
    T('segbr', '区域気管支', 'Segmental bronchi', ['segbr'], C.air, '肺区域へ行く気管支（右10・左8〜10）。肺区域は区域動脈とともに入り、区域間を肺静脈が走るので、区域切除の単位になる。', { rmin: 0.12 }),
  ]],
  ['胸膜', [
    T('visc', '臓側胸膜', 'Visceral pleura', ['pleura'], C.pleura, '肺の表面を覆い、葉間裂の奥まで入る漿膜。痛覚はない（自律神経の支配）。データの「Pleura」は肺の表面からおよそ0.1〜0.5cmの所にあるため、臓側胸膜として扱った。', { op: 0.18, on: false }),
    T('par', '壁側胸膜', 'Parietal pleura', null, 0x7cc7ee, '胸壁の内面（肋骨胸膜）・縦隔（縦隔胸膜）・頸部へ出る胸膜頂、横隔膜の上面（横隔胸膜）を覆う。肋間神経と横隔神経の支配で、痛みに敏感。【作図】肋骨の内面と肺の縦隔面に沿わせて作った。横隔胸膜は横隔膜の上面として表示を省いた。', { kind: 'drawn', op: 0.22, on: false }),
    T('cavity', '胸膜腔', 'Pleural cavity', null, null, '臓側胸膜と壁側胸膜のあいだの、少量の漿液だけを入れた潜在的な腔。内圧が陰圧なので肺は胸壁に沿って広がる。気胸（空気）や胸水・血胸がここにたまる。この表示では、臓側胸膜と壁側胸膜の間のすき間にあたる。', { kind: 'info' }),
    T('refl', '胸膜の反転線', 'Lines of pleural reflection', null, 0x2bb3e6, '壁側胸膜が向きを変える線。前は胸骨の後ろ（胸骨線）、下は肋骨線、後ろは椎体の外側（脊柱線）。下縁はおよそ鎖骨中線で第8肋骨、中腋窩線で第10肋骨、後方で第12肋骨の高さで、肺の下縁よりおよそ2肋骨低い。【作図】データの肋骨の位置から決めた。', { kind: 'drawn', on: false }),
    T('cdr', '肋骨横隔膜陥凹', 'Costodiaphragmatic recess', null, 0x18a0e0, '肋骨胸膜と横隔胸膜がつくる最も低い溝。安静時には肺が入らず、立位では胸水が最初にたまる。胸腔穿刺を肺の下縁より下で行う根拠になる。【作図】壁側胸膜のうち、肺の下縁より下の部分。', { kind: 'drawn', op: 0.55, on: false }),
    T('cmr', '肋骨縦隔陥凹', 'Costomediastinal recess', null, 0x58c4f0, '胸骨の後ろで肋骨胸膜が縦隔胸膜へ折れ返る所。左は心切痕のため広い。【作図】壁側胸膜のうち、前方で肺の縁より内側に出る部分。', { kind: 'drawn', op: 0.55, on: false }),
  ]],
  ['縦隔・心臓', [
    T('medi', '縦隔の区分', 'Divisions of the mediastinum', null, 0xf7c948, '胸骨角と第4/第5胸椎間を結ぶ面で、上縦隔と下縦隔に分ける。下縦隔は心膜の前（前縦隔）、心膜とその中（中縦隔）、心膜の後ろ（後縦隔）に分ける。上縦隔には大動脈弓とその枝・腕頭静脈・気管・食道・胸管・胸腺、後縦隔には胸大動脈・奇静脈・食道・胸管・迷走神経がある。【作図】胸骨角の面を黄色で示す。', { kind: 'drawn', op: 0.35, on: false }),
    T('peri', '心膜', 'Pericardium', null, 0xf1e2c0, '心臓と大血管の根部を包む袋。外層の線維性心膜は横隔膜の腱中心と癒着し、内層の漿膜性心膜との間（心膜腔）に少量の液を入れる。液が急にたまると心タンポナーデになる。【作図】心臓4腔と大血管の根部を包む面として作った。', { kind: 'drawn', op: 0.3 }),
    T('RA', '右心房', 'Right atrium', ['RA'], C.heartR, '上大静脈・下大静脈・冠状静脈洞の血を受け、三尖弁を通して右心室へ送る。心臓の右縁をつくる。'),
    T('RV', '右心室', 'Right ventricle', ['RV'], C.heartR, '心臓の前面の大部分をつくる。肺動脈弁を通して肺動脈幹へ送る。'),
    T('LA', '左心房', 'Left atrium', ['LA'], C.heartL, '心臓の後面（心底）をつくり、4本の肺静脈を受ける。すぐ後ろに食道があるので、経食道心エコーで見やすく、拡大すると食道を圧排する。'),
    T('LV', '左心室', 'Left ventricle', ['LV'], C.heartL, '心尖と左縁をつくり、壁が最も厚い。大動脈弁を通して上行大動脈へ送る。'),
    T('cor', '冠状動脈・冠状静脈洞', 'Coronary arteries / coronary sinus', ['rca', 'lca', 'cs'], C.art, '右冠状動脈と左冠状動脈は大動脈の根部（大動脈洞）から出る。冠状静脈洞は心臓の後面の冠状溝を走り、右心房に注ぐ。', { rmin: 0.12 }),
  ]],
  ['大血管', [
    T('aoAsc', '上行大動脈', 'Ascending aorta', ['aoAsc'], C.art, '左心室から起こり、心膜の中を右上へ上がる。根部から左右の冠状動脈が出る。'),
    T('aoArch', '大動脈弓', 'Aortic arch', ['aoArch'], C.art, '胸骨角の高さで始まり、同じ高さで終わる。腕頭動脈・左総頸動脈・左鎖骨下動脈を出す。下面と左肺動脈を動脈管索がつなぎ、その外側を左反回神経がくぐる。'),
    T('aoThor', '胸大動脈（下行大動脈）', 'Thoracic aorta', ['aoThor'], C.art, '第4胸椎の高さから椎体の左前を下り、第12胸椎の高さで大動脈裂孔を通る。肋間動脈・気管支動脈・食道動脈を出す。'),
    T('archbr', '大動脈弓の枝', 'Branches of the arch', ['bct', 'lcca', 'lsca', 'rcca', 'rsca'], C.art, '腕頭動脈（右総頸動脈と右鎖骨下動脈に分かれる）・左総頸動脈・左鎖骨下動脈の3本。右反回神経は右鎖骨下動脈の下をくぐる。'),
    T('ptrunk', '肺動脈幹', 'Pulmonary trunk', ['ptrunk', 'pbif'], C.pulA, '右心室から起こり、大動脈弓の下で左右の肺動脈に分かれる。静脈血を運ぶので、この図では青で示す。'),
    T('pa', '肺動脈（右・左）', 'Pulmonary arteries', ['rpa', 'lpa'], C.pulA, '右肺動脈は上行大動脈と上大静脈の後ろを右へ。左肺動脈は左主気管支の前を通る。肺門では、右は気管支の前、左は気管支の上にある。'),
    T('pv', '肺静脈', 'Pulmonary veins', ['rspv', 'ripv', 'lspv', 'lipv'], C.pulV, '左右の上・下肺静脈の4本が左心房に注ぐ。動脈血を運ぶので、この図では赤で示す。肺門では最も前と下にある。'),
    T('svc', '上大静脈', 'Superior vena cava', ['svc'], C.vein, '左右の腕頭静脈が合流してでき、右心房に注ぐ。後ろから奇静脈が注ぐ。'),
    T('ivcT', '下大静脈（胸部）', 'Inferior vena cava (thoracic part)', ['ivcT'], C.vein, '横隔膜の大静脈孔（第8胸椎）を通って、すぐ右心房に注ぐ。胸腔の中の部分はごく短い。'),
    T('bcv', '腕頭静脈（右・左）', 'Brachiocephalic veins', ['rbcv', 'lbcv'], C.vein, '内頸静脈と鎖骨下静脈が合流してでき（静脈角）、左右が合わさって上大静脈になる。左は長く、大動脈弓の枝の前を斜めに横切る。'),
    T('neckv', '内頸静脈・鎖骨下静脈', 'Internal jugular / subclavian veins', ['ijvL', 'ijvR', 'lscv', 'rscv'], C.vein, '両者の合流部が静脈角。左の静脈角に胸管が注ぐ。'),
    T('azy', '奇静脈', 'Azygos vein', ['azy'], C.vein, '脊柱の右前を上がり、第4胸椎の高さで右主気管支の上を弓状に越えて上大静脈に注ぐ。下大静脈が閉塞したときの側副路になる。'),
    T('hazy', '半奇静脈・副半奇静脈', 'Hemi-azygos / accessory hemi-azygos', ['hazy', 'ahazy'], C.vein, '左側の後肋間静脈を集め、正中を越えて奇静脈に注ぐ。'),
  ]],
  ['食道・リンパ・胸腺', [
    T('eso', '食道', 'Oesophagus', ['eso'], C.eso, '気管の後ろを下り、大動脈弓・左主気管支・左心房に順に接する（生理的狭窄）。第10胸椎の高さで食道裂孔を通る。迷走神経が表面で食道神経叢をつくる。'),
    T('tduct', '胸管', 'Thoracic duct', null, C.duct, '乳び槽から大動脈裂孔を通って胸腔に入り、胸大動脈と奇静脈の間・食道の後ろを上がる。第5胸椎付近で左へ移り、食道の左を上がって左静脈角に注ぐ。【作図】データの大動脈・奇静脈・食道・静脈角の位置から作った。', { kind: 'drawn' }),
    T('thy', '胸腺', 'Thymus', ['thyL', 'thyR'], C.thy, '胸骨の後ろ、上縦隔から前縦隔にある。小児で大きく、成人では脂肪に置き換わる。'),
  ]],
  ['神経', [
    T('vag', '迷走神経（右・左）', 'Vagus nerves', ['vagL', 'vagR'], C.nerve, '右は気管の右を下り、奇静脈弓の内側を通る。左は左総頸動脈と左鎖骨下動脈の間を下り、大動脈弓の左前を越える。どちらも肺門の後ろを通って食道神経叢をつくる（横隔神経は肺門の前を通る）。【データの限界】左迷走神経は大動脈弓の高さまでしかない。', { rmin: 0.12 }),
    T('rln', '反回神経（右・左）', 'Recurrent laryngeal nerves', null, C.nerve, '右は右鎖骨下動脈の下を、左は大動脈弓の下（動脈管索の外側）をくぐって反転し、気管食道溝を上がって喉頭の筋（輪状甲状筋以外）を支配する。左は経路が長いので、大動脈瘤や縦隔の腫瘍で障害されて嗄声が起きやすい。【作図】データにないため、迷走神経・鎖骨下動脈・大動脈弓・気管・食道の位置から作った。', { kind: 'drawn' }),
    T('phr', '横隔神経（右・左）', 'Phrenic nerves', null, C.nerve, '頸神経C3〜C5から出て前斜角筋の前を下る。右は腕頭静脈・上大静脈・右心房の外側を、左は大動脈弓の外側と左心室の外側を、肺門の前を通って横隔膜に至る。横隔膜の運動と、心膜・縦隔胸膜・横隔胸膜の感覚を担う。【作図】データにないため、心膜の外側面と大血管の位置から作った。', { kind: 'drawn' }),
    T('sym', '交感神経幹（右・左）', 'Sympathetic trunks', ['symL', 'symR', 'symGL', 'symGR'], C.nerve, '肋骨頭の前を縦に走る神経節の鎖。下部の胸神経節から大・小内臓神経が出て、横隔膜を貫いて腹部へ行く。', { rmin: 0.1 }),
  ]],
];

/* ================= アトラス表示（胸腔・腹腔で共通） =================
   A＝いま表示しているアトラス。胸腔は専用のシーン、腹腔は腹腔鏡と同じシーンを外から照らして見る。
   腹腔の材質は腹腔鏡の表示と共有なので、アトラスで変えた表示・透明度は、腹腔鏡へ戻るときに元に戻す。 */
const tScene = new THREE.Scene(); tScene.background = new THREE.Color(0x0b0d18);
const tCam = new THREE.PerspectiveCamera(38, innerWidth / innerHeight, 0.5, 600); tCam.up.set(0, 0, -1);
const tHemi = new THREE.HemisphereLight(0xffffff, 0x3a3046, 1.1), tHead = new THREE.DirectionalLight(0xffffff, 1.6), tKey = new THREE.DirectionalLight(0xfff2e6, 0.7);
tKey.position.set(-40, 60, -80); tScene.add(tHemi, tHead, tHead.target, tKey);
let tCtl = null, A = null;
addEventListener('resize', () => { tCam.aspect = innerWidth / innerHeight; tCam.updateProjectionMatrix(); });
Object.assign(TX, { kind: 'thorax', title: '胸腔の構造', groups: TGROUPS, home: { pos: V3(0, 95, -27), tgt: V3(0, 0, -27) }, prefix: 'tl_',
  wallLabel: '胸壁', layerLabel: '肺', layerIds: ['rlS', 'rlM', 'rlI', 'llS', 'llI'], layerExtra: ['fisRO', 'fisRH', 'fisLO'] });
const ATL = { thorax: TX };

function tMat(it) {
  return new THREE.MeshStandardMaterial({ color: it.color, roughness: 0.52, metalness: 0, side: THREE.DoubleSide,
    transparent: it.op < 1, opacity: it.op, depthWrite: it.op >= 1, polygonOffset: it.kind === 'derived', polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
}
function finishItem(it, at) {                              // 構造の共通の後処理（材質の元の値・目印の位置・初期状態）
  it.mats = [...new Set(it.meshes.map((m) => m.material))];
  it.base = it.mats.map((m) => (at.kind === 'thorax' ? { op: 1, tr: false, dw: true } : { op: m.opacity, tr: m.transparent, dw: m.depthWrite }));
  for (const m of it.meshes) { m.userData.item = it; if (!m.geometry.boundsTree) m.geometry.computeBoundsTree(); }
  const box = new THREE.Box3(); for (const m of it.meshes) { m.geometry.computeBoundingBox(); box.union(m.geometry.boundingBox.clone().applyMatrix4(m.matrixWorld)); }
  it.anchor = box.isEmpty() ? V3() : box.getCenter(V3()); it.op0 = it.op; it.on0 = it.on;
}
function buildThorax() {
  const t0 = performance.now(), peri = pericardGeo(), pl = pleuraGeo();
  const drawn = { peri: () => peri, par: () => pl.par, cdr: () => pl.cdr, cmr: () => pl.cmr, refl: () => pl.refl, medi: () => mediastGeo(),
    tduct: () => tubeGeo(ductLines(), 0.16), rln: () => tubeGeo(rlnLines(), 0.1), phr: () => tubeGeo(phrenicLines(peri), 0.13) };
  for (const [gname, list] of TGROUPS) for (const it of list) {
    it.group = gname; TX.items.push(it); TX.byId[it.id] = it; it.meshes = [];
    if (it.kind === 'info') continue;
    const gs = [];
    if (it.build) gs.push(it.build());
    else if (drawn[it.id]) gs.push(drawn[it.id]());
    else for (const k of it.src) { if (TD.meshes[k]) gs.push(tMeshGeo(k)); else if (TD.curves[k]) gs.push(tubeGeo(cLines(k), it.rmin ?? (it.color === C.nerve ? 0.1 : 0.15), it.rs ?? 1)); }
    const mat = tMat(it);
    for (const g of gs) { if (!g) continue; g.computeBoundingSphere(); const m = new THREE.Mesh(g, mat); m.renderOrder = it.op < 1 ? 2 : 0; tScene.add(m); it.meshes.push(m); }
    finishItem(it, TX); it.op = 1; it.op0 = it.op0 ?? 1; tSetOp(it, it.op0); tSetOn(it, it.on);
  }
  const zS = TX.zSA, [yV, yS] = TX.medY, hc = TX.heartC;              // 縦隔の区分の文字
  TX.extraLabels = () => (TX.byId.medi.on ? [['上縦隔', V3(0.5, (yV + yS) / 2, zS - 4)], ['前縦隔', V3(0.5, yS - 0.8, zS + 5)], ['中縦隔', hc.clone()], ['後縦隔', V3(0.5, yV + 0.8, zS + 6)]] : []);
  TX.wallIds = TX.items.filter((i) => i.group === '胸壁の骨格').map((i) => i.id);
  TX.built = true; TX.buildMs = Math.round(performance.now() - t0); TX.view = { pos: TX.home.pos.clone(), tgt: TX.home.tgt.clone() };
}

/* ---- 腹腔アトラス：腹腔鏡と同じ構造を、外から照らして見る ---- */
const AB = (id, ja, en, meshes, desc, o = {}) => ({ id, ja, en, meshes: meshes.filter(Boolean), desc, kind: o.kind ?? 'data', on: o.on ?? true, op: 1 });
function buildAbdAtlas() {
  const K = (...ks) => ks.map((k) => (ORG[k] && ORG[k].mesh) || null), mk = (k) => marks.children.find((m) => m.userData.key === k) || null;
  const G = [
    ['消化管', [
      AB('a_stom', '胃', 'Stomach', K('stom'), '噴門・胃底・胃体・幽門部からなる。小彎に小網、大彎に大網がつく。後ろは網嚢を隔てて膵臓に接する。'),
      AB('a_duod', '十二指腸', 'Duodenum', K('duod'), '幽門から十二指腸空腸曲までの、約25cmのC字形の腸。上部（球部）以外は後腹膜に固定される。下行部の大十二指腸乳頭に総胆管と膵管が開く。'),
      AB('a_si', '小腸（空腸・回腸）', 'Jejunum / ileum', [SI.mesh], '十二指腸空腸曲から回盲弁まで。小腸間膜で後腹壁に吊られ、よく動く。口側のおよそ2/5が空腸、残りが回腸。【作図】Z-Anatomy の小腸の中心線から管を作り直したもの。', { kind: 'drawn' }),
      AB('a_colA', '盲腸・上行結腸', 'Cecum / ascending colon', K('colA'), '右腸骨窩の盲腸から、肝の下面（右結腸曲）まで上がる。後腹膜に固定される。'),
      AB('a_colT', '横行結腸', 'Transverse colon', K('colT'), '右結腸曲から左結腸曲まで。横行結腸間膜をもってよく動き、前面に大網がつく。'),
      AB('a_colD', '下行結腸', 'Descending colon', K('colD'), '左結腸曲から骨盤縁まで、左の側腹部を下る。後腹膜に固定される。'),
      AB('a_colS', 'S状結腸', 'Sigmoid colon', K('colS', 'colS2'), '骨盤縁から第3仙椎の高さ（直腸の始まり）まで。S状結腸間膜をもってよく動く。'),
      AB('a_app', '虫垂', 'Vermiform appendix', K('app'), '盲腸の後内側、3本の結腸ひもが集まる所から出る。向きは個人差が大きく、盲腸の後ろにあることが多い。'),
      AB('a_taen', '結腸ひも', 'Taeniae coli', K('tFree', 'tMeso', 'tOm'), '結腸の縦走筋が集まった3本の帯（自由ひも・間膜ひも・大網ひも）。虫垂の根部で合流するので、手術で虫垂を探す目印になる。'),
    ]],
    ['実質臓器', [
      AB('a_liver', '肝臓', 'Liver', K('liver'), '右上腹部を占める。下面の肝門に門脈・固有肝動脈・総胆管が出入りする。前面は肝鎌状間膜で、外見上の右葉と左葉に分かれる。'),
      AB('a_gb', '胆嚢', 'Gallbladder', K('gb'), '肝の下面の胆嚢窩にある。胆嚢管が総肝管と合わさって総胆管になる。'),
      AB('a_spleen', '脾臓', 'Spleen', K('spleen'), '左上腹部、第9〜第11肋骨の高さにある。脾門に脾動静脈が出入りする。'),
      AB('a_panc', '膵臓', 'Pancreas', K('panc'), '後腹膜臓器。頭部は十二指腸のC字の中、体部と尾部は左へ脾門まで伸びる。前は網嚢を隔てて胃に接する。'),
      AB('a_kid', '腎臓（左右）', 'Kidneys', K('kidL', 'kidR'), '後腹膜にあり、およそ第12胸椎〜第3腰椎の高さ。右は肝臓があるため左より低い。腎周囲脂肪に包まれる。'),
      AB('a_adr', '副腎（左右）', 'Suprarenal glands', K('adrL', 'adrR'), '腎の上内側にある内分泌腺。右は三角形で下大静脈の後ろ、左は半月形。'),
    ]],
    ['腹膜・間膜', [
      AB('a_omen', '大網', 'Greater omentum', K('omen'), '胃の大彎から前掛けのように垂れ下がり、折り返して横行結腸につく。脂肪と胃大網動静脈の枝を含み、炎症の場所を覆うように動く。'),
      AB('a_lomen', '肝胃間膜（小網）', 'Hepatogastric ligament', K('lomen'), '肝と胃の小彎をつなぐ薄い膜。小網の左の大部分を占める。'),
      AB('a_hd', '肝十二指腸間膜（小網）', 'Hepatoduodenal ligament', [LOMEN.hd], '小網の右の自由縁。総胆管（右前）・固有肝動脈（左前）・門脈（後）を包み、網嚢孔の前縁になる。【作図】門脈三つ組の位置から作った。', { kind: 'drawn' }),
      AB('a_mcol', '横行結腸間膜', 'Transverse mesocolon', K('mcol'), '横行結腸を後腹壁（膵臓の前）につなぐ。腹腔を結腸の上と下に分け、中結腸動静脈が通る。'),
      AB('a_mes', '小腸間膜', 'Mesentery', [MES.mesh], '根部は左の第2腰椎の高さから右の仙腸関節へ斜めに約15cm。空腸・回腸動静脈が通る。【作図】小腸の中心線と根部から作った。', { kind: 'drawn' }),
      AB('a_mapp', '虫垂間膜', 'Meso-appendix', K('mapp'), '虫垂を吊る小さな間膜。虫垂動脈が通る。'),
      AB('a_teres', '肝円索', 'Ligamentum teres', [mk('teres')], '胎生期の左臍静脈の遺残。臍から肝鎌状間膜の自由縁を通って肝へ行く。【作図】', { kind: 'drawn' }),
      AB('a_falci', '肝鎌状間膜', 'Falciform ligament', [mk('falci')], '肝の前面と前腹壁をつなぐ腹膜のひだ。自由縁に肝円索を含む。【作図】', { kind: 'drawn' }),
      AB('a_folds', '臍索（正中・内側）', 'Umbilical ligaments', [mk('median'), mk('medial-1'), mk('medial1')], '正中臍索は尿膜管、内側臍索は臍動脈の遺残。腹腔鏡では腹膜を持ち上げる正中・内側臍ひだとして見える（腹腔鏡の表示ではひだとして描いている）。【作図】', { kind: 'drawn' }),
      AB('a_ret', '後腹膜（壁側腹膜）', 'Posterior parietal peritoneum', [RET.mesh], '後腹壁を覆う腹膜。下に大血管・尿管・腎・筋がある。【作図】後腹膜の構造の上にかぶせて作った。', { kind: 'drawn', on: false }),
      AB('a_wall', '前腹壁（気腹後）', 'Anterior abdominal wall', [wall], '気腹して持ち上がった腹壁の内面（壁側腹膜）。【作図】気腹後の断面の形から作った。', { kind: 'drawn', on: false }),
    ]],
    ['動脈', [
      AB('a_aorta', '腹部大動脈', 'Abdominal aorta', K('aorta'), '大動脈裂孔（第12胸椎）から入り、第4腰椎の高さで左右の総腸骨動脈に分かれる。前から腹腔動脈・上腸間膜動脈・下腸間膜動脈を出す。'),
      AB('a_celiac', '腹腔動脈の枝', 'Branches of the celiac trunk', K('spa', 'lga', 'pha'), '脾動脈（膵の上縁を蛇行して脾門へ）、左胃動脈（小彎へ）、固有肝動脈（肝十二指腸間膜の中を肝門へ）。腹腔動脈そのものはデータにない。'),
      AB('a_sma', '上腸間膜動脈と枝', 'Superior mesenteric artery', K('sma', 'ica', 'icaC', 'icaI', 'rca', 'mca'), '第1腰椎の高さで大動脈から出て、膵頸部の後ろ、十二指腸水平部の前を通り小腸間膜に入る。空腸・回腸動脈、回結腸・右結腸・中結腸動脈を出す。'),
      AB('a_ima', '下腸間膜動脈と枝', 'Inferior mesenteric artery', K('ima', 'lca', 'lcaA', 'lcaD', 'sga', 'sar'), '第3腰椎の高さで大動脈から出る。左結腸動脈・S状結腸動脈を出し、上直腸動脈となって骨盤へ下る。'),
      AB('a_marg', '辺縁動脈', 'Marginal artery', K('marg'), '結腸の内側縁に沿って、各結腸動脈をつなぐ吻合の動脈。'),
      AB('a_appA', '虫垂動脈', 'Appendicular artery', K('appA'), '回結腸動脈の枝で、虫垂間膜の中を通る。虫垂切除で結紮する血管。'),
      AB('a_iliacA', '総腸骨・外腸骨動脈', 'Common / external iliac arteries', K('ciaL', 'ciaR', 'eiaL', 'eiaR'), '総腸骨動脈は骨盤縁（仙腸関節の前）で内・外腸骨動脈に分かれ、分岐部の前を尿管が横切る。外腸骨動脈は鼠径靱帯の下で大腿動脈になる。'),
      AB('a_iea', '下腹壁動静脈', 'Inferior epigastric vessels', K('ieaL', 'ieaR', 'ievL', 'ievR'), '外腸骨動静脈から出て腹膜前腔を上がり、外側臍ひだをつくる。内側鼠径ヘルニアと外側鼠径ヘルニアの境。'),
      AB('a_tes', '精巣動静脈', 'Testicular vessels', K('tesAL', 'tesAR', 'tesVL', 'tesVR'), '精巣動脈は腎動脈の少し下で大動脈から出て、後腹膜を下り内鼠径輪から精索へ入る。精巣静脈は右が下大静脈、左が左腎静脈に注ぐ。'),
    ]],
    ['静脈', [
      AB('a_ivc', '下大静脈', 'Inferior vena cava', K('ivc'), '第5腰椎の高さで左右の総腸骨静脈が合流してでき、大動脈の右を上がって大静脈孔（第8胸椎）へ。'),
      AB('a_iliacV', '総腸骨・外腸骨静脈', 'Common / external iliac veins', K('civL', 'civR', 'eivL', 'eivR'), '同名動脈に伴う。左総腸骨静脈は右総腸骨動脈の後ろを通る。'),
      AB('a_pv', '門脈', 'Portal vein', K('pv'), '膵頸部の後ろで上腸間膜静脈と脾静脈が合流してでき、肝十二指腸間膜の後部を肝門へ上がる。'),
      AB('a_smv', '上腸間膜静脈と枝', 'Superior mesenteric vein', K('smv', 'rcv', 'mcv'), '上腸間膜動脈の右を並んで走り、門脈になる。'),
      AB('a_imv', '下腸間膜静脈と枝', 'Inferior mesenteric vein', K('imv', 'sgv'), '動脈と離れて左を上がり、脾静脈（または合流部）に注ぐ。'),
      AB('a_spv', '脾静脈', 'Splenic vein', K('spv'), '膵の後面を通り、膵頸部の後ろで門脈に合流する。'),
      AB('a_gev', '胃大網静脈', 'Gastro-omental veins', K('rgev', 'lgev'), '胃の大彎に沿う。右は上腸間膜静脈へ、左は脾静脈へ注ぐ。'),
    ]],
    ['尿路・生殖・胆道', [
      AB('a_ure', '尿管', 'Ureters', K('ureL', 'ureR'), '腎盂から大腰筋の前を下り、骨盤縁で総腸骨動脈の分岐部の前を越える。精巣動静脈が前を斜めに横切る。'),
      AB('a_blad', '膀胱', 'Urinary bladder', K('blad'), '腹膜外の臓器で、上面だけを腹膜が覆う。充満すると前腹壁に沿って持ち上がる。'),
      AB('a_dd', '精管', 'Ductus deferens', K('ddL', 'ddR'), '内鼠径輪から腹膜の下に入り、外腸骨動静脈の前を越え、尿管の上を越えて膀胱の後ろへ向かう。'),
      AB('a_bd', '総胆管', 'Bile duct', K('bd'), '肝十二指腸間膜の右前を下り、十二指腸上部と膵頭の後ろを通って、下行部の大十二指腸乳頭に開く。'),
    ]],
    ['筋・靱帯', [
      AB('a_ps', '大腰筋・腸骨筋', 'Psoas / iliacus', K('psL', 'psR', 'ilL', 'ilR', 'ipfL', 'ipfR'), '後腹壁の筋。大腰筋の前を尿管・精巣動静脈・陰部大腿神経が下る。'),
      AB('a_ing', '鼠径靱帯', 'Inguinal ligament', K('ingL', 'ingR'), '上前腸骨棘と恥骨結節を結ぶ、外腹斜筋腱膜の下縁。腹腔側からは直接見えない（腹膜を開くと腸恥靱帯が見える）。'),
    ]],
  ];
  const at = { kind: 'abd', title: '腹腔の構造', groups: G, items: [], byId: {}, home: { pos: V3(0, 80, 4), tgt: V3(0, 2, 4) }, prefix: 'al_',
    wallLabel: '腹壁', wallIds: ['a_wall', 'a_ret'], layerLabel: '大網・小腸', layerIds: ['a_omen', 'a_si', 'a_mes'], layerExtra: [], extraLabels: () => [] };
  for (const [g, list] of G) for (const it of list) { it.group = g; at.items.push(it); at.byId[it.id] = it; finishItem(it, at); }
  at.all = at.items.flatMap((it) => it.meshes); at.built = true; at.view = { pos: at.home.pos.clone(), tgt: at.home.tgt.clone() };
  ATL.abd = at;
}

function tSetOn(it, on) { it.on = on; for (const m of it.meshes) m.visible = on; const cb = $((A ? A.prefix : 'tl_') + it.id); if (cb) cb.checked = on; }
function tSetOp(it, op) {                                  // 透明度（腹腔は元の材質の値に掛ける）
  it.op = op; if (!it.mats) return;
  it.mats.forEach((m, i) => { const b = it.base[i]; m.opacity = b.op * op; m.transparent = b.tr || op < 1; m.depthWrite = op >= 1 ? b.dw : false; m.needsUpdate = true; });
  for (const x of it.meshes) x.renderOrder = op < 1 ? 2 : 0;
}

/* ---- 一覧・説明・操作 ---- */
function buildPanel() {
  const box = $('tlist'), P = A.prefix;
  box.innerHTML = `<div class="plh">${A.title}<button id="tlClose" aria-label="閉じる">×</button></div>` + A.groups.map(([g, list], gi) =>
    `<details class="tg" ${(A.kind !== 'thorax' || gi !== 0) && !TOUCH ? 'open' : ''}><summary><input type="checkbox" class="tgc" data-g="${gi}" checked>${g}</summary>` + list.map((it) =>
      `<div class="plr">${it.kind === 'info' ? '<span class="tdot"></span>' : `<input type="checkbox" id="${P}${it.id}" ${it.on ? 'checked' : ''}>`}<span class="pln" data-id="${it.id}">${it.ja}</span>${it.kind === 'drawn' ? '<em class="tk">作図</em>' : it.kind === 'derived' ? '<em class="tk d">算出</em>' : ''}</div>`).join('') + '</details>').join('')
    + '<div class="pln2">名前を押すと選んで説明を出します。「作図」はデータにない構造を位置関係から描いたもの、「算出」はデータの形から求めたもの。</div>';
  for (const it of A.items) { const cb = $(P + it.id); if (cb) cb.onchange = (e) => tSetOn(it, e.target.checked); }
  box.querySelectorAll('.pln').forEach((e) => { e.onclick = () => tSelect(A.byId[e.dataset.id]); });
  box.querySelectorAll('.tgc').forEach((e) => { e.onclick = (ev) => ev.stopPropagation(); e.onchange = () => { for (const it of A.groups[+e.dataset.g][1]) if (it.kind !== 'info') tSetOn(it, e.checked); }; });
  $('tlClose').onclick = () => $('tlist').classList.remove('on');
  $('tbWall').textContent = A.wallLabel; $('tbLung').textContent = A.layerLabel;
}
function tSelect(it) {
  if (A.sel && A.sel.mats) for (const m of A.sel.mats) if (m.emissive) m.emissive.setHex(0x000000);
  A.sel = it; if (!it) { $('tinfo').classList.remove('on'); return; }
  if (it.mats) for (const m of it.mats) if (m.emissive) m.emissive.setHex(0x3a2a08);
  const src = A.kind === 'thorax' ? 'Z-Anatomy' : 'Z-Anatomy（腹腔）';
  const kind = it.kind === 'drawn' ? '<em class="tk">作図</em>' : it.kind === 'derived' ? '<em class="tk d">データから算出</em>' : it.kind === 'info' ? '<em class="tk i">空間（形なし）</em>' : `<em class="tk z">${src}</em>`;
  $('tinfo').innerHTML = `<div class="tih"><b>${it.ja}</b>${kind}<button id="tiClose" aria-label="閉じる">×</button></div><div class="tie">${it.en} · ${it.group}</div><p>${it.desc}</p>`
    + (it.kind === 'info' ? '' : `<div class="tic"><label>透明度 <input type="range" id="tiOp" min="0.05" max="1" step="0.05" value="${it.op}"></label><button id="tiHide">${it.on ? '隠す' : '表示する'}</button><button id="tiOnly">これだけ表示</button></div>`);
  $('tinfo').classList.add('on'); $('tiClose').onclick = () => tSelect(null);
  if (it.kind !== 'info') {
    $('tiOp').oninput = (e) => tSetOp(it, +e.target.value);
    $('tiHide').onclick = () => { tSetOn(it, !it.on); tSelect(it); };
    $('tiOnly').onclick = () => { for (const x of A.items) if (x.kind !== 'info') tSetOn(x, x === it); toast(`${it.ja}だけを表示（リセットで戻る）`); };
    if (!it.on) tSetOn(it, true);
    if (it.anchor) tCtl.target.lerp(it.anchor, 0.5);
  }
}
const tGroupSet = (ids, f) => { for (const id of ids) { const it = A.byId[id]; if (it) f(it); } };
function tReset() {
  for (const it of A.items) { if (it.kind === 'info') continue; tSetOn(it, it.on0); tSetOp(it, it.op0); }
  tSelect(null); A.labels = false; $('tbLabels').classList.remove('on');
  tCam.position.copy(A.home.pos); tCtl.target.copy(A.home.tgt); tCtl.update(); toast('初期表示に戻した');
}
function saveAbd() { const at = ATL.abd; at.snap = at.all.map((m) => [m, m.visible, m.material.opacity, m.material.transparent, m.material.depthWrite, m.renderOrder]); }
function restoreAbd() {                                    // 腹腔鏡へ戻る前に、材質と表示を腹腔鏡の状態へ戻す
  const at = ATL.abd; if (!at || !at.snap) return;
  for (const [m, v, op, tr, dw, ro] of at.snap) { m.visible = v; m.material.opacity = op; m.material.transparent = tr; m.material.depthWrite = dw; m.material.needsUpdate = true; m.renderOrder = ro; if (m.material.emissive) m.material.emissive.setHex(0x000000); }
  at.snap = null;
}
function enterAtlas(kind) {
  if (kind === 'abd' && W.kind !== 'abd') leaveVats();   // 腹腔アトラスは腹腔鏡と同じシーン・光を使う
  const at = ATL[kind];
  if (!at || !at.built) { $('tbusy').classList.add('on'); setTimeout(() => { if (kind === 'thorax') buildThorax(); else buildAbdAtlas(); $('tbusy').classList.remove('on'); enterAtlas(kind); }, 30); return; }
  if (A && A !== at) leaveAtlas(true);
  if (!tCtl) { tCtl = new OrbitControls(tCam, canvas); tCtl.enableDamping = true; tCtl.dampingFactor = 0.12; tCtl.minDistance = 8; tCtl.maxDistance = 220; }
  if (A !== at || MODE !== 'atlas') {
    A = at;
    if (kind === 'abd') { saveAbd(); for (const it of at.items) { tSetOn(it, it.on); tSetOp(it, it.op); } }
    tCam.position.copy(at.view.pos); tCtl.target.copy(at.view.tgt); tCtl.update(); buildPanel();
  }
  MODE = 'atlas'; state = 'thorax'; document.body.classList.remove('running'); document.body.classList.add('thorax'); document.body.classList.toggle('atlas-abd', (kind === 'abd' && W.kind === 'abd') || (kind === 'thorax' && W.kind === 'vats')); $('tbLap').textContent = W.kind === 'vats' ? '← 胸腔鏡へ' : '← 腹腔鏡へ'; show('menu', false);
  tCtl.enabled = true; toast((kind === 'abd' ? '腹腔アトラス' : '胸腔モード') + '：ドラッグで回転、ホイール・ピンチで拡大、右ドラッグ・2本指で移動');
}
function leaveAtlas(keepMode) {
  if (A) { A.view = { pos: tCam.position.clone(), tgt: tCtl.target.clone() }; if (A.sel) tSelect(null); if (A.kind === 'abd') restoreAbd(); }
  A = null; if (!keepMode) MODE = 'abd'; document.body.classList.remove('thorax', 'atlas-abd'); if (tCtl) tCtl.enabled = false; $('tlist').classList.remove('on'); $('tlabels').innerHTML = '';
}
const enterThorax = () => enterAtlas('thorax');
$('goThorax').onclick = enterThorax;
$('goAtlasA').onclick = () => { start(); enterAtlas('abd'); };       // 腹腔の状態（体位・大網など）を初期化してから外から見る
$('goFree').addEventListener('click', () => leaveAtlas(), true);
$('btnAtlas').onclick = () => enterAtlas(W.kind === 'vats' ? 'thorax' : 'abd');
$('tbAtlasA').onclick = () => enterAtlas(W.kind === 'vats' ? 'thorax' : 'abd');
$('tbLap').onclick = () => { leaveAtlas(); document.body.classList.add('running'); state = 'run'; };
$('tbMenuT').onclick = () => { if (tCtl) tCtl.enabled = false; state = 'menu'; show('menu', true); };
$('tbListT').onclick = () => $('tlist').classList.toggle('on');
$('tbWall').onclick = () => { const ids = A.wallIds, on = !ids.some((id) => A.byId[id] && A.byId[id].on); tGroupSet(ids, (it) => tSetOn(it, on)); toast(`${A.wallLabel}を${on ? '表示' : '隠した'}`); };
$('tbLung').onclick = () => { const it0 = A.byId[A.layerIds[0]], next = !it0.on ? 'on' : it0.op >= 1 ? 'half' : 'off';
  tGroupSet(A.layerIds, (it) => { if (next === 'on') { tSetOn(it, true); tSetOp(it, 1); } else if (next === 'half') tSetOp(it, 0.3); else tSetOn(it, false); });
  tGroupSet(A.layerExtra, (it) => tSetOn(it, next === 'half'));                 // 葉間裂は肺を透かしたときだけ見せる
  toast(`${A.layerLabel}を${next === 'on' ? '表示' : next === 'half' ? '半透明に' : '隠した（奥が見える）'}`); };
$('tbLabels').onclick = () => { A.labels = !A.labels; $('tbLabels').classList.toggle('on', A.labels); if (!A.labels) $('tlabels').innerHTML = ''; };
$('tbReset').onclick = tReset;
// クリック（ドラッグでない）で選択
{ let down = null;
  canvas.addEventListener('pointerdown', (e) => { if (MODE === 'atlas' && state === 'thorax') down = [e.clientX, e.clientY]; });
  canvas.addEventListener('pointerup', (e) => {
    if (MODE !== 'atlas' || state !== 'thorax' || !down) return; const moved = Math.hypot(e.clientX - down[0], e.clientY - down[1]); down = null; if (moved > 5) return;
    const r = new THREE.Raycaster(); r.firstHitOnly = true; r.setFromCamera(new THREE.Vector2(e.clientX / innerWidth * 2 - 1, -e.clientY / innerHeight * 2 + 1), tCam);
    const ms = A.items.flatMap((it) => (it.on && it.op > 0.12 ? it.meshes : [])), h = r.intersectObjects(ms, false)[0];
    tSelect(h ? h.object.userData.item : null);
  }); }
addEventListener('keydown', (e) => { if (MODE !== 'atlas' || state !== 'thorax') return; if (e.code === 'Escape') $('tbMenuT').click(); if (e.code === 'KeyV') $('tbListT').click(); });
addEventListener('keydown', (e) => { if (MODE === 'abd' && state === 'run' && e.code === 'KeyG') enterAtlas(W.kind === 'vats' ? 'thorax' : 'abd'); });

/* ---- 描画 ---- */
const _tv = V3();
function atlasFrame(dt) {
  if (tCtl) tCtl.update();
  let sc = tScene;
  renderer.setScissorTest(false); renderer.setViewport(0, 0, innerWidth, innerHeight); renderer.setRenderTarget(null);
  if (A && A.kind === 'abd') {
    // 腹腔：腹腔鏡と同じ光の種類（スポット＋点光源）をカメラの位置に置き、同じ後処理の描画先に描く。
    // 光の種類や描画先が変わると、組織の重いシェーダーを別にコンパイルし直すことになる（入るたびに数秒固まった）
    const L1 = scopeLight, L2 = scopeLight2, sv = [L1.intensity, L1.distance, L1.decay, L1.angle, L1.penumbra, L2.intensity, L2.distance, L2.decay, fill.intensity];
    ext.visible = false; extLight.visible = extDir.visible = false; L1.visible = L2.visible = true; scene.fog.far = 1e4;
    L1.position.copy(tCam.position).add(V3(-6, 12, -6)); L1.target.position.copy(tCtl ? tCtl.target : V3()); L1.target.updateMatrixWorld();
    L2.position.copy(tCam.position);
    L1.intensity = 1.5; L1.distance = 0; L1.decay = 0; L1.angle = 1.2; L1.penumbra = 0.6; L2.intensity = 0.55; L2.distance = 0; L2.decay = 0; fill.intensity = 0.75;
    const ex = renderer.toneMappingExposure; renderer.toneMappingExposure = 1.4;     // 腹腔の組織の材質は暗めなので少し明るく
    const rp = composer.passes[0]; rp.camera = tCam; rp.scene = scene; bloom.enabled = LapCam.enabled = false;
    renderer.setClearColor(0x0b0d18, 1); composer.render(dt); renderer.setClearColor(0x000000, 1);
    rp.camera = camera; bloom.enabled = LapCam.enabled = true; renderer.toneMappingExposure = ex;
    [L1.intensity, L1.distance, L1.decay, L1.angle, L1.penumbra, L2.intensity, L2.distance, L2.decay, fill.intensity] = sv;
  } else {
    tHead.position.copy(tCam.position); tHead.target.position.copy(tCtl ? tCtl.target : V3());
    renderer.setClearColor(0x0b0d18, 1); renderer.clear(); renderer.render(sc, tCam); renderer.setClearColor(0x000000, 1);
  }
  if (!A) return;
  // 名前の表示（見えている構造だけ。手前に別の構造があれば出さない）
  A.labT = (A.labT ?? 0) - dt; if (A.labT > 0) return; A.labT = 0.25;
  const box = $('tlabels'), list = [];
  if (A.labels) for (const it of A.items) if (it.on && it.meshes.length) list.push([it.ja, it.anchor, it]);
  for (const [n, p] of A.extraLabels()) list.push([n, p, null]);
  const r = new THREE.Raycaster(); r.firstHitOnly = true; const ms = A.items.flatMap((it) => (it.on && it.op >= 0.6 ? it.meshes : []));
  box.innerHTML = list.map(([n, p, it]) => { _tv.copy(p).project(tCam); if (_tv.z > 1) return '';
    const x = (_tv.x + 1) / 2 * innerWidth, y = (1 - _tv.y) / 2 * innerHeight; if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) return '';
    if (it) { const d = p.distanceTo(tCam.position); r.set(tCam.position, p.clone().sub(tCam.position).normalize()); r.far = d; const h = r.intersectObjects(ms, false)[0]; if (h && h.distance < d - 1.5 && h.object.userData.item !== it) return ''; }
    return `<div class="lab${it ? '' : ' medl'}" style="left:${x}px;top:${y}px">${n}</div>`; }).join('');
}
window.__tx = { TX, ATL, enterThorax, enterAtlas, leaveAtlas, tSelect, tReset, tSetOn, tSetOp, get A() { return A; }, get MODE() { return MODE; }, tCam, get tCtl() { return tCtl; } };

/* ================= 胸腔鏡モード（VATS：胸腔鏡の視点） =================
   側臥位（手術する側を上）で、手術する側の肺は虚脱させた（片肺換気）胸腔に、肋間のポートから胸腔鏡を入れる。
   スコープの操作・画面効果・露出は腹腔鏡と共通（main.js の W を胸腔に差し替える）。
   形のもと：胸腔アトラス（Z-Anatomy）の肋骨・横隔膜・肺葉・縦隔の構造と、作図した壁側胸膜。
   - 胸壁：壁側胸膜（作図）を内側から見る。肋骨の上は白っぽく少し出っぱり、肋間は肋間筋の赤み、肋骨の下縁には肋間動静脈。
   - 縦隔：縦隔胸膜の下にある構造は、腹腔の後腹膜と同じく「膜越しの色と隆起」で表す（構造そのものは描かない）。
   - 肺：Z-Anatomy の肺葉を、肺門へ向かって縮めて虚脱させた（作図）。
   色と隆起は作図で、実際の見え方は脂肪の量・癒着・炭粉沈着で大きく変わる。 */
const vScene = new THREE.Scene(); vScene.background = new THREE.Color(0x000000);
const VS = { side: 'r', r: null, l: null, PL: null, abd: null };
const VCOL = { rib: 0xe8d2c8, ics: 0xa85a52, groove: 0x7e4566, spine: 0xe0b88a, fat: 0xe3bc96, vein: 0x6e5a9a, azy: 0x5c4a86, aorta: 0xe8c8b4, artB: 0xe2bca8,
  eso: 0xd09080, air: 0xe8dcd0, peri: 0xdcae96, pa: 0x7a6aa8, pv: 0xb06070, nerve: 0xf4ead2, bone: 0xe6d8c6, thy: 0xeac88c, duct: 0xf0e6d0, mus: 0xa8645c, tendon: 0xe6d8cc, lung: 0xd59a96 };
const vc = (hex) => new THREE.Color(hex);

/* 点の空間ハッシュ（近い点を速く探す） */
class VHash {
  constructor(cs) { this.cs = cs; this.m = new Map(); }
  add(x, y, z, v) { const c = this.cs, k = `${Math.floor(x / c)},${Math.floor(y / c)},${Math.floor(z / c)}`; let a = this.m.get(k); if (!a) this.m.set(k, (a = [])); a.push(x, y, z, v); }
  each(x, y, z, R, f) { const c = this.cs, n = Math.ceil(R / c), i0 = Math.floor(x / c), j0 = Math.floor(y / c), l0 = Math.floor(z / c);
    for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) for (let l = -n; l <= n; l++) { const a = this.m.get(`${i0 + i},${j0 + j},${l0 + l}`); if (!a) continue; for (let q = 0; q < a.length; q += 4) f(a[q], a[q + 1], a[q + 2], a[q + 3]); } }
}

/* 縦隔胸膜の下の構造：色・名前・届く深さ（これより深いと膜越しに見えない） */
function vStructs() {
  const S = [], add = (ja, en, color, reach, lines, meshKeys = [], geo = null) => S.push({ ja, en, color: vc(color), reach, lines, meshKeys, geo });
  const peri = TX.byId.peri.meshes[0].geometry;
  add('上大静脈', 'Superior vena cava', VCOL.vein, 2.2, cLines('svc'));
  add('腕頭静脈', 'Brachiocephalic vein', VCOL.vein, 2.0, [...cLines('rbcv'), ...cLines('lbcv')]);
  add('下大静脈', 'Inferior vena cava', VCOL.vein, 2.0, cLines('ivcT'));
  add('奇静脈', 'Azygos vein', VCOL.azy, 1.8, cLines('azy'));
  add('半奇静脈', 'Hemi-azygos vein', VCOL.azy, 1.5, [...cLines('hazy'), ...cLines('ahazy')]);
  add('大動脈弓', 'Aortic arch', VCOL.aorta, 2.4, cLines('aoArch'));
  add('下行大動脈', 'Descending aorta', VCOL.aorta, 2.4, cLines('aoThor'));
  add('上行大動脈', 'Ascending aorta', VCOL.aorta, 1.6, cLines('aoAsc'));
  add('左鎖骨下動脈', 'Left subclavian artery', VCOL.artB, 1.8, cLines('lsca'));
  add('左総頸動脈', 'Left common carotid artery', VCOL.artB, 1.4, cLines('lcca'));
  add('右鎖骨下動脈', 'Right subclavian artery', VCOL.artB, 1.8, cLines('rsca'));
  add('腕頭動脈', 'Brachiocephalic trunk', VCOL.artB, 1.4, cLines('bct'));
  add('食道', 'Oesophagus', VCOL.eso, 2.0, cLines('eso'));
  add('気管', 'Trachea', VCOL.air, 1.8, [], ['trachea']);
  add('主気管支', 'Main bronchus', VCOL.air, 1.4, [...cLines('rmb'), ...cLines('lmb')]);
  add('肺動脈', 'Pulmonary artery', VCOL.pa, 1.4, [...cLines('rpa'), ...cLines('lpa')]);
  add('肺静脈', 'Pulmonary vein', VCOL.pv, 1.4, [...cLines('rspv'), ...cLines('ripv'), ...cLines('lspv'), ...cLines('lipv')]);
  add('心膜（下に心臓）', 'Pericardium (heart beneath)', VCOL.peri, 1.8, [], [], peri);
  add('胸腺（脂肪）', 'Thymic fat', VCOL.thy, 2.0, [], ['thyL', 'thyR']);
  add('胸椎（椎体）', 'Vertebral body', VCOL.bone, 1.4, [], Array.from({ length: 12 }, (_, i) => `T${i + 1}`));
  // 神経は細いが膜のすぐ下を走るので、届く深さを大きめに（線として見える）
  add('横隔神経', 'Phrenic nerve', VCOL.nerve, 1.2, phrenicLines(peri).map((L) => L.map((p) => [p[0], p[1], p[2], 0.12])));
  add('迷走神経', 'Vagus nerve', VCOL.nerve, 1.1, [...cLines('vagR'), ...cLines('vagL')].map((L) => L.map((p) => [p[0], p[1], p[2], 0.12])));
  add('交感神経幹', 'Sympathetic trunk', VCOL.nerve, 1.1, [...cLines('symR'), ...cLines('symL')].map((L) => L.map((p) => [p[0], p[1], p[2], 0.1])), ['symGR', 'symGL']);
  add('胸管', 'Thoracic duct', VCOL.duct, 0.9, ductLines());
  add('左反回神経', 'Left recurrent laryngeal nerve', VCOL.nerve, 0.9, rlnLines().slice(0, 1).map((L) => L.map((p) => [p[0], p[1], p[2], 0.1])));
  return S;
}
// 構造の点をハッシュに入れる（中心線は 0.35cm おきに、半径つき。形は頂点）
function vStructHash(S) {
  const H = new VHash(1.0), R = [], ID = [];
  const put = (x, y, z, r, id) => { H.add(x, y, z, R.length); R.push(r); ID.push(id); };
  S.forEach((s, id) => {
    for (const L of s.lines) for (let i = 0; i < L.length - 1; i++) { const a = L[i], b = L[i + 1], d = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.max(1, Math.ceil(d / 0.35));
      for (let k = 0; k < n; k++) { const f = k / n; put(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f, (a[3] ?? 0.2) + ((b[3] ?? 0.2) - (a[3] ?? 0.2)) * f, id); } }
    for (const k of s.meshKeys) if (TD.meshes[k]) for (const p of tPts(k)) put(p.x, p.y, p.z, 0, id);
  });
  for (let id = 0; id < S.length; id++) { const g = S[id].geo; if (!g) continue; const P = g.attributes.position; for (let i = 0; i < P.count; i++) put(P.getX(i), P.getY(i), P.getZ(i), 0, id); }
  return { H, R, ID };
}

/* ---- 胸壁と縦隔の膜（作図した壁側胸膜の格子を使う） ---- */
function vWall(side) {
  const sd = VS.PL.sides[side], { NT, cost, cx, cy } = sd, s = side === 'r' ? -1 : 1;
  // 胸膜頂より上の行は同じ高さに重なっている（しわの原因）ので、重なった行を除く
  let r0 = 0; while (r0 < sd.NZ - 2 && Math.abs(sd.pos[3 * (r0 + 1) * NT + 2] - sd.pos[3 * r0 * NT + 2]) < 1e-4) r0++;
  const NZ = sd.NZ - r0, n = NT * NZ;
  const pos = sd.pos.slice(3 * NT * r0), col = new Float32Array(n * 3), under = new Int16Array(n).fill(-1), kind = new Uint8Array(n);
  // 肋骨（その側）：番号つきの点
  const RH = new VHash(1.0), ribZ = [];
  for (let i = 1; i <= 12; i++) { const ps = [...tPts(`rib${i}${side}`), ...(i <= 10 ? tPts(`cc${i}${side}`) : [])]; for (const p of ps) RH.add(p.x, p.y, p.z, i); }
  const S = vStructs(), SH = vStructHash(S);
  const cRib = vc(VCOL.rib), cIcs = vc(VCOL.ics), cGr = vc(VCOL.groove), cSp = vc(VCOL.spine), cFat = vc(VCOL.fat), cc = new THREE.Color();
  // 格子の上でならす（隣の4点との平均）。胸膜の形の細かなしわ・色の段差を消す
  const nb = (i) => { const t = i % NT, z = (i / NT) | 0; return [z * NT + (t + 1) % NT, z * NT + (t + NT - 1) % NT, Math.min(NZ - 1, z + 1) * NT + t, Math.max(0, z - 1) * NT + t]; };
  const smooth = (A, k, pass, keep = 0.5) => { for (let it = 0; it < pass; it++) { const B = A.slice(); for (let i = 0; i < n; i++) { const q = nb(i);
    for (let c = 0; c < k; c++) A[i * k + c] = B[i * k + c] * keep + (B[q[0] * k + c] + B[q[1] * k + c] + B[q[2] * k + c] + B[q[3] * k + c]) * (1 - keep) / 4; } } };
  { // 胸膜頂：作図の胸膜は頂の手前 1.2cm で急にすぼまり、下から見ると漏斗のしわになった。上 3.5cm を丸い屋根の形に置き換える
    const zt = pos[2], zb = zt + 3.5;
    for (let t = 0; t < NT; t++) { let rb = 0; while (rb < NZ - 1 && pos[3 * (rb * NT + t) + 2] < zb) rb++;
      const ib = rb * NT + t, Rb = Math.hypot(pos[3 * ib] - cx, pos[3 * ib + 1] - cy), H = pos[3 * ib + 2] - zt + 0.8;
      for (let r = 0; r < rb; r++) { const i = r * NT + t, dx = pos[3 * i] - cx, dy = pos[3 * i + 1] - cy, L = Math.hypot(dx, dy) || 1, h = (pos[3 * ib + 2] - pos[3 * i + 2]) / H;
        const R = Rb * Math.max(0.3, Math.sqrt(Math.max(0, 1 - h * h))); pos[3 * i] = cx + dx / L * R; pos[3 * i + 1] = cy + dy / L * R; } } }
  { const z0 = pos.filter((_, j) => j % 3 === 2); smooth(pos, 3, 14); for (let i = 0; i < n; i++) if ((i / NT | 0) === 0) pos[3 * i + 2] = z0[i]; }   // 胸膜頂の縁は高さを保つ
  const fRib = new Float32Array(n), fGr = new Float32Array(n), fMed = new Float32Array(n * 3), fSv = new Float32Array(n), dmin = new Float32Array(S.length);
  for (let i = 0; i < n; i++) {
    const x = pos[3 * i], y = pos[3 * i + 1], z = pos[3 * i + 2];
    // 肋骨：いちばん近い肋骨の点までの距離（胸膜は肋骨の内面から約0.35cm内側。肋間の中央では0.8cm以上）
    let dr = 9, rk = 0, rz = 0; RH.each(x, y, z, 1.6, (px, py, pz, k) => { const d = Math.hypot(px - x, py - y, pz - z); if (d < dr) { dr = d; rk = k; rz = pz; } });
    fRib[i] = 1 - sm(0.42, 0.68, dr);
    fGr[i] = (z > rz ? 1 : 0) * sm(0.5, 0.7, dr) * (1 - sm(0.85, 1.15, dr));          // 肋骨の下縁（尾側）の溝：肋間動静脈
    // 縦隔の構造：構造ごとの最も浅い深さ → 重みをつけて色を混ぜる
    dmin.fill(9); SH.H.each(x, y, z, 2.6, (px, py, pz, q) => { const id = SH.ID[q], d = (Math.hypot(px - x, py - y, pz - z) - SH.R[q]) / S[id].reach; if (d < dmin[id]) dmin[id] = d; });
    let ws = 0, r = 0, g = 0, b = 0, best = -1, bw = 0;
    for (let id = 0; id < S.length; id++) { const wv = 1 - sm(0.25, 1.0, dmin[id]); if (wv <= 0) continue; const w2 = wv * wv; ws += w2; r += S[id].color.r * w2; g += S[id].color.g * w2; b += S[id].color.b * w2; if (wv > bw) { bw = wv; best = id; } }
    const sv = bw; if (ws > 0) { r /= ws; g /= ws; b /= ws; }
    fMed[3 * i] = cFat.r + (r - cFat.r) * sv; fMed[3 * i + 1] = cFat.g + (g - cFat.g) * sv; fMed[3 * i + 2] = cFat.b + (b - cFat.b) * sv; fSv[i] = sv;
    const w = cost[i % NT], mw = 1 - sm(0.3, 0.7, w);
    if (mw > 0.5 || (sv > 0.55 && w < 0.7)) { under[i] = sv > 0.35 ? best : -2; kind[i] = 2; }
    else { under[i] = rk; kind[i] = fRib[i] > 0.5 ? 1 : fGr[i] > 0.4 ? 3 : 0; }
  }
  smooth(fRib, 1, 1, 0.6); smooth(fGr, 1, 1, 0.6); smooth(fMed, 3, 3); smooth(fSv, 1, 3);
  for (let i = 0; i < n; i++) {
    const t = i % NT, x = pos[3 * i], y = pos[3 * i + 1], z = pos[3 * i + 2], w = cost[t];
    const rx = x - cx, ry = y - cy, rl = Math.hypot(rx, ry) || 1, ux = rx / rl, uy = ry / rl;     // 外向き（胸壁へ）の向き
    cc.copy(cIcs).lerp(cRib, fRib[i]); cc.lerp(cGr, fGr[i] * 0.7);
    cc.lerp(cSp, sm(0.2, 0.9, -uy) * sm(0.2, 0.75, w) * 0.3 * (1 - fRib[i]));        // 背側（脊柱の近く）は脂肪が多い
    const mw = 1 - sm(0.3, 0.7, w), mr = Math.max(mw, fSv[i] * sm(0.2, 0.6, 1 - w));    // 縦隔面の重み
    cc.r += (fMed[3 * i] - cc.r) * mr; cc.g += (fMed[3 * i + 1] - cc.g) * mr; cc.b += (fMed[3 * i + 2] - cc.b) * mr;
    const v = 0.94 + 0.1 * Math.sin(x * 1.7 + z * 0.9) * Math.sin(y * 1.3 - z * 0.7);   // わずかなむら
    col[3 * i] = cc.r * v; col[3 * i + 1] = cc.g * v; col[3 * i + 2] = cc.b * v;
    const bump = w * fRib[i] * 0.16 + (1 - w) * fSv[i] * 0.3;                          // 隆起：肋骨は胸腔へ出っぱり、縦隔の構造は膜を押し上げる
    pos[3 * i] -= ux * bump; pos[3 * i + 1] -= uy * bump;
  }
  // 面（すべての部分）＋胸膜頂のふた
  const idx = [];
  for (let z = 0; z < NZ - 1; z++) for (let t = 0; t < NT; t++) { const a = z * NT + t, b = z * NT + (t + 1) % NT, c = a + NT, d = b + NT; idx.push(a, c, b, b, c, d); }
  // 胸膜頂のふた：いちばん上の輪から、丸い屋根になるよう同心の輪を重ねる（1点に集めると、しわが寄って見えた）
  const P2 = Array.from(pos), C2 = Array.from(col); let ax = 0, ay = 0, az = 0; for (let t = 0; t < NT; t++) { ax += pos[3 * t]; ay += pos[3 * t + 1]; az += pos[3 * t + 2]; }
  ax /= NT; ay /= NT; az /= NT; const RK = 5; let prev = 0;
  for (let k = 1; k <= RK; k++) { const f = Math.cos(k / (RK + 1) * Math.PI / 2), lift = Math.sin(k / (RK + 1) * Math.PI / 2) * 1.0, base = P2.length / 3;
    for (let t = 0; t < NT; t++) { P2.push(ax + (pos[3 * t] - ax) * f, ay + (pos[3 * t + 1] - ay) * f, az - lift); C2.push(col[3 * t], col[3 * t + 1], col[3 * t + 2]); }
    for (let t = 0; t < NT; t++) { const a = prev + t, b = prev + (t + 1) % NT, c = base + t, d = base + (t + 1) % NT; idx.push(a, b, c, b, d, c); }
    prev = base; }
  const ci = P2.length / 3; P2.push(ax, ay, az - 1.0); C2.push(col[0], col[1], col[2]);
  for (let t = 0; t < NT; t++) idx.push(prev + t, prev + (t + 1) % NT, ci);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P2, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C2, 3)); g.setIndex(idx);
  g.computeVertexNormals(); g.computeBoundingSphere();
  const m = new THREE.Mesh(g, tissue(0xffffff, 3, { vessel: 0.3, rough: 0.38, cc: 0.95, ccr: 0.1, side: THREE.DoubleSide, scale: 1.2 }));
  const fr = (k) => `第${k}`;
  m.userData = { key: 'pleura', ja: '壁側胸膜', en: 'Parietal pleura', under: (h) => {
    const i = h.face.a < n ? h.face.a : h.face.b; const k = kind[i], u = under[i];
    if (k === 2) return u >= 0 ? { ja: `縦隔胸膜越しに${S[u].ja}`, en: `${S[u].en} (under mediastinal pleura)` } : { ja: '縦隔胸膜', en: 'Mediastinal pleura' };
    if (u <= 0) return { ja: '壁側胸膜（肋骨胸膜）', en: 'Costal pleura' };
    if (k === 1) return { ja: `壁側胸膜越しに${fr(u)}肋骨`, en: `Rib ${u} (under costal pleura)` };
    if (k === 3) return { ja: `${fr(u)}肋間動静脈・神経（肋骨の下縁）`, en: `Intercostal vessels/nerve, space ${u}` };
    return { ja: `${fr(u)}肋間（肋間筋）`, en: `Intercostal space ${u}` }; } };
  return { mesh: m, S, kind, under, pos, n, NZ };
}

/* ---- 横隔膜（手術する側の半分） ---- */
function vDiaph(side) {
  const g0 = tMeshGeo('diaph'), P = g0.attributes.position, I = g0.index.array, s = side === 'r' ? -1 : 1, idx = [];
  for (let t = 0; t < I.length; t += 3) { const cxm = (P.getX(I[t]) + P.getX(I[t + 1]) + P.getX(I[t + 2])) / 3; if (cxm * s > -1.5) idx.push(I[t], I[t + 1], I[t + 2]); }
  let mx = 0, my = 0, mz = 1e9; for (let i = 0; i < P.count; i++) { mx += P.getX(i); my += P.getY(i); mz = Math.min(mz, P.getZ(i)); } mx /= P.count; my /= P.count;
  const col = new Float32Array(P.count * 3), cm = vc(VCOL.mus), ct = vc(VCOL.tendon), c = new THREE.Color();
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i);
    const ten = (1 - sm(3.5, 6.5, Math.hypot((x - mx) * 1.2, y - my - 1.5))) * (1 - sm(1.0, 4.0, z - mz));   // 腱中心（上の中央）は白い
    const v = 0.92 + 0.1 * Math.sin(x * 2.1 + y * 0.6);                                                  // 筋束の向きのむら
    c.copy(cm).lerp(ct, ten); col[3 * i] = c.r * v; col[3 * i + 1] = c.g * v; col[3 * i + 2] = c.b * v; }
  g0.setAttribute('color', new THREE.BufferAttribute(col, 3)); g0.setIndex(idx); g0.computeVertexNormals(); g0.computeBoundingSphere();
  const m = new THREE.Mesh(g0, tissue(0xffffff, 3, { vessel: 0.25, side: THREE.DoubleSide, scale: 1.1 }));
  m.userData = { key: 'diaph', ja: '横隔膜（横隔胸膜）', en: 'Diaphragm' }; return m;
}

/* ---- 虚脱した肺（手術する側）：肺門へ向かって縮める。外側（天井側）へは大きく、上下は少なく ---- */
function vLung(side) {
  const s = side === 'r' ? -1 : 1, keys = side === 'r' ? [['rlS', '上葉', 'Upper lobe'], ['rlM', '中葉', 'Middle lobe'], ['rlI', '下葉', 'Lower lobe']] : [['llS', '上葉', 'Upper lobe'], ['llI', '下葉', 'Lower lobe']];
  const hil = []; for (const k of side === 'r' ? ['rmb', 'rpa', 'rspv', 'ripv'] : ['lmb', 'lpa', 'lspv', 'lipv']) for (const L of cLines(k)) for (const p of L) hil.push(V3(p[0], p[1], p[2]));
  const Hc = hil.reduce((a, p) => a.add(p), V3()).multiplyScalar(1 / hil.length); Hc.x += s * 0.8;   // 肺門（主気管支・肺動静脈の平均より少し外）
  const out = [], base = vc(VCOL.lung);
  keys.forEach(([k, ja, en], li) => {
    const g = tMeshGeo(k), P = g.attributes.position, col = new Float32Array(P.count * 3);
    for (let i = 0; i < P.count; i++) { const d = V3(P.getX(i), P.getY(i), P.getZ(i)).sub(Hc);
      const lat = d.x * s;                                                    // 外側（天井側）への距離
      const p = V3(Hc.x + s * (lat > 0 ? lat * 0.2 : lat * 0.8), Hc.y + d.y * 0.45, Hc.z + d.z * 0.55);
      P.setXYZ(i, p.x, p.y, p.z);
      const v = 0.9 + 0.12 * li * 0.5 + 0.06 * Math.sin(p.x * 3 + p.z * 2);
      col[3 * i] = base.r * v; col[3 * i + 1] = base.g * v; col[3 * i + 2] = base.b * v; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals(); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, tissue(0xffffff, 10, { vessel: 0.12, scale: 1, cc: 0.9, ccr: 0.12, ss: 0.4, side: THREE.DoubleSide }));
    m.userData = { base: Float32Array.from(P.array), key: 'lung', ja: `${side === 'r' ? '右' : '左'}肺 ${ja}（虚脱）`, en: `${side === 'r' ? 'Right' : 'Left'} ${en} (collapsed)` }; out.push(m);
  });
  return { meshes: out, hilum: Hc };
}

/* ---- 肺の圧排：鉗子で虚脱肺を押し、肺門の前・後ろ、上縦隔を出す ----
   肺門の近くは動かさず（肺門で縦隔につながる）、遠い部分ほど大きく動かす。
   動かした後の点は、胸膜の内側（胸壁・縦隔面から 0.5cm）、横隔膜の上、胸膜頂の下に収める。 */
const LUNGPOS = [
  { n: '中間', s: '中間', note: { r: '肺を戻した', l: '肺を戻した' }, d: null },
  { n: '腹側へ圧排', s: '腹側へ', note: { r: '肺を腹側へ圧排 — 肺門の背側（奇静脈・迷走神経・食道）が見える', l: '肺を腹側へ圧排 — 肺門の背側（下行大動脈・迷走神経・食道）が見える' }, d: (s) => V3(s * 1.0, 5.5, 0) },
  { n: '背側へ圧排', s: '背側へ', note: { r: '肺を背側へ圧排 — 肺門の腹側（上大静脈・横隔神経・上肺静脈）が見える', l: '肺を背側へ圧排 — 肺門の腹側（横隔神経・上肺静脈・心膜）が見える' }, d: (s) => V3(s * 1.0, -5.5, 0) },
  { n: '尾側へ圧排', s: '尾側へ', note: { r: '肺を尾側へ圧排 — 上縦隔（奇静脈弓・気管）と胸膜頂が見える', l: '肺を尾側へ圧排 — 上縦隔（大動脈弓・左鎖骨下動脈）と胸膜頂が見える' }, d: (s) => V3(s * 0.6, 0, 6.5) },
];
function vRetract(side, wall, dia, lung) {
  const sd = VS.PL.sides[side], { NT, cx, cy } = sd, NZ = wall.NZ, W2 = wall.pos, s = side === 'r' ? -1 : 1, Hc = lung.hilum;
  // 胸膜の内面までの距離（中心 cx, cy から、その向き・高さで）
  const colR = (t, z) => { let r = 0; while (r < NZ - 1 && W2[3 * (r * NT + t) + 2] < z) r++;
    const i = r * NT + t, j = Math.max(0, r - 1) * NT + t, z1 = W2[3 * j + 2], z2 = W2[3 * i + 2], f = z2 > z1 ? clamp((z - z1) / (z2 - z1), 0, 1) : 0;
    const R1 = Math.hypot(W2[3 * j] - cx, W2[3 * j + 1] - cy), R2 = Math.hypot(W2[3 * i] - cx, W2[3 * i + 1] - cy); return R1 + (R2 - R1) * f; };
  const wallR = (th, z) => { const u = ((th / (2 * Math.PI)) * NT - 0.5 + 2 * NT) % NT, t0 = Math.floor(u) % NT, t1 = (t0 + 1) % NT, f = u - Math.floor(u); return colR(t0, z) * (1 - f) + colR(t1, z) * f; };
  const zTop = W2[2] + 0.6;
  // 横隔膜の高さ（1cm 四方ごとに、いちばん頭側の面）
  const DP = dia.geometry.attributes.position, HZ = new Map(), key = (x, y) => `${Math.floor(x)},${Math.floor(y)}`;
  for (let i = 0; i < DP.count; i++) { const k = key(DP.getX(i), DP.getY(i)), z = DP.getZ(i); if (!HZ.has(k) || z < HZ.get(k)) HZ.set(k, z); }
  const diaZ = (x, y) => { let m = 1e9; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const v = HZ.get(key(x + a, y + b)); if (v !== undefined && v < m) m = v; } return m; };
  const fit = (p) => {
    p.z = Math.max(p.z, zTop); p.z = Math.min(p.z, diaZ(p.x, p.y) - 0.6);
    const dx = p.x - cx, dy = p.y - cy, r = Math.hypot(dx, dy) || 1, R = wallR(Math.atan2(dy, dx), p.z) - 0.5;
    if (r > R) { p.x = cx + dx / r * R; p.y = cy + dy / r * R; }
    return p; };
  const p = V3(), q = V3();
  for (const m of lung.meshes) {
    const B = m.userData.base, n = B.length / 3;
    m.userData.tgt = LUNGPOS.map((L) => { if (!L.d) return B;
      const T = new Float32Array(B.length), D = L.d(s), caud = D.z > 0;
      for (let i = 0; i < n; i++) { p.set(B[3 * i], B[3 * i + 1], B[3 * i + 2]); q.copy(p).sub(Hc);
        let w = sm(1.0, 7.0, q.length());                                            // 肺門から遠いほど大きく
        if (caud) w *= 0.35 + 0.65 * sm(-2, 6, -q.z);                                  // 尾側へは、上葉（頭側の部分）を大きく折り下げる
        else w *= 0.6 + 0.4 * sm(-1, 4, q.x * s);                                     // 腹側・背側へは、外側（鉗子で押す面）を大きく
        p.addScaledVector(D, w); fit(p); T[3 * i] = p.x; T[3 * i + 1] = p.y; T[3 * i + 2] = p.z; }
      return T; });
    m.userData.cur = Float32Array.from(B);
  }
  return { i: 0, moving: false, nt: 0, labs: null };
}
function setLungPos(i, quiet) {
  const V = VS[VS.side]; if (!V || !V.lr) return;
  V.lr.i = i; V.lr.moving = true;
  if (!quiet) toast(LUNGPOS[i].note[VS.side]); syncBar();
}
function vPre(dt) {
  const V = VS[VS.side], R = V && V.lr; if (!R || !R.moving) return;
  const k = 1 - Math.exp(-3.2 * dt); let mv = 0;
  for (const m of V.lungs) { const C = m.userData.cur, T = m.userData.tgt[R.i], P = m.geometry.attributes.position.array;
    for (let j = 0; j < C.length; j++) { const d = T[j] - C[j]; if (d > 0.01 || d < -0.01) mv = 1; C[j] += d * k; P[j] = C[j]; }
    m.geometry.attributes.position.needsUpdate = true; }
  R.nt -= dt;
  if (R.nt <= 0 || !mv) { R.nt = 0.1;
    for (const m of V.lungs) { m.geometry.computeVertexNormals(); m.geometry.computeBoundingSphere(); m.geometry.computeBoundingBox(); if (m.geometry.boundsTree) m.geometry.boundsTree.refit(); }
    for (const L of V.labels) if (L.k.startsWith('lung') && L.m) { const c = L.m.geometry.boundingBox.getCenter(V3()); c.x += (VS.side === 'r' ? -1 : 1) * 1.5; L.p = c; } }
  if (!mv) R.moving = false;
}

/* ---- ポート：肋間（肋骨と肋骨の間）の、腋窩線の高さの胸壁 ---- */
function vPorts(side, wall, hilum) {
  const sd = VS.PL.sides[side], { NT, cx, cy } = sd, NZ = wall.NZ, s = side === 'r' ? -1 : 1, P = wall.pos;
  const ribAt = (k, th) => { const ps = tPts(`rib${k}${side}`); let sz = 0, sn = 0; for (const p of ps) { let a = Math.atan2(p.y - cy, p.x - cx) - th; a = Math.atan2(Math.sin(a), Math.cos(a)); if (Math.abs(a) < 0.12) { sz += p.z; sn++; } } return sn ? sz / sn : null; };
  const DIA = tPts('diaph');
  // その向きで、横隔膜が胸壁に沿っている（肋骨横隔膜陥凹）いちばん上の高さ。ポートはこれより上の肋間に置く
  const recessTop = (th, wr) => { let m = 1e9; for (const p of DIA) { let a = Math.atan2(p.y - cy, p.x - cx) - th; a = Math.atan2(Math.sin(a), Math.cos(a)); if (Math.abs(a) > 0.12) continue;
    if (Math.hypot(p.x - cx, p.y - cy) > wr - 2.0 && p.z < m) m = p.z; } return m; };
  const mk = (pos, k0, deg, depth) => {
    const th = Math.atan2(Math.sin(deg * Math.PI / 180), s * Math.cos(deg * Math.PI / 180));   // deg：外側から腹側（+）・背側（−）への角度
    let k = k0, z1, z2, z;
    for (;;) { z1 = ribAt(k, th); z2 = ribAt(k + 1, th); z = (z1 ?? -20) * 0.5 + (z2 ?? (z1 ?? -20) + 2.5) * 0.5;
      const wr = Math.hypot(...(() => { const ps = tPts(`rib${k}${side}`); let bx = 0, by = 0, bn = 0; for (const q of ps) { let a = Math.atan2(q.y - cy, q.x - cx) - th; a = Math.atan2(Math.sin(a), Math.cos(a)); if (Math.abs(a) < 0.12) { bx += q.x - cx; by += q.y - cy; bn++; } } return bn ? [bx / bn, by / bn] : [8, 0]; })());
      if (z < recessTop(th, wr) - 1.8 || k <= 3) break; k--; }
    const name = `第${k}肋間 ${pos}`, short = `第${k}肋間`;
    let t = Math.round((((th < 0 ? th + 2 * Math.PI : th) / (2 * Math.PI)) * NT - 0.5)) % NT; if (t < 0) t += NT;
    let bi = 0, bd = 1e9; for (let r = 0; r < NZ; r++) { const i = r * NT + t, d = Math.abs(P[3 * i + 2] - z); if (d < bd) { bd = d; bi = i; } }
    const p = V3(P[3 * bi], P[3 * bi + 1], P[3 * bi + 2]);
    // 初めの向き：肺門の少し頭側。斜視鏡は下（縦隔側）を見るので、軸はやや天井側に向けておく（横隔膜の円蓋を越えて見る）
    const ax = hilum.clone().add(V3(0, 0, -3.5)).sub(p).normalize(), up = V3(s, 0, 0), fwd = V3(0, 0, -1), sdv = V3().crossVectors(fwd, up);
    return { name, short, p, yaw: Math.atan2(ax.dot(sdv), ax.dot(fwd)), pitch: Math.asin(clamp(-ax.dot(up), -1, 1)) - 0.2, depth };
  };
  return [mk('中腋窩線', 7, 0, 2.5), mk('前腋窩線', 5, 35, 2), mk('後腋窩線', 8, -35, 2.5)];   // 希望の肋間（陥凹にかかれば一つ上へ）
}

function buildVats(side) {
  const t0 = performance.now();
  if (!TX.built) buildThorax();
  if (!VS.PL) VS.PL = pleuraGeo({ NT: 192, DZ: 0.3 });
  const grp = new THREE.Group(), wall = vWall(side), dia = vDiaph(side), lung = vLung(side);
  grp.add(wall.mesh, dia, ...lung.meshes);
  const pickables = [wall.mesh, dia, ...lung.meshes];
  for (const m of pickables) m.geometry.computeBoundsTree();
  const s = side === 'r' ? -1 : 1, ports = vPorts(side, wall, lung.hilum);
  // 名前の表示：縦隔の構造は、いちばん近い膜の点に置く
  const near = (p) => { let bi = 0, bd = 1e9; for (let i = 0; i < wall.n; i++) { if (wall.kind[i] !== 2) continue; const d = (wall.pos[3 * i] - p.x) ** 2 + (wall.pos[3 * i + 1] - p.y) ** 2 + (wall.pos[3 * i + 2] - p.z) ** 2; if (d < bd) { bd = d; bi = i; } }
    return bd < 9 ? V3(wall.pos[3 * bi], wall.pos[3 * bi + 1], wall.pos[3 * bi + 2]) : null; };
  const lab = [], L = (k, ja, p) => { if (p) lab.push({ k, ja, p, m: null }); };
  const mid = (key, f = 0.5) => { const a = cMain(key); return a.length ? a[Math.floor((a.length - 1) * f)] : null; };
  if (side === 'r') {
    L('svc', '上大静脈', near(mid('svc'))); L('azy', '奇静脈弓', near(mid('azy', 0.85))); L('eso', '食道', near(atZ(cMain('eso'), -24)));
    L('trach', '気管', near(V3(0, 0, -38))); L('ivc', '下大静脈', near(mid('ivcT', 0.8)));
  } else {
    L('arch', '大動脈弓', near(mid('aoArch', 0.7))); L('dao', '下行大動脈', near(mid('aoThor', 0.6))); L('lsca', '左鎖骨下動脈', near(mid('lsca', 0.4))); L('eso', '食道', near(atZ(cMain('eso'), -19)));
  }
  { const ph = phrenicLines(TX.byId.peri.meshes[0].geometry)[side === 'r' ? 0 : 1]; const p = ph[Math.floor(ph.length * 0.55)]; L('phr', '横隔神経', near(V3(p[0], p[1], p[2]))); }
  L('peri', '心膜', near(TX.heartC.clone().add(V3(s * 4, 1, 1))));
  L('sym', '交感神経幹', near(atZ(cMain(side === 'r' ? 'symR' : 'symL'), -24)));
  lung.meshes.forEach((m, i) => { m.geometry.computeBoundingBox(); const c = m.geometry.boundingBox.getCenter(V3()); c.x += s * 1.5; lab.push({ k: 'lung' + i, ja: m.userData.ja.replace('（虚脱）', ''), p: c, m }); });
  dia.geometry.computeBoundingBox(); { const b = dia.geometry.boundingBox; lab.push({ k: 'dia', ja: '横隔膜', p: V3(s * 7, (b.min.y + b.max.y) / 2, b.min.z + 1.5), m: dia }); }
  for (const k of [3, 5, 7, 9]) { const pp = ports[0].p; const th = Math.atan2(pp.y - VS.PL.sides[side].cy, pp.x - VS.PL.sides[side].cx) + s * 0.5;   // 肋骨の番号（ポートより少し腹側）
    const ps = tPts(`rib${k}${side}`).filter((q) => { let a = Math.atan2(q.y - VS.PL.sides[side].cy, q.x - VS.PL.sides[side].cx) - th; a = Math.atan2(Math.sin(a), Math.cos(a)); return Math.abs(a) < 0.1; });
    if (ps.length) lab.push({ k: 'rib' + k, ja: `第${k}肋骨`, p: ps.reduce((a, q) => a.add(q), V3()).multiplyScalar(1 / ps.length), m: wall.mesh }); }
  const lr = vRetract(side, wall, dia, lung);
  VS[side] = { grp, ports, pickables, solids: pickables, wall: wall.mesh, up: V3(s, 0, 0), labels: lab, lungs: lung.meshes, lr, ms: Math.round(performance.now() - t0), S: wall.S };
}

/* ---- 小窓：胸腔アトラスを外から（スコープの棒と視野の向き） ---- */
const vRod = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 1, 12), new THREE.MeshStandardMaterial({ color: 0x4ade80, emissive: 0x1d6b3a }));
const vRodOut = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 1, 12), new THREE.MeshStandardMaterial({ color: 0xcfd4db, metalness: 0.6, roughness: 0.3 }));
const vCone = new THREE.Mesh(new THREE.ConeGeometry(2.0, 5, 24, 1, true), new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.4, side: THREE.DoubleSide, depthWrite: false }));
const vDots = [0, 1, 2].map(() => new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 8), new THREE.MeshBasicMaterial({ color: 0x8a84b8 })));
const vExt = new THREE.Group(); vExt.add(vRod, vRodOut, vCone, ...vDots); vExt.visible = false; tScene.add(vExt);
const VEXT = [{ n: '手術する側から', f: (s) => V3(s * 80, 6, -26) }, { n: '腹側から', f: () => V3(0, 85, -26) }, { n: '頭側から', f: (s) => V3(s * 25, 20, -95) }];
function vInset() {
  const s = VS.side === 'r' ? -1 : 1, port = W.ports[S.port].p, V = VEXT[extView % VEXT.length];
  setCyl(vRod, port, _tip); setCyl(vRodOut, port, port.clone().addScaledVector(_ax, -12));
  vCone.position.copy(_tip).addScaledVector(_vw, 2.5); vCone.quaternion.setFromUnitVectors(V3(0, -1, 0), _vw);
  W.ports.forEach((P, i) => { vDots[i].position.copy(P.p); vDots[i].material.color.setHex(i === S.port ? 0x4ade80 : 0x8a84b8); });
  extCam.position.copy(V.f(s)); extCam.up.set(0, extView % 3 === 2 ? 1 : 0, extView % 3 === 2 ? 0 : -1); extCam.lookAt(0, 0, -26);
  $('insetCap').textContent = TOUCH ? '外から見たスコープ' : '体の外から見たスコープ · ' + V.n;
  const ib = $('inset').getBoundingClientRect(), w = ib.width, h = ib.height, x = ib.left, y = innerHeight - ib.bottom;
  if (extCam.aspect !== w / h) { extCam.aspect = w / h; extCam.updateProjectionMatrix(); }
  const far = extCam.far; extCam.far = 400; extCam.updateProjectionMatrix();
  renderer.setViewport(x, y, w, h); renderer.setScissor(x, y, w, h); renderer.setScissorTest(true);
  renderer.setClearColor(0x0a0b18, 1); renderer.clear(); renderer.setClearColor(0x000000, 1);
  const ex = renderer.toneMappingExposure; renderer.toneMappingExposure = 1; tHead.position.copy(extCam.position); tHead.target.position.set(0, 0, -26);
  vExt.visible = true; renderer.render(tScene, extCam); vExt.visible = false;
  renderer.toneMappingExposure = ex; renderer.setScissorTest(false); extCam.far = far; extCam.updateProjectionMatrix();
}

/* ---- 入る・出る ---- */
const HUD_ABD = $('hudBL').innerHTML;
const HUD_VATS = `<div><kbd>ドラッグ</kbd> 向き　<kbd>縦スクロール</kbd> 挿入／引く　<kbd>横スクロール</kbd>・<kbd>右ドラッグ</kbd> 斜視の向き　<kbd>Shift</kbd> ゆっくり</div>
  <div><kbd>R</kbd> 0°⇄30°　<kbd>1</kbd>–<kbd>3</kbd> ポート　<kbd>P</kbd> 肺の圧排（腹側・背側・尾側）　<kbd>K</kbd> 右胸⇄左胸　<kbd>L</kbd> 名前　<kbd>G</kbd> 外から見る（胸腔アトラス）　<kbd>H</kbd> 表示を隠す　<kbd>Esc</kbd> メニュー</div>`;
function enterVats(side = VS.side) {
  if (MODE === 'atlas') leaveAtlas();
  if (!VS[side]) { $('tbusy').textContent = '胸腔鏡の視野を組み立てています…'; $('tbusy').classList.add('on');
    setTimeout(() => { buildVats(side); $('tbusy').classList.remove('on'); $('tbusy').textContent = '胸腔モデルを組み立てています…'; enterVats(side); }, 30); return; }
  const V = VS[side]; VS.side = side;
  if (W.kind === 'abd') VS.abd = { scene: W.scene, ports: W.ports, solids: W.solids, pickables: W.pickables, wall: W.wall, up: W.up.clone(), pmin: W.pmin, pmax: W.pmax };
  for (const sd of ['r', 'l']) if (VS[sd]) vScene.remove(VS[sd].grp);
  vScene.add(V.grp, scopeLight, scopeLight.target, scopeLight2, fill); vScene.fog = scene.fog;
  Object.assign(W, { kind: 'vats', scene: vScene, ports: V.ports, solids: V.solids, pickables: V.pickables, wall: V.wall, up: V.up, pmin: -0.45, pmax: 1.52,
    labels: () => V.labels, hud2: () => `${side === 'r' ? '右' : '左'}胸腔 · 側臥位（${side === 'r' ? '右' : '左'}側が上）· 片肺換気${V.lr.i ? ' · 肺を' + LUNGPOS[V.lr.i].n : ''}`, pre: vPre, inset: vInset });
  document.body.classList.add('running', 'vats'); state = 'run'; show('menu', false); showLabels = false;
  for (const k in labelEls) { labelEls[k].remove(); delete labelEls[k]; }
  $('hudBL').innerHTML = HUD_VATS; setPort(0, true); S.contact = 0; syncBar();
  $('tbSide').firstChild.textContent = side === 'r' ? '右胸' : '左胸';
  setLungPos(0, true);
  toast(`${side === 'r' ? '右' : '左'}胸腔：${V.ports[0].name}から挿入（肺は虚脱）`);
}
function leaveVats() {
  if (W.kind !== 'vats' || !VS.abd) return;
  Object.assign(W, VS.abd, { kind: 'abd', labels: null, hud2: null, pre: null, inset: null });
  scene.add(scopeLight, scopeLight.target, scopeLight2, fill);
  for (const k in labelEls) { labelEls[k].remove(); delete labelEls[k]; }
  document.body.classList.remove('vats'); $('hudBL').innerHTML = HUD_ABD;
}
$('goVats').onclick = () => enterVats(VS.side);
$('tbSide').onclick = () => enterVats(VS.side === 'r' ? 'l' : 'r');
addEventListener('keydown', (e) => { if (state === 'run' && W.kind === 'vats' && e.code === 'KeyK') enterVats(VS.side === 'r' ? 'l' : 'r');
  if (state === 'run' && W.kind === 'vats' && e.code === 'KeyP') { const V = VS[VS.side]; setLungPos((V.lr.i + 1) % LUNGPOS.length); } });
$('tbLungV').onclick = () => { const V = VS[VS.side]; if (V && V.lr) setLungPos((V.lr.i + 1) % LUNGPOS.length); };   // アトラスの「肺」ボタン（tbLung）とは別の id にする（同じ id だったため、アトラス側が隠れて押せなくなっていた）
window.__vats = { VS, vScene, enterVats, leaveVats, buildVats, setLungPos };

