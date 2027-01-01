// 腹腔鏡の見え方をまねた材質。光源はカメラと同じ位置の点光源 1 つ。
// 光・視線・反射の基準方向がすべて一致するため、面の傾き（法線と視線の内積）だけで計算できる。
import { DoubleSide, GLSL3, RawShaderMaterial, type IUniform } from 'three';
import type { SurfaceKind } from '../generated/structures.ts';
import type { PlainKind, TissueId } from '../types.ts';
import { UV_STEP } from './codec.ts';
import { FUNNEL, PORTS, WIDE } from './forge.ts';
import type { Tissue } from './textures.ts';

/** 描き分けのための層。SCREEN_LAYER には、画面にだけ描き測光では描かないもの（奥行きだけを先に描く面、作図の線と範囲）を、TRACE_LAYER には、構造を見分けるための面を入れる */
export const SCREEN_LAYER = 1, TRACE_LAYER = 2;

/** 同時に把持できる所の数と、1 か所につき使う 4 つ組の数 */
export const GRIPS = 3, GRIP = 3;

/**
 * すべての材質で共有する値。uEnergy：露出、uFocus：ピントの合う距離（cm）、uMix：前の形から次の形への割合、uShow：前の見せ方から次の見せ方への割合、uPixel：画面の 1 px に当たる描画の画素数、
 * uGrip：把持 1 か所につき（つまむ点、引き上げる高さ）（ポートへの向き、半径）（ジョーの開く向き、寄せる割合）、uPort：ポートごとの、腹膜の引き込み（rig.ts の funnel）
 */
export interface Light { uEnergy: IUniform<number>; uFocus: IUniform<number>; uMix: IUniform<number>; uShow: IUniform<number>; uPixel: IUniform<number>; uGrip: IUniform<number[]>; uPort: IUniform<number[]> }
export const newLight = (energy: number): Light => ({ uEnergy: { value: energy }, uFocus: { value: 10 }, uMix: { value: 0 }, uShow: { value: 0 }, uPixel: { value: 1 }, uGrip: { value: new Array<number>(4 * GRIPS * GRIP).fill(0) }, uPort: { value: new Array<number>(4 * PORTS * FUNNEL).fill(0) } });

/** 構造ごとの見せ方。強調の強さと、不透明度 */
export interface Tone { uGlow: IUniform<number>; uAlpha: IUniform<number> }

const PLAIN: Record<PlainKind, true> = { steel: true, mesh: true, line: true, zone: true };
export const isTissue = (kind: SurfaceKind): kind is TissueId => !(kind in PLAIN);

/** 組織ごとの、光の返し方 */
interface Skin {
  /** 頂点の色から借りる色みの割合。0 は写真の色だけ、1 は写真からは模様だけを使う */
  hue: number;
  /** 表面をおおう液の膜の反射の強さ */
  wet: number;
  /** 起伏の強さ */
  bump: number;
  /** 液の膜の起伏の強さ。大きいほど反射が細かく割れる */
  film: number;
  /** 表面下での散乱 */
  scatter: number;
  /** 展開図の切れ目へ向けて、模様を薄くする幅（cm） */
  fade: number;
}

const SKIN: Record<TissueId, Skin> = {
  liver: { hue: 0, wet: 0.6, bump: 1.8, film: 2, scatter: 0.12, fade: 0.5 },
  gallbladder: { hue: 0.2, wet: 1.5, bump: 0.6, film: 1.5, scatter: 0.3, fade: 0.3 },
  serosa: { hue: 0.12, wet: 2.2, bump: 0.8, film: 1.8, scatter: 0.28, fade: 0.3 },
  fat: { hue: 0.1, wet: 5, bump: 0.8, film: 3, scatter: 0.6, fade: 0.1 },
  peritoneum: { hue: 0.3, wet: 1.6, bump: 1.2, film: 1.6, scatter: 0.28, fade: 0.35 },
  muscle: { hue: 0.35, wet: 0.8, bump: 1.6, film: 1, scatter: 0.15, fade: 0.15 },
  areolar: { hue: 0.9, wet: 4, bump: 0.9, film: 2, scatter: 0.35, fade: 0.2 },
  vessel: { hue: 1, wet: 1.6, bump: 1.6, film: 0.7, scatter: 0.2, fade: 0.12 },
};

// 結腸ひもや間膜の中を走る血管は、間引いた面に埋もれないように、奥行きだけを LIFT cm 手前へ寄せる。画面上の位置は変わらない
// 形が変わる間は、前の形（from）と次の形（position）の間を、uMix の割合で動かす。そのあとに、鉗子でつまんだ所のひだと、トロッカーのまわりの腹膜の引き込みを加える
const PLACE = `invariant gl_Position;
in vec4 position, from; uniform mat4 modelMatrix, viewMatrix, projectionMatrix; uniform float uMix;
#ifdef WALL
uniform vec4 uPort[${PORTS * FUNNEL}];
// 孔の縁（もとの面では点のまわりの円）を筒の表面へ移し、外側へ向けてもとの面に戻す。shade は、孔の縁の暗さ
vec3 drape(vec3 p, inout float shade) {
  for (int i = 0; i < ${PORTS * FUNNEL}; i += ${FUNNEL}) {
    float r0 = uPort[i].w; vec3 n = uPort[i + 1].xyz, q = p - uPort[i].xyz; float h = dot(q, n), r = length(q - h * n), far = max(0.0, r - r0);
    if (r0 <= 0.0 || far > ${WIDE.toFixed(2)} || abs(h) > 1.6) continue;
    vec3 d = uPort[i + 2].xyz, s1 = uPort[i + 3].xyz, s2 = uPort[i + 4].xyz, u1 = normalize(s1 - n * dot(s1, n)), u2 = cross(n, u1); float slide = uPort[i + 3].w, rho = uPort[i + 4].w;
    vec2 c = vec2(dot(q, u1), dot(q, u2)) / max(r, 1e-4); float a = atan(c.y, c.x), k = pow(1.0 - smoothstep(0.0, ${WIDE.toFixed(2)}, far), 1.2);
    vec3 rim = rho * (c.x * s1 + c.y * s2) + d * (uPort[i + 1].w - slide * tanh(uPort[i + 2].w * c.x / slide)) - r0 * (c.x * u1 + c.y * u2);
    float fold = 0.045 * cos(9.0 * a + 1.4 * sin(2.0 * a)) * smoothstep(0.0, 0.12, far) * (1.0 - smoothstep(0.14, 0.8, far)) + 0.02 * cos(14.0 * a + 0.7) * smoothstep(0.1, 0.35, far) * (1.0 - smoothstep(0.5, 1.05, far));
    p += rim * k + n * (fold * min(1.0, rho / r0)); shade *= mix(1.0, 0.5 + 0.5 * smoothstep(0.0, 0.32, far), min(1.0, rho / r0));
  }
  return p;
}
#endif
#ifdef HELD
uniform vec4 uGrip[${GRIPS * GRIP}]; uniform float uHeld[${GRIPS}];
// つまんだ所の組織は、ジョーの間へ寄り、ポートの側へ引き上げられて、ひだになる
vec3 pinch(vec3 p) {
  for (int k = 0; k < ${GRIPS}; k++) {
    int i = ${GRIP} * k; if (uGrip[i].w * uHeld[k] <= 0.0) continue;
    vec3 q = p - uGrip[i].xyz; float w = 1.0 - smoothstep(0.0, uGrip[i + 1].w, length(q));
    w *= w; p += uGrip[i + 1].xyz * (uGrip[i].w * w) - uGrip[i + 2].xyz * (dot(q, uGrip[i + 2].xyz) * uGrip[i + 2].w * w);
  }
  return p;
}
#endif
vec3 rest() { return (modelMatrix * vec4(mix(from.xyz, position.xyz, uMix), 1.0)).xyz; }
#if defined(WALL) || defined(HELD)
#define BENT
vec3 bend(vec3 p) {
#ifdef WALL
  float shade = 1.0; p = drape(p, shade);
#endif
#ifdef HELD
  p = pinch(p);
#endif
  return p;
}
vec4 world() { return vec4(bend(rest()), 1.0); }
#else
vec4 world() { return vec4(rest(), 1.0); }
#endif
vec4 place(vec4 eye) {
#ifdef LIFT
  eye.xyz *= 1.0 - LIFT / length(eye.xyz);
#endif
  return projectionMatrix * eye;
}`;

const VERTEX = `precision highp float; uniform float uShow;
in vec4 normal, color, fromNormal, fromColor; in vec2 uv;
out vec3 vWorld, vNormal, vEye; out vec4 vTint; out vec2 vUv; out float vEdge, vJoin;
#ifdef MARK
in vec4 mark; out vec3 vMark;
#endif
${PLACE}
void main() {
  vec4 at = world(), eye = viewMatrix * at; vec3 n = mix(fromNormal.xyz, normal.xyz, uMix);
#ifdef BENT
  vec3 r = rest();
  if (distance(r, at.xyz) > 0.004) {      // ひだと引き込みで変わった面の向きは、すぐ隣の点の動きから求め直す
    vec3 m = normalize(n), t = normalize(cross(m, abs(m.x) < 0.8 ? vec3(1, 0, 0) : vec3(0, 1, 0))), b = cross(m, t);
    n = normalize(cross(bend(r + 0.02 * t) - at.xyz, bend(r + 0.02 * b) - at.xyz));
  }
#endif
  vWorld = at.xyz; vNormal = n; vEye = eye.xyz; vTint = mix(fromColor, color, uMix); vUv = uv * ${UV_STEP}; vEdge = normal.w * 6.35; vJoin = position.w * 0.001;
#ifdef WALL
  float shade = 1.0; drape(r, shade); vTint.rgb *= shade;
#endif
#ifdef MARK
  vMark = vec3(mark.xy, mix(mark.z, mark.w, uShow));
#endif
  gl_Position = place(eye);
}`;

/** 強調の縁取りの色（画面の値）。画面の部品の強調色と同じ */
const ACCENT = 'vec3(0.6, 0.95, 0.9)';

const FRAGMENT = `precision highp float;
in vec3 vWorld, vNormal, vEye; in vec4 vTint; in vec2 vUv; in float vEdge, vJoin; out vec4 oColor;
uniform vec3 cameraPosition; uniform float uEnergy, uFocus, uShow, uPixel, uGlow, uAlpha;
#ifdef MARK
in vec3 vMark;      // 部分ごとの強調の強さ（前、次）と、不透明度
#endif

#ifndef STEEL
uniform sampler2D tColor, tRelief; uniform vec4 uMean; uniform vec2 uTile; uniform float uReach, uHue, uShade, uWet, uBump, uFilm, uScatter, uFade; uniform vec2 uRatio;
  #ifdef JOIN
uniform vec4 uJoin;
  #endif
  #ifdef BLEND
uniform sampler2D tColor2, tRelief2; uniform vec4 uMean2; uniform vec2 uTile2; uniform float uReach2, uBump2, uFilm2, uFade2;
  #endif

// 色と遮蔽（c）、起伏の傾きと粗さ（r）を、重み w で足す。展開図の切れ目（vEdge = 0）では、模様のない平均の色になる
void take(sampler2D color, sampler2D relief, vec4 mean, vec2 tile, float reach, float bump, float film, float fade, float w, float lod, inout vec4 c, inout vec2 slope, inout vec2 gloss, inout float rough) {
  vec4 a = textureLod(color, vUv * tile.x, lod + tile.y), b = textureLod(relief, vUv * tile.x, lod + tile.y);
  float k = smoothstep(0.0, fade, vEdge);
  vec2 s = (b.xy - 0.5) * 2.0 * reach * w * k;
  c += mix(vec4(mean.rgb, 0.9), vec4(a.rgb * a.rgb, a.a), k) * w; slope += s * bump; gloss += s * film; rough += mix(mean.a, b.z, k) * w;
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
  #ifdef WEAVE
  c *= 1.7;
  #endif
#else
  // 縮小版の画像の選び方。斜めの面でも細部が残るように、縦横の縮小率の平均に寄せる。
  // ピントから大きく離れた所は少しだけ粗くして、わずかな被写界深度を表す
  vec2 ux = dFdx(vUv), uy = dFdy(vUv);
  float sx = dot(ux, ux), sy = dot(uy, uy), blur = clamp(2.0 * abs(d - uFocus) / max(d, uFocus) - 0.8, 0.0, 1.2);
  float lod = 0.5 * log2(mix(sqrt(sx * sy), max(sx, sy), 0.3) + 1e-9) + blur - 0.6, k = 0.0, rough = 0.0;
  vec4 c4 = vec4(0.0); vec2 slope = vec2(0.0), gloss = vec2(0.0);
  #ifdef BLEND
  k = smoothstep(0.5, 0.82, vTint.a);
  if (k > 0.0) take(tColor2, tRelief2, uMean2, uTile2, uReach2, uBump2, uFilm2, uFade2, k, lod, c4, slope, gloss, rough);
  if (k < 1.0)
  #endif
  take(tColor, tRelief, uMean, uTile, uReach, uBump, uFilm, uFade, 1.0 - k, lod, c4, slope, gloss, rough);
  float shade = clamp(dot(vTint.rgb, vec3(0.3333)) * uShade, 0.0, 1.35);
  vec3 ratio = c4.rgb / uMean.rgb; ratio = mix(vec3(1.0), mix(vec3(dot(ratio, vec3(0.25, 0.6, 0.15))), ratio, uRatio.x), uRatio.y);      // 頂点の色に写真の模様を重ねるとき、模様の色みは uRatio.x、濃淡は uRatio.y だけ残す
  vec3 c = mix(c4.rgb * shade, ratio * vTint.rgb, uHue * (1.0 - k)) * mix(1.0, c4.a, 0.6);
  #ifdef JOIN
  vec3 around = mix(uJoin.rgb * clamp(dot(vTint.rgb, vec3(0.3333)) * uJoin.w, 0.0, 1.35), vTint.rgb, JOIN) * 0.94;      // 骨盤の筋や子宮などは、境目へ向けて、まわりの腹膜と同じ色にする
  c = mix(mix(around, c, k), c, smoothstep(0.0, 0.4, vJoin));
  #endif
  // 展開図の横と縦が、面の上でどちらを向くか。位置と展開図の座標の、画面の上での変化から求める
  vec3 px = cross(dFdy(vWorld), N0), py = cross(N0, dFdx(vWorld)), across = px * ux.x + py * uy.x, down = px * ux.y + py * uy.y;
  float size = inversesqrt(max(dot(across, across), dot(down, down)) + 1e-20);
  vec3 N = normalize(N0 + (across * slope.x + down * slope.y) * size), film = normalize(N0 + (across * gloss.x + down * gloss.y) * size);
  float wet = uWet, scatter = uScatter;
#endif
  float n = max(dot(N, V), 0.0), f = max(dot(film, V), 0.0), rim = 1.0 - max(dot(N0, V), 0.0);
  float near = inversesqrt(d * d + 6.0), fall = uEnergy * near * sqrt(near) * mix(0.62, 1.0, smoothstep(0.72, 0.96, -vEye.z / d));      // 距離による減衰（光源が管の先の 1 点ではなく面であるぶん、近くではゆるやか）と、視野の縁の減光
  vec3 light = c * (0.92 * n + scatter * vec3(1.0, 0.45, 0.38) * (clamp((n + 0.6) / 1.6, 0.0, 1.0) - 0.62 * n)) + c * vec3(0.055, 0.032, 0.028);
  float a1 = rough * rough * 1.7, k1 = n * n * (a1 * a1 - 1.0) + 1.0, a2 = 0.04, k2 = f * f * (a2 * a2 - 1.0) + 1.0;
  light += 0.006 * a1 * a1 / (4.0 * k1 * k1) * n + wet * min(0.025 * a2 * a2 / (4.0 * k2 * k2) * f, 6.0) * vec3(1.0, 0.985, 0.96);
  light += rim * rim * rim * rim * mix(c, vec3(0.5, 0.35, 0.3), 0.35) * 0.22;
  vec3 x = light * fall, shown = 1.14 * x / (1.0 + x);      // カメラの階調。写真から測った曲線で、明るい所ほど色が薄くなる
  float glow = uGlow, alpha = uAlpha;
#ifdef WEAVE
  // 大きな孔の網目。糸の幅が画素より細くなる遠くでは、平均の濃さになる
  vec2 q = abs(fract(mat2(0.707, 0.707, -0.707, 0.707) * vUv / 0.34) - 0.5); float e = max(q.x, q.y), w = fwidth(e) * 0.75; alpha *= mix(0.2, 0.92, smoothstep(0.36 - w, 0.36 + w, e));
#endif
#ifdef MARK
  // 骨盤の面の一部分を強調するときは、部分の境目に線を引く
  vec2 g2 = vMark.xy, line = 1.0 - smoothstep(vec2(0.5), vec2(1.3), abs(g2 - 0.5) / max(fwidth(g2), vec2(1e-4)) / uPixel);
  if (vMark.z < 0.02) discard;
  glow = mix(g2.x, g2.y, uShow); alpha *= vMark.z; shown = mix(shown, ${ACCENT}, 0.8 * mix(line.x, line.y, uShow));
#endif
  // 輪郭までの距離を、傾きの余弦の 2 乗とその変化率から求め、構造の太さによらず同じ幅で縁取る
  float lean = dot(normalize(vNormal), V), side = lean * lean, outline = 1.0 - smoothstep(1.2, 2.6, side / max(fwidth(side), 1e-5) / uPixel), edge = smoothstep(0.45, 0.95, rim);
#ifdef WEAVE
  outline = edge = 0.0;      // 布は、折れ目でも視線に平行になるので、縁取らない
#endif
#ifdef MARK
  outline *= smoothstep(0.7, 1.0, glow); edge *= smoothstep(0.7, 1.0, glow);      // 部分の境目には線を引いてあるので、そのそばの縁取りは省く。細かい起伏に沿って縁取りがほつれるのを防ぐ
#endif
  shown = mix(shown, shown * 1.15 + 0.05, glow); shown = mix(shown, ${ACCENT}, glow * max(outline, edge * 0.7) * 0.85);
  oColor = vec4(shown, alpha + (1.0 - alpha) * min(1.0, alpha * 4.0) * edge * 0.4);      // 半透明の構造は、輪郭だけを濃くして形を残す
}`;

// 作図の線と範囲。光の当たり方によらず、決まった色で塗る
const FLAT = `precision mediump float;
in vec4 vTint; out vec4 oColor; uniform float uAlpha;
void main() { oColor = vec4(pow(vTint.rgb, vec3(0.4545)), uAlpha * SHARE); }`;

export interface SurfaceOptions extends Build {
  kind: SurfaceKind;
  tissue?: Tissue | undefined;
  /** 頂点の割合に応じて混ぜる、2 つ目の組織（脂肪） */
  second?: Tissue | undefined;
  /** その構造の、ふだんの頂点の明るさ */
  brightness: number;
  /** 頂点の色から借りる色みの割合を、組織ごとの値から変えるとき */
  hue?: number | undefined;
  /** 液の膜の反射の強さを、組織ごとの値から変えるとき */
  wet?: number | undefined;
  /** 骨盤の面のうち腹膜でない部分：まわりの腹膜のテクスチャと、その頂点の明るさ */
  around?: { tissue: Tissue; brightness: number } | undefined;
  light: Light;
  tone: Tone;
}

/** テクスチャの繰り返し（1 cm あたりの枚数）と、縮小版を選ぶときの基準（1 cm あたりの画素数の対数） */
const tiling = (t: Tissue): [number, number] => [1 / t.tileCm, Math.log2(t.size / t.tileCm)];

/** 形の計算の種類。lift：手前へ寄せて描く量（cm）、wall：トロッカーの通る腹壁か、marked：部分ごとに見せ方を変える面（骨盤の腹膜）か、held：鉗子でつまむ構造なら、把持ごとに、一緒に動くか（0 か 1） */
export interface Build { lift: number; wall: boolean; marked: boolean; held: IUniform<number[]> | null }
const built = ({ lift, wall, marked, held }: Build): Record<string, string> => ({ ...(lift ? { LIFT: lift.toFixed(3) } : {}), ...(wall ? { WALL: '' } : {}), ...(marked ? { MARK: '' } : {}), ...(held ? { HELD: '' } : {}) });
/** 形を決める値。奥行きだけの材質なども使う */
const shaping = ({ uMix, uGrip, uPort }: Light, { wall, held }: Build): Record<string, IUniform> => ({ uMix, ...(wall ? { uPort } : {}), ...(held ? { uGrip, uHeld: held } : {}) });

export function surfaceMaterial(o: SurfaceOptions): RawShaderMaterial {
  const { uEnergy, uFocus, uShow, uPixel } = o.light, uniforms: Record<string, IUniform> = { uEnergy, uFocus, uShow, uPixel, ...shaping(o.light, o), ...o.tone }, defines = built(o), t = o.tissue;
  if (o.kind === 'line' || o.kind === 'zone') return new RawShaderMaterial({ name: o.kind, glslVersion: GLSL3, vertexShader: VERTEX, fragmentShader: FLAT, uniforms, defines: { ...defines, SHARE: o.kind === 'zone' ? '0.2' : '1.0' }, side: DoubleSide, transparent: true, depthWrite: false });
  if (t && isTissue(o.kind)) {
    const s = SKIN[o.kind];
    Object.assign(uniforms, {
      tColor: { value: t.color }, tRelief: { value: t.relief }, uMean: { value: [...t.mean, t.roughness] }, uTile: { value: tiling(t) }, uReach: { value: t.normalReach },
      uHue: { value: o.hue ?? s.hue }, uShade: { value: 1 / Math.max(o.brightness, 0.02) }, uWet: { value: o.wet ?? s.wet }, uBump: { value: s.bump }, uFilm: { value: s.film }, uScatter: { value: s.scatter }, uFade: { value: o.marked && o.kind === 'muscle' ? 0.3 : s.fade }, uRatio: { value: o.kind === 'muscle' && o.lift ? [0.15, 0.55] : [0.6, 1] },
    });
    if (o.around) { defines.JOIN = SKIN.peritoneum.hue.toFixed(3); uniforms.uJoin = { value: [...o.around.tissue.mean, 1 / Math.max(o.around.brightness, 0.02)] }; }
    const veil = o.kind === 'peritoneum' ? 0.45 : 1;      // 腹膜を透かして見える脂肪は、表面が膜でおおわれているぶん、起伏が浅く、模様の切れ目もぼやける
    if (o.second) { defines.BLEND = ''; Object.assign(uniforms, { tColor2: { value: o.second.color }, tRelief2: { value: o.second.relief }, uTile2: { value: tiling(o.second) }, uReach2: { value: o.second.normalReach }, uBump2: { value: SKIN.fat.bump * veil }, uFilm2: { value: SKIN.fat.film * veil }, uMean2: { value: [...o.second.mean, o.second.roughness] }, uFade2: { value: veil < 1 ? 0.3 : SKIN.fat.fade } }); }
  } else defines.STEEL = '';
  if (o.kind === 'mesh') defines.WEAVE = '';
  return new RawShaderMaterial({ name: o.kind, glslVersion: GLSL3, vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms, defines, side: DoubleSide, transparent: o.kind === 'mesh' });
}

/** 奥行きだけを先に描く材質。隠れる面の計算を省く。glass は、半透明の構造のいちばん手前の面だけを残すために使う。marked の面では、消した部分を描かない */
export const depthMaterial = (o: Build, light: Light, glass: boolean): RawShaderMaterial => new RawShaderMaterial({
  glslVersion: GLSL3, side: DoubleSide, colorWrite: false, transparent: glass, defines: built(o), uniforms: { ...shaping(light, o), uShow: light.uShow },
  vertexShader: `precision highp float; uniform float uShow;\n${PLACE}
#ifdef MARK
in vec4 mark; out float vLeft;
#endif
void main() {
#ifdef MARK
  vLeft = mix(mark.z, mark.w, uShow);
#endif
  gl_Position = place(viewMatrix * world());
}`,
  fragmentShader: `precision mediump float; out vec4 o;
#ifdef MARK
in float vLeft;
#endif
void main() {
#ifdef MARK
  if (vLeft < 0.02) discard;
#endif
  o = vec4(0.0);
}`,
});

/** 構造を見分けるための材質。色の代わりに、番号（赤）と、カメラからの距離（緑と青、FAR cm を 65280 に分けた値）を書く */
export const FAR = 64;
/** uPass は 0 が不透明なもの、1 が半透明なもの。uNumber は構造の番号で、骨盤の面では、代わりに頂点の番号を使う */
export interface Trace { uPass: IUniform<number>; uNumber: IUniform<number>; uSolid: IUniform<number> }
export const traceMaterial = (o: Build, light: Light, trace: Trace): RawShaderMaterial => new RawShaderMaterial({
  glslVersion: GLSL3, side: DoubleSide, defines: built(o), uniforms: { ...shaping(light, o), ...trace },
  vertexShader: `precision highp float; out float vFar;
#ifdef MARK
in float number; in vec4 mark; flat out float vNumber; flat out float vSolid;
#endif
${PLACE}
void main() {
  vec4 eye = viewMatrix * world(); vFar = length(eye.xyz);
#ifdef MARK
  vNumber = number; vSolid = mark.w;
#endif
  gl_Position = place(eye);
}`,
  fragmentShader: `precision highp float; in float vFar; out vec4 o; uniform float uPass, uNumber, uSolid;
#ifdef MARK
flat in float vNumber; flat in float vSolid;
#endif
void main() {
  float n = uNumber, solid = uSolid, f = min(vFar / ${FAR.toFixed(1)}, 0.999) * 255.0;
#ifdef MARK
  n = vNumber; solid *= vSolid;
#endif
  if (solid < 0.01 && uSolid > 0.5 || uPass < 0.5 && solid < 0.99) discard;
  o = vec4((uPass > 0.5 && solid > 0.99 ? 0.0 : n) / 255.0, floor(f) / 255.0, fract(f), 1.0);
}`,
});
