// 1 術式ぶんの形とテクスチャを読み込み、描ける状態にする。使い終えたら dispose で GPU のメモリを返す。
import { BufferAttribute, BufferGeometry, Group, Mesh, type RawShaderMaterial, type WebGLRenderer } from 'three';
import { STRUCTURES, type StructureId, type StructureInfo, type SurfaceKind } from '../generated/structures.ts';
import type { ProcedureId, TissueId } from '../types.ts';
import { UV_STEP, unpack, type DecodedMesh, type PackFile } from './codec.ts';
import { depthMaterial, surfaceMaterial, type Light } from './material.ts';
import { bent, twins } from './normals.ts';
import { loadTissue, type Tissue } from './textures.ts';

/** 奥行きだけを先に描く面の層。描くときは、カメラでこの層を有効にする */
export const DEPTH_LAYER = 1;

interface Part {
  id: StructureId;
  /** 状態ごとの形の番号。その状態に現れないときは −1 */
  of: number[];
  group: Group;
  geometry: BufferGeometry;
  source: DecodedMesh;
  shapes: Shape[];
}

interface Shape { position: BufferAttribute; color: BufferAttribute; normal?: BufferAttribute }

export interface Model {
  id: ProcedureId;
  root: Group;
  states: string[];
  show(state: string): void;
  dispose(): void;
}

/** ひと続きの面で共通に使う、明るさの基準。構造ごとに求めると、頂点の色が連続していても、つなぎ目の両側で明るさが 2〜3 割違ってしまう */
const LEVELS: [level: number, ids: StructureId[]][] = [
  [0.45, ['abdominalWall', 'retroperitoneum', 'pelvis', 'pelvisOpen']],
  [0.35, ['stomach', 'duodenum', 'smallBowel', 'appendix', 'ascendingColon', 'transverseColon', 'descendingColon', 'sigmoidColon']],
];

/** 頂点の明るさ（線形）の 70 パーセンタイル。くぼみの暗い所ではなく、ふだん見える面の明るさを表す */
function brightnessOf(color: Uint8Array, index: ArrayLike<number>, start: number, count: number): number {
  const v: number[] = [], jump = Math.max(1, Math.floor(count / 3000));
  for (let k = start; k < start + count; k += jump) { const i = 4 * index[k]!; v.push((color[i]! + color[i + 1]! + color[i + 2]!) / 765); }
  v.sort((a, b) => a - b);
  return v[Math.floor(v.length * 0.7)] ?? 1;
}

/** 印を付けた頂点からの距離（cm、展開図の上で測る）。三角形の辺に沿って 3 回たどるので、およそ 3 枚先まで届く */
function reach(m: DecodedMesh, marked: (v: number) => boolean): Float32Array {
  const I = m.index, far = Float32Array.from({ length: m.head.v }, (_, v) => (marked(v) ? 0 : 99));
  const near = (a: number, b: number): void => {
    const d = Math.hypot(m.uv[2 * a]! - m.uv[2 * b]!, m.uv[2 * a + 1]! - m.uv[2 * b + 1]!) * UV_STEP;
    if (far[a]! > far[b]! + d) far[a] = far[b]! + d; else if (far[b]! > far[a]! + d) far[b] = far[a]! + d;
  };
  for (let round = 0; round < 3; round++) for (let i = 0; i < I.length; i += 3) { const a = I[i]!, b = I[i + 1]!, c = I[i + 2]!; near(a, b); near(b, c); near(c, a); }
  return far;
}

/**
 * 展開図の切れ目（と面の縁）までの距離を、法線の空いている 4 番目に入れる（1 刻み 0.05 cm）。切れ目の近くで模様を薄くし、左右の食い違いを見せない。
 * 頂点を囲む三角形が閉じていれば、向かいの辺の番号の差を足すと 0 になる。0 でない頂点が縁に当たる
 */
function markEdges(m: DecodedMesh): void {
  const I = m.index, turn = new Int32Array(m.head.v);
  for (let i = 0; i < I.length; i += 3) { const a = I[i]!, b = I[i + 1]!, c = I[i + 2]!; turn[a]! += b - c; turn[b]! += c - a; turn[c]! += a - b; }
  reach(m, (v) => turn[v] !== 0).forEach((d, v) => { m.normal[4 * v + 3] = Math.round(Math.min(127, d / 0.05)); });
}

/** テクスチャの違う部分どうしの境目までの距離を、位置の空いている 4 番目に入れる（1 刻み 0.001 cm）。境目へ向けて、色をまわりの腹膜に合わせる */
function markBorders(m: DecodedMesh, looks: Look[]): void {
  const twin = twins(m.position[0]!, m.head.v), seen = new Int32Array(m.head.v).fill(-1), mixed = new Uint8Array(m.head.v);
  looks.forEach(({ start, count }, k) => { for (let i = start; i < start + count; i++) { const t = twin[m.index[i]!]!; if (seen[t] !== k) { if (seen[t]! >= 0) mixed[t] = 1; seen[t] = k; } } });
  const far = reach(m, (v) => mixed[twin[v]!] === 1);
  for (const p of m.position) far.forEach((d, v) => { p[4 * v + 3] = Math.round(Math.min(32000, d * 1000)); });
}

/** 面の一部分の描き方 */
interface Look { kind: SurfaceKind; start: number; count: number }

/** 骨盤の面の三角形を、テクスチャの違う部分（筋、子宮など）ごとに並べ替える。三角形は、2 つ以上の頂点が属する部分に入れる */
function divide(m: DecodedMesh, names: string[], kind: SurfaceKind): Look[] {
  const looks: Look[] = [{ kind, start: 0, count: m.index.length }], part = m.part;
  if (!part) return looks;
  const of = names.map((n) => {
    const { tissue } = STRUCTURES[n as StructureId];
    const i = looks.findIndex((q) => q.kind === tissue);
    return i < 0 ? looks.push({ kind: tissue, start: 0, count: 0 }) - 1 : i;
  });
  const bins = looks.map((): number[] => []);
  for (let i = 0; i < m.index.length; i += 3) {
    const [a, b, c] = [part[m.index[i]!]!, part[m.index[i + 1]!]!, part[m.index[i + 2]!]!];
    bins[of[(b === c ? b : a) - 1] ?? 0]!.push(i);
  }
  const from = m.index.slice();
  let at = 0;
  bins.forEach((bin, k) => { looks[k]!.start = at; looks[k]!.count = bin.length * 3; for (const i of bin) for (let q = 0; q < 3; q++) m.index[at++] = from[i + q]!; });
  return looks.filter((q) => q.count);
}

const isTissue = (kind: string): kind is TissueId => kind !== 'steel' && kind !== 'zone';

export async function loadModel(renderer: WebGLRenderer, id: ProcedureId, size: 1024 | 512, light: Light): Promise<Model> {
  const reply = await fetch(`./packs/${id}.json`);
  if (!reply.ok) throw new Error(`形のデータを読み込めない（${reply.status}）`);
  const file = (await reply.json()) as PackFile, wanted = new Set<TissueId>(), shown = file.meshes.map((m) => STRUCTURES[m.id as StructureId].tissue);
  file.meshes.forEach((m, i) => { for (const k of [shown[i]!, ...(m.also ?? []), ...(m.blend ? ['fat'] : [])]) if (isTissue(k)) wanted.add(k); });
  const [meshes, ...loaded] = await Promise.all([unpack(file), ...[...wanted].map(async (t): Promise<[TissueId, Tissue]> => [t, await loadTissue(renderer, t, size)])]), tissues = new Map(loaded);
  const root = new Group(), masks = new Map<number, RawShaderMaterial>(), materials: RawShaderMaterial[] = [], parts: Part[] = [];
  // 骨盤の面のうち筋や子宮などの部分も、閉じた面と開いた面で基準をそろえ、状態を切り替えても色が変わらないようにする
  const levels = new Map<SurfaceKind, number>(), levelOf = (m: DecodedMesh, { kind, start, count }: Look): number => {
    const { tissue } = STRUCTURES[m.head.id as StructureId], shared = kind === tissue ? LEVELS.find(([, ids]) => ids.includes(m.head.id as StructureId))?.[0] : undefined;
    const level = shared ?? (m.part && levels.get(kind)) ?? brightnessOf(m.color[0]!, m.index, start, count);
    if (m.part) levels.set(kind, level);
    return level;
  };
  const maskOf = (lift: number): RawShaderMaterial => { let m = masks.get(lift); if (!m) { m = depthMaterial(lift); masks.set(lift, m); materials.push(m); } return m; };
  root.scale.setScalar(file.step);
  for (const m of meshes) {
    const part = build(m, { names: file.parts, tissues, light, maskOf, levelOf, materials });
    if (part) { parts.push(part); root.add(part.group); }
  }
  root.updateMatrixWorld(true);
  return {
    id, root, states: file.states,
    show(state) {
      const k = file.states.indexOf(state);
      if (k < 0) throw new Error(`${id} に状態 ${state} はない`);
      for (const p of parts) {
        const shape = p.shapes[p.of[k]!];
        p.group.visible = shape !== undefined;
        if (!shape || p.geometry.getAttribute('position') === shape.position) continue;
        shape.normal ??= new BufferAttribute(bent(p.source, p.of[k]!), 4, true);
        p.geometry.dispose();      // 外した頂点データは、ここで消さないと GPU に残る
        p.geometry.setAttribute('position', shape.position);
        p.geometry.setAttribute('normal', shape.normal);
        p.geometry.setAttribute('color', shape.color);
        p.geometry.computeBoundingSphere();
      }
    },
    dispose() {
      for (const p of parts) p.geometry.dispose();
      for (const m of materials) m.dispose();
      for (const t of tissues.values()) t.dispose();
    },
  };
}

/** 1 つの術式の構造どうしで共有するもの */
interface Kit {
  /** 部分の標識の番号 → 識別子 */
  names: string[];
  tissues: Map<TissueId, Tissue>;
  light: Light;
  maskOf: (lift: number) => RawShaderMaterial;
  levelOf: (m: DecodedMesh, look: Look) => number;
  materials: RawShaderMaterial[];
}

function build(m: DecodedMesh, { names, tissues, light, maskOf, levelOf, materials }: Kit): Part | null {
  const id = m.head.id as StructureId, info: StructureInfo = STRUCTURES[id], lift = info.lift ?? 0;
  if (info.tissue === 'zone' || m.head.deep) return null;
  const looks = divide(m, names, info.tissue);
  markEdges(m);
  if (looks.length > 1) markBorders(m, looks);
  const geometry = new BufferGeometry(), shapes = m.position.map((p, i): Shape => ({ position: new BufferAttribute(p, 4), color: new BufferAttribute(m.color[i]!, 4, true) })), base = shapes[0]!;
  base.normal = new BufferAttribute(m.normal, 4, true);
  geometry.setIndex(new BufferAttribute(m.index, 1));
  geometry.setAttribute('position', base.position);
  geometry.setAttribute('normal', base.normal);
  geometry.setAttribute('color', base.color);
  geometry.setAttribute('uv', new BufferAttribute(m.uv, 2));
  geometry.computeBoundingSphere();
  const around = m.part ? tissues.get('peritoneum') : undefined, own = looks.map((look, i) => {
    const { kind } = look;
    geometry.addGroup(look.start, look.count, i);
    return surfaceMaterial({
      kind, tissue: isTissue(kind) ? tissues.get(kind) : undefined, second: m.head.blend ? tissues.get('fat') : undefined, brightness: levelOf(m, look),
      hue: info.tissue === 'muscle' && lift ? 0.92 : m.part && kind === 'serosa' ? 0.5 : undefined, lift, light,
      around: around && looks.length > 1 && kind !== 'peritoneum' ? { tissue: around, brightness: levelOf(m, looks.find((q) => q.kind === 'peritoneum') ?? look) } : undefined,
    });
  });
  materials.push(...own);
  const group = new Group(), depth = new Mesh(geometry, maskOf(lift)), surface = new Mesh(geometry, own);
  depth.renderOrder = -1;
  depth.layers.set(DEPTH_LAYER);
  group.name = id;
  group.add(depth, surface);
  return { id, of: m.head.of, group, geometry, source: m, shapes };
}
