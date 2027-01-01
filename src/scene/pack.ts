// 1 術式ぶんの形とテクスチャを読み込み、描ける状態にする。使い終えたら dispose で GPU のメモリを返す。
import { BufferAttribute, BufferGeometry, Group, Mesh, Sphere, Vector3, type IUniform, type Object3D, type RawShaderMaterial, type Raycaster, type WebGLRenderer } from 'three';
import { STRUCTURES, type LandmarkId, type StructureId, type StructureInfo, type SurfaceKind } from '../generated/structures.ts';
import type { Look, ProcedureId, TissueId } from '../types.ts';
import type { Wall } from './cavity.ts';
import { UV_STEP, unpack, type DecodedMesh, type PackFile, type Vec3 } from './codec.ts';
import { depthMaterial, GRIPS, isTissue, SCREEN_LAYER, surfaceMaterial, TRACE_LAYER, traceMaterial, type Build, type Light, type Tone, type Trace } from './material.ts';
import { bent, twins } from './normals.ts';
import { loadTissue, type Tissue } from './textures.ts';

/** 半透明にした構造の不透明度 */
const GHOST = 0.3;
/** 形の変化に加えて、把持と引き込みで頂点が動く幅（cm）。見えるかどうかを決める球を、このぶん広げておく */
const MARGIN = 1.5;

/** ある瞬間の場面。形は from から to へ t の割合、見せ方は look から next へ s の割合まで進んだ所 */
export interface Moment { from: string; to: string; t: number; look: Look; next: Look; s: number }

/** 面の上の 1 点。状態が変わっても、同じ頂点を指す */
export interface Anchor { part: number; vertex: number }

/** ある見せ方での、構造 1 つの描き方 */
interface Face { alpha: number; glow: number }
/** 骨盤の面での、頂点ごとの強調の強さと不透明度（0〜255）。clear は、透ける所があるか */
interface Veil { glow: Uint8Array; alpha: Uint8Array; clear: boolean }

interface Part {
  id: StructureId;
  kind: SurfaceKind;
  /** 状態ごとの形の番号。その状態に現れないときは −1 */
  of: number[];
  /** ふだんは腹膜や臓器の奥に隠れている */
  deep: boolean;
  /** 見せ方に書いたときだけ描く（奥の構造、作図の線と範囲） */
  quiet: boolean;
  group: Group;
  depth: Mesh;
  surface: Mesh;
  trace: Mesh;
  own: RawShaderMaterial[];
  /** 奥行きだけの材質。不透明なときと、半透明なとき */
  masks: [RawShaderMaterial, RawShaderMaterial];
  geometry: BufferGeometry;
  source: DecodedMesh;
  shapes: Shape[];
  tone: Tone;
  seen: Trace;
  /** 骨盤の面で、部分ごとの強調の強さ（前、次）と不透明度（前、次）。number は、部分の番号 */
  mark: { data: BufferAttribute; name: (v: number) => StructureId } | null;
  veils: WeakMap<Look, Veil>;
  /** 鉗子でつまむ構造なら、把持ごとに、一緒に動くか（0 か 1） */
  held: IUniform<number[]> | null;
  before: Face | null;
  after: Face | null;
  /** いま描いている形の番号と、不透明度 */
  now: number;
  solid: number;
}

interface Shape { position: BufferAttribute; color: BufferAttribute; normal?: BufferAttribute }

export interface Model {
  readonly id: ProcedureId;
  readonly root: Group;
  readonly states: readonly string[];
  /** 番号（1 から）→ 構造か、骨盤の面の部分の識別子。trace で描いた画像の赤の値に当たる */
  readonly names: readonly StructureId[];
  /** 場面 m を描く用意をする */
  show(m: Moment): void;
  /** 把持ごとに、一緒に動く構造を決める */
  hold(list: readonly (readonly StructureId[])[]): void;
  /** 状態 states と見せ方 looks で使う値を、先に計算しておく。1 回に少しずつ進める */
  prepare(states: readonly string[], looks: readonly Look[]): Generator<undefined>;
  /** 構造を見分ける描画の用意。0 は不透明なもの、1 は半透明なものと範囲 */
  trace(pass: 0 | 1): void;
  /** いまの状態での、面の上の目印の位置（cm） */
  point(id: LandmarkId): Vec3 | null;
  /** いまの状態にある構造と、骨盤の面の部分 */
  present(): Set<StructureId>;
  /** 視線の当たる、不透明な面までの距離（cm） */
  hit(ray: Raycaster): number | null;
  /** 状態 state と見せ方 look のときに、鏡筒の動ける範囲を決める面 */
  walls(state: string, look: Look): Wall[];
  /** 構造 id の面のうち、状態 state で at（cm）にいちばん近い頂点 */
  anchor(id: StructureId, state: string, at: Vec3): Anchor | null;
  /** その頂点の、状態 state での位置（cm）。その状態にない面なら null */
  where(anchor: Anchor, state: string): Vec3 | null;
  /** 2 つの状態の間で、動く面があるか（面の入れ替わりは数えない） */
  moves(from: string, to: string): boolean;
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
 * 頂点を囲む三角形が閉じていれば、向かいの辺の番号の差を足すと 0 になる。0 でない頂点が縁に当たる。
 * 切り離す線は、位置も展開図の座標も同じ頂点の組として、はじめから面に刻んである。同じ構造の面 list をまとめて数え、この線を縁とみなさない
 */
function markEdges(list: readonly DecodedMesh[]): void {
  const first = new Map<string, number>(), turn: number[] = [], own = list.map(({ head: { v: n }, position, uv, index: I }) => {
    const p = position[0]!, name = Int32Array.from({ length: n }, (_, v) => { const key = `${p[4 * v]!},${p[4 * v + 1]!},${p[4 * v + 2]!},${uv[2 * v]!},${uv[2 * v + 1]!}`; let k = first.get(key); if (k === undefined) { k = first.size; first.set(key, k); turn.push(0); } return k; });
    for (let i = 0; i < I.length; i += 3) { const a = name[I[i]!]!, b = name[I[i + 1]!]!, c = name[I[i + 2]!]!; turn[a]! += b - c; turn[b]! += c - a; turn[c]! += a - b; }
    return name;
  });
  list.forEach((m, k) => { reach(m, (v) => turn[own[k]![v]!] !== 0).forEach((d, v) => { m.normal[4 * v + 3] = Math.round(Math.min(127, d / 0.05)); }); });
}

/** テクスチャの違う部分どうしの境目までの距離を、位置の空いている 4 番目に入れる（1 刻み 0.001 cm）。境目へ向けて、色をまわりの腹膜に合わせる */
function markBorders(m: DecodedMesh, looks: Section[]): void {
  const twin = twins(m.position[0]!, m.head.v), seen = new Int32Array(m.head.v).fill(-1), mixed = new Uint8Array(m.head.v);
  looks.forEach(({ start, count }, k) => { for (let i = start; i < start + count; i++) { const t = twin[m.index[i]!]!; if (seen[t] !== k) { if (seen[t]! >= 0) mixed[t] = 1; seen[t] = k; } } });
  const far = reach(m, (v) => mixed[twin[v]!] === 1);
  for (const p of m.position) far.forEach((d, v) => { p[4 * v + 3] = Math.round(Math.min(32000, d * 1000)); });
}

/** 面の一部分の描き方 */
interface Section { kind: SurfaceKind; start: number; count: number }

/** 骨盤の面の三角形を、テクスチャの違う部分（筋、子宮など）ごとに並べ替える。三角形は、2 つ以上の頂点が属する部分に入れる */
function divide(m: DecodedMesh, names: string[], kind: SurfaceKind): Section[] {
  const looks: Section[] = [{ kind, start: 0, count: m.index.length }], part = m.part;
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

/** 鏡筒の動ける範囲を決めるとき、消していても壁として扱う構造 */
const SHELL: readonly StructureId[] = ['abdominalWall', 'retroperitoneum', 'pelvis', 'pelvisOpen'];
/** トロッカーの通る面 */
const PIERCED: readonly StructureId[] = ['abdominalWall', 'pelvis'];
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;

const files = import.meta.glob<string>('/packs/*.json', { query: '?url', import: 'default', eager: true });

/** held は、鉗子でつまむ構造。progress には、読み込みの進み具合（0〜1）を知らせる。形のデータと、テクスチャの 1 組織ぶんを、それぞれ 1 と数える */
export async function loadModel(renderer: WebGLRenderer, id: ProcedureId, size: 1024 | 512, light: Light, held: ReadonlySet<StructureId>, progress?: (share: number) => void): Promise<Model> {
  progress?.(0);
  const reply = await fetch(files[`/packs/${id}.json`]!);
  if (!reply.ok) throw new Error(`形のデータを読み込めない（${reply.status}）`);
  const file = (await reply.json()) as PackFile, wanted = new Set<TissueId>(), kinds = file.meshes.map((m) => STRUCTURES[m.id as StructureId].tissue);
  file.meshes.forEach((m, i) => { for (const k of [kinds[i]!, ...((m.also ?? []) as SurfaceKind[]), ...(m.blend ? (['fat'] as const) : [])]) if (isTissue(k)) wanted.add(k); });
  let done = 0;
  const step = (): void => { progress?.(++done / (wanted.size + 1)); };
  step();
  const [meshes, ...loaded] = await Promise.all([unpack(file), ...[...wanted].map(async (t): Promise<[TissueId, Tissue]> => { const tissue = await loadTissue(renderer, t, size); step(); return [t, tissue]; })]), tissues = new Map(loaded);
  const root = new Group(), masks = new Map<string, RawShaderMaterial>(), materials: RawShaderMaterial[] = [];
  const names = [...new Set([...file.meshes.filter((m) => !m.parts).map((m) => m.id), ...file.parts])] as StructureId[], uPass = { value: 0 };
  // 骨盤の面のうち筋や子宮などの部分も、閉じた面と開いた面で基準をそろえ、状態を切り替えても色が変わらないようにする
  const levels = new Map<string, number>(), largest = (id: string): [Uint8Array, ArrayLike<number>, number, number] => { const { color, index } = meshes.filter((q) => q.head.id === id).reduce((a, b) => (b.index.length > a.index.length ? b : a)); return [color[0]!, index, 0, index.length]; }, levelOf = (m: DecodedMesh, { kind, start, count }: Section): number => {
    const { tissue } = STRUCTURES[m.head.id as StructureId], shared = kind === tissue ? LEVELS.find(([, ids]) => ids.includes(m.head.id as StructureId))?.[0] : undefined;
    // 同じ構造をいくつかの面に分けたときも、切る線の両側で明るさが変わらないように、いちばん大きい面の基準を使う
    const key = m.part ? kind : m.head.id, level = shared ?? levels.get(key) ?? (m.part ? brightnessOf(m.color[0]!, m.index, start, count) : brightnessOf(...largest(key)));
    levels.set(key, level);
    return level;
  };
  const maskOf = (o: Build, glass: boolean): RawShaderMaterial => { const k = `${o.lift} ${o.wall} ${o.marked} ${glass}`; let m = o.held ? undefined : masks.get(k); if (!m) { m = depthMaterial(o, light, glass); if (!o.held) masks.set(k, m); materials.push(m); } return m; };
  root.scale.setScalar(file.step);
  for (const id of new Set(file.meshes.map((m) => m.id))) markEdges(meshes.filter((m) => m.head.id === id));
  const parts = meshes.map((m) => build(m, { step: file.step, parts: file.parts, names, tissues, light, held, maskOf, levelOf, uPass, materials }));
  for (const p of parts) root.add(p.group);
  root.updateMatrixWorld(true);

  const numbers = new Map(file.states.map((q, i) => [q, i])), stateOf = (state: string): number => { const k = numbers.get(state); if (k === undefined) throw new Error(`${id} に状態 ${state} はない`); return k; };
  const normalOf = (p: Part, shape: number): BufferAttribute => (p.shapes[shape]!.normal ??= new BufferAttribute(bent(p.source, shape), 4, true)), spot = (p: Part, shape: number, v: number): Vec3 => { const q = p.source.position[shape]!; return [q[4 * v]! * file.step, q[4 * v + 1]! * file.step, q[4 * v + 2]! * file.step]; };
  let current = file.states[0]!, before: Look | null = null, after: Look | null = null;
  /** 前と次の見せ方を、構造ごとの値に直す */
  const turn = (look: Look, next: Look): void => {
    if (look === before && next === after) return;
    before = look;
    after = next;
    for (const p of parts) {
      p.before = faceOf(p, look);
      p.after = faceOf(p, next);
      p.seen.uSolid.value = p.kind === 'zone' || (p.after?.alpha ?? 1) < 1 ? 0 : 1;
      if (!p.mark) continue;
      const a = p.mark.data.array as Uint8Array, from = veilOf(p, look), to = veilOf(p, next);
      for (let v = 0; v < p.source.head.v; v++) { a[4 * v] = from.glow[v]!; a[4 * v + 1] = to.glow[v]!; a[4 * v + 2] = from.alpha[v]!; a[4 * v + 3] = to.alpha[v]!; }
      p.mark.data.needsUpdate = true;
    }
  };
  return {
    id, root, names, states: file.states,
    show({ from, to, t, look, next, s }) {
      const a = stateOf(from), b = stateOf(to);
      turn(look, next);
      current = t < 1 ? from : to;
      light.uMix.value = t;
      light.uShow.value = s;
      for (const p of parts) {
        // 前の場面にある構造だけを描き、次の場面にもあれば、その形へ動かす。網目の違う面への入れ替えは、形のそろう場面の区切りで行う。作図の線と範囲は、動きの始めに消し、終わりに出す
        const i = p.of[a]!, j = p.of[b]! < 0 ? i : p.of[b]!, was = p.before, will = p.after;
        p.now = i;
        p.solid = 0;
        p.group.visible = i >= 0 && ((was !== null && s < 1) || (will !== null && s > 0));
        if (!p.group.visible) continue;
        const base = was && will ? mix(was.alpha, will.alpha, s) : (was ?? will)!.alpha, there = was && will ? 1 : p.kind === 'line' || p.kind === 'zone' ? Math.max(0, will ? 4 * s - 3 : 1 - 4 * s) : Math.min(1, will ? 2 * s : 2 - 2 * s), veil = p.mark !== null && (veilOf(p, look).clear || veilOf(p, next).clear);
        p.solid = base * there;
        p.tone.uAlpha.value = p.solid;
        p.tone.uGlow.value = was && will ? mix(was.glow, will.glow, s) : (was ?? will)!.glow;
        // 奥の構造は、手前の構造を透かして見えるように、画素の中の標本を間引いて薄くする。ほかは、いちばん手前の面だけを半透明にする
        dress(p, base < 1 || veil || (there < 1 && !p.quiet) ? 'glass' : there < 1 ? 'dissolve' : 'solid');
        attach(p, i, j, normalOf);
      }
    },
    hold(list) { for (const p of parts) if (p.held) for (let k = 0; k < GRIPS; k++) p.held.value[k] = list[k]?.includes(p.id) ? 1 : 0; },
    *prepare(states, looks) {
      for (const k of states.map(stateOf)) for (const p of parts) if (p.of[k]! > 0 && !p.shapes[p.of[k]!]!.normal) { normalOf(p, p.of[k]!); yield; }
      for (const look of looks) for (const p of parts) if (p.mark && !p.veils.has(look)) { veilOf(p, look); yield; }
    },
    trace(pass) {
      uPass.value = pass;
      for (const p of parts) p.trace.visible = p.after !== null && (pass === 1 || p.kind !== 'zone');
    },
    point: (id) => file.landmarks[current]?.[id] ?? null,
    present() {
      const seen = new Set<StructureId>(), k = stateOf(current);
      for (const p of parts) if (p.of[k]! >= 0) if (p.mark) for (let v = 0; v < p.source.head.v; v++) seen.add(p.mark.name(v)); else seen.add(p.id);
      return seen;
    },
    hit(ray) {
      const solid = parts.filter((p) => p.group.visible && p.solid > 0.99 && p.kind !== 'zone' && p.kind !== 'line' && p.kind !== 'mesh'), marks = new Map<Object3D, ArrayLike<number> | undefined>(solid.map((p) => [p.surface, p.mark?.data.array]));
      return ray.intersectObjects([...marks.keys()], false).find((q) => (marks.get(q.object)?.[4 * (q.face?.a ?? 0) + 3] ?? 255) > 250)?.distance ?? null;      // 骨盤の面では、消した部分を通り抜ける
    },
    walls(state, { hide }) { const k = stateOf(state); return parts.filter((p) => p.of[k]! >= 0 && isTissue(p.kind) && !p.deep && (!hide?.includes(p.id) || SHELL.includes(p.id))).map((p) => ({ index: p.source.index, position: p.source.position[p.of[k]!]! })); },
    anchor(id, state, at) {
      const k = stateOf(state);
      let best: Anchor | null = null, least = Infinity;
      parts.forEach((p, part) => {
        const shape = p.of[k]!;
        if (shape < 0 || (p.id !== id && !p.mark)) return;
        for (let v = 0; v < p.source.head.v; v++) { if (p.mark && p.id !== id && p.mark.name(v) !== id) continue; const q = spot(p, shape, v), d = (q[0] - at[0]) ** 2 + (q[1] - at[1]) ** 2 + (q[2] - at[2]) ** 2; if (d < least) { least = d; best = { part, vertex: v }; } }
      });
      return best;
    },
    moves(from, to) { const a = stateOf(from), b = stateOf(to); return parts.some((p) => p.of[a]! >= 0 && p.of[b]! >= 0 && p.of[a] !== p.of[b]); },
    where({ part, vertex }, state) { const p = parts[part]!, shape = p.of[stateOf(state)]!; return shape < 0 ? null : spot(p, shape, vertex); },
    dispose() {
      // 形ごとの頂点データのうち、いま使っていないものも GPU に残っているので、まとめて付けてから消す
      for (const p of parts) { p.shapes.forEach((q, i) => { p.geometry.setAttribute(`p${i}`, q.position); p.geometry.setAttribute(`c${i}`, q.color); if (q.normal) p.geometry.setAttribute(`n${i}`, q.normal); }); p.geometry.dispose(); }
      for (const m of materials) m.dispose();
      for (const t of tissues.values()) t.dispose();
    },
  };
}

const has = (list: readonly StructureId[] | undefined, id: StructureId): boolean => list?.includes(id) ?? false;

/** 見せ方 look での、構造 p の描き方。描かないときは null */
const faceOf = (p: Part, look: Look): Face | null => (has(look.hide, p.id) || (p.quiet && !has(look.show, p.id)) ? null : { alpha: has(look.ghost, p.id) ? GHOST : 1, glow: has(look.focus, p.id) ? 1 : 0 });

/** 見せ方 look での、面の部分ごとの強調と不透明度。求めたものは覚えておく */
function veilOf(p: Part, look: Look): Veil {
  let veil = p.veils.get(look);
  if (!veil) {
    const n = p.source.head.v, { name } = p.mark!, glow = new Float32Array(n), gone = soften(p.source, (v) => has(look.hide, name(v)));
    for (const id of look.focus ?? []) soften(p.source, (v) => name(v) === id).forEach((g, v) => { glow[v] = Math.max(glow[v]!, g); });      // 構造ごとに囲む。近くに並ぶ構造をまとめてならすと、間の細い帯で線が乱れる
    veil = { glow: Uint8Array.from(glow, (g) => Math.round(255 * g)), alpha: Uint8Array.from({ length: n }, (_, v) => Math.round(255 * (has(look.ghost, name(v)) ? GHOST : 1) * Math.max(0, Math.min(1, 2.5 - 4 * gone[v]!)))), clear: false };      // 消した部分の縁は、狭い幅で薄くなる
    veil.clear = veil.alpha.some((a) => a < 255);
    p.veils.set(look, veil);
  }
  return veil;
}

/** 印を付けた頂点を 1、ほかを 0 とし、隣どうしの平均で何回かならす。0.5 の所に引く境目の線が、三角形の並びに沿って折れ曲がらないようにする */
function soften(m: DecodedMesh, marked: (v: number) => boolean): Float32Array {
  const n = m.head.v, twin = twins(m.position[0]!, n), I = m.index;
  let q = Float32Array.from({ length: n }, (_, v) => (marked(v) ? 1 : 0));
  if (!q.includes(1)) return q;
  const P = m.position[0]!, weight = Float32Array.from(I, (a, i) => { const b = I[i % 3 === 2 ? i - 2 : i + 1]!; return 1 / (0.03 + Math.hypot(P[4 * a]! - P[4 * b]!, P[4 * a + 1]! - P[4 * b + 1]!, P[4 * a + 2]! - P[4 * b + 2]!) * 0.005) ** 2; });
  for (let round = 0; round < 10; round++) {
    const sum = new Float32Array(n), count = new Float32Array(n);
    for (let i = 0; i < I.length; i++) { const a = twin[I[i]!]!, b = twin[I[i % 3 === 2 ? i - 2 : i + 1]!]!, w = weight[i]!; sum[a]! += w * (q[b]! + 0.2 * q[a]!); sum[b]! += w * (q[a]! + 0.2 * q[b]!); count[a]! += 1.2 * w; count[b]! += 1.2 * w; }
    q = q.map((_, v) => sum[twin[v]!]! / count[twin[v]!]!);
  }
  return q;
}

/** 前の形と次の形を、頂点の列に付ける */
function attach(p: Part, from: number, to: number, normalOf: (p: Part, shape: number) => BufferAttribute): void {
  const g = p.geometry, put = (name: string, a: BufferAttribute): void => { if (g.getAttribute(name) !== a) g.setAttribute(name, a); };
  put('from', p.shapes[from]!.position); put('fromNormal', normalOf(p, from)); put('fromColor', p.shapes[from]!.color);
  put('position', p.shapes[to]!.position); put('normal', normalOf(p, to)); put('color', p.shapes[to]!.color);
}

/** どの形でも、頂点が必ず入る球 */
function around(m: DecodedMesh, margin: number): Sphere {
  const low = [Infinity, Infinity, Infinity], high = [-Infinity, -Infinity, -Infinity];
  for (const p of m.position) for (let i = 0; i < p.length; i += 4) for (let k = 0; k < 3; k++) { const v = p[i + k]!; if (v < low[k]!) low[k] = v; if (v > high[k]!) high[k] = v; }
  const [x, y, z] = low.map((v, k) => (v + high[k]!) / 2) as [number, number, number];
  let far = 0;
  for (const p of m.position) for (let i = 0; i < p.length; i += 4) far = Math.max(far, (p[i]! - x) ** 2 + (p[i + 1]! - y) ** 2 + (p[i + 2]! - z) ** 2);
  return new Sphere(new Vector3(x, y, z), Math.sqrt(far) + margin);
}

/** solid：不透明。dissolve：現れる途中と消える途中（画素の中の標本を間引く）。glass：半透明。いちばん手前の面だけを、不透明なものの上に重ねる */
function dress(p: Part, mode: 'solid' | 'dissolve' | 'glass'): void {
  if (p.kind === 'zone' || p.kind === 'line' || p.kind === 'mesh') return;
  for (const m of p.own) { m.transparent = mode === 'glass'; m.alphaToCoverage = mode === 'dissolve'; }
  p.depth.visible = mode !== 'dissolve';
  p.depth.material = p.masks[mode === 'glass' ? 1 : 0];
  p.depth.renderOrder = mode === 'glass' ? 1 : -1;
  p.surface.renderOrder = mode === 'glass' ? 2 : 0;
}

/** 1 つの術式の構造どうしで共有するもの */
interface Kit {
  /** 位置の 1 刻み（cm） */
  step: number;
  /** 部分の標識の番号 → 識別子 */
  parts: string[];
  names: readonly StructureId[];
  tissues: Map<TissueId, Tissue>;
  light: Light;
  held: ReadonlySet<StructureId>;
  maskOf: (o: Build, glass: boolean) => RawShaderMaterial;
  levelOf: (m: DecodedMesh, section: Section) => number;
  uPass: IUniform<number>;
  materials: RawShaderMaterial[];
}

function build(m: DecodedMesh, { step, parts, names, tissues, light, held: grasped, maskOf, levelOf, uPass, materials }: Kit): Part {
  const id = m.head.id as StructureId, info: StructureInfo = STRUCTURES[id], kind = info.tissue, lift = info.lift ?? (kind === 'zone' ? 0.02 : 0), marked = m.part !== null;
  const held = grasped.has(id) ? { value: new Array<number>(GRIPS).fill(0) } : null, plan: Build = { lift, wall: PIERCED.includes(id), marked, held };
  const sections = divide(m, parts, kind);
  if (sections.length > 1) markBorders(m, sections);
  const geometry = new BufferGeometry(), shapes = m.position.map((p, i): Shape => ({ position: new BufferAttribute(p, 4), color: new BufferAttribute(m.color[i]!, 4, true) })), base = shapes[0]!;
  base.normal = new BufferAttribute(m.normal, 4, true);
  geometry.setIndex(new BufferAttribute(m.index, 1));
  for (const [name, a] of [['position', base.position], ['normal', base.normal], ['color', base.color], ['from', base.position], ['fromNormal', base.normal], ['fromColor', base.color], ['uv', new BufferAttribute(m.uv, 2)]] as const) geometry.setAttribute(name, a);
  const name = (v: number): StructureId => (parts[m.part![v]! - 1] ?? id) as StructureId, mark = marked ? { name, data: new BufferAttribute(new Uint8Array(4 * m.head.v).map((_, i) => (i % 4 > 1 ? 255 : 0)), 4, true) } : null;
  if (mark) { geometry.setAttribute('mark', mark.data); geometry.setAttribute('number', new BufferAttribute(Uint8Array.from({ length: m.head.v }, (_, v) => names.indexOf(name(v)) + 1), 1)); }
  geometry.boundingSphere = around(m, MARGIN / step);
  const tone: Tone = { uGlow: { value: 0 }, uAlpha: { value: 1 } }, seen: Trace = { uPass, uNumber: { value: names.indexOf(id) + 1 }, uSolid: { value: kind === 'zone' ? 0 : 1 } };
  const border = marked ? tissues.get('peritoneum') : undefined, own = sections.map((section, i) => {
    geometry.addGroup(section.start, section.count, i);
    return surfaceMaterial({
      kind: section.kind, tissue: isTissue(section.kind) ? tissues.get(section.kind) : undefined, second: m.head.blend ? tissues.get('fat') : undefined, brightness: levelOf(m, section),
      hue: kind === 'muscle' && lift ? 0.92 : marked && section.kind === 'serosa' ? 0.5 : undefined, wet: id === 'gallbladderBed' ? 0.9 : undefined, light, tone, ...plan,      // 胆嚢床は、凝固しながら剥離した面なので、ほかの剥離層より乾いている
      around: border && sections.length > 1 && section.kind !== 'peritoneum' ? { tissue: border, brightness: levelOf(m, sections.find((q) => q.kind === 'peritoneum') ?? sections[0]!) } : undefined,
    });
  }), look = traceMaterial(plan, light, seen), masks: Part['masks'] = [maskOf({ ...plan, marked: false }, false), maskOf(plan, true)];
  materials.push(...own, look);
  const group = new Group(), depth = new Mesh(geometry, masks[0]), surface = new Mesh(geometry, own), trace = new Mesh(geometry, look);
  depth.renderOrder = -1;
  depth.layers.set(SCREEN_LAYER);
  if (kind === 'zone' || kind === 'line') surface.layers.set(SCREEN_LAYER);
  depth.visible = kind !== 'zone' && kind !== 'line' && kind !== 'mesh';
  trace.layers.set(TRACE_LAYER);
  if (kind === 'zone' || kind === 'line' || kind === 'mesh') surface.renderOrder = 3;
  group.name = id;
  group.visible = false;
  group.add(depth, surface, trace);
  const deep = m.head.deep === 1;
  return { id, kind, of: m.head.of, deep, quiet: deep || kind === 'line' || kind === 'zone', group, depth, surface, trace, own, masks, geometry, source: m, shapes, tone, seen, mark, veils: new WeakMap(), held, before: null, after: null, now: -1, solid: 0 };
}
