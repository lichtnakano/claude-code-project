// 視点の操作。ドラッグで回転、ホイールとピンチで拡大、右ドラッグと 2 本指で平行移動。
import { MathUtils, PerspectiveCamera, Quaternion, Vector3 } from 'three';
import type { View } from '../types.ts';

const NEAREST = 1.2, FARTHEST = 40, TURN = 0.0055;

export class Orbit {
  readonly camera = new PerspectiveCamera(70, 1, 0.1, 160);
  /** 回転の中心までの距離（cm） */
  distance = 10;
  private readonly axis = new Vector3(0, 1, 0);
  private angle = 70;
  private readonly held = new Map<number, { x: number; y: number }>();
  private readonly canvas: HTMLElement;
  private readonly changed: () => void;
  /** 回転を始めるときに、画面の中央に写る面までの距離を返す */
  private readonly reach: () => number | null;

  constructor(canvas: HTMLElement, changed: () => void, reach: () => number | null) {
    this.canvas = canvas;
    this.changed = changed;
    this.reach = reach;
    canvas.addEventListener('pointerdown', (e) => { this.down(e); });
    canvas.addEventListener('pointermove', (e) => { this.move(e); });
    for (const k of ['pointerup', 'pointercancel'] as const) canvas.addEventListener(k, (e) => { this.held.delete(e.pointerId); });
    canvas.addEventListener('wheel', (e) => { e.preventDefault(); this.zoom(Math.exp(Math.max(-80, Math.min(80, e.deltaY)) * (e.ctrlKey ? 0.01 : 0.0022))); }, { passive: false });
    canvas.addEventListener('contextmenu', (e) => { e.preventDefault(); });
  }

  set(view: View): void {
    const c = this.camera, eye = new Vector3(...view.eye);
    this.angle = view.fov;
    this.axis.set(...view.up).normalize();
    c.position.copy(eye);
    c.up.copy(this.axis);
    c.lookAt(eye.add(new Vector3(...view.dir)));
    this.fit();
    this.distance = this.reach() ?? 10;
    this.changed();
  }

  /** 画面の短い辺が、決まった角度を見込むようにする。縦長の画面でも、術野の横幅が切れない */
  fit(): void {
    const c = this.camera, w = this.canvas.clientWidth || 1, h = this.canvas.clientHeight || 1;
    c.aspect = w / h;
    const half = Math.tan(MathUtils.degToRad(this.angle / 2));
    c.fov = Math.min(100, MathUtils.radToDeg(2 * Math.atan(w < h ? (half * h) / w * 0.72 : half)));
    c.updateProjectionMatrix();
    c.updateMatrixWorld();
  }

  private down(e: PointerEvent): void {
    this.canvas.setPointerCapture(e.pointerId);
    this.held.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.held.size === 1) this.distance = this.reach() ?? this.distance;
  }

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

  /** 画面の中央に写る点のまわりに回る */
  private turn(dx: number, dy: number): void {
    const c = this.camera, forward = c.getWorldDirection(new Vector3()), pivot = c.position.clone().addScaledVector(forward, this.distance);
    const right = new Vector3().setFromMatrixColumn(c.matrixWorld, 0), tilt = forward.angleTo(this.axis), turn = new Quaternion().setFromAxisAngle(this.axis, -dx * TURN);
    const pitch = MathUtils.clamp(tilt + dy * TURN, 0.12, Math.PI - 0.12) - tilt;
    turn.multiply(new Quaternion().setFromAxisAngle(right, -pitch));
    c.position.sub(pivot).applyQuaternion(turn).add(pivot);
    c.quaternion.premultiply(turn);
    c.updateMatrixWorld();
    this.changed();
  }

  private pan(dx: number, dy: number): void {
    const c = this.camera, scale = (2 * this.distance * Math.tan(MathUtils.degToRad(c.fov / 2))) / this.canvas.clientHeight;
    c.position.addScaledVector(new Vector3().setFromMatrixColumn(c.matrixWorld, 0), -dx * scale).addScaledVector(new Vector3().setFromMatrixColumn(c.matrixWorld, 1), dy * scale);
    c.updateMatrixWorld();
    this.changed();
  }

  private zoom(ratio: number): void {
    const c = this.camera, next = MathUtils.clamp(this.distance * ratio, NEAREST, FARTHEST);
    c.position.addScaledVector(c.getWorldDirection(new Vector3()), this.distance - next);
    this.distance = next;
    c.updateMatrixWorld();
    this.changed();
  }
}
