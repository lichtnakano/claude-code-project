// 描画の土台。変化があったときだけ描き、露出を内視鏡の自動調光のように合わせる。
// 動いている間に描画が追いつかなければ解像度を下げ、止まったら元の解像度で描き直す。
import { Color, LinearSRGBColorSpace, NoToneMapping, Raycaster, Scene, Vector2, WebGLRenderer, WebGLRenderTarget, type PerspectiveCamera } from 'three';
import type { Look, ProcedureId, View } from '../types.ts';
import { Orbit } from './camera.ts';
import { Cavity } from './cavity.ts';
import type { Light } from './material.ts';
import { loadModel, SCREEN_LAYER, type Model } from './pack.ts';
import { Probe } from './probe.ts';
import { Sight, type Field } from './sight.ts';
import { textureSize } from './textures.ts';

/** 測光する画面の大きさと、光量の目標。画面の 60 パーセンタイルを KEY に合わせ、90 パーセンタイルが PEAK を超えるときは、そちらを優先して暗くする（どちらも実写の分布から決めた） */
const METER = [40, 30] as const, KEY = 0.5, PEAK = 1.35;
/** 光量の初期値と、調整する範囲 */
const START = 30, DIMMEST = 0.5, BRIGHTEST = 2000;
/** 動いている間の解像度の段（1 が元の解像度）、段を下げる目安になる 1 コマの時間（ms）、1 回の判断に使うコマの数 */
const STEPS = [1, 0.8, 0.64, 0.5] as const, SLOW = 22, WATCH = 12;
/** 最後の操作から、この時間（ms）が過ぎたら止まったとみなす */
const REST = 160;
/** 手順や視野を切り替えるときに、視点と形が動く時間（ms）。視野を変えずに表示だけを切り替えるときは FADE */
const GLIDE = 850, FADE = 350;
/** 視点の動ける範囲を、覚えておく数 */
const KEPT = 12;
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

export class Engine {
  readonly renderer: WebGLRenderer;
  readonly orbit: Orbit;
  model: Model | null = null;
  /** 動いている間の解像度を、自動で調整するか */
  adaptive = true;
  private readonly scene = new Scene();
  private readonly light: Light = { uEnergy: { value: START }, uFocus: { value: 10 }, uMix: { value: 1 }, uPixel: { value: 1 } };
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
  private shown: { id: ProcedureId; look: Look; view: View | null } | null = null;
  /** 術式を開いてから、露出が合うまで。この間は画面に描かない */
  private opening = false;
  /** 切り替えの途中。始まりの時刻は、最初のコマで決める */
  private glide: { from: number | null; time: number } | null = null;
  /** 視点の動ける範囲。状態と、消した構造の組ごとに 1 度だけ求める */
  private readonly cavities = new Map<string, Cavity>();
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
    this.orbit = new Orbit(canvas, () => { this.touched = performance.now(); this.invalidate(); }, () => this.reach());
    this.orbit.camera.layers.enable(SCREEN_LAYER);
    this.orbit.cavity = () => this.cavity();
    canvas.addEventListener('webglcontextlost', () => { this.probe.reset(); this.sight.reset(); this.watcher.notice?.('描画を復元しています'); });
    canvas.addEventListener('webglcontextrestored', () => { void this.revive(); });
    new ResizeObserver(() => { this.resize(); }).observe(canvas);
    this.resize();
  }

  /** 術式を読み込む。look と view が null なら、いまの見せ方と視野のままにする。読み込みの途中で別の術式が選ばれたら、古いほうは捨てて false を返す */
  async open(id: ProcedureId, look: Look | null, view: View | null, progress?: (share: number) => void): Promise<boolean> {
    const job = ++this.job;
    this.loading = true;
    try {
      // 途中で WebGL のコンテキストが途切れて戻ったときは、GPU に送ったものが失われているので、初めから読み込む
      for (let epoch = -1; epoch !== this.epoch;) {
        epoch = this.epoch;
        const next = await loadModel(this.renderer, id, textureSize(), this.light, progress);
        if (job !== this.job) { next.dispose(); return false; }
        if (epoch !== this.epoch) continue;
        this.close();
        this.model = next;
        this.shown = { id, look: look ?? this.shown?.look ?? { state: next.states[0]! }, view: view ?? this.shown?.view ?? null };
        this.step = this.before = 0;
        this.fixed = false;
        next.look(this.shown.look);
        next.mix(1);
        this.scene.add(next.root);
        if (view) this.orbit.set(view); else this.orbit.measure();
        this.opening = true;
        await this.expose(job);
        if (job !== this.job) return false;
      }
    } finally { if (job === this.job) this.loading = this.opening = false; }
    this.invalidate();
    return true;
  }

  close(): void {
    this.glide = null;
    this.cavities.clear();
    if (!this.model) return;
    this.scene.remove(this.model.root);
    this.model.dispose();
    this.model = null;
  }

  /** 見せ方と視野を切り替える。view が null なら、いまの視野のまま。smooth が false のときと、動きを減らす設定のときは、すぐに切り替える */
  go(look: Look, view: View | null, smooth = true): void {
    if (!this.shown) return;
    this.shown = { ...this.shown, look, view: view ?? this.shown.view };
    if (!this.model) { if (view) this.orbit.set(view); return; }      // 描画の復元中。読み込みが終わったときに、この見せ方で描く
    this.model.look(look);
    if (!smooth || matchMedia('(prefers-reduced-motion: reduce)').matches) { this.glide = null; this.model.mix(1); if (view) this.orbit.set(view); this.invalidate(); return; }
    this.model.mix(0);
    if (view) this.orbit.aim(view);
    this.glide = { from: null, time: view ? GLIDE : FADE };
    this.invalidate();
  }

  /** 最後に指定した視野へ戻る */
  home(): void { if (this.shown?.view) this.go(this.shown.look, this.shown.view); }

  /** 見せ方を変えずに、視野だけをすぐに替える（画面の向きが変わったとき） */
  frame(view: View): void { if (this.shown) this.go(this.shown.look, view, false); }

  /** 次に使う見せ方と視野のために、法線と、視点の動ける範囲を先に計算しておく */
  prepare(look: Look, view: View): void {
    if (!this.model) return;
    this.model.prepare(look.state);
    this.range(this.model, look, view);
  }

  invalidate(): void {
    this.moved = this.stale = true;
    this.request();
  }

  /** 動いている間の、解像度の段（1 が元の解像度） */
  get sharpness(): number { return STEPS[this.step]!; }
  /** 露出の調整が終わっているか（撮影や検査で、明るさが落ち着くのを待つために使う） */
  get settled(): boolean { return !this.glide && !this.moved && !this.probe.busy && Math.abs(Math.log(this.goal / this.light.uEnergy.value)) <= 0.02; }

  private request(): void {
    this.waiting ||= requestAnimationFrame((now) => { this.waiting = 0; this.draw(now); });
  }

  /** WebGL のコンテキストが戻ったら、GPU から消えた形とテクスチャを読み込み直す */
  private async revive(): Promise<void> {
    this.epoch++;
    if (this.orbit.flying && this.shown?.view) this.orbit.set(this.shown.view);      // 移動の途中なら、行き先の視野にしておく
    this.glide = null;
    if (this.model) this.scene.remove(this.model.root);
    this.model = null;      // GPU に置いたものは残っていないので、dispose は要らない
    if (!this.shown || this.loading) return;
    try {
      if (await this.open(this.shown.id, null, null)) this.watcher.notice?.('');
    } catch (e) {
      this.watcher.notice?.('描画を復元できませんでした。ページを読み込み直してください');
      console.error(e);
    }
  }

  private draw(now: number): void {
    if (!this.model || this.opening || !this.renderer.domElement.clientWidth) return;      // 画面から隠している間も描かない
    if (this.glide) this.advance(now);
    // 1 コマに REST より長くかかる端末でも、前のコマのあとに操作があれば、動いているとみなす
    const moving = this.glide !== null || this.touched > this.last || now - this.touched < REST, { uEnergy, uFocus } = this.light, spent = Math.min(100, now - this.last);
    this.last = now;
    clearTimeout(this.rest);
    if (moving && this.adaptive) requestAnimationFrame((next) => { this.pace(next - now); });
    if (moving) this.rest = window.setTimeout(() => { this.request(); }, REST + 10);
    this.scale(moving && this.adaptive ? STEPS[this.step]! : 1);
    this.collect();
    const far = Math.log(this.goal / uEnergy.value);
    uEnergy.value *= Math.exp(far * (1 - Math.exp(-spent / 120)));
    uFocus.value = this.orbit.distance;
    if (this.moved && !this.probe.busy && ++this.age > 3) this.measure();
    this.renderer.render(this.scene, this.orbit.camera);
    this.watcher.drawn?.(this.orbit.camera, moving);
    if (this.watcher.seen) this.identify(moving);
    if (this.moved || this.probe.busy || this.sight.busy || this.glide || Math.abs(far) > 0.02) this.request();
  }

  /** 切り替えの途中の、形と視点を進める */
  private advance(now: number): void {
    const g = this.glide!, t = Math.min(1, (now - (g.from ??= now)) / g.time), e = t * t * (3 - 2 * t);
    this.model!.mix(e);
    this.orbit.fly(e);
    this.moved = this.stale = true;
    if (t === 1) { this.glide = null; this.touched = now; }
  }

  /** 止まったあとに、画面に写っている構造を調べる */
  private identify(moving: boolean): void {
    const c = this.renderer.domElement, field = this.sight.read();
    if (field && !this.stale) this.watcher.seen?.(field);
    if (moving || !this.stale || this.sight.busy || !this.model) return;
    this.stale = false;
    this.sight.look(this.scene, this.orbit.camera, this.model, c.clientWidth, c.clientHeight);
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
    const { camera } = this.orbit, { uPixel } = this.light, pixel = uPixel.value;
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
    return Math.max(-1.5, Math.min(1.5, -Math.log(Math.max(at(0.6) / KEY, at(0.9) / PEAK))));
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
    if (Math.abs(gap) > 1) this.moved = true;      // 白飛びや黒つぶれで測りきれなかったときは、もう一度測る
  }

  /** 画面の中央に写る面までの距離 */
  private reach(): number | null {
    if (!this.model) return null;
    this.ray.setFromCamera(new Vector2(0, 0), this.orbit.camera);
    return this.model.hit(this.ray);
  }

  /** いまの見せ方で、視点の動ける範囲。最後に指定した視野から、面を越えずに行ける所とする */
  private cavity(): Cavity | null { return this.model && this.shown?.view ? this.range(this.model, this.shown.look, this.shown.view) : null; }

  private range(model: Model, look: Look, view: View): Cavity {
    const key = [look.state, view.eye, ...(look.hide ?? [])].join();
    let c = this.cavities.get(key);
    if (!c) {
      c = new Cavity(model.walls(look), model.root.scale.x, view.eye);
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
    this.orbit.fit();
    if (this.model) { this.draw(performance.now()); this.invalidate(); }
  }
}
