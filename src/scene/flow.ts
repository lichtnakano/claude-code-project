// 手順の流れ。手順の位置 u（整数が手順、小数が遷移の途中、−1 が、始めに映すトロッカー）だけから、組織の形、器具の姿勢、把持、見せ方を決める。
// どの値も u の連続な関数なので、途中で止めても、逆に戻しても、場面は飛ばない。
import { CatmullRomCurve3, Vector3 } from 'three';
import type { Hold, Look, PortId, Procedure, StructureId, ToolKind } from '../types.ts';
import type { Anchor, Model, Moment } from './pack.ts';
import type { Placing } from './rig.ts';

/** 遷移の始めに、器具が近づいてつかむまでの割合。このあと組織が動く。組織の動かない遷移では、器具だけがゆっくり動く */
const APPROACH = 0.3, ALONE = 0.75;
/** 始めに映すトロッカーから、手順 1 の視野までの時間（秒） */
const INTRO = 1.9;
/** 組織へ近づくときと、開閉を繰り返すときの、ジョーの開き（度） */
const WIDE = 42, BEAT = 30;
/** 器具が空中を動くときに、ポートの側へ引く高さ（動く距離に対する割合）。途中の組織をよける。短い動き（NEAR cm 未満）では引かない */
const HOP = 0.12, NEAR = [0.8, 2.5] as const;
/** つまんだ組織の頂点より、ジョーの先が奥へ入る深さ（引き上げる高さに対する割合） */
const DEEP = 0.75;

const DEGREE = Math.PI / 180, NONE: Look = {};
const JAWED: ReadonlySet<ToolKind> = new Set(['grasper', 'maryland', 'scissors', 'clipper', 'energy', 'driver']);
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
const ease = (a: number, b: number, v: number): number => { const t = b > a ? Math.max(0, Math.min(1, (v - a) / (b - a))) : v < a ? 0 : 1; return t * t * (3 - 2 * t); };
/** a から b まで、ゆっくり始まって速くなる 0〜1。器具を抜き差しするときに、視野に入っている先端の側をゆっくり動かす */
const lead = (a: number, b: number, v: number): number => Math.max(0, Math.min(1, (v - a) / (b - a))) ** 2;

/** つまんでいる所。height は引き上げる高さ、close はジョーの閉じ具合（0〜1） */
export interface Grip { port: PortId; at: Vector3; height: number; close: number; ids: readonly StructureId[] }
/** ポート 1 か所の場面。器具がなければ placing は null で、トロッカーは spot を向く */
export interface Act { placing: Placing | null; spot: Vector3; grip: Grip | null }
export interface Scene { moment: Moment; acts: ReadonlyMap<PortId, Act> }

/** ある場面での、器具 1 本の置き方 */
interface Stand {
  hold: Hold;
  /** 触れている点（on がなければ先端）と、その点が付いている頂点、頂点からのずれ */
  base: Vector3;
  anchor: Anchor | null;
  off: Vector3;
}

/** 手順か、手順の間の場面 */
interface Cue { at: number; state: string; /** 前の場面からここまでのうち、組織が動きはじめる所 */ from: number; stands: Map<PortId, Stand>; /** この場面を通り過ぎて、次の場面まで続けて動く器具のポート */ pass: readonly PortId[] }

/** 場面と場面の間 */
interface Span { a: Cue; b: Cue; /** 組織の動きの、始めと終わりの速さ */ slope: [number, number]; acts: Map<PortId, (r: number, t: number) => Act> }

export class Flow {
  readonly procedure: Procedure;
  private readonly model: Model;
  private readonly cues: Cue[] = [];
  private readonly spans: Span[] = [];

  constructor(procedure: Procedure, model: Model) {
    this.procedure = procedure;
    this.model = model;
    procedure.steps.forEach((step, k) => {
      const { keys = [], from } = procedure.moves[k - 1] ?? {};
      let { state, tools } = procedure.steps[k - 1] ?? step;
      const first = (next: string): number => (model.moves(state, next) ? APPROACH : ALONE);
      keys.forEach((key, i) => {
        const wait = key.from ?? (i ? 0 : first(key.state ?? state));
        state = key.state ?? state;
        tools = [...tools.filter((h) => !key.out?.includes(h.port) && !key.tools?.some((q) => q.port === h.port)).map(carry), ...(key.tools ?? [])];
        this.add(k - 1 + key.s, state, tools, wait, key.pass);
      });
      this.add(k, step.state, step.tools, k ? from ?? (keys.length ? 0 : first(step.state)) : 0);
    });
    const { cues } = this, moving = cues.slice(1).map((b, i) => model.moves(cues[i]!.state, b.state)), long = cues.slice(1).map((b, i) => (b.at - cues[i]!.at) * (1 - b.from));
    // 続けて動く区間の境目では、前後の区間の速さをそろえ、組織を止めない。手順では必ず止まる
    const speed = cues.map(({ at }, i) => (Number.isInteger(at) || !moving[i - 1] || !moving[i] || cues[i + 1]!.from > 0 ? 0 : 2 / (long[i - 1]! + long[i]!)));
    cues.slice(1).forEach((b, i) => { const a = cues[i]!, span: Span = { a, b, slope: [Math.min(3, speed[i]! * long[i]!), Math.min(3, speed[i + 1]! * long[i]!)], acts: new Map() }; for (const { id } of procedure.ports) span.acts.set(id, this.course(id, i)); this.spans.push(span); });
  }

  /** 位置 k から k + 1 への標準の時間（秒） */
  time = (k: number): number => (k < 0 ? INTRO : this.procedure.moves[k]?.time ?? 1);

  /** 手順 k と、その前後の遷移で使う状態と見せ方。先に計算しておくために使う */
  near(k: number): { states: string[]; looks: Look[] } {
    return { states: [...new Set(this.cues.filter(({ at }) => at >= k - 1 && at <= k + 1).sort((a, b) => Math.abs(a.at - k) - Math.abs(b.at - k)).map((c) => c.state))], looks: [k, k + 1, k - 1].flatMap((i) => this.procedure.steps[i] ?? []) };
  }

  /** 位置 u の場面 */
  at(u: number): Scene {
    const { steps } = this.procedure, k = Math.floor(u);
    if (u < 0) return { moment: { from: steps[0]!.state, to: steps[0]!.state, t: 0, look: NONE, next: steps[0]!, s: ease(0.4, 1, u + 1) }, acts: this.still(0) };
    if (u === k) return { moment: { from: steps[k]!.state, to: steps[k]!.state, t: 0, look: steps[k]!, next: steps[k]!, s: 1 }, acts: this.still(k) };
    const { a, b, slope: [m, n], acts } = this.spans.find((s) => u >= s.a.at && u < s.b.at)!, r = (u - a.at) / (b.at - a.at), x = Math.max(0, (r - b.from) / (1 - b.from)), t = (((m + n - 2) * x + 3 - 2 * m - n) * x + m) * x;
    return { moment: { from: a.state, to: b.state, t, look: steps[k]!, next: steps[k + 1]!, s: ease(0.05, 0.95, u - k) }, acts: new Map([...acts].map(([id, f]) => [id, f(r, t)])) };
  }

  /** 手順 k で止まっているときの器具 */
  private still(k: number): Map<PortId, Act> {
    const next = this.spans.find((s) => s.a.at === k), last = this.spans.find((s) => s.b.at === k);
    return new Map([...(next ?? last)!.acts].map(([id, f]) => [id, next ? f(0, 0) : f(1, 1)]));
  }

  private add(at: number, state: string, tools: readonly Hold[], from: number, pass: readonly PortId[] = []): void {
    const before = this.cues.at(-1)?.stands;
    this.cues.push({ at, state, from, pass, stands: new Map(tools.map((h) => [h.port, this.stand(h, state, before?.get(h.port))])) });
  }

  /** ポート id の器具の、i 番目の区間での動き。通り過ぎる場面では止めずに、前後の区間をまとめて 1 つの動きにする */
  private course(id: PortId, i: number): (r: number, t: number) => Act {
    const { cues } = this, stop = (c: Cue): boolean => !c.pass.includes(id), a = cues[i]!, b = cues[i + 1]!, first = cues.slice(0, i + 1).findLast(stop)!, last = cues.slice(i + 1).find(stop)!, f = this.act(id, first, last);
    if (first === a && last === b) return f;
    return (r) => { const x = (a.at + r * (b.at - a.at) - first.at) / (last.at - first.at); return f(x, ease(0, 1, x)); };
  }

  private stand(hold: Hold, state: string, before: Stand | undefined): Stand {
    const { model } = this, off = new Vector3(), { on } = hold.keep && before ? before.hold : hold;
    if (hold.keep) {
      if (!before) throw new Error(`${this.procedure.id}：${hold.port} の器具は、前の場面で何もつかんでいない`);
      const now = before.anchor && model.where(before.anchor, state), same = { ...hold, on, with: before.hold.with } as Hold;
      if (now || !before.anchor || !on) return { hold: same, base: now ? new Vector3(...now).add(before.off) : before.base, anchor: before.anchor, off: before.off };
      // 面が入れ替わったら、つまんでいる点のすぐ近くの頂点に付け替える
      const anchor = model.anchor(on, state, before.base.toArray())!;
      return { hold: same, base: before.base, anchor, off: before.base.clone().sub(new Vector3(...model.where(anchor, state)!)) };
    }
    const anchor = on ? model.anchor(on, state, hold.at) : null;
    if (on !== undefined && !anchor) throw new Error(`${this.procedure.id}：状態 ${state} に ${on} がない`);
    return { hold, base: new Vector3(...((anchor && model.where(anchor, state)) ?? hold.at)), anchor, off };
  }

  /** ポート id の器具の、場面 a から b までの動き */
  private act(id: PortId, a: Cue, b: Cue): (r: number, t: number) => Act {
    const port = new Vector3(...this.procedure.ports.find((p) => p.id === id)!.at), p = a.stands.get(id), q = b.stands.get(id), rest = this.rest(id, a), { from } = b;
    if (!p && !q) return () => ({ placing: null, spot: rest, grip: null });
    const where = (s: Stand, state: string): Vector3 => { const v = s.anchor && this.model.where(s.anchor, state); return v ? new Vector3(...v).add(s.off) : s.base; };
    const path = (s: Stand): ((t: number) => Vector3) => { const [x, y] = [where(s, a.state), where(s, b.state)]; return (t) => x.clone().lerp(y, t); };
    /** 組織を高さ height だけ引き上げてつまむときの、ジョーの先 */
    const tipOf = (base: Vector3, height: number): Vector3 => base.clone().addScaledVector(port.clone().sub(base).normalize(), (1 - DEEP) * height);
    const grip = (s: Stand, at: Vector3, height: number, close: number): Grip | null => (s.hold.grip && s.hold.on ? { port: id, at, height, close, ids: [s.hold.on, ...(s.hold.with ?? [])] } : null);
    const roll = (s: Stand): number => (s.hold.roll ?? 0) * DEGREE, open = (s: Stand): number => s.hold.open ?? 0, high = (s: Stand): number => s.hold.grip ?? 0, load = (s: Stand): number => (s.hold.spent ? 0 : 1);
    const place = (s: Stand, tip: Vector3, turn: number, wide: number, held: number, out = 0): Placing => ({ tool: s.hold.tool, tip, roll: turn, open: s.hold.tool === 'loop' ? wide / 100 : wide * DEGREE, load: held, out });
    /** 開閉の繰り返しで加わる開き */
    const beat = (s: Stand, r: number, start: number): number => (r > start ? BEAT * (0.5 - 0.5 * Math.cos((2 * Math.PI * (s.hold.beats ?? 0) * (r - start)) / (1 - start))) : 0);
    const arrive = q?.hold.on ? (from * 2) / 3 : 1, closed = q?.hold.on ? from : 1;

    if (q && p?.hold.tool === q.hold.tool) {
      if (q.hold.keep) {      // つまんだまま、組織と一緒に動く
        return (r, t) => { const base = p.base.clone().lerp(q.base, t), height = mix(high(p), high(q), t), tip = tipOf(base, height); return { placing: place(q, tip, mix(roll(p), roll(q), t), mix(open(p), open(q), t) + beat(q, r, from), load(p)), spot: tip, grip: grip(q, base, height, 1) }; };
      }
      // 放してから、次の所へ動く。空中の器具は組織と同じ速さで進め、ほかの器具のつかみ直しを組織が待っている間（from が半分より大きいとき）は、その時間を使って動く
      const was = path(p), will = path(q), wide = JAWED.has(q.hold.tool) && high(q) ? Math.max(WIDE, open(q)) : null, free = high(p) ? Math.max(0.12, 0.5 * arrive * (q.hold.on ? 1 : 0.3)) : 0, line = q.hold.via ? new CatmullRomCurve3([tipOf(p.base, high(p)), ...q.hold.via.map((v) => new Vector3(...v)), q.base], false, 'centripetal') : null;
      return (r, t) => {
        const grow = ease(from, from + 0.35 * (1 - from), r), height = high(q) * grow, end = tipOf(will(t), height), left = 1 - ease(0, free, r), start = tipOf(was(t), high(p) * left);
        const g = q.hold.on ? ease(0.6 * free, arrive, r) : high(p) ? ease(0.6 * free, 1, r) : from > 0.5 ? ease(0, 1, r) : t, tip = line ? line.getPointAt(g) : swing(port, start, end, g, HOP);
        const jaws = wide === null ? mix(open(p), open(q), g) : mix(mix(open(p), wide, ease(0, 0.6 * arrive, r)), open(q), ease(arrive, closed, r));
        return { placing: place(q, tip, mix(roll(p), roll(q), g), jaws + beat(q, r, q.hold.on ? closed : from), load(p)), spot: tip, grip: left > 0 && high(p) ? grip(p, was(t), high(p) * left, left) : grip(q, will(t), height, ease(arrive, closed, r)) };
      };
    }

    // 前の器具をトロッカーの中へ引き抜き、次の器具を入れる
    const start = p && high(p) ? 0.1 * (q ? arrive : 1) : 0, gone = q ? 0.46 * arrive : 0.75, enter = p ? 0.5 * arrive : 0, will = q ? path(q) : null, was = p ? path(p) : null, first = p ? tipOf(p.base, high(p)) : rest, goal = q ? tipOf(will!(0), 0) : first, turned = first.distanceTo(goal) > 0.01;
    return (r, t) => {
      const swung = turned ? ease(p ? start + 0.5 * (gone - start) : 0, enter + (p ? 0.4 : 0.55) * (arrive - enter), r) : 1;
      if (p && r < gone) {
        const left = 1 - ease(0, start, r), k = lead(start, gone, r), tip = q ? swing(port, tipOf(was!(t), high(p) * left), goal, swung, 0) : tipOf(was!(t), high(p) * left), jaws = JAWED.has(p.hold.tool) ? (start ? mix(open(p), 0.7 * WIDE, ease(0, start, r)) : open(p)) * (1 - ease(start, mix(start, gone, 0.45), r)) : open(p) * (1 - ease(start, mix(start, gone, 0.5), r));
        return { placing: place(p, tip, roll(p), jaws, load(p), k), spot: tip, grip: grip(p, was!(t), high(p) * left, left) };
      }
      if (!q || r <= enter) { const spot = swing(port, first, goal, swung, 0); return { placing: null, spot, grip: null }; }
      const k = lead(arrive, enter, r), grow = ease(from, from + 0.35 * (1 - from), r), height = high(q) * grow, end = tipOf(will!(t), height), tip = swung < 1 ? swing(port, first, end, swung, 0) : end, wide = JAWED.has(q.hold.tool) && high(q) ? Math.max(WIDE, open(q)) : open(q), out = ease(0.55, 0.05, k);
      return { placing: place(q, tip, roll(q), mix(wide, open(q), ease(arrive, closed, r)) * (r >= arrive ? 1 : 1 - ease(0.05, 0.5, k)) + beat(q, r, closed < 1 ? closed : arrive), r < 1 ? 1 : load(q), k), spot: tip, grip: out > 0 ? grip(q, will!(t), height, ease(arrive, closed, r)) : null };
    };
  }

  /** 器具を入れていないときに、トロッカーが向く点。前に使った所、なければ次に使う所 */
  private rest(id: PortId, cue: Cue): Vector3 {
    const { cues } = this, i = cues.indexOf(cue), used = (c: Cue): Stand | undefined => c.stands.get(id), s = used(cues.slice(0, i + 1).findLast(used) ?? cues.slice(i + 1).find(used) ?? cue);
    if (s) return s.base.clone();
    const port = this.procedure.ports.find((p) => p.id === id)!;
    return new Vector3(...port.inward).multiplyScalar(8).add(new Vector3(...port.at));
  }
}

/** 次の場面に書かれていない器具は、そのまま持ち続ける */
function carry(h: Hold): Hold {
  const { port, tool, on, keep, roll, open, grip, spent } = h, same = { port, tool, on, with: h.with, roll, open, grip, spent };
  return (on || keep ? { ...same, keep: true } : { ...same, at: h.at });
}

/** ポートから見た向きと深さで、2 点の間を補間する。hop を書けば、途中で少し引く */
function swing(port: Vector3, a: Vector3, b: Vector3, g: number, hop: number): Vector3 {
  if (g <= 0) return a.clone();
  if (g >= 1) return b.clone();
  const u = a.clone().sub(port), v = b.clone().sub(port), p = u.length(), q = v.length();
  return u.divideScalar(p).lerp(v.divideScalar(q), g).normalize().multiplyScalar(mix(p, q, g) - hop * ease(...NEAR, a.distanceTo(b)) * a.distanceTo(b) * Math.sin(Math.PI * g)).add(port);
}
