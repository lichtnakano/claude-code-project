// 鉗子とトロッカーの形を、寸法から作る。局所座標は cm で、原点が器具の先端、+z がポートの側、x がジョーの開く向き、y が蝶番のピンの向き。
// 形のデータを配信しないので、読み込む量は増えない。
import { BufferAttribute, BufferGeometry } from 'three';
import type { ToolKind } from '../types.ts';
import type { Vec3 } from './codec.ts';

type Point = readonly [number, number, number];
/** 面の性質。color：線形の色、rough：粗さ、metal：金属なら 1、hinge：開くときに回る向きと割合（両開きのジョーは 1 と −1、片開きは 2、動かない所は 0。LACE は結紮ループの糸）、grain：細かな傷の強さ */
interface Finish { color: Point; rough: number; metal: number; hinge?: number; grain?: number }

/** 結紮ループの糸の印。位置には糸の中心を入れ、太さは法線の向きへ足す（ループを絞っても、糸の太さは変わらない） */
export const LACE = 9, LACE_RADIUS = 0.032;
/** 器具が運ぶ物（クリップ、針、糸）の印。hinge に足しておき、放したあとは描かない */
export const LOAD = 20;

const STEEL: Finish = { color: [0.72, 0.73, 0.74], rough: 0.3, metal: 1, grain: 0.35 };
const DARK: Finish = { color: [0.42, 0.42, 0.43], rough: 0.36, metal: 1, grain: 0.3 };
const TITAN: Finish = { color: [0.63, 0.57, 0.46], rough: 0.34, metal: 1, grain: 0.3 };
const SLEEVE: Finish = { color: [0.012, 0.012, 0.014], rough: 0.34, metal: 0, grain: 0.6 };
const CERAMIC: Finish = { color: [0.72, 0.68, 0.58], rough: 0.4, metal: 0, grain: 0.2 };
const PLASTIC: Finish = { color: [0.55, 0.57, 0.58], rough: 0.42, metal: 0, grain: 0.3 };
const HOLLOW: Finish = { color: [0.006, 0.006, 0.007], rough: 0.9, metal: 0 };
const THREAD: Finish = { color: [0.15, 0.1, 0.36], rough: 0.5, metal: 0, grain: 0.4 };

const sub = (a: Point, b: Point): Point => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a: Point, b: Point): Point => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = (a: Point): number => Math.hypot(...a);
const unit = (a: Point): Point => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, along = (a: Point, d: Point, k: number): Point => [a[0] + k * d[0], a[1] + k * d[1], a[2] + k * d[2]];
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t, clamp = (t: number): number => Math.max(0, Math.min(1, t)), ease = (a: number, b: number, v: number): number => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const range = <T>(n: number, f: (k: number) => T): T[] => Array.from({ length: n }, (_, k) => f(k));
/** z 軸に垂直な円。向きは反時計回り */
const circle = (r: number, z: number, sides = 28): Point[] => range(sides, (k): Point => { const a = (2 * Math.PI * k) / sides; return [r * Math.cos(a), r * Math.sin(a), z]; });

/** 三角形を集めて、折れ目の角度より緩い所だけ法線をならす */
class Body {
  private readonly tri: { p: [Point, Point, Point]; f: Finish; soft: [Point, Point, Point] | null }[] = [];
  face(a: Point, b: Point, c: Point, f: Finish): this { if (len(cross(sub(b, a), sub(c, a))) > 1e-9) this.tri.push({ p: [a, b, c], f, soft: null }); return this; }
  quad(a: Point, b: Point, c: Point, d: Point, f: Finish): this { return this.face(a, b, c, f).face(a, c, d, f); }
  /** 断面の輪の列をつなぐ。f は、段ごとに変えられる */
  loft(rows: readonly Point[][], f: Finish | ((row: number) => Finish)): this {
    for (let i = 1; i < rows.length; i++) { const a = rows[i - 1]!, b = rows[i]!, n = a.length, q = typeof f === 'function' ? f(i) : f; for (let k = 0; k < n; k++) { const j = (k + 1) % n; this.quad(a[k]!, a[j]!, b[j]!, b[k]!, q); } }
    return this;
  }
  /** 断面を平らにふさぐ。back なら反対向き */
  lid(ring: readonly Point[], f: Finish, back = false): this { const o = [0, 1, 2].map((k) => ring.reduce((s, p) => s + p[k]!, 0) / ring.length) as unknown as Point; ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length]!; if (back) this.face(o, q, p, f); else this.face(o, p, q, f); }); return this; }
  /** z 軸のまわりの回転体。outline は [z, 半径] の列 */
  lathe(outline: readonly (readonly [number, number])[], f: Finish, sides = 28): this { return this.loft(outline.map(([z, r]) => circle(r, z, sides)), f); }
  /** 点の列に沿った管。r は、点ごとの半径。両端をふさぐ */
  tube(path: readonly Point[], r: (k: number) => number, f: Finish | ((row: number) => Finish), sides = 12): this {
    let side: Point = Math.abs(unit(sub(path[1]!, path[0]!))[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    const rows = path.map((p, i): Point[] => { const d = unit(sub(path[Math.min(path.length - 1, i + 1)]!, path[Math.max(0, i - 1)]!)), u = unit(cross(side, d)), v = cross(d, u); side = v; return range(sides, (k) => { const a = (2 * Math.PI * k) / sides; return along(along(p, u, r(i) * Math.cos(a)), v, r(i) * Math.sin(a)); }); }), first = typeof f === 'function' ? f(1) : f, last = typeof f === 'function' ? f(rows.length - 1) : f;
    return this.loft(rows, f).lid(rows[0]!, first, true).lid(rows.at(-1)!, last);
  }
  /** 結紮ループの糸。頂点の位置はすべて糸の中心にあり、法線だけが外を向く */
  lace(path: readonly Point[], f: Finish, sides = 7): this {
    const n = path.length, q = { ...f, hinge: LACE }, rows = path.map((_, i): Point[] => { const d = unit(sub(path[(i + 1) % n]!, path[(i + n - 1) % n]!)), v: Point = [0, 1, 0], u = unit(cross(v, d)); return range(sides, (k) => { const a = (2 * Math.PI * k) / sides; return [u[0] * Math.cos(a), Math.sin(a), u[2] * Math.cos(a)]; }); });
    path.forEach((p, i) => { const j = (i + 1) % n, c = path[j]!; for (let k = 0; k < sides; k++) { const m = (k + 1) % sides, [a0, a1, b0, b1] = [rows[i]![k]!, rows[i]![m]!, rows[j]![k]!, rows[j]![m]!]; this.tri.push({ p: [p, p, c], f: q, soft: [a0, a1, b1] }, { p: [p, c, c], f: q, soft: [a0, b1, b0] }); } });
    return this;
  }
  build(crease = 38): BufferGeometry {
    const limit = Math.cos((crease * Math.PI) / 180), N = this.tri.map(({ p: [a, b, c] }) => { const n = cross(sub(b, a), sub(c, a)); return { n, u: unit(n) }; }), around = new Map<string, number[]>(), key = (p: Point): string => p.map((v) => Math.round(v * 2e4)).join();
    this.tri.forEach(({ p, soft }, t) => { if (!soft) for (const v of p) { const k = key(v), q = around.get(k); if (q) q.push(t); else around.set(k, [t]); } });
    const first = new Map<string, number>(), position: number[] = [], normal: number[] = [], tint: number[] = [], trait: number[] = [], index: number[] = [];
    this.tri.forEach(({ p, f, soft }, t) => {
      p.forEach((v, c) => {
        let n: Point = [0, 0, 0];
        if (soft) n = soft[c]!; else for (const s of around.get(key(v))!) { const q = N[s]!; if (q.u[0] * N[t]!.u[0] + q.u[1] * N[t]!.u[1] + q.u[2] * N[t]!.u[2] > limit) n = along(n, q.n, 1); }
        const u = unit(n), k = `${key(v)}|${u.map((x) => Math.round(x * 60)).join()}|${f.color.join()}${f.hinge ?? 0}`;
        let i = first.get(k);
        if (i === undefined) { i = position.length / 3; first.set(k, i); position.push(...v); normal.push(...u); tint.push(...f.color, f.metal); trait.push(f.rough, f.hinge ?? 0, f.grain ?? 0); }
        index.push(i);
      });
    });
    const g = new BufferGeometry(), put = (name: string, list: number[], size: number): void => { g.setAttribute(name, new BufferAttribute(new Float32Array(list), size)); };
    put('position', position, 3); put('normal', normal, 3); put('tint', tint, 4); put('trait', trait, 3);
    g.setIndex(new BufferAttribute(new Uint16Array(index), 1));
    return g;
  }
}

/** シャフトの半径（絶縁の被覆を含む）。5 mm 径の器具と、10 mm 径のクリップアプライヤー */
const SHAFT = 0.255, THICK = 0.5;
/** シャフトの長さ（先端から）。腹腔の外の部分は描かない */
const LONG = 36;

/** ジョーの寸法。long：先端からの長さ、wide・thick：先端から z の所の半幅と厚み、lean：中心線の、開く向きへのずれ、tooth：歯の間隔、深さ、範囲、slot：窓の範囲と半幅 */
interface Jaw { long: number; wide: (z: number) => number; thick: (z: number) => number; lean?: (z: number) => number; tooth: readonly [pitch: number, deep: number, from: number, to: number]; slot?: readonly [from: number, to: number, half: number]; /** 先端を丸める長さ */ nose?: number; f: Finish }

/** ジョー 1 枚。side = 1 が +x の側 */
function jaw(b: Body, side: 1 | -1, q: Jaw): void {
  const f = { ...q.f, hinge: q.f.hinge ?? side }, [pitch, deep, from, to] = q.tooth, zs = new Set<number>(), end = q.long - 0.02, nose = q.nose ?? 0.26;
  for (let k = 0; k <= 10; k++) zs.add(nose * (1 - Math.cos((Math.PI / 2) * (k / 10))));
  for (let z = from; z <= to + 1e-6; z += pitch) { zs.add(z); zs.add(z + 0.46 * pitch); zs.add(z + 0.54 * pitch); }
  if (q.slot) for (let k = 0; k <= 8; k++) { const a = (Math.PI / 2) * (k / 8), r = q.slot[2]; zs.add(q.slot[0] + r * (1 - Math.cos(a))); zs.add(q.slot[1] - r * (1 - Math.cos(a))); }
  for (let z = 0; z <= end; z += 0.09) zs.add(z);
  const rows = [...zs].filter((z) => z <= end).sort((u, v) => u - v).filter((z, i, a) => !i || z - a[i - 1]! > 0.004);
  rows.push(end);
  // 前の歯と後ろの歯を半分ずらすと、閉じたときにかみ合う
  const wave = (z: number): number => { if (z < from || z > to) return 0; const t = ((((z - from) / pitch + (side > 0 ? 0 : 0.5)) % 1) + 1) % 1; return deep * (1 - 2 * Math.abs(t - 0.5)) - deep / 2; };
  const hole = (z: number): number => { if (!q.slot) return 0; const [a, c, r] = q.slot; if (z <= a || z >= c) return 0; const d = Math.min(z - a, c - z); return d >= r ? r : Math.sqrt(Math.max(0, r * r - (r - d) ** 2)); };
  for (const half of [1, -1] as const) {
    const ring = (z: number): Point[] => {
      const tip = z < nose ? Math.sqrt(Math.max(0, 1 - (1 - z / nose) ** 2)) : 1, w = Math.max(0.012, q.wide(z) * tip), h = Math.max(0.012, q.thick(z) * lerp(0.45, 1, tip)), s = Math.min(hole(z), w * 0.7), x0 = 0.004 + deep / 2 + wave(z), l = q.lean?.(z) ?? 0, pt = (y: number, x: number): Point => [side * x + l, half * y, z];
      return [pt(s, x0), pt(lerp(s, w, 0.5), x0), pt(w * 0.9, x0), pt(w, 0.03 + deep / 2), pt(w, h * 0.42), pt(w * 0.9, h * 0.72), pt(w * 0.66, h * 0.92), pt(lerp(s, w * 0.4, 0.6), h), pt(s, h * (s ? 0.98 : 1.02))];
    };
    const body = rows.map(ring), list = side > 0 === half > 0 ? body.map((r) => r.slice().reverse()) : body;
    b.loft(list, f).lid(list[0]!, f, true).lid(list.at(-1)!, f);
  }
}

/** ピンの後ろへ続く板。ジョーを回すてこになり、クレビスの溝の中に収まる */
function tang(b: Body, side: 1 | -1, pin: number, hinge: number = side): void {
  const f: Finish = { ...STEEL, color: [0.3, 0.3, 0.31], rough: 0.55, hinge }, r = 0.15, out = range(13, (k): [number, number] => { const a = -Math.PI * 0.42 + (Math.PI * 1.02 * k) / 12; return [side * r * Math.cos(a) * 1.02, pin + r * Math.sin(a) * 1.25]; });
  out.push([side * -0.05, pin + 0.42], [side * -0.13, pin + 0.4], [side * -0.12, pin - 0.02], [0, pin - 0.24], [side * 0.1, pin - 0.26]);
  const y0 = side > 0 ? 0.006 : -0.1, y1 = side > 0 ? 0.1 : -0.006, near = out.map(([x, z]): Point => [x, y0, z]), far = out.map(([x, z]): Point => [x, y1, z]);
  if (side < 0) { near.reverse(); far.reverse(); }
  b.loft([far, near], f).lid(near, f).lid(far, f, true);
}

/** ピンを通す 2 枚の頬（クレビス）、溝の底、ピン、絶縁の被覆が始まる所の金属の輪、シャフト。scale は、5 mm 径の器具に対する太さの比 */
function clevis(b: Body, pin: number, { scale = 1, slit = 0.112, f = STEEL }: { scale?: number; slit?: number; f?: Finish } = {}): void {
  const R = 0.245 * scale, top = pin - 0.2 * scale, floor = pin + 0.72 * scale, X = Math.sqrt(R * R - slit * slit);
  for (const s of [1, -1] as const) {
    const zs = [...range(9, (k) => top + 0.2 * scale * (1 - Math.cos((Math.PI / 2) * (k / 8)))), pin + 0.2 * scale, pin + 0.45 * scale, floor], ring = (z: number): Point[] => {
      const t = Math.min(1, (z - top) / (0.2 * scale)), x = Math.max(0.02, X * Math.sqrt(Math.max(0, 1 - (1 - t) ** 2))), arc = range(9, (k): Point => { const u = lerp(-x, x, k / 8); return [u, s * Math.sqrt(R * R - u * u), z]; });
      return [...arc, [x, s * slit, z], [0, s * slit, z], [-x, s * slit, z]];
    };
    const rows = zs.map(ring).map((r) => (s > 0 ? r.reverse() : r));
    b.loft(rows, f).lid(rows[0]!, f, true);
  }
  b.lid(circle(R, floor), DARK, true).lathe([[floor, R], [floor + 0.13, R], [floor + 0.145, R - 0.018], [floor + 0.175, R - 0.018], [floor + 0.19, R], [floor + 0.3, R]], f);
  // ピン。頭を少しだけ出し、中央をくぼませる
  for (const s of [1, -1] as const) { const ring = (r: number, d: number): Point[] => { const q = range(18, (k): Point => { const a = (2 * Math.PI * k) / 18; return [r * scale * Math.cos(a), s * (R - 0.004 + d), pin + r * scale * Math.sin(a)]; }); return s > 0 ? q.reverse() : q; }, rows = [ring(0.074, -0.05), ring(0.074, 0.006), ring(0.06, 0.018), ring(0.03, 0.018), ring(0.022, 0.006)]; b.loft(rows, DARK).lid(rows.at(-1)!, DARK); }
  shaft(b, floor + 0.3, scale > 1 ? THICK : SHAFT);
}

/** シャフト。先の縁をわずかに丸める */
function shaft(b: Body, from: number, r: number, f: Finish = SLEEVE): void {
  const rows: [number, number][] = [[from, r - 0.019], [from + 0.004, r - 0.012], [from + 0.016, r]];
  for (let z = from + 1; z < LONG; z += 1.5) rows.push([z, r]);
  rows.push([LONG, r]);
  b.lathe(rows, f, 32);
}

/** pin：蝶番の位置（先端からの z）。tip：シャフトの軸から見た、先端のずれ。r：シャフトの半径 */
export interface Tool { geometry: BufferGeometry; pin: number; tip: Vec3; r: number }
type Shape = (b: Body) => { pin?: number; tip?: Vec3; r?: number };

/** 窓あき把持鉗子（両開き）。ジョー 2.1 cm */
const grasper: Shape = (b) => {
  for (const s of [1, -1] as const) { jaw(b, s, { long: 2.08, wide: (z) => lerp(0.215, 0.1, ease(1.62, 2.02, z)), thick: (z) => lerp(0.115, 0.2, clamp(z / 1.9)), tooth: [0.085, 0.034, 0.12, 1.62], slot: [0.42, 1.42, 0.075], f: STEEL }); tang(b, s, 2.2); }
  clevis(b, 2.2);
  return { pin: 2.2 };
};

/** メリーランド剥離鉗子。先細りの 2 枚のジョーが、ゆるやかに曲がる。ジョー 2.1 cm */
const maryland: Shape = (b) => {
  const high = 0.3;      // 5 mm のカニューレ（内径 6.1 mm）を通る大きさにとどめる
  for (const s of [1, -1] as const) { jaw(b, s, { long: 2.08, wide: (z) => lerp(lerp(0.085, 0.17, clamp(z / 1.5)), 0.1, ease(1.66, 2.02, z)), thick: (z) => lerp(0.075, 0.19, clamp(z / 1.9)), lean: (z) => high * clamp(1 - z / 1.9) ** 1.9, tooth: [0.062, 0.022, 0.08, 1.6], f: STEEL }); tang(b, s, 2.2); }
  clevis(b, 2.2);
  return { pin: 2.2, tip: [high, 0, 0] };
};

/** L 字フック電極。先を曲げた線と、白い絶縁部、黒いシャフト */
const hook: Shape = (b) => {
  const path: Point[] = [[0.28, 0, 0], [0.18, 0, 0], [0.02, 0, 0], ...range(6, (k): Point => { const a = (Math.PI / 2) * ((k + 1) / 6); return [0.02 - 0.12 * Math.sin(a), 0, 0.12 * (1 - Math.cos(a))]; }), [-0.06, 0, 0.6], [0, 0, 1.15]];
  b.tube(path, (k) => (k < 3 ? 0.054 : 0.062), STEEL).lathe([[1.1, 0.066], [1.12, 0.15], [1.17, 0.185], [1.62, 0.2], [1.62, 0.236]], CERAMIC);
  shaft(b, 1.62, SHAFT);
  return { tip: [0.15, 0, -0.06] };
};

/** 剪刀。2 枚の薄い刃が、ピンの向きにすれ違う。先は、ピンの向きへゆるやかに曲がる。刃 1.9 cm */
const scissors: Shape = (b) => {
  const pin = 2.05, end = pin - 0.1, bend = (z: number): number => 0.24 * clamp(1 - z / 1.7) ** 1.8, zs = [0, 0.015, 0.04, 0.08, 0.13, ...range(12, (k) => 0.2 + (k * (end - 0.2)) / 11)];
  for (const s of [1, -1] as const) {
    const f = { ...STEEL, rough: 0.22, hinge: s }, ring = (z: number): Point[] => {
      const nose = Math.sqrt(clamp(z / 0.13)), high = Math.max(0.012, lerp(0.07, 0.165, clamp(z / 1.6)) * lerp(0.25, 1, nose)), edge = -0.045 * nose - 0.004, t = lerp(0.035, 0.075, clamp(z / 1.2)), c = bend(z), pt = (x: number, y: number): Point => [s * x, c + s * y, z];
      return [pt(edge, 0.003), pt(high, 0.003), pt(high, 0.55 * t), pt(0.72 * high, t), pt(0.2 * high, t), pt(edge + 0.02, 0.35 * t)];
    }, rows = zs.map(ring).map((r) => r.reverse());
    b.loft(rows, f).lid(rows[0]!, f, true).lid(rows.at(-1)!, f);
    tang(b, s, pin);
  }
  clevis(b, pin);
  return { pin, tip: [0, 0.24, 0] };
};

/** クリップアプライヤー（10 mm 径）。溝のある太い 2 枚のジョーの間に、開いたクリップを保つ */
const clipper: Shape = (b) => {
  const pin = 2.35, bent = 0.86;
  for (const s of [1, -1] as const) {
    const f = { ...DARK, hinge: s }, zs = [0, 0.02, 0.06, 0.12, 0.2, 0.5, 0.9, 1.2, 1.5, 1.8, 2.1, pin - 0.12], ring = (z: number): Point[] => {
      const nose = Math.sqrt(clamp(z / 0.2)), w = lerp(0.13, 0.2, nose) * lerp(1, 0.62, ease(1.5, 2.2, z)), h = lerp(0.09, 0.17, nose) + 0.12 * ease(0.8, 2.2, z), groove = z < 1 ? 0.04 : 0, pt = (y: number, x: number): Point => [s * x, y, z];
      const q = [pt(-w, 0.012), pt(-0.07, 0.012), pt(-0.055, 0.012 + groove), pt(0.055, 0.012 + groove), pt(0.07, 0.012), pt(w, 0.012), pt(w, 0.6 * h), pt(0.72 * w, h), pt(-0.72 * w, h), pt(-w, 0.6 * h)];
      return s > 0 ? q.reverse() : q;
    }, rows = zs.map(ring).map((r) => r.reverse());
    b.loft(rows, f).lid(rows[0]!, f, true).lid(rows.at(-1)!, f);
    tang(b, s, pin);
  }
  // クリップ。2 本の脚はジョーと一緒に動き、折り返しの所は、その間をつなぐ
  const legs: { p: Point; hinge: number }[] = [...range(6, (k) => ({ p: [0.03, 0, 0.05 + 0.16 * k] as Point, hinge: 1 })), ...range(7, (k) => { const a = (Math.PI * (k + 1)) / 8; return { p: [0.03 * Math.cos(a), 0, bent + 0.07 * Math.sin(a)] as Point, hinge: Math.cos(a) }; }), ...range(6, (k) => ({ p: [-0.03, 0, 0.85 - 0.16 * k] as Point, hinge: -1 }))];
  b.tube(legs.map((q) => q.p), () => 0.045, (k) => ({ ...STEEL, hinge: LOAD + legs[k]!.hinge }), 8);
  clevis(b, pin, { scale: THICK / SHAFT, slit: 0.2, f: DARK });
  return { pin, r: THICK };
};

/** エネルギーデバイス。動かないブレードと、白いパッドを付けた片開きのアーム */
const energy: Shape = (b) => {
  const pin = 1.85, bow = (z: number): number => 0.16 * clamp(1 - z / 1.6) ** 1.8, blade = range(14, (k): Point => { const z = 0.005 + (1.95 * k) / 13; return [-0.075, bow(z), z]; });
  b.tube(blade, (k) => 0.092 * Math.sqrt(clamp(0.3 + k / 2.5)), TITAN, 14);
  const zs = [0, 0.02, 0.06, 0.12, 0.2, 0.5, 0.8, 1.1, 1.4, 1.62], arm = (x0: number, x1: number, wide: number, f: Finish): void => {
    const rows = zs.map((z): Point[] => { const nose = Math.sqrt(clamp(z / 0.2)), w = wide * lerp(0.35, 1, nose), c = bow(z), top = lerp(x0 + 0.02, x1, nose); return [[x0, c - w, z], [top - 0.02, c - w, z], [top, c - 0.65 * w, z], [top, c + 0.65 * w, z], [top - 0.02, c + w, z], [x0, c + w, z]]; });
    b.loft(rows, f).lid(rows[0]!, f, true).lid(rows.at(-1)!, f);
  };
  arm(0.022, 0.06, 0.1, { ...CERAMIC, hinge: 2 });
  arm(0.06, 0.15, 0.135, { ...STEEL, hinge: 2 });
  tang(b, 1, pin, 2);
  clevis(b, pin);
  return { pin, tip: [0, 0.16, 0] };
};

/** 結紮ループ。ノットプッシャーの先に、糸の輪を出す。輪の大きさは「開き」で決める */
const loop: Shape = (b) => {
  // 輪は、プッシャーの先（原点）から先へ伸びる。大きさは、開き 1 のときの寸法で書く
  b.lace(range(48, (k): Point => { const a = (2 * Math.PI * k) / 48; return [0.86 * Math.sin(a) * (1 - 0.28 * Math.cos(a)), 0, -1.16 * (1 - Math.cos(a))]; }), THREAD);
  b.lid(circle(0.045, 0.004), HOLLOW, true).lathe([[0.004, 0.045], [0, 0.06], [0.02, 0.085], [0.5, 0.16], [0.52, 0.17], [1.6, 0.17]], PLASTIC);
  shaft(b, 1.6, 0.19, PLASTIC);
  return { r: 0.19 };
};

/** タッカー（5 mm 径）。先の開いた金属の筒 */
const tacker: Shape = (b) => {
  b.lid(circle(0.17, 0.12), HOLLOW, true).lathe([[0.12, 0.17], [0.015, 0.17], [0, 0.185], [0, 0.225], [0.02, 0.245], [0.9, 0.245], [0.92, 0.225], [1.0, 0.225], [1.02, 0.245], [1.5, 0.245]], STEEL);
  // 筒の先の切り欠き。暗い板を、わずかに浮かせて描く
  for (let k = 0; k < 4; k++) { const a = (Math.PI / 2) * k + 0.4, c = Math.cos(a), s = Math.sin(a), at = (u: number, z: number): Point => [0.249 * c - u * s, 0.249 * s + u * c, z]; b.quad(at(-0.03, 0.05), at(0.03, 0.05), at(0.03, 0.34), at(-0.03, 0.34), HOLLOW); }
  shaft(b, 1.5, SHAFT);
  return {};
};

/** 持針器。太く短いジョーで、弯曲した針を軸に垂直に挟む。糸は、針の元から後ろへ流れる */
const driver: Shape = (b) => {
  const pin = 1.42, at = 0.34, r = 0.6, needle = range(26, (k): Point => { const a = lerp(-0.95, 2.05, k / 25); return [r * (1 - Math.cos(a)), r * Math.sin(a), at]; });
  for (const s of [1, -1] as const) { jaw(b, s, { long: 1.3, wide: (z) => lerp(0.115, 0.16, clamp(z / 0.9)), thick: (z) => lerp(0.13, 0.21, clamp(z / 1.1)), tooth: [0.05, 0.014, 0.06, 0.9], nose: 0.16, f: { ...STEEL, color: [0.66, 0.6, 0.48] } }); tang(b, s, pin); }
  clevis(b, pin);
  b.tube(needle, (k) => 0.034 * Math.min(1, 0.12 + (25 - k) / 5), { ...STEEL, rough: 0.2, hinge: LOAD }, 9);
  const tail = needle[0]!;
  b.tube(range(22, (k): Point => { const t = k / 21; return [tail[0] + 0.5 * Math.sin(2.4 * t), tail[1] - 0.55 * Math.sin(2.2 * t) - 0.2 * t, at + 0.1 * Math.sin(5 * t) + 2.4 * t * t]; }), () => 0.02, { ...THREAD, hinge: LOAD }, 6);
  return { pin, tip: [0, 0, 0.2] };
};

/** 吸引管（5 mm 径）。側面に小さな穴を並べた、先の開いた金属の筒 */
const suction: Shape = (b) => {
  b.lid(circle(0.175, 0.2), HOLLOW, true).lathe([[0.2, 0.175], [0.02, 0.18], [0, 0.2], [0.004, 0.225], [0.03, 0.245], [0.6, 0.25]], STEEL);
  for (let k = 0; k < 9; k++) { const a = 2.4 * k, z0 = 0.35 + 0.13 * k, c = Math.cos(a), s = Math.sin(a), ring = range(14, (i): Point => { const q = (2 * Math.PI * i) / 14, u = 0.045 * Math.cos(q); return [0.2535 * c - u * s, 0.2535 * s + u * c, z0 + 0.045 * Math.sin(q)]; }); b.lid(ring, HOLLOW); }
  shaft(b, 0.6, 0.25, { ...STEEL, grain: 0.5 });
  return { r: 0.25 };
};

const SHAPES: Record<ToolKind, Shape> = { grasper, maryland, hook, scissors, clipper, energy, loop, tacker, driver, suction };

export function makeTool(kind: ToolKind): Tool {
  const b = new Body(), { pin = 99, tip = [0, 0, 0], r = SHAFT } = SHAPES[kind](b);
  return { geometry: b.build(), pin, tip, r };
}

/** 1 術式のポートの数の上限と、ポート 1 か所の腹膜の引き込みを表す 4 つ組の数、引き込みの及ぶ幅（cm） */
export const PORTS = 3, FUNNEL = 5, WIDE = 1.4;

/** カニューレの寸法（cm）。外径と内径の半分は、市販品の実測の平均（Limperg 2024）。inside は、腹腔の中へ出る長さ */
export const CANNULA = { 5: { outer: 0.415, inner: 0.305 }, 12: { outer: 0.765, inner: 0.65 }, inside: 2.6 } as const;
/** 弁の位置（cm）。腹壁の内面より外に置く */
const VALVE = 0.4;

/** トロッカーの筒。原点が腹壁の内面、+z が体の外。先は斜めに切り、腹壁を通る所に、抜け止めの浅い溝を並べる */
export function cannula(size: 5 | 12): BufferGeometry {
  const { outer, inner } = CANNULA[size], { inside } = CANNULA, slant = 0.7, b = new Body(), f: Finish = { color: [0.62, 0.7, 0.74], rough: 0.16, metal: 0 }, ring = (r: number, z: (a: number) => number): Point[] => range(40, (k): Point => { const a = (2 * Math.PI * k) / 40; return [r * Math.cos(a), r * Math.sin(a), z(a)]; });
  const end = (r: number) => (a: number): number => -inside + slant * (r * Math.cos(a) + outer), out = [ring(outer - 0.03, end(outer - 0.03)), ring(outer, (a) => end(outer)(a) + 0.035)];
  for (let z = -inside + 2 * slant * outer + 0.25; z < -0.95; z += 0.3) out.push(ring(outer, () => z));
  for (let k = 0; k < 20; k++) { const z = -0.9 + 0.13 * k; out.push(ring(outer, () => z), ring(outer + 0.028, () => z + 0.05), ring(outer, () => z + 0.1)); }
  b.loft(out, f).loft([ring(inner, (a) => end(inner)(a) + 0.02), ring(inner + 0.02, end(inner + 0.02)), ring(outer - 0.03, end(outer - 0.03))], f).loft([ring(inner, () => 1.7), ring(inner, (a) => end(inner)(a) + 0.02)], f);
  b.lid(ring(inner, () => VALVE), { color: [0.17, 0.17, 0.18], rough: 0.7, metal: 1 });      // 器具を抜いたときに内腔をふさぐ弁。metal の 1 は、透けないことを表す
  return b.build(30);
}
