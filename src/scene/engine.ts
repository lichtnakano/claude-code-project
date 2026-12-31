// 描画の土台。変化があったときだけ描き、露出を内視鏡の自動調光のように合わせる。
// 動いている間に描画が追いつかなければ解像度を下げ、止まったら元の解像度で描き直す。
import { Color, LinearSRGBColorSpace, NoToneMapping, Raycaster, Scene, Vector2, Vector3, WebGLRenderer, WebGLRenderTarget, type PerspectiveCamera } from 'three';
import type { Look, Pose, Procedure, Step, StructureId } from '../types.ts';
import { Cavity } from './cavity.ts';
import { Clock } from './clock.ts';
import { Flow } from './flow.ts';
import { GRIP, GRIPS, newLight, SCREEN_LAYER } from './material.ts';
import { loadModel, type Model, type Moment } from './pack.ts';
import { Probe } from './probe.ts';
import { Rig } from './rig.ts';
import { Path, Scope, sightline, UMBILICUS, type Room } from './scope.ts';
import { Sight, type Field } from './sight.ts';
import { textureSize } from './textures.ts';

/** 測光する画面の大きさと、光量の目標。画面の 60 パーセンタイルを KEY に合わせ、90 パーセンタイルが PEAK を、95 パーセンタイルが GLARE を超えるときは、そちらを優先して暗くする（どれも実写の分布から決めた） */
const METER = [40, 30] as const, KEY = 0.5, PEAK = 1.35, GLARE = 2.3;
/** 光量の初期値と、調整する範囲 */
const START = 30, DIMMEST = 0.5, BRIGHTEST = 2000;
/** 動いている間の解像度の段（1 が元の解像度）、段を下げる目安になる 1 コマの時間（ms）、1 回の判断に使うコマの数 */
const STEPS = [1, 0.8, 0.64, 0.5] as const, SLOW = 22, WATCH = 12;
/** 最後の操作から、この時間（ms）が過ぎたら止まったとみなす */
const REST = 160;
/** 臓器の表示を切り替えるときの時間（秒）と、1 コマに進める時間の上限（秒） */
const FADE = 0.35, LONGEST = 0.25;
/** 動きを減らす設定のときに、視野の動きにかける時間の倍率 */
const SLOWER = 1.8;
/** 術式を開いてから、トロッカーを間近に映しておく時間（秒）と、操作されたときに手順 1 の視野へ移る時間（秒） */
const HOLD = 0.6, SKIP = 0.35;
/** 鏡筒の動ける範囲を、覚えておく数 */
const KEPT = 12;
/** カニューレの先までの長さ（cm）と、鏡筒が組織に当たるかを調べる間隔（cm） */
const SLEEVE = 2.6, GAP = 0.3;
/** つまんだ組織のひだの半径（cm）と、ジョーの間へ寄せる割合 */
const FOLD = 1.15, SQUEEZE = 0.9;
/** 何も写らない所の色（画面の値）。フリーモードで群を消すと、奥に形のデータがない所に穴があくので、光の届かない組織の色にする */
const VOID = new Color(0.13, 0.065, 0.055);

/** 画面の側が受け取る知らせ */
export interface Watcher {
  /** 描画が途切れたときと戻ったときに、画面に出す文（戻ったら空） */
  notice?: (message: string) => void;
  /** 1 コマ描いたあと。moving は、視点か形が動いている間 */
  drawn?: (camera: PerspectiveCamera, moving: boolean) => void;
  /** 視点と形が止まったあとの、画面に写っている構造 */
  seen?: (field: Field) => void;
}

/** 術式の開き方。look があればフリーモードで、手順 step の視野と形のまま、この見せ方で描く */
export interface Opening { step: number; look?: Look | undefined; /** 手順 1 の前に、トロッカーを映す */ intro?: boolean }

export class Engine {
  readonly renderer: WebGLRenderer;
  readonly scope: Scope;
  model: Model | null = null;
  rig: Rig | null = null;
  flow: Flow | null = null;
  /** 動いている間の解像度を、自動で調整するか */
  adaptive = true;
  private readonly scene = new Scene();
  private readonly light = newLight(START);
  private readonly meter = new WebGLRenderTarget(...METER);
  private readonly pixels = new Uint8Array(METER[0] * METER[1] * 4);
  private readonly probe: Probe;
  private readonly sight: Sight;
  private readonly ray = new Raycaster();
  private readonly watcher: Watcher;
  private waiting = 0;
  /** 読み込みの通し番号と、その最中か。epoch は、WebGL のコンテキストが戻った回数 */
  private job = 0;
  private loading = false;
  private epoch = 0;
  private procedure: Procedure | null = null;
  /** 手順の位置と、規定の視野の経路（1 つ目は、始めに映すトロッカー）。gaze は視野の位置で、動きを減らす設定のときだけ、clock より遅れて進む */
  private clock = new Clock(() => 1, 0, [0, 0]);
  private gaze = this.clock;
  private path = new Path([{ yaw: 180, pitch: 30, depth: 8, spin: 0 }]);
  /** フリーモードでの見せ方。was から now へ、share の割合まで進んだ所 */
  private free: { was: Look; now: Look; share: number } | null = null;
  /** 器具とトロッカーを描くか */
  private armed = true;
  /** 術式を開いてから、露出が合うまで。この間は画面に描かない */
  private opening = false;
  /** 始めのトロッカーを映しておく、残りの時間（秒） */
  private hold = 0;
  /** 動きの、前のコマの時刻。止まっている間は null */
  private beat: number | null = null;
  /** 鏡筒の動ける範囲。状態と、消した構造の組ごとに 1 度だけ求める */
  private readonly cavities = new Map<string, Cavity>();
  /** 手の空いたときに進める、次の遷移の準備 */
  private idle: Generator<undefined> | null = null;
  private resting = 0;
  /** 写っている構造を調べ直すか */
  private stale = false;
  /** 最後に操作した時刻と、止まったあとに描き直す予約 */
  private touched = 0;
  private rest = 0;
  private last = 0;
  private step = 0;
  private before = 0;
  private fixed = false;
  private times: number[] = [];
  /** 露出の目標と、結果を待っている測光。moved は、最後に測ってから視野が変わったこと、age は、それからのコマの数を表す */
  private goal = START;
  private metered = START;
  private moved = false;
  private age = 0;

  constructor(canvas: HTMLCanvasElement, watcher: Watcher = {}) {
    this.watcher = watcher;
    this.renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = LinearSRGBColorSpace;      // 画面に出す値は、材質の中で決める
    this.renderer.toneMapping = NoToneMapping;
    this.probe = new Probe(this.renderer);
    this.sight = new Sight(this.renderer);
    this.scene.background = VOID;
    this.scene.matrixWorldAutoUpdate = false;
    this.scope = new Scope(canvas, { touched: () => this.touch(), reach: () => this.reach(), room: () => this.room() });
    this.scope.camera.layers.enable(SCREEN_LAYER);
    canvas.addEventListener('webglcontextlost', () => { this.probe.reset(); this.sight.reset(); this.watcher.notice?.('描画を復元しています'); });
    canvas.addEventListener('webglcontextrestored', () => { void this.revive(); });
    new ResizeObserver(() => { this.resize(); }).observe(canvas);
    this.resize();
  }

  /** 術式を読み込む。start が null なら、いまの手順と視野のままにする。読み込みの途中で別の術式が選ばれたら、古いほうは捨てて false を返す */
  async open(procedure: Procedure, start: Opening | null, progress?: (share: number) => void): Promise<boolean> {
    const job = ++this.job;
    this.loading = true;
    try {
      // 途中で WebGL のコンテキストが途切れて戻ったときは、GPU に送ったものが失われているので、初めから読み込む
      for (let epoch = -1; epoch !== this.epoch;) {
        epoch = this.epoch;
        const next = await loadModel(this.renderer, procedure.id, textureSize(), this.light, graspedIn(procedure), progress);
        if (job !== this.job) { next.dispose(); return false; }
        if (epoch !== this.epoch) continue;
        this.close();
        this.model = next;
        this.procedure = procedure;
        this.flow = new Flow(procedure, next);
        this.rig = new Rig(procedure.ports, this.light);
        this.rig.show(this.armed);
        this.scene.add(next.root, this.rig.root);
        this.step = this.before = 0;
        this.fixed = false;
        if (start) this.place(start);
        this.pose();
        this.scope.measure();
        this.opening = true;
        await this.expose(job);
        if (job !== this.job) return false;
      }
    } finally { if (job === this.job) this.loading = this.opening = false; }
    this.invalidate();
    return true;
  }

  close(): void {
    this.beat = null;
    this.idle = null;
    this.cavities.clear();
    if (this.rig) { this.scene.remove(this.rig.root); this.rig.dispose(); this.rig = null; }
    this.flow = null;
    if (!this.model) return;
    this.scene.remove(this.model.root);
    this.model.dispose();
    this.model = null;
  }

  /** 読み込んである術式を、start の手順、見せ方、規定の視野で描き直す */
  start(start: Opening): void {
    this.place(start);
    if (!this.model) return;      // 描画の復元中。読み込みが終わったときに、この手順で描く
    this.pose();
    this.invalidate();
  }

  private place({ step, look, intro = false }: Opening): void {
    const { steps } = this.procedure!, first = intro && step === 0 && !look;
    this.free = look ? { was: look, now: look, share: 1 } : null;
    const time = (k: number): number => this.flow?.time(k) ?? 1, last = steps.length - 1, from = first ? -1 : Math.min(step, last);
    this.clock = new Clock(time, from, [-1, last]);
    this.gaze = matchMedia('(prefers-reduced-motion: reduce)').matches ? new Clock((k) => SLOWER * time(k), from, [-1, last]) : this.clock;
    this.hold = first ? HOLD : 0;
    this.beat = null;
    this.route();
    this.scope.home(this.course(), true);
  }

  /** 手順 step へ動き始める。動いている途中なら、いまの位置と速度から続ける */
  go(step: number): void {
    this.hold = 0;
    this.move(step);
    this.home();
  }

  private move(step: number, within?: number): void { for (const c of new Set([this.clock, this.gaze])) c.go(step, within); }

  /** 手順の位置 u の場面へ、途中を飛ばして移る（作図と検査に使う） */
  seek(u: number): void {
    this.hold = 0;
    for (const c of [this.clock, this.gaze]) c.set(u);
    this.scope.home(this.course(), true);
    this.pose();
    this.scope.measure();
    this.invalidate();
  }

  /** フリーモードで、見せ方を切り替える */
  look(look: Look): void {
    if (!this.free) return;
    this.free = { was: this.free.now, now: look, share: 0 };
    this.scope.settle(this.course());
    this.invalidate();
  }

  /** 器具とトロッカーを、描くか消すか */
  arm(on: boolean): void {
    this.armed = on;
    this.rig?.show(on);
    this.scope.settle(this.course());
    this.invalidate();
  }

  /** 回転つまみなどで、光学軸を angle（度）だけ回す */
  roll(angle: number): void { if (this.touch()) this.scope.roll(angle); }

  /** 規定の視野へ戻る */
  home(): void {
    this.scope.home(this.course());
    this.invalidate();
  }

  invalidate(): void {
    this.moved = this.stale = true;
    this.request();
  }

  /** いまの手順の位置 */
  get at(): number { return this.clock.u; }
  /** 動いている間の、解像度の段（1 が元の解像度） */
  get sharpness(): number { return STEPS[this.step]!; }
  /** 視野か形が動いているか */
  get moving(): boolean { return this.clock.running || this.gaze.running || this.hold > 0 || (this.free?.share ?? 1) < 1 || this.scope.returning; }
  /** 露出の調整が終わっているか（撮影や検査で、明るさが落ち着くのを待つために使う） */
  get settled(): boolean { return !this.moving && !this.moved && !this.probe.busy && Math.abs(Math.log(this.goal / this.light.uEnergy.value)) <= 0.02; }

  /** 規定の視野の経路。画面の向きに合わせて選ぶ */
  private route(): void {
    const c = this.renderer.domElement, tall = c.clientHeight > c.clientWidth, { intro, steps } = this.procedure!;
    this.path = new Path([intro.pose, ...steps.map((s) => (tall ? s.tall : undefined) ?? s.pose)]);
  }

  /** いまの位置での、規定の姿勢 */
  private course(): Pose { return this.path.pose(this.gaze.u + 1); }

  /** 利用者が視野を動かし始めた。始めのトロッカーを映している間は、動かす代わりに、手順 1 の視野へ移る */
  private touch(): boolean {
    this.touched = performance.now();
    this.invalidate();
    if (!this.model || this.clock.u >= 0) return this.model !== null;
    if (this.clock.goal < 0 || this.hold > 0) { this.hold = 0; this.move(0, SKIP); }
    return false;
  }

  private request(): void {
    this.waiting ||= requestAnimationFrame((now) => { this.waiting = 0; this.draw(now); });
  }

  /** いまの位置と見せ方で、組織、器具、把持、鏡筒を置く */
  private pose(dt = 0): void {
    const { model, rig, flow, free, light } = this;
    if (!model || !rig || !flow) return;
    const { moment, acts } = flow.at(this.clock.u), shown: Moment = free ? { ...moment, look: free.was, next: free.now, s: free.share } : moment, held: StructureId[][] = [], grips: number[] = [];
    model.show(shown);
    for (const [id, { placing, spot, grip }] of acts) {
      rig.set(id, placing, spot);
      if (!grip || !this.armed || held.length >= GRIPS) continue;
      const toward = new Vector3(0, 0, 1).applyQuaternion(rig.turn(id)), apart = new Vector3(1, 0, 0).applyQuaternion(rig.turn(id));
      grips.push(...grip.at.toArray(), Math.max(1e-4, grip.height), ...toward.toArray(), FOLD, ...apart.toArray(), SQUEEZE * grip.close);
      held.push([...grip.ids]);
    }
    for (let i = 0; i < 4 * GRIPS * GRIP; i++) light.uGrip.value[i] = grips[i] ?? 0;
    model.hold(held);
    rig.update();
    this.scope.follow(this.course(), dt);
    this.renderer.domElement.dataset.at = this.clock.u.toFixed(4);
  }

  /** 止まっている間に、隣の手順へ動くための準備を進める */
  private rehearse(): void {
    clearTimeout(this.resting);
    const { model, flow } = this;
    if (!model || !flow || this.free) return;
    if (!this.idle) { const { states, looks } = flow.near(Math.round(this.clock.u)); this.idle = model.prepare(states, looks); }
    const work = (): void => {
      if (this.moving || this.model !== model || !this.idle) return;
      const from = performance.now();
      while (performance.now() - from < 6) if (this.idle.next().done) { this.idle = null; this.range(); return; }
      this.resting = window.setTimeout(work, 12);
    };
    this.resting = window.setTimeout(work, 60);
  }

  /** WebGL のコンテキストが戻ったら、GPU から消えた形とテクスチャを読み込み直す */
  private async revive(): Promise<void> {
    this.epoch++;
    if (this.model) this.scene.remove(this.model.root);
    if (this.rig) this.scene.remove(this.rig.root);
    this.model = this.rig = this.flow = this.idle = null;      // GPU に置いたものは残っていないので、dispose は要らない
    if (!this.procedure || this.loading) return;
    try {
      if (await this.open(this.procedure, null)) this.watcher.notice?.('');
    } catch (e) {
      this.watcher.notice?.('描画を復元できませんでした。ページを読み込み直してください');
      console.error(e);
    }
  }

  private draw(now: number): void {
    if (!this.model || this.opening || !this.renderer.domElement.clientWidth) return;      // 画面から隠している間も描かない
    if (this.moving) this.advance(now); else this.scope.follow(this.course(), 0);
    // 1 コマに REST より長くかかる端末でも、前のコマのあとに操作があれば、動いているとみなす
    const moving = this.moving || this.touched > this.last || now - this.touched < REST, { uEnergy, uFocus } = this.light, spent = Math.min(100, now - this.last);
    this.last = now;
    clearTimeout(this.rest);
    if (moving && this.adaptive) requestAnimationFrame((next) => { this.pace(next - now); });
    if (moving) this.rest = window.setTimeout(() => { this.request(); }, REST + 10);
    this.scale(moving && this.adaptive ? STEPS[this.step]! : 1);
    this.collect();
    const far = Math.log(this.goal / uEnergy.value);
    uEnergy.value *= Math.exp(far * (1 - Math.exp(-spent / 120)));
    uFocus.value = this.scope.distance;
    if (this.moved && !this.probe.busy && ++this.age > 3) this.measure();
    this.renderer.render(this.scene, this.scope.camera);
    this.watcher.drawn?.(this.scope.camera, moving);
    if (this.watcher.seen) this.identify(moving);
    if (this.moved || this.probe.busy || this.sight.busy || this.moving || Math.abs(far) > 0.02) this.request(); else this.rehearse();
  }

  /** 動きを 1 コマ進める */
  private advance(now: number): void {
    const dt = this.beat === null ? 0 : Math.min(LONGEST, (now - this.beat) / 1000), { free } = this;
    this.beat = now;
    this.idle = null;
    if (this.hold > 0) { this.hold -= dt; if (this.hold <= 0) { this.hold = 0; this.move(0); } }
    for (const c of new Set([this.clock, this.gaze])) c.tick(dt);
    if (free) free.share = Math.min(1, free.share + dt / FADE);
    this.pose(dt);
    this.moved = this.stale = true;
    if (this.moving) return;
    this.beat = null;
    this.touched = now;
    this.scope.measure();
  }

  /** 止まったあとに、画面に写っている構造を調べる */
  private identify(moving: boolean): void {
    const c = this.renderer.domElement, field = this.sight.read();
    if (field && !this.stale) this.watcher.seen?.(field);
    if (moving || !this.stale || this.sight.busy || !this.model) return;
    this.stale = false;
    this.sight.look(this.scene, this.scope.camera, this.model, c.clientWidth, c.clientHeight);
  }

  private scale(share: number): void {
    const ratio = Math.min(devicePixelRatio, 2) * share;
    this.light.uPixel.value = ratio;
    if (Math.abs(this.renderer.getPixelRatio() - ratio) > 1e-3) this.renderer.setPixelRatio(ratio);
  }

  /** 1 コマの時間から、動いている間の解像度の段を決める。下げても速くならなければ（省電力などで上限が決まっているとき）元の段へ戻し、以後は変えない */
  private pace(ms: number): void {
    if (this.fixed || ms > 1000) return;
    this.times.push(ms);
    if (this.times.length < WATCH) return;
    const middle = this.times.sort((a, b) => a - b)[WATCH >> 1]!;
    this.times = [];
    if (this.before && middle > 0.92 * this.before) { this.step--; this.fixed = true; return; }
    this.before = 0;
    if (middle > SLOW && this.step < STEPS.length - 1) { this.before = middle; this.step++; }
  }

  /** 測光用の小さな画面に描く。奥行きだけを先に描く手間は、画素が少ないので省く。作図の線・範囲と、画素の幅で引く強調の縁取りは、明るさに数えない */
  private sense(): void {
    const { camera } = this.scope, { uPixel } = this.light, pixel = uPixel.value;
    camera.layers.disable(SCREEN_LAYER);
    uPixel.value = 1e-3;
    this.scene.background = null;
    this.renderer.setRenderTarget(this.meter);
    this.renderer.render(this.scene, camera);
    this.scene.background = VOID;
    uPixel.value = pixel;
    camera.layers.enable(SCREEN_LAYER);
  }

  /** 読み取った画素の明るさと、目標との差（対数） */
  private gap(): number {
    const seen: number[] = [], p = this.pixels;
    for (let k = 0; k < p.length; k += 4) { const v = (0.2126 * p[k]! + 0.7152 * p[k + 1]! + 0.0722 * p[k + 2]!) / 255; if (v > 0.004) seen.push(v / (1.14 - v)); }
    if (!seen.length) return 0;
    seen.sort((a, b) => a - b);
    const at = (part: number): number => seen[Math.floor(seen.length * part)]!;
    return Math.max(-1.5, Math.min(1.5, -Math.log(Math.max(at(0.6) / KEY, at(0.9) / PEAK, at(0.95) / GLARE))));
  }

  /** 最初の画面の露出を合わせる。測るたびに結果を次のコマまで待つので、合うまでに数コマかかる。待つ間に別の術式が開かれたら、やめる */
  private async expose(job: number): Promise<void> {
    const { uEnergy } = this.light;
    uEnergy.value = START;
    this.probe.reset();
    for (let i = 0; i < 12; i++) {
      this.sense();
      this.probe.start(...METER);
      this.renderer.setRenderTarget(null);
      while (this.probe.busy && !this.probe.poll(this.pixels)) {
        await new Promise((next) => { requestAnimationFrame(next); });
        if (job !== this.job) return;
      }
      const gap = this.gap();
      uEnergy.value *= Math.exp(0.9 * gap);
      if (Math.abs(gap) < 0.03) break;
    }
    this.goal = uEnergy.value;
  }

  /** 測光を始める。結果は、あとのコマで受け取る */
  private measure(): void {
    this.moved = false;
    this.age = 0;
    this.metered = this.light.uEnergy.value;
    this.sense();
    this.probe.start(...METER);
    this.renderer.setRenderTarget(null);
  }

  private collect(): void {
    if (!this.probe.poll(this.pixels)) return;
    const gap = this.gap();
    this.goal = Math.max(DIMMEST, Math.min(BRIGHTEST, this.metered * Math.exp(gap)));
    if (Math.abs(gap) > 0.05) this.moved = true;      // いまの露出が目標から離れているほど測り方の誤差が大きいので、近づいてから、もう一度測る
  }

  /** 画面の中央に写る面までの距離 */
  private reach(): number | null {
    if (!this.model) return null;
    this.ray.setFromCamera(new Vector2(0, 0), this.scope.camera);
    return this.model.hit(this.ray);
  }

  /** 鏡筒を置いてよい所。レンズは、規定の視野から面を越えずに行ける所に限り、カニューレから先の鏡筒は、組織にも鉗子にも当たらないようにする */
  private room(): Room | null {
    const cavity = this.range(), { rig } = this, spot = new Vector3();
    if (!cavity || !rig) return null;
    return ({ eye, axis }, depth) => {
      if (!cavity.holds(eye) || !rig.clear(axis, depth)) return false;
      for (let d = SLEEVE; d < depth; d += GAP) if (!cavity.free(spot.copy(UMBILICUS).addScaledVector(axis, d))) return false;
      return true;
    };
  }

  /** いまの手順の形と見せ方で、レンズの動ける範囲 */
  private range(): Cavity | null {
    const { model, procedure } = this;
    if (!model || !procedure) return null;
    const step: Step = procedure.steps[Math.max(0, Math.round(this.clock.goal))]!, look = this.free?.now ?? step, key = [step.id, this.path.pose(procedure.steps.indexOf(step) + 1).depth, ...(look.hide ?? [])].join();
    let c = this.cavities.get(key);
    if (!c) {
      c = new Cavity(model.walls(step.state, look), model.root.scale.x, sightline(this.path.pose(procedure.steps.indexOf(step) + 1)).eye.toArray());
      if (this.cavities.size >= KEPT) this.cavities.delete(this.cavities.keys().next().value!);
      this.cavities.set(key, c);
    }
    return c;
  }

  private resize(): void {
    const c = this.renderer.domElement;
    if (!c.clientWidth || !c.clientHeight) return;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.setSize(c.clientWidth, c.clientHeight, false);
    this.scope.fit();
    if (!this.model) return;
    this.route();      // 画面の向きに合った規定の視野へ替える
    this.scope.settle(this.course());
    this.draw(performance.now());
    this.invalidate();
  }
}

/** 術式の中で、鉗子がつまむ構造 */
function graspedIn({ steps, moves }: Procedure): Set<StructureId> {
  const all = [...steps.flatMap((s) => s.tools), ...moves.flatMap((m) => m.keys ?? []).flatMap((k) => k.tools ?? [])];
  return new Set(all.flatMap((h) => (h.on ? [h.on, ...(h.with ?? [])] : [])));
}
