// 器具とトロッカーの材質。光源はカメラと同じ位置にあり、光の減衰と階調は、組織の材質（material.ts）と同じ式を使う。
import { BackSide, DoubleSide, FrontSide, GLSL3, RawShaderMaterial, type IUniform } from 'three';
import { LACE, LACE_RADIUS, LOAD } from './forge.ts';
import type { Light } from './material.ts';

const LIGHT = `float near = inversesqrt(d * d + 6.0), fall = uEnergy * near * sqrt(near) * mix(0.62, 1.0, smoothstep(0.72, 0.96, -vEye.z / d));`;
const NOISE = `float hash(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + 1.0), f.x), f.y); }`;

/** 器具ごとの値。uOpen：開き（ジョーは半分の角度のラジアン、結紮ループは大きさの割合）、uPin：蝶番の位置、uCut：腹壁の外に当たる所（ここより後ろは描かない）、uLoad：針やクリップを持っている度合い（0〜1） */
export interface Joint { uOpen: IUniform<number>; uPin: IUniform<number>; uCut: IUniform<number>; uLoad: IUniform<number> }

const MOVE = `in vec3 position, normal, trait; uniform mat4 modelMatrix, viewMatrix, projectionMatrix; uniform float uOpen, uPin, uLoad;
// ジョーは蝶番のまわりに回り、結紮ループの糸は、輪の大きさだけを変える。運んでいる物は、放したあとは 1 点につぶして消す
void bend(out vec3 p, out vec3 n) {
  float turn = trait.y; p = position; n = normal;
  if (turn > ${(LOAD - 5).toFixed(1)}) { turn -= ${LOAD.toFixed(1)}; p = mix(vec3(0.0, 0.0, 0.4), p, uLoad); } else if (turn > ${(LACE - 1).toFixed(1)}) { p = position * vec3(uOpen, 1.0, uOpen) + normal * ${LACE_RADIUS.toFixed(3)}; return; }
  float a = uOpen * turn, c = cos(a), s = sin(a); p.z -= uPin;
  p = vec3(c * p.x - s * p.z, p.y, s * p.x + c * p.z); n = vec3(c * n.x - s * n.z, n.y, s * n.x + c * n.z); p.z += uPin;
}`;

/** 鉗子。組織に囲まれた映り込みを、反射の向きだけから求める */
export const toolMaterial = (light: Light, joint: Joint): RawShaderMaterial => new RawShaderMaterial({
  name: 'tool', glslVersion: GLSL3, side: DoubleSide, uniforms: { uEnergy: light.uEnergy, ...joint },
  vertexShader: `precision highp float; in vec4 tint; out vec3 vWorld, vNormal, vEye, vLocal; out vec4 vTint; out vec2 vTrait;
${MOVE}
void main() {
  vec3 p, n; bend(p, n); vec4 at = modelMatrix * vec4(p, 1.0), eye = viewMatrix * at;
  vWorld = at.xyz; vNormal = mat3(modelMatrix) * n; vEye = eye.xyz; vLocal = p; vTint = tint; vTrait = trait.xz; gl_Position = projectionMatrix * eye;
}`,
  fragmentShader: `precision highp float; in vec3 vWorld, vNormal, vEye, vLocal; in vec4 vTint; in vec2 vTrait; out vec4 oColor; uniform vec3 cameraPosition; uniform float uEnergy, uCut;
${NOISE}
float lobe(float n, float rough) { float a = rough * rough, k = n * n * (a * a - 1.0) + 1.0; return a * a / (4.0 * k * k) * n / (n * (1.0 - a) + a); }
void main() {
  if (vLocal.z > uCut) discard;
  float d = length(vEye); vec3 V = (cameraPosition - vWorld) / d, N = normalize(vNormal); if (!gl_FrontFacing) N = -N;
  // 表面の細かな傷。シャフトのまわりを一周する向きに流れる
  float turn = atan(vLocal.y, vLocal.x), metal = vTint.a, fine = noise(vec2(vLocal.z * (metal > 0.5 ? 70.0 : 26.0), turn * (metal > 0.5 ? 2.5 : 9.0))) - 0.5, soft = noise(vec2(vLocal.z * 5.0, turn * 3.0)) - 0.5, seen = smoothstep(14.0, 3.0, d);
  N = normalize(N + vTrait.y * (0.16 * seen * fine + 0.03 * soft) * normalize(cross(N, vec3(0.3, 0.9, 0.2))));
  float n = max(dot(N, V), 1e-3), rough = clamp(vTrait.x * (1.0 + 0.35 * soft * vTrait.y), 0.08, 1.0);
  ${LIGHT}
  vec3 f0 = mix(vec3(0.045), vTint.rgb, metal), fresnel = f0 + (1.0 - f0) * pow(1.0 - n, 5.0);
  // 光と視線が同じ向きのときの GGX。つや消しの金属は、鋭い照り返しのまわりに、広くなだらかな照り返しが重なる
  float spec = mix(lobe(n, rough), min(lobe(n, min(1.0, rough * 1.75)), 2.2), 0.45 * metal);
  // 映り込み。照らされた組織の赤い色と、光の届かない暗い所が、反射の向きによって、ぼけて現れる。光源の側へ戻る向きは暗い
  vec3 R = reflect(-V, N); float lit0 = smoothstep(0.28, 0.72, 0.55 * noise(R.xy * 2.1 + 3.1) + 0.45 * noise(R.zy * 2.7 + 7.7));
  vec3 around = mix(vec3(0.035, 0.024, 0.023), vec3(0.34, 0.215, 0.19), lit0) * mix(1.0, 0.4, smoothstep(-0.2, 0.9, 2.0 * n * n - 1.0));
  vec3 lit = (1.0 - metal) * vTint.rgb * 0.92 * n + fresnel * (min(spec, 9.0) * mix(0.42, 0.75, metal) + around * mix(1.0, 1.55, metal) * (1.0 - 0.5 * rough)) + metal * vTint.rgb * 0.08 * n;
  vec3 x = lit * fall; oColor = vec4(1.14 * x / (1.0 + x), 1.0);
}`,
});

/** 構造を見分ける描画で、器具に隠れる所を「何もない」とするための材質 */
export const shadeMaterial = (joint: Joint): RawShaderMaterial => new RawShaderMaterial({
  name: 'shade', glslVersion: GLSL3, side: DoubleSide, uniforms: { ...joint },
  vertexShader: `precision highp float; out float vLong;\n${MOVE}\nvoid main() { vec3 p, n; bend(p, n); vLong = p.z; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(p, 1.0); }`,
  fragmentShader: `precision highp float; in float vLong; out vec4 oColor; uniform float uCut; void main() { if (vLong > uCut) discard; oColor = vec4(0.0, 0.0, 0.0, 1.0); }`,
});

/** 透明な筒。奥の面、手前の面の順に、縁ほど濃く重ねる。内腔の奥の弁（vTint.a が 1）だけは、不透明に描く */
export const sleeveMaterial = (light: Light, front: boolean): RawShaderMaterial => new RawShaderMaterial({
  name: 'sleeve', glslVersion: GLSL3, side: front ? FrontSide : BackSide, transparent: true, depthWrite: false, uniforms: { uEnergy: light.uEnergy },
  vertexShader: `precision highp float; in vec3 position, normal; in vec4 tint; uniform mat4 modelMatrix, viewMatrix, projectionMatrix; out vec3 vWorld, vNormal, vEye; out float vLong; out vec4 vTint;
void main() { vec4 at = modelMatrix * vec4(position, 1.0), eye = viewMatrix * at; vWorld = at.xyz; vNormal = mat3(modelMatrix) * normal; vEye = eye.xyz; vLong = position.z; vTint = tint; gl_Position = projectionMatrix * eye; }`,
  fragmentShader: `precision highp float; in vec3 vWorld, vNormal, vEye; in float vLong; in vec4 vTint; out vec4 oColor; uniform vec3 cameraPosition; uniform float uEnergy;
void main() {
  if (vLong > 0.45) discard;
  float d = length(vEye); vec3 V = (cameraPosition - vWorld) / d, N = normalize(vNormal); if (dot(N, V) < 0.0) N = -N;
  float n = max(dot(N, V), 1e-3), a = 0.045, k = n * n * (a * a - 1.0) + 1.0, rim = pow(1.0 - n, 2.2);
  ${LIGHT}
  float spec = min(a * a / (4.0 * k * k), 40.0) * 0.045;
  bool shut = vTint.a > 0.5; vec3 x = (shut ? vTint.rgb * (0.3 + 0.7 * n) : vTint.rgb * (0.10 + 0.55 * rim) + spec) * fall, shown = 1.14 * x / (1.0 + x);
  oColor = vec4(shown, shut ? 1.0 : clamp(0.10 + 0.62 * rim + spec * 3.0, 0.0, 0.92));
}`,
});
