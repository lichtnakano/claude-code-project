// 視点の操作と、規定視野への移動。ドラッグで回転、ホイールとピンチで拡大、右ドラッグと 2 本指で平行移動。
import { MathUtils, PerspectiveCamera, Quaternion, Vector3 } from 'three';
import type { View } from '../types.ts';
import type { Cavity } from './cavity.ts';

/** 回転の中心までの距離の範囲（cm）と、1 px のドラッグで回る角度（ラジアン） */
const NEAREST = 1.2, FARTHEST = 40, TURN = 0.0055;
/** ホイールの操作が、この時間（ms）空いたら、拡大の中心を測り直す */
const PAUSE = 300;
/** 回転の途中で壁を避けて近づいたり、もとの距離へ戻ったりするときに、1 回の操作で変える距離の上限（cm） */
const EASE = 0.6;

/** 視点の姿勢。pivot は回転の中心、distance はそこまでの距離、angle は画面の短い辺が見込む角度 */
interface Pose { pivot: Vector3; turn: Quaternion; distance: number; angle: number }
interface Flight { from: Pose; to: Pose; /** 臓器を避けて回り道をする向きと高さ */ rise: Vector3; view: View }

/** 縦長の画面では、短い辺（横）の見込む角度を、この割合だけ狭くする。上下の視野が広がりすぎないようにするため */
const PORTRAIT = 0.72;

export class Orbit {
  readonly camera = new PerspectiveCamera(70, 1, 0.1, 160);
  /** 回転の中心までの距離（cm） */
  distance = 10;
  /** 視点の動ける範囲。null のときは制限しない */
  cavity: () => Cavity | null = () => null;
  private readonly axis = new Vector3(0, 1, 0);
  private angle = 70;
  /** ドラッグを始めたときの距離。範囲の制限で近づいたあと、戻せるときに戻す */
  private wanted = 10;
  private wheeled = 0;
  private flight: Flight | null = null;
  private readonly held = new Map<number, { x: number; y: number }>();
  private readonly canvas: HTMLElement;
  private readonly changed: () => void;
  /** 画面の中央に写る面までの距離を返す */
  private readonly reach: () => number | null;

  constructor(canvas: HTMLElement, changed: () => void, reach: () => number | null) {
    this.canvas = canvas;
    this.changed = changed;
    this.reach = reach;
    canvas.addEventListener('pointerdown', (e) => { this.down(e); });
    canvas.addEventListener('pointermove', (e) => { this.move(e); });
    for (const k of ['pointerup', 'pointercancel'] as const) canvas.addEventListener(k, (e) => { this.held.delete(e.pointerId); });
    canvas.addEventListener('wheel', (e) => { e.preventDefault(); this.wheel(e); }, { passive: false });
    canvas.addEventListener('contextmenu', (e) => { e.preventDefault(); });
  }

  /** 視野 view へ、すぐに移る */
  set(view: View): void {
    const c = this.camera, eye = new Vector3(...view.eye);
    this.flight = null;
    this.angle = view.fov;
    this.axis.set(...view.up).normalize();
    c.position.copy(eye);
    c.up.copy(this.axis);
    c.lookAt(eye.add(new Vector3(...view.dir)));
    this.fit();
    this.wanted = this.distance = MathUtils.clamp(this.reach() ?? 10, NEAREST, FARTHEST);
    this.changed();
  }

  /** 視野 view への移動を用意する。進み具合は fly で決める */
  aim(view: View): void {
    const from = this.pose();
    this.set(view);
    const to = this.pose();
    this.flight = { from, to, view, rise: new Vector3() };
    this.flight.rise = this.detour(this.flight);
    this.put(from);
  }

  /** 移動の進み具合（0〜1）に合わせて、視点を置く */
  fly(t: number): void {
    const f = this.flight;
    if (!f) return;
    if (t >= 1) { this.set(f.view); return; }
    this.put(this.between(f, t));
    this.changed();
  }

  get flying(): boolean { return this.flight !== null; }

  /** 画面の短い辺が、決まった角度を見込むようにする。縦長の画面でも、術野の横幅が切れない */
  fit(): void {
    const c = this.camera, w = this.canvas.clientWidth || 1, h = this.canvas.clientHeight || 1;
    c.aspect = w / h;
    const half = Math.tan(MathUtils.degToRad(this.angle / 2));
    c.fov = Math.min(100, MathUtils.radToDeg(2 * Math.atan(w < h ? (half * h) / w * PORTRAIT : half)));
    c.updateProjectionMatrix();
    c.updateMatrixWorld();
  }

  private forward(): Vector3 { return this.camera.getWorldDirection(new Vector3()); }

  private pose(): Pose { const c = this.camera; return { pivot: c.position.clone().addScaledVector(this.forward(), this.distance), turn: c.quaternion.clone(), distance: this.distance, angle: this.angle }; }

  private put(p: Pose): void {
    const c = this.camera;
    c.quaternion.copy(p.turn);
    this.angle = p.angle;
    this.wanted = this.distance = p.distance;
    c.position.copy(eyeOf(p));
    this.fit();
  }

  private between({ from: a, to: b, rise }: Flight, t: number): Pose {
    return { pivot: a.pivot.clone().lerp(b.pivot, t).addScaledVector(rise, 4 * t * (1 - t)), turn: a.turn.clone().slerp(b.turn, t), distance: a.distance ** (1 - t) * b.distance ** t, angle: a.angle + (b.angle - a.angle) * t };
  }

  /** 移動の途中で臓器の中を通るときに、腹側などへ回り道をする量を決める */
  private detour(f: Flight): Vector3 {
    const cavity = this.cavity(), none = new Vector3();
    if (!cavity) return none;
    const cost = (rise: Vector3): number => { let n = 0; for (let i = 1; i < 16; i++) if (!cavity.holds(eyeOf(this.between({ ...f, rise }, i / 16)))) n++; return n; };
    let best = none, least = cost(none);
    for (const high of [1.5, 3, 4.5, 6]) for (const [x, y, z] of [[0, 1, 0], [0, 0, 1], [0, 0.7, 0.7], [0.7, 0.7, 0], [-0.7, 0.7, 0], [0, 0, -1], [0, 0.7, -0.7]] as const) {
      if (!least) return best;
      const rise = new Vector3(x, y, z).multiplyScalar(high), n = cost(rise);
      if (n < least) { least = n; best = rise; }
    }
    return best;
  }

  /** 視点を置いてよい所か。いまの視点が、もともと範囲の外にあるときは制限しない */
  private allowed(): (spot: Vector3) => boolean {
    const cavity = this.cavity();
    return cavity?.holds(this.camera.position) ? (spot) => cavity.holds(spot) : () => true;
  }

  /** 回転の中心 pivot から、始めの距離の所へ視点を置く。動ける範囲の外に出るときは、範囲に入る所まで近づける。近づけても入らなければ、視点を動かさず、向きだけを変える */
  private place(pivot: Vector3): void {
    const ok = this.allowed(), back = this.forward().negate(), spot = new Vector3(), now = this.distance;
    for (let d = Math.min(this.wanted, now + EASE); d >= Math.max(NEAREST, now - EASE); d -= 0.1) {
      if (ok(spot.copy(pivot).addScaledVector(back, d))) { this.camera.position.copy(spot); this.distance = d; return; }
    }
    this.wanted = now;
  }

  private down(e: PointerEvent): void {
    this.canvas.setPointerCapture(e.pointerId);
    this.held.set(e.pointerId, { x: e.clientX, y: e.clientY });
    this.flight = null;
    if (this.held.size === 1) this.measure();
  }

  /** 回転と拡大の中心を、画面の中央に写る面に合わせる */
  measure(): void { this.wanted = this.distance = MathUtils.clamp(this.reach() ?? this.distance, NEAREST, FARTHEST); }

  private move(e: PointerEvent): void {
    const last = this.held.get(e.pointerId);
    if (!last) return;
    const dx = e.clientX - last.x, dy = e.clientY - last.y, others = [...this.held].filter(([k]) => k !== e.pointerId).map(([, v]) => v), other = others[0];
    last.x = e.clientX;
    last.y = e.clientY;
    if (other) {
      const now = Math.hypot(last.x - other.x, last.y - other.y), before = Math.hypot(last.x - dx - other.x, last.y - dy - other.y);
      this.pan(dx / 2, dy / 2);
      if (now > 1 && before > 1) this.zoom(before / now);
    } else if (e.buttons === 2 || e.buttons === 4 || e.shiftKey) this.pan(dx, dy);
    else this.turn(dx, dy);
  }

  private wheel(e: WheelEvent): void {
    this.flight = null;
    if (e.timeStamp - this.wheeled > PAUSE) this.measure();
    this.wheeled = e.timeStamp;
    this.zoom(Math.exp(MathUtils.clamp(e.deltaY, -80, 80) * (e.ctrlKey ? 0.01 : 0.0022)));
  }

  /** 画面の中央に写る点のまわりに回る */
  turn(dx: number, dy: number): void {
    const c = this.camera, forward = this.forward(), pivot = c.position.clone().addScaledVector(forward, this.distance);
    const right = new Vector3().setFromMatrixColumn(c.matrixWorld, 0), tilt = forward.angleTo(this.axis), turn = new Quaternion().setFromAxisAngle(this.axis, -dx * TURN);
    const pitch = MathUtils.clamp(tilt + dy * TURN, 0.12, Math.PI - 0.12) - tilt;
    c.quaternion.premultiply(turn.multiply(new Quaternion().setFromAxisAngle(right, -pitch)));
    this.place(pivot);
    c.updateMatrixWorld();
    this.changed();
  }

  private pan(dx: number, dy: number): void {
    const c = this.camera, ok = this.allowed(), scale = (2 * this.distance * Math.tan(MathUtils.degToRad(c.fov / 2))) / this.canvas.clientHeight;
    // 範囲の端では、端に沿った向きにだけ動く
    for (const [axis, d] of [[0, -dx], [1, dy]] as const) {
      const spot = c.position.clone().addScaledVector(new Vector3().setFromMatrixColumn(c.matrixWorld, axis), d * scale);
      if (ok(spot)) c.position.copy(spot);
    }
    c.updateMatrixWorld();
    this.changed();
  }

  private zoom(ratio: number): void {
    const c = this.camera, forward = this.forward(), next = MathUtils.clamp(this.distance * ratio, NEAREST, FARTHEST), spot = c.position.clone().addScaledVector(forward, this.distance - next);
    if (!this.allowed()(spot)) return;
    c.position.copy(spot);
    this.wanted = this.distance = next;
    c.updateMatrixWorld();
    this.changed();
  }
}

const eyeOf = (p: Pose): Vector3 => p.pivot.clone().addScaledVector(new Vector3(0, 0, 1).applyQuaternion(p.turn), p.distance);
