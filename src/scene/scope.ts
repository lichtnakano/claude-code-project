// 臍部のポートを支点とする 30°斜視鏡。視野は、鏡筒の左右の向き、背側への傾き、挿入の深さ、光学軸の回転の 4 つの値だけで決まる。
// 利用者の操作も、この 4 つの値を変えるだけなので、支点から外れたり、視線の 30°が崩れたりする状態は表せない。
import { MathUtils, PerspectiveCamera, Vector3 } from 'three';
import type { Pose, Procedure } from '../types.ts';

/** 支点（臍部のポート。cm）と、鏡筒の軸に対する視線の傾き */
export const UMBILICUS = new Vector3(0, 13.4, 0), LENS = Math.PI / 6;
/** 挿入の深さ（cm）、背側への傾き（度）の範囲。真下を越えると画像の上下が入れ替わるので、その手前で止める */
export const LIMIT = { depth: [3, 28], pitch: [8, 85] } as const;
/** 画面の短い辺が見込む角度（度）。縦長の画面では、上下の視野が広がりすぎないように、PORTRAIT の割合だけ狭くする */
const FOV = 70, PORTRAIT = 0.72;
/** 1 px のドラッグで回る角度（度）。首振りでは、画面の中央の組織が指に付いてくるように、深さに応じて減らす */
const TURN = 0.315, ROLL = 0.4;
/** ホイールの操作が、この時間（ms）空いたら、組織までの距離を測り直す */
const PAUSE = 300;
/** 規定の視野へ戻る時間（秒） */
const RETURN = 0.6;

const Y = new Vector3(0, 1, 0), KEYS = ['yaw', 'pitch', 'depth', 'spin'] as const;
const smooth = (a: number, b: number, v: number): number => { const t = MathUtils.clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** 角度 a を、360°の回り込みを除いて、from にいちばん近い値にする */
const near = (a: number, from: number): number => a - 360 * Math.round((a - from) / 360);

/** 姿勢 → レンズの位置、鏡筒の向き、視線、画面の上に来る向き */
export interface Sightline { eye: Vector3; axis: Vector3; view: Vector3; up: Vector3 }
export function sightline(p: Pose): Sightline {
  const yaw = MathUtils.degToRad(p.yaw), pitch = MathUtils.degToRad(p.pitch), spin = MathUtils.degToRad(p.spin), ahead = new Vector3(Math.sin(yaw), 0, -Math.cos(yaw));
  const axis = ahead.clone().multiplyScalar(Math.cos(pitch)).addScaledVector(Y, -Math.sin(pitch)), right = ahead.clone().cross(Y), above = right.clone().cross(axis);
  const view = axis.clone().multiplyScalar(Math.cos(LENS)).addScaledVector(above, -Math.cos(spin) * Math.sin(LENS)).addScaledVector(right, Math.sin(spin) * Math.sin(LENS));
  // 腹側を画面の上にする。視線が真下に近いときは腹側の向きが画面の上に定まらないので、鏡筒の向きから決めた上へ、なだらかに切り替える
  const steep = MathUtils.radToDeg(Math.atan2(-view.y, view.dot(ahead)));
  return { eye: UMBILICUS.clone().addScaledVector(axis, p.depth), axis, view, up: Y.clone().lerp(above, smooth(53, 76, steep)).normalize() };
}

/** 規定の姿勢を順に通る、なめらかな経路。どの値も、前後に通る値の間から外れない（区分的な 3 次式） */
export class Path {
  /** 4 つの値それぞれの、通る位置、値、傾き */
  private readonly lines: { at: number[]; value: number[]; slope: number[] }[];

  /** poses は位置 0、1、2…で通る姿勢、ways は途中の位置 at で通る値 */
  constructor(poses: readonly Pose[], ways: readonly ({ at: number } & Partial<Pose>)[] = []) {
    this.lines = KEYS.map((k) => {
      const knots = [...poses.map((p, i) => [i, p[k]] as const), ...ways.flatMap((w) => (w[k] === undefined ? [] : [[w.at, w[k]] as const]))].sort((a, b) => a[0] - b[0]), at = knots.map(([u]) => u), value: number[] = [];
      for (const [, v] of knots) value.push(k === 'yaw' || k === 'spin' ? near(v, value.at(-1) ?? v) : v);
      const slope = value.map((v, i) => { const h = at[i]! - (at[i - 1] ?? 0), g = (at[i + 1] ?? 0) - at[i]!, a = i ? (v - value[i - 1]!) / h : 0, b = i < value.length - 1 ? (value[i + 1]! - v) / g : 0; return a * b > 0 ? (3 * (h + g)) / ((2 * g + h) / a + (g + 2 * h) / b) : 0; });
      return { at, value, slope };
    });
  }

  /** 位置 u（0 が最初の姿勢）での姿勢 */
  pose(u: number): Pose {
    const [yaw, pitch, depth, spin] = this.lines.map(({ at, value, slope }) => {
      const k = Math.max(0, Math.min(at.length - 2, at.findLastIndex((v) => v <= u))), j = Math.min(at.length - 1, k + 1), h = Math.max(1e-9, at[j]! - at[k]!), t = MathUtils.clamp((u - at[k]!) / h, 0, 1), t2 = t * t, t3 = t2 * t;
      return (2 * t3 - 3 * t2 + 1) * value[k]! + (t3 - 2 * t2 + t) * h * slope[k]! + (3 * t2 - 2 * t3) * value[j]! + (t3 - t2) * h * slope[j]!;
    }) as [number, number, number, number];
    return { yaw, pitch, depth, spin };
  }
}

/** 術式の規定の経路。位置 0 が、始めに映すトロッカー、k + 1 が、手順 k の規定視野 */
export const route = ({ intro, steps, moves }: Procedure, tall: boolean): Path => new Path([intro.pose, ...steps.map((s) => (tall ? s.tall : undefined) ?? s.pose)], moves.flatMap(({ way = [] }, k) => way.map(({ s, ...pose }) => ({ at: k + 1 + s, ...pose }))));

/** 鏡筒を置いてよい所か */
export type Room = (s: Sightline, depth: number) => boolean;

export class Scope {
  readonly camera = new PerspectiveCamera(FOV, 1, 0.1, 160);
  /** 画面の中央に写る組織までの距離（cm） */
  distance = 8;
  private at: Pose = { yaw: 180, pitch: 30, depth: 8, spin: 0 };
  /** 利用者が動かしている間の姿勢。null なら、規定の経路に従う */
  private own: Pose | null = null;
  /** 規定の経路からのずれと、戻り始めてからの時間（秒）、途中で鏡筒を引く長さ（cm） */
  private off: { by: Pose; age: number; back: number } | null = null;
  private wheeled = 0;
  private readonly held = new Map<number, { x: number; y: number }>();
  private readonly canvas: HTMLElement;
  private readonly room: () => Room | null;
  /** 操作されたとき。false を返せば、その操作は受け付けない */
  private readonly touched: () => boolean;
  /** 画面の中央に写る面までの距離を返す */
  private readonly reach: () => number | null;

  constructor(canvas: HTMLElement, { room, touched, reach }: { room: () => Room | null; touched: () => boolean; reach: () => number | null }) {
    this.canvas = canvas;
    this.room = room;
    this.touched = touched;
    this.reach = reach;
    canvas.addEventListener('pointerdown', (e) => { canvas.setPointerCapture(e.pointerId); this.held.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (this.touched() && this.held.size === 1) this.measure(); });
    canvas.addEventListener('pointermove', (e) => { this.move(e); });
    for (const k of ['pointerup', 'pointercancel'] as const) canvas.addEventListener(k, (e) => { this.held.delete(e.pointerId); });
    canvas.addEventListener('wheel', (e) => { e.preventDefault(); this.wheel(e); }, { passive: false });
    canvas.addEventListener('contextmenu', (e) => { e.preventDefault(); });
    // Safari のトラックパッドのピンチとひねり
    let last = { scale: 1, rotation: 0 };
    for (const k of ['gesturestart', 'gesturechange']) canvas.addEventListener(k, (e) => {
      e.preventDefault();
      const { scale, rotation } = e as Event & typeof last;
      if (k === 'gesturestart') this.measure(); else if (!this.held.size && this.touched()) { this.push(last.scale / scale); this.roll(rotation - last.rotation); }
      last = { scale, rotation };
    });
    this.place(this.at);
  }

  get pose(): Pose { return this.at; }
  /** 利用者が視野を動かしたままか */
  get loose(): boolean { return this.own !== null; }
  /** 規定の視野へ戻っている途中か */
  get returning(): boolean { return this.off !== null; }

  /** 規定の姿勢 base に、利用者が動かしたぶんを加えて、カメラを置く。dt は、前のコマからの時間（秒） */
  follow(base: Pose, dt: number): void {
    if (this.off) {
      const { by, back } = this.off, age = (this.off.age += dt), left = 1 - smooth(0, RETURN, age);
      if (left <= 0) this.off = null;
      this.place({ yaw: base.yaw + by.yaw * left, pitch: base.pitch + by.pitch * left, depth: base.depth + by.depth * left - 4 * back * left * (1 - left), spin: base.spin + by.spin * left });
    } else this.place(this.own ?? base);
  }

  /** 規定の姿勢 base へ戻り始める。soon なら、すぐに戻す */
  home(base: Pose, soon = false): void {
    if (this.own && !soon) {
      const { own } = this, by = { yaw: near(own.yaw, base.yaw) - base.yaw, pitch: own.pitch - base.pitch, depth: own.depth - base.depth, spin: near(own.spin, base.spin) - base.spin };
      this.off = { by, age: 0, back: this.detour(base, by) };
    }
    this.own = null;
    if (soon) { this.off = null; this.place(base); }
  }

  /** 消していた臓器が戻るなどして、いまの姿勢が組織に当たるようになったら、当たらなくなるまで鏡筒を引く。引いても当たるなら、規定の姿勢へ戻る */
  settle(base: Pose): void {
    if (!this.own || this.ok(this.own)) return;
    for (let depth = this.own.depth - 0.5; depth >= LIMIT.depth[0]; depth -= 0.5) if (this.ok({ ...this.own, depth })) { this.own = { ...this.own, depth }; return; }
    this.home(base);
  }

  /** 戻る途中で組織に当たるときに、鏡筒をどれだけ引けばよいか */
  private detour(base: Pose, by: Pose): number {
    const hits = (back: number): number => { let n = 0; for (let i = 1; i < 10; i++) { const k = i / 10; if (!this.ok({ yaw: base.yaw + by.yaw * k, pitch: base.pitch + by.pitch * k, depth: base.depth + by.depth * k - 4 * back * k * (1 - k), spin: base.spin + by.spin * k })) n++; } return n; };
    let best = 0, least = hits(0);
    for (let back = 1; back <= 12 && least; back++) { const n = hits(back); if (n < least) { least = n; best = back; } }
    return best;
  }

  /** 画面の短い辺が、決まった角度を見込むようにする。縦長の画面でも、術野の横幅が切れない */
  fit(): void {
    const c = this.camera, w = this.canvas.clientWidth || 1, h = this.canvas.clientHeight || 1, half = Math.tan(MathUtils.degToRad(FOV / 2));
    c.aspect = w / h;
    c.fov = Math.min(100, MathUtils.radToDeg(2 * Math.atan(w < h ? (half * h) / w * PORTRAIT : half)));
    c.updateProjectionMatrix();
  }

  private place(p: Pose): void {
    const c = this.camera, { eye, view, up } = sightline(p);
    this.at = p;
    c.position.copy(eye);
    c.up.copy(up);
    c.lookAt(eye.add(view));
    c.updateMatrixWorld();
  }

  /** 組織までの距離を測り直す */
  measure(): void { this.distance = MathUtils.clamp(this.reach() ?? this.distance, 1, 40); }

  /** 鏡筒の全長とレンズが、組織にも鉗子にも当たらずに、腹腔の中にあるか */
  ok(p: Pose): boolean {
    if (p.depth < LIMIT.depth[0] || p.depth > LIMIT.depth[1] || p.pitch < LIMIT.pitch[0] || p.pitch > LIMIT.pitch[1]) return false;
    return this.room()?.(sightline(p), p.depth) ?? true;
  }

  /** 姿勢 p へ動かす。当たる所へは動かさずに false を返す */
  private attempt(p: Pose): boolean {
    if (!this.ok(p)) return false;
    this.own = p;
    this.off = null;
    return true;
  }

  private move(e: PointerEvent): void {
    const last = this.held.get(e.pointerId);
    if (!last) return;
    const dx = e.clientX - last.x, dy = e.clientY - last.y, other = [...this.held].find(([k]) => k !== e.pointerId)?.[1];
    last.x = e.clientX;
    last.y = e.clientY;
    if (!this.touched()) return;
    if (other) {
      const x = last.x - other.x, y = last.y - other.y, now = Math.hypot(x, y), before = Math.hypot(x - dx, y - dy);
      this.pivot(dx / 2, dy / 2);
      if (now > 1 && before > 1) { this.push(before / now); this.roll(near(MathUtils.radToDeg(Math.atan2(y, x) - Math.atan2(y - dy, x - dx)), 0)); }
    } else if (e.buttons === 2 || e.buttons === 4 || e.shiftKey) this.roll(dx * ROLL);
    else this.pivot(dx, dy);
  }

  private wheel(e: WheelEvent): void {
    if (!this.touched()) return;
    if (e.timeStamp - this.wheeled > PAUSE) this.measure();
    this.wheeled = e.timeStamp;
    if (!e.ctrlKey && Math.abs(e.deltaX) > 1.5 * Math.abs(e.deltaY)) this.roll(MathUtils.clamp(e.deltaX, -80, 80) * 0.6 * ROLL);
    else this.push(Math.exp(MathUtils.clamp(e.deltaY, -80, 80) * (e.ctrlKey ? 0.01 : 0.0022)));
  }

  /** 首振り：つまんだ組織が指に付いてくる向きに、支点のまわりに鏡筒を振る。端では、端に沿った向きにだけ動く */
  pivot(dx: number, dy: number): void {
    const turn = MathUtils.degToRad(TURN * (this.distance / (this.distance + this.at.depth))), n = Math.max(1, Math.ceil((Math.hypot(dx, dy) * turn * this.at.depth) / 0.25));
    for (let i = 0; i < n; i++) {
      const now = this.own ?? this.at, { axis, view } = sightline(now), right = view.clone().cross(Y).normalize(), up = right.clone().cross(view), a = axis.applyAxisAngle(up, (dx * turn) / n).applyAxisAngle(right, (dy * turn) / n);
      const pitch = MathUtils.clamp(MathUtils.radToDeg(Math.asin(MathUtils.clamp(-a.y, -1, 1))), ...LIMIT.pitch), yaw = near(MathUtils.radToDeg(Math.atan2(a.x, -a.z)), now.yaw);
      if (!this.attempt({ ...now, yaw, pitch }) && !this.attempt({ ...now, yaw }) && !this.attempt({ ...now, pitch })) return;
    }
  }

  /** 点 spot が画面の中央に来る、鏡筒の向き。深さと光学軸の回転は p のまま */
  private centre(p: Pose, spot: Vector3): Pose | null {
    let q = p;
    for (let i = 0; i < 30; i++) {
      const { eye, axis, view } = sightline(q), to = spot.clone().sub(eye), far = to.length(), miss = view.angleTo(to);
      if (miss < 1e-5) return q;
      const a = axis.applyAxisAngle(view.cross(to).normalize(), (miss * far) / (far + q.depth));
      q = { ...q, pitch: MathUtils.radToDeg(Math.asin(MathUtils.clamp(-a.y, -1, 1))), yaw: near(MathUtils.radToDeg(Math.atan2(a.x, -a.z)), q.yaw) };
    }
    return null;
  }

  /** 挿入と引き抜き：画面の中央の組織を保ったまま、そこまでの距離を ratio 倍にする */
  push(ratio: number): void {
    const { eye, view } = sightline(this.own ?? this.at), far = this.distance, spot = eye.addScaledVector(view, far), long = spot.distanceTo(UMBILICUS), next = MathUtils.clamp(far * ratio, 1, 40), n = Math.max(1, Math.ceil(Math.abs(next - far) / 0.25));
    for (let i = 1; i <= n; i++) {
      // 支点、レンズ、組織の三角形から、深さを求める
      const d = far + ((next - far) * i) / n, r = long * long - (d * Math.sin(LENS)) ** 2, q = r > 0 ? this.centre({ ...(this.own ?? this.at), depth: Math.sqrt(r) - d * Math.cos(LENS) }, spot) : null;
      if (!q || !this.attempt(q)) return;
      this.distance = d;
    }
  }

  /** 光学軸の回転：画面の中央の組織を保ったまま、angle（度）だけ回り込む */
  roll(angle: number): void {
    const { eye, view } = sightline(this.own ?? this.at), spot = eye.addScaledVector(view, this.distance), n = Math.max(1, Math.ceil(Math.abs(angle) / 3));
    for (let i = 0; i < n; i++) { const now = this.own ?? this.at, q = this.centre({ ...now, spin: now.spin + angle / n }, spot); if (!q || !this.attempt(q)) return; }
  }
}
