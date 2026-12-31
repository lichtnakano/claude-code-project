// 手順の位置 u を動かす時計。u は、整数が手順、小数が遷移の途中を表す。「次へ」「前へ」は行き先を変えるだけで、位置と速度は途切れない。

/** 逆向きに押されたときに、止まるまでの時間の上限（秒） */
const BRAKE = 0.15;
/** これより短い時間（秒）で止まることになるときは、次の遷移に入ってから止まる */
const SUDDEN = 0.06;
/** 残りが 1 手順より短いときの、時間の下限（秒） */
const LEAST = 0.35;

interface Plan { brake: boolean; t: number; /** 時間（秒） */ long: number; u: number; v: number; goal: number }

export class Clock {
  /** いまの位置、速度（手順／秒）、行き先 */
  u = 0;
  v = 0;
  goal = 0;
  /** 位置 k から k + 1 への標準の時間（秒） */
  private readonly time: (k: number) => number;
  /** 動ける範囲の両端 */
  private readonly first: number;
  private readonly last: number;
  private plan: Plan | null = null;

  constructor(time: (k: number) => number, u: number, [first, last]: readonly [number, number]) { this.time = time; this.u = this.goal = u; this.first = first; this.last = last; }

  get running(): boolean { return this.plan !== null; }

  /** 行き先を決める。within を渡すと、その時間（秒）以内に着く */
  go(goal: number, within = Infinity): void {
    const d = goal - this.u;
    this.goal = goal;
    if (this.v * d < 0 && Math.abs(this.v) > 1e-6) {
      // 逆向きに押されたら、いまいる遷移の中で止まってから折り返す。区切りがすぐ先にあって急に止まることになるときは、次の遷移に少し入ってから止まる
      const next = this.v > 0 ? Math.ceil(this.u - 1e-9) : Math.floor(this.u + 1e-9), near = Math.abs(next - this.u), stop = (room: number): number => Math.min(BRAKE, (1.9 * room) / Math.abs(this.v)), long = stop(near < 1e-6 || (stop(near) < SUDDEN && next > this.first && next < this.last) ? near + 1 : near);
      if (next <= this.first || next >= this.last) if (near < 1e-6) { this.v = 0; this.aim(within); return; }
      this.plan = { brake: true, t: 0, long, u: this.u, v: this.v, goal };
    } else this.aim(within);
  }

  /** 途中を飛ばして、位置 u に置く */
  set(u: number): void { this.u = this.goal = u; this.v = 0; this.plan = null; }

  /** いまの位置と速度から、行き先で止まる動きを決める */
  private aim(within = Infinity): void {
    const n = Math.abs(this.goal - this.u), speed = Math.abs(this.v);
    if (n < 1e-6) { this.set(this.goal); return; }
    // 1 手順なら標準の時間とし、残りが短ければその平方根に比例させる。続けて押されたときは、1.5 秒に、2 手順目から 0.4 秒ずつ足した時間に収める
    const all = this.between(this.u, this.goal), long = Math.min(within, n <= 1 ? Math.max(LEAST, (all / n) * Math.sqrt(n)) : Math.min(all, 1.5 + 0.4 * (n - 1)));
    this.plan = { brake: false, t: 0, long: speed > 1e-6 ? Math.min(long, (2.2 * n) / speed) : long, u: this.u, v: this.v, goal: this.goal };
  }

  private between(from: number, to: number): number {
    const a = Math.min(from, to), b = Math.max(from, to);
    let sum = 0;
    for (let k = Math.floor(a); k < b; k++) sum += this.time(k) * (Math.min(b, k + 1) - Math.max(a, k));
    return sum;
  }

  /** 時間を dt 秒だけ進める */
  tick(dt: number): void {
    const p = this.plan;
    if (!p) return;
    p.t = Math.min(p.long, p.t + dt);
    const s = p.t / p.long, b = p.v * p.long;
    if (p.brake) {
      this.u = p.u + b * (s - (s * s) / 2);
      this.v = p.v * (1 - s);
      if (s >= 1) { this.v = 0; this.aim(); }
      return;
    }
    // 始点の位置と速度、終点の位置（速度と加速度は 0）を満たす 5 次式
    const d = p.goal - p.u, A = 10 * d - 6 * b, B = -15 * d + 8 * b, C = 6 * d - 3 * b;
    this.u = Math.max(Math.min(p.u, p.goal), Math.min(Math.max(p.u, p.goal), p.u + b * s + A * s ** 3 + B * s ** 4 + C * s ** 5));      // 丸め誤差で行き先を越えないようにする
    this.v = (b + 3 * A * s * s + 4 * B * s ** 3 + 5 * C * s ** 4) / p.long;
    if (s >= 1) this.set(p.goal);
  }
}
