// 腹腔鏡の見え方をまねた材質。光源はカメラと同じ位置の点光源 1 つ。
// 光・視線・反射の基準方向がすべて一致するため、面の傾き（法線と視線の内積）だけで計算できる。
import { DoubleSide, GLSL3, RawShaderMaterial, type IUniform } from 'three';
import type { SurfaceKind } from '../generated/structures.ts';
import type { TissueId, Vec3 } from '../types.ts';
import type { Tissue } from './textures.ts';

/** すべての材質で共有する値。露出と、ピントの合う距離（cm） */
export interface Light { uEnergy: IUniform<number>; uFocus: IUniform<number> }

/** 組織ごとの、光の返し方 */
interface Skin {
  /** 頂点の色から借りる色みの割合。0 は写真の色だけ、1 は写真からは模様だけを使う */
  hue: number;
  /** 表面をおおう液の膜の反射の強さ */
  wet: number;
  /** 法線の強さ */
  bump: number;
  /** 表面下での散乱 */
  scatter: number;
}

const SKIN: Record<TissueId, Skin> = {
  liver: { hue: 0, wet: 1, bump: 1.3, scatter: 0.12 },
  gallbladder: { hue: 0.25, wet: 0.9, bump: 1.2, scatter: 0.3 },
  serosa: { hue: 0.12, wet: 0.8, bump: 1.2, scatter: 0.28 },
  fat: { hue: 0.1, wet: 0.7, bump: 1, scatter: 0.35 },
  peritoneum: { hue: 0.6, wet: 0.7, bump: 1.2, scatter: 0.28 },
  areolar: { hue: 0.6, wet: 0.8, bump: 1, scatter: 0.35 },
  vessel: { hue: 1, wet: 0.8, bump: 1, scatter: 0.2 },
};

// 薄い層（結腸ひも）は、間引いた下の面に埋もれないように、奥行きだけを LIFT cm 手前へ寄せる。画面上の位置は変わらない
const PLACE = `invariant gl_Position;
vec4 place(vec4 eye) {
#ifdef LIFT
  eye.xyz *= 1.0 - LIFT / length(eye.xyz);
#endif
  return projectionMatrix * eye;
}`;

const VERTEX = `precision highp float;
in vec4 position, normal, color;
uniform mat4 modelMatrix, viewMatrix, projectionMatrix;
out vec3 vWorld, vNormal, vEye; out vec4 vTint;
${PLACE}
void main() {
  vec4 world = modelMatrix * vec4(position.xyz, 1.0), eye = viewMatrix * world;
  vWorld = world.xyz; vNormal = normal.xyz; vEye = eye.xyz; vTint = color;
  gl_Position = place(eye);
}`;

const FRAGMENT = `precision highp float;
in vec3 vWorld, vNormal, vEye; in vec4 vTint; out vec4 oColor;
uniform vec3 cameraPosition; uniform float uEnergy, uFocus;

#ifndef STEEL
uniform sampler2D tColor, tRelief; uniform vec3 uMean, uShift; uniform float uTile, uSize, uReach, uHue, uShade, uWet, uBump, uScatter;
  #ifdef BLEND
uniform sampler2D tColor2, tRelief2; uniform float uTile2, uReach2;
  #endif

// 1 つの軸の向きから投影したテクスチャを、重み w で足す。axis は投影する軸だけが 1
void project(sampler2D color, sampler2D relief, vec3 p, vec3 axis, float w, float lod, float reach, inout vec4 c, inout vec4 r) {
  vec2 uv = axis.x * p.yz + axis.y * p.zx + axis.z * p.xy + dot(axis, vec3(0.0, 0.37, 0.71));
  vec4 a = textureLod(color, uv, lod), b = textureLod(relief, uv, lod);
  c += vec4(a.rgb * a.rgb, a.a) * w;
  vec2 q = (b.xy - 0.5) * 2.0 * reach * w;
  r += vec4(axis.x * vec3(0.0, q) + axis.y * vec3(q.y, 0.0, q.x) + axis.z * vec3(q, 0.0), b.z * w);
}
void surface(sampler2D color, sampler2D relief, vec3 p, vec3 first, vec3 second, vec2 w, float lod, float reach, out vec4 c, out vec4 r) {
  c = r = vec4(0.0);
  project(color, relief, p, first, w.x, lod, reach, c, r);
  if (w.y > 0.02) project(color, relief, p, second, w.y, lod, reach, c, r);
}
#endif

void main() {
  float d = length(vEye);
  vec3 V = (cameraPosition - vWorld) / d, N0 = normalize(vNormal);
  if (!gl_FrontFacing) N0 = -N0;
  float g = dot(N0, V);
  if (g < 0.1) N0 = normalize(N0 + V * (0.1 - g));      // 間引きのために視線と逆を向いた法線を起こす
#ifdef STEEL
  vec3 c = vTint.rgb, N = N0, film = N0;
  float rough = 0.3, wet = 0.6, scatter = 0.0;
#else
  // 面の向きに近い 2 つの軸から投影する。形にテクスチャ座標がなくても、引き伸ばされない
  vec3 a = abs(N0);
  vec3 first = a.x >= a.y && a.x >= a.z ? vec3(1, 0, 0) : a.y >= a.z ? vec3(0, 1, 0) : vec3(0, 0, 1);
  vec3 last = a.x < a.y && a.x < a.z ? vec3(1, 0, 0) : a.y < a.z ? vec3(0, 1, 0) : vec3(0, 0, 1);
  if (first == last) last = first.zxy;
  vec3 second = 1.0 - first - last;
  vec2 w = clamp((vec2(dot(a, first), dot(a, second)) - 0.5773) / 0.4227, 0.0, 1.0) + vec2(1e-3, 0.0);
  w /= w.x + w.y;
  // ピントから離れるほど縮小版の画像を読む。画面全体をぼかす処理のかわりに、わずかな被写界深度を表す
  float blur = clamp(3.0 * abs(d - uFocus) / max(d, uFocus) - 0.45, 0.0, 2.0);
  vec3 dx = dFdx(vWorld), dy = dFdy(vWorld);
  float step = 0.5 * log2(max(dot(dx, dx), dot(dy, dy)) * uSize * uSize + 1e-9) + blur - 0.35;
  vec3 p = vWorld + uShift;
  vec4 c4, r4;
  surface(tColor, tRelief, p / uTile, first, second, w, step - log2(uTile), uReach, c4, r4);
  #ifdef BLEND
  if (vTint.a > 0.02) {
    vec4 c2, r2;
    surface(tColor2, tRelief2, p / uTile2, first, second, w, step - log2(uTile2), uReach2, c2, r2);
    c4 = mix(c4, c2, vTint.a); r4 = mix(r4, r2, vTint.a);
  }
  float hue = uHue * (1.0 - vTint.a);
  #else
  float hue = uHue;
  #endif
  float shade = clamp(dot(vTint.rgb, vec3(0.3333)) * uShade, 0.0, 1.35);
  vec3 c = mix(c4.rgb * shade, c4.rgb / uMean * vTint.rgb, hue) * mix(1.0, c4.a, 0.8);
  vec3 N = normalize(N0 + uBump * r4.xyz), film = normalize(N0 + 0.4 * uBump * r4.xyz);      // 液の膜は、組織の凹凸より平ら
  float rough = r4.w, wet = uWet, scatter = uScatter;
#endif
  float n = max(dot(N, V), 0.0), f = max(dot(film, V), 0.0), rim = 1.0 - max(dot(N0, V), 0.0);
  float fall = uEnergy / (d * sqrt(d)) * mix(0.3, 1.0, smoothstep(0.74, 0.97, -vEye.z / d));      // 距離による減衰と、視野の縁の減光
  vec3 light = c * (0.92 * n + scatter * vec3(1.0, 0.45, 0.38) * (clamp((n + 0.6) / 1.6, 0.0, 1.0) - 0.62 * n)) + c * vec3(0.055, 0.032, 0.028);
  float a1 = rough * rough * 1.7, k1 = n * n * (a1 * a1 - 1.0) + 1.0, a2 = 0.045, k2 = f * f * (a2 * a2 - 1.0) + 1.0;
  light += 0.018 * a1 * a1 / (4.0 * k1 * k1) * n + wet * min(0.025 * a2 * a2 / (4.0 * k2 * k2) * f, 6.0) * vec3(1.0, 0.985, 0.96);
  light += rim * rim * rim * rim * mix(c, vec3(0.5, 0.35, 0.3), 0.35) * 0.22;
  vec3 x = light * fall;
  oColor = vec4(1.14 * x / (1.0 + x), 1.0);      // カメラの階調。写真から測った曲線で、明るい所ほど色が薄くなる
}`;

export interface SurfaceOptions {
  kind: SurfaceKind;
  tissue?: Tissue | undefined;
  /** 頂点の割合に応じて混ぜる、2 つ目の組織（脂肪） */
  second?: Tissue | undefined;
  /** その構造の、ふだんの頂点の明るさ */
  brightness: number;
  /** 模様の開始位置。同じ組織の臓器どうしで、同じ模様が並ばないようにする */
  shift: Vec3;
  /** ほかの臓器の表面に貼りつく薄い層 */
  thin: boolean;
  light: Light;
}

const LIFT = { LIFT: '0.03' };

export function surfaceMaterial(o: SurfaceOptions): RawShaderMaterial {
  const uniforms: Record<string, IUniform> = { ...o.light }, defines: Record<string, string> = o.thin ? { ...LIFT } : {}, t = o.tissue;
  if (t && o.kind !== 'steel' && o.kind !== 'zone') {
    const s = SKIN[o.kind];
    Object.assign(uniforms, {
      tColor: { value: t.color }, tRelief: { value: t.relief }, uMean: { value: t.mean }, uShift: { value: o.shift }, uTile: { value: t.tileCm }, uSize: { value: t.size }, uReach: { value: t.normalReach },
      uHue: { value: s.hue }, uShade: { value: 1 / Math.max(o.brightness, 0.02) }, uWet: { value: s.wet }, uBump: { value: s.bump }, uScatter: { value: s.scatter },
    });
    if (o.second) { defines.BLEND = ''; Object.assign(uniforms, { tColor2: { value: o.second.color }, tRelief2: { value: o.second.relief }, uTile2: { value: o.second.tileCm }, uReach2: { value: o.second.normalReach } }); }
  } else defines.STEEL = '';
  return new RawShaderMaterial({ glslVersion: GLSL3, vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms, defines, side: DoubleSide });
}

/** 奥行きだけを先に描く材質。隠れる面の計算を省く */
export const depthMaterial = (thin: boolean): RawShaderMaterial => new RawShaderMaterial({
  glslVersion: GLSL3, side: DoubleSide, colorWrite: false, defines: thin ? { ...LIFT } : {},
  vertexShader: `precision highp float; in vec4 position; uniform mat4 modelMatrix, viewMatrix, projectionMatrix;\n${PLACE}\nvoid main() { vec4 world = modelMatrix * vec4(position.xyz, 1.0); gl_Position = place(viewMatrix * world); }`,
  fragmentShader: `precision mediump float; out vec4 o; void main() { o = vec4(0.0); }`,
});
