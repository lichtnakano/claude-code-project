// 組織テクスチャの読み込み。4 枚の WebP を、GPU の上で 2 枚にまとめる。
//   色の面 ：固有色（平方根で符号化）＋ 細部の遮蔽
//   凹凸の面：法線の横と縦の傾き ＋ 粗さ
import {
  GLSL3, LinearFilter, LinearMipmapLinearFilter, Mesh, NearestFilter, OrthographicCamera, PlaneGeometry, RawShaderMaterial, RepeatWrapping, Scene, Texture, WebGLRenderTarget,
  type WebGLRenderer,
} from 'three';
import index from '../../textures/index.json';
import type { TissueId, Vec3 } from '../types.ts';

const MAPS = ['albedo', 'normal', 'roughness', 'ao'] as const;
const urls = import.meta.glob<string>('/textures/*/*.webp', { query: '?url', import: 'default', eager: true });

/** 1 組織のテクスチャ。寸法と平均の色は、画像を作ったときの記録（textures/index.json）から読む */
export interface Tissue {
  color: Texture;
  relief: Texture;
  size: number;
  tileCm: number;
  normalReach: number;
  mean: Vec3;
  /** 粗さの平均 */
  roughness: number;
  dispose(): void;
}

/** 標準は 1024、スマートフォンと小さな画面は 512 */
export const textureSize = (): 1024 | 512 => (matchMedia('(pointer: coarse)').matches || Math.min(screen.width, screen.height) < 700 ? 512 : 1024);

const VERTEX = `in vec3 position; void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }`;

// WebP は画像の外側を参照しないため、端にだけ圧縮むらの段差（255 階調で 1〜2）が残る。
// 端の 5 画素を、反対側の端も含めてならす（検査は pipeline/textures/quality.py の mend と同じ計算）
const FRAGMENT = `precision highp float; precision highp int; precision highp sampler2D;
uniform sampler2D tA, tB; uniform int uSize; out vec4 o;
vec4 pick(ivec2 p) {
  p = (p + uSize) % uSize;
#ifdef COLOR
  vec3 s = texelFetch(tA, p, 0).rgb;
  vec3 light = mix(s / 12.92, pow((s + 0.055) / 1.055, vec3(2.4)), step(0.04045, s));
  return vec4(sqrt(light), texelFetch(tB, p, 0).g);
#else
  return vec4(texelFetch(tA, p, 0).g, texelFetch(tA, p + ivec2(uSize, 0), 0).g, texelFetch(tB, p, 0).g, 1.0);
#endif
}
vec4 soft(ivec2 p, ivec2 d) { return (pick(p - 2 * d) + pick(p + 2 * d) + 4.0 * (pick(p - d) + pick(p + d)) + 6.0 * pick(p)) / 16.0; }
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy), edge = min(p, uSize - 1 - p);
  vec2 share = clamp((5.0 - vec2(edge)) / 4.0, 0.0, 1.0);
  o = pick(p);
  if (share.x > 0.0) o = mix(o, soft(p, ivec2(1, 0)), share.x);
  if (share.y > 0.0) o = mix(o, soft(p, ivec2(0, 1)), share.y);
}`;

async function image(url: string): Promise<Texture> {
  const reply = await fetch(url);
  if (!reply.ok) throw new Error(`テクスチャを読み込めない（${reply.status}）`);
  const t = new Texture(await createImageBitmap(await reply.blob(), { colorSpaceConversion: 'none' }));
  t.minFilter = t.magFilter = NearestFilter;
  t.generateMipmaps = false;
  t.flipY = false;
  t.needsUpdate = true;
  return t;
}

export async function loadTissue(renderer: WebGLRenderer, id: TissueId, size: 1024 | 512): Promise<Tissue> {
  const entry = index.tissues[id], [albedo, normal, roughness, ao] = await Promise.all(MAPS.map((m) => image(urls[`/textures/${size}/${id}_${m}.webp`]!))) as [Texture, Texture, Texture, Texture];
  const plane = new PlaneGeometry(2, 2), scene = new Scene(), camera = new OrthographicCamera(), before = renderer.getRenderTarget();
  const merge = (tA: Texture, tB: Texture, defines: Record<string, string>): WebGLRenderTarget => {
    const target = new WebGLRenderTarget(size, size, { depthBuffer: false, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, wrapS: RepeatWrapping, wrapT: RepeatWrapping });
    const material = new RawShaderMaterial({ glslVersion: GLSL3, vertexShader: VERTEX, fragmentShader: FRAGMENT, defines, uniforms: { tA: { value: tA }, tB: { value: tB }, uSize: { value: size } }, depthTest: false, depthWrite: false });
    const quad = new Mesh(plane, material);
    quad.frustumCulled = false;
    scene.add(quad);
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    scene.remove(quad);
    material.dispose();
    return target;
  };
  const color = merge(albedo, ao, { COLOR: '' }), relief = merge(normal, roughness, {});
  renderer.setRenderTarget(before);
  plane.dispose();
  for (const t of [albedo, normal, roughness, ao]) { (t.image as ImageBitmap).close(); t.dispose(); }
  return {
    color: color.texture, relief: relief.texture, size, tileCm: entry.tileCm, normalReach: entry.normalReach, mean: entry.mean as unknown as Vec3, roughness: entry.roughness,
    dispose() { color.dispose(); relief.dispose(); },
  };
}
