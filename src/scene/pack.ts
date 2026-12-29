// 1 術式ぶんの形とテクスチャを読み込み、描ける状態にする。使い終えたら dispose で GPU のメモリを返す。
import { BufferAttribute, BufferGeometry, Group, Mesh, type RawShaderMaterial, type WebGLRenderer } from 'three';
import { STRUCTURES, type StructureId, type StructureInfo } from '../generated/structures.ts';
import type { ProcedureId, TissueId, Vec3 } from '../types.ts';
import { areaNormals, unpack, type DecodedMesh, type PackFile } from './codec.ts';
import { depthMaterial, surfaceMaterial, type Light } from './material.ts';
import { loadTissue, type Tissue } from './textures.ts';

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

/** 構造ごとに違う、模様の開始位置。識別子から決めるので、毎回同じになる */
function shiftOf(id: string): Vec3 {
  let h = 2166136261;
  for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return [(h & 255) / 16, ((h >> 8) & 255) / 16, ((h >> 16) & 255) / 16];
}

/** 頂点の明るさ（線形）の 70 パーセンタイル。くぼみの暗い所ではなく、ふだん見える面の明るさを表す */
function brightnessOf(color: Uint8Array): number {
  const v: number[] = [], jump = 4 * Math.max(1, Math.floor(color.length / 4 / 3000));
  for (let i = 0; i < color.length; i += jump) v.push((color[i]! + color[i + 1]! + color[i + 2]!) / 765);
  v.sort((a, b) => a - b);
  return v[Math.floor(v.length * 0.7)] ?? 1;
}

/** 変形したあとの法線。配信データには基準の形の法線だけがあるので、面の向きの変化を加えて求める */
function bent(m: DecodedMesh, shape: number): Int8Array {
  const from = areaNormals(m.index, m.position[0]!, m.head.v), to = areaNormals(m.index, m.position[shape]!, m.head.v), out = new Int8Array(m.normal.length);
  for (let i = 0; i < m.head.v; i++) {
    const a = Math.hypot(from[3 * i]!, from[3 * i + 1]!, from[3 * i + 2]!) || 1, b = Math.hypot(to[3 * i]!, to[3 * i + 1]!, to[3 * i + 2]!) || 1;
    const x = m.normal[4 * i]! / 127 + to[3 * i]! / b - from[3 * i]! / a, y = m.normal[4 * i + 1]! / 127 + to[3 * i + 1]! / b - from[3 * i + 1]! / a, z = m.normal[4 * i + 2]! / 127 + to[3 * i + 2]! / b - from[3 * i + 2]! / a, l = Math.hypot(x, y, z) || 1;
    out[4 * i] = Math.round((127 * x) / l); out[4 * i + 1] = Math.round((127 * y) / l); out[4 * i + 2] = Math.round((127 * z) / l);
  }
  return out;
}

const isTissue = (kind: string): kind is TissueId => kind !== 'steel' && kind !== 'zone';

export async function loadModel(renderer: WebGLRenderer, id: ProcedureId, size: 1024 | 512, light: Light): Promise<Model> {
  const reply = await fetch(`./packs/${id}.json`);
  if (!reply.ok) throw new Error(`形のデータを読み込めない（${reply.status}）`);
  const file = (await reply.json()) as PackFile, wanted = new Set<TissueId>(), shown = file.meshes.map((m) => STRUCTURES[m.id as StructureId].tissue);
  file.meshes.forEach((m, i) => { const k = shown[i]!; if (isTissue(k)) wanted.add(k); if (m.blend) wanted.add('fat'); });
  const [meshes, ...loaded] = await Promise.all([unpack(file), ...[...wanted].map(async (t): Promise<[TissueId, Tissue]> => [t, await loadTissue(renderer, t, size)])]), tissues = new Map(loaded);
  const root = new Group(), masks = { flat: depthMaterial(false), thin: depthMaterial(true) }, materials: RawShaderMaterial[] = Object.values(masks), parts: Part[] = [];
  root.scale.setScalar(file.step);
  for (const m of meshes) {
    const part = build(m, tissues, light, masks, materials);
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

function build(m: DecodedMesh, tissues: Map<TissueId, Tissue>, light: Light, masks: { flat: RawShaderMaterial; thin: RawShaderMaterial }, materials: RawShaderMaterial[]): Part | null {
  const id = m.head.id as StructureId, info: StructureInfo = STRUCTURES[id], kind = info.tissue, thin = info.thin === true;
  if (kind === 'zone' || m.head.deep) return null;
  const geometry = new BufferGeometry(), shapes = m.position.map((p, i): Shape => ({ position: new BufferAttribute(p, 4), color: new BufferAttribute(m.color[i]!, 4, true) })), base = shapes[0]!;
  base.normal = new BufferAttribute(m.normal, 4, true);
  geometry.setIndex(new BufferAttribute(m.index, 1));
  geometry.setAttribute('position', base.position);
  geometry.setAttribute('normal', base.normal);
  geometry.setAttribute('color', base.color);
  geometry.computeBoundingSphere();
  const material = surfaceMaterial({ kind, tissue: isTissue(kind) ? tissues.get(kind) : undefined, second: m.head.blend ? tissues.get('fat') : undefined, brightness: brightnessOf(m.color[0]!), shift: shiftOf(id), thin, light });
  materials.push(material);
  const group = new Group(), depth = new Mesh(geometry, thin ? masks.thin : masks.flat), surface = new Mesh(geometry, material);
  depth.renderOrder = -1;
  group.name = id;
  group.add(depth, surface);
  return { id, of: m.head.of, group, geometry, source: m, shapes };
}
