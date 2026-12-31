// トロッカーと鉗子。どの鉗子もトロッカーの子で、変えられるのは、トロッカーの向き、挿入の深さ、軸のまわりの回転、ジョーの開きだけである。
// 上下左右へずらす値を持たないので、シャフトがカニューレの中心から外れた状態は表せない。
import { Group, Matrix4, Mesh, Quaternion, Vector3, type BufferGeometry, type IUniform, type Object3D, type RawShaderMaterial } from 'three';
import type { Port, PortId, ToolKind } from '../types.ts';
import { CANNULA, FUNNEL, PORTS, cannula, makeTool, type Tool } from './forge.ts';
import { TRACE_LAYER, type Light } from './material.ts';
import { shadeMaterial, sleeveMaterial, toolMaterial, type Joint } from './metal.ts';
import { UMBILICUS } from './scope.ts';

/** 器具 1 本の、ある瞬間の姿勢。角度はラジアン、load は針やクリップを持っている度合い、out はトロッカーの中へ引き抜いた割合（0：tip に届いている、1：腹腔の外） */
export interface Placing { tool: ToolKind; tip: Vector3; roll: number; open: number; load: number; out: number }

/** 腹壁の内面から、この長さ（cm）だけ外までを描く。その先は腹壁に隠れる */
export const EDGE = 0.45;
/** 鏡筒の軸と、鉗子の軸の間に空ける距離（cm） */
const APART = 0.95, BARREL = 0.55;
/** 腹膜を筒に沿って引き込む長さと、傾いた筒で縁が筒に沿ってずれる長さの上限（cm） */
const DRAWN = 0.26, SLIDE = 0.7;

const Y = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1);

interface Fitted { kind: ToolKind; joint: Joint; object: Object3D; pin: number }

/** トロッカー 1 本と、その中を通る器具 */
class Trocar {
  readonly root = new Group();
  readonly port: Port;
  /** 器具の軸の向き（体の外から中へ）と、軸に沿った深さ（cm）。器具がなければ深さは 0 */
  readonly axis: Vector3;
  depth = 0;
  private readonly at: Vector3;
  private readonly fitted = new Map<ToolKind, Fitted>();
  private shown: Fitted | null = null;

  constructor(port: Port, sleeve: BufferGeometry, materials: readonly [RawShaderMaterial, RawShaderMaterial]) {
    this.port = port;
    this.at = new Vector3(...port.at);
    this.axis = new Vector3(...port.inward);
    this.root.name = port.id;
    this.root.position.copy(this.at);
    materials.forEach((m, i) => { const mesh = new Mesh(sleeve, m); mesh.renderOrder = 5 + i; mesh.frustumCulled = false; this.root.add(mesh); });      // 奥の面、手前の面の順
  }

  /** 器具の先端を p.tip に向ける。軸は必ずポートの点を通る */
  aim(p: Placing, tool: Tool, fit: () => Fitted): void {
    const offset = new Vector3(...tool.tip), base = new Matrix4(), turn = new Quaternion(), roll = new Quaternion().setFromAxisAngle(Z, p.roll), point = p.tip.clone(), out = new Vector3(), side = new Vector3(), up = new Vector3();
    // 先端が軸からずれている器具では、軸の上の点を、ずれのぶんだけ動かして求め直す
    for (let i = 0; i < 6; i++) {
      out.copy(this.at).sub(point).normalize();
      side.copy(Y).cross(out).normalize();
      base.makeBasis(side, up.copy(out).cross(side), out);
      turn.setFromRotationMatrix(base).multiply(roll);
      point.copy(p.tip).sub(side.copy(offset).applyQuaternion(turn));
    }
    const full = this.at.distanceTo(point);
    this.root.quaternion.copy(turn);
    this.axis.copy(out).negate();
    this.depth = full - p.out * (full + EDGE);
    let f = this.fitted.get(p.tool);
    if (!f) { f = fit(); this.fitted.set(p.tool, f); this.root.add(f.object); }
    if (this.shown && this.shown !== f) this.shown.object.visible = false;
    this.shown = f;
    f.object.visible = p.out < 1;
    f.object.position.set(0, 0, -this.depth);
    f.joint.uOpen.value = p.tool === 'loop' ? p.open : p.open / 2;
    f.joint.uLoad.value = p.load;
    f.joint.uCut.value = this.depth + EDGE;
  }

  /** 器具を入れていないトロッカーの向きを、点 spot に合わせる */
  point(spot: Vector3): void {
    this.axis.copy(spot).sub(this.at).normalize();
    this.depth = 0;
    this.root.quaternion.setFromUnitVectors(Z, this.axis.clone().negate());
    if (this.shown) { this.shown.object.visible = false; this.shown = null; }
  }

  /** 支点の残差：画面に使う行列から求めた、器具の軸とポートの点の距離（cm）。器具がなければ 0 */
  get residual(): number {
    if (!this.shown?.object.visible) return 0;
    const m = this.shown.object.matrixWorld, along = new Vector3().setFromMatrixColumn(m, 2).normalize(), v = this.at.clone().sub(new Vector3().setFromMatrixPosition(m));
    return v.addScaledVector(along, -v.dot(along)).length();
  }

  /** 腹膜の引き込みを計算するための値。順に、点と孔の半径、法線と引き込みの長さ、筒の軸と縁のずれ、筒の断面の 1 つ目の向きとずれの上限、2 つ目の向きと筒の半径。筒を消したとき（on が false）は、孔を閉じて平らに戻す */
  funnel(on: boolean): number[] {
    const n = new Vector3(...this.port.inward), d = this.axis, c = Math.max(0.12, d.dot(n)), one = n.clone().addScaledVector(d, -d.dot(n)), tan = Math.sqrt(1 - c * c) / c;
    if (one.length() < 0.02) one.copy(Math.abs(d.y) < 0.9 ? Y : Z).cross(d);
    one.normalize();
    const two = d.clone().cross(one), hole = CANNULA[this.port.size].outer, rho = on ? hole - 0.012 : 0;
    return [...this.at.toArray(), hole, ...n.toArray(), on ? DRAWN : 0, ...d.toArray(), rho * tan, ...one.toArray(), SLIDE, ...two.toArray(), rho];
  }
}

export class Rig {
  readonly root = new Group();
  private readonly trocars = new Map<PortId, Trocar>();
  private readonly tools = new Map<ToolKind, Tool>();
  private readonly sleeves: BufferGeometry[] = [];
  private readonly materials: RawShaderMaterial[] = [];
  private readonly light: Light;

  constructor(ports: readonly Port[], light: Light) {
    this.light = light;
    const sleeve = [sleeveMaterial(light, false), sleeveMaterial(light, true)] as const, shapes = new Map<number, BufferGeometry>();
    this.materials.push(...sleeve);
    for (const port of ports) {
      let shape = shapes.get(port.size);
      if (!shape) { shape = cannula(port.size); shapes.set(port.size, shape); this.sleeves.push(shape); }
      const t = new Trocar(port, shape, sleeve);
      this.trocars.set(port.id, t);
      this.root.add(t.root);
    }
    this.drape();
  }

  /** ポート id の器具を置く。placing が null なら器具はなく、トロッカーは点 spot を向く */
  set(id: PortId, placing: Placing | null, spot: Vector3): void {
    const t = this.trocars.get(id)!;
    if (placing) t.aim(placing, this.tool(placing.tool), () => this.fit(placing.tool)); else t.point(spot);
  }

  /** 器具の形を作る。使う前に、手の空いたときに済ませておける */
  tool(kind: ToolKind): Tool {
    let t = this.tools.get(kind);
    if (!t) { t = makeTool(kind); this.tools.set(kind, t); }
    return t;
  }

  private fit(kind: ToolKind): Fitted {
    const { geometry, pin } = this.tool(kind), value = (v: number): IUniform<number> => ({ value: v }), joint: Joint = { uOpen: value(0), uPin: value(pin), uCut: value(99), uLoad: value(1) }, look = toolMaterial(this.light, joint), shade = shadeMaterial(joint), object = new Group(), body = new Mesh(geometry, look), cover = new Mesh(geometry, shade);
    cover.layers.set(TRACE_LAYER);
    for (const m of [body, cover]) m.frustumCulled = false;
    this.materials.push(look, shade);
    object.name = kind;
    object.add(body, cover);
    return { kind, joint, object, pin };
  }

  /** ポート id のトロッカーの向き（軸のまわりの回転を含む） */
  turn(id: PortId): Quaternion { return this.trocars.get(id)!.root.quaternion; }

  /** 画面に使う行列から求めた、支点の残差（cm） */
  residuals(): Partial<Record<PortId, number>> { return Object.fromEntries([...this.trocars].map(([id, t]) => [id, t.residual])); }

  /** 全部を置き終えたら、行列と、腹膜の引き込みを更新する */
  update(): void {
    this.root.updateMatrixWorld(true);
    this.drape();
  }

  private drape(): void { const list = [...this.trocars.values()].flatMap((t) => t.funnel(this.root.visible)), u = this.light.uPort.value; for (let i = 0; i < PORTS * FUNNEL * 4; i++) u[i] = list[i] ?? 0; }

  /** 鏡筒（axis の向きに、depth だけ入れる）が、どの鉗子にもカニューレにも当たらないか */
  clear(axis: Vector3, depth: number): boolean {
    if (!this.root.visible) return true;
    const far = (t: Trocar, long: number): number => distance(UMBILICUS, axis, depth, t.root.position, t.axis, long);
    for (const t of this.trocars.values()) if (far(t, CANNULA.inside) < BARREL + CANNULA[t.port.size].outer || (t.depth > CANNULA.inside && far(t, t.depth) < APART)) return false;
    return true;
  }

  /** 器具とトロッカーを、まとめて消すか */
  show(on: boolean): void { this.root.visible = on; this.drape(); }

  dispose(): void {
    for (const g of [...this.sleeves, ...[...this.tools.values()].map((t) => t.geometry)]) g.dispose();
    for (const m of this.materials) m.dispose();
    this.light.uPort.value.fill(0);
  }
}

/** 2 本の線分（始点、向き、長さ）の最短距離 */
export function distance(p: Vector3, d: Vector3, long: number, q: Vector3, e: Vector3, far: number): number {
  const w = p.clone().sub(q), b = d.dot(e), dw = d.dot(w), ew = e.dot(w), clamp = (v: number, top: number): number => Math.max(0, Math.min(top, v));
  let s = 1 - b * b > 1e-9 ? clamp((b * ew - dw) / (1 - b * b), long) : 0;
  const t = clamp(b * s + ew, far);
  s = clamp(b * t - dw, long);
  return w.addScaledVector(d, s).addScaledVector(e, -t).length();
}
