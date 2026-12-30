// 描画の土台。変化があったときだけ描き、露出を内視鏡の自動調光のように合わせる。
// 動いている間に描画が追いつかなければ解像度を下げ、止まったら元の解像度で描き直す。
import { Color, LinearSRGBColorSpace, NoToneMapping, Raycaster, Scene, Vector2, WebGLRenderer, WebGLRenderTarget } from 'three';
import type { ProcedureId, View } from '../types.ts';
import { Orbit } from './camera.ts';
import type { Light } from './material.ts';
import { DEPTH_LAYER, loadModel, type Model } from './pack.ts';
import { textureSize } from './textures.ts';

/** 測光する画面の大きさと、光量の目標。画面の 60 パーセンタイルを KEY に合わせ、90 パーセンタイルが PEAK を超えるときは、そちらを優先して暗くする（どちらも実写の分布から決めた） */
const METER = [40, 30] as const, KEY = 0.5, PEAK = 1.35;
/** 光量の初期値と、調整する範囲 */
const START = 30, DIMMEST = 0.5, BRIGHTEST = 2000;
/** 動いている間の解像度の段（1 が元の解像度）、段を下げる目安になる 1 コマの時間（ms）、1 回の判断に使うコマの数 */
const STEPS = [1, 0.8, 0.64, 0.5] as const, SLOW = 22, WATCH = 12;
/** 最後の操作から、この時間（ms）が過ぎたら止まったとみなす */
const REST = 160;

export class Engine {
  readonly renderer: WebGLRenderer;
  readonly orbit: Orbit;
  model: Model | null = null;
  /** 動いている間の解像度を、自動で調整するか */
  adaptive = true;
  private readonly scene = new Scene();
  private readonly light: Light = { uEnergy: { value: START }, uFocus: { value: 10 } };
  private readonly meter = new WebGLRenderTarget(...METER);
  private readonly pixels = new Uint8Array(METER[0] * METER[1] * 4);
  private readonly ray = new Raycaster();
  private readonly notice: (message: string) => void;
  private waiting = 0;
  private job = 0;
  private shown: { id: ProcedureId; state: string } | null = null;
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
  private reading: { sync: WebGLSync; energy: number } | null = null;
  private buffer: WebGLBuffer | null = null;
  private moved = false;
  private age = 0;

  /** notice には、描画が途切れたときと戻ったときの、画面に出す文を渡す（戻ったら空） */
  constructor(canvas: HTMLCanvasElement, notice: (message: string) => void = () => undefined) {
    this.notice = notice;
    this.renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = LinearSRGBColorSpace;      // 画面に出す値は、材質の中で決める
    this.renderer.toneMapping = NoToneMapping;
    this.scene.background = new Color(0x000000);
    this.scene.matrixWorldAutoUpdate = false;
    this.orbit = new Orbit(canvas, () => { this.touched = performance.now(); this.invalidate(); }, () => this.reach());
    this.orbit.camera.layers.enable(DEPTH_LAYER);
    canvas.addEventListener('webglcontextlost', () => { this.reading = this.buffer = null; this.notice('描画を復元しています'); });
    canvas.addEventListener('webglcontextrestored', () => { void this.revive(); });
    new ResizeObserver(() => { this.resize(); }).observe(canvas);
    this.resize();
  }

  /** 術式を読み込む。view が null なら、いまの視野のままにする。読み込みの途中で別の術式が選ばれたら、古いほうは捨てる */
  async open(id: ProcedureId, state: string, view: View | null): Promise<void> {
    const job = ++this.job, next = await loadModel(this.renderer, id, textureSize(), this.light);
    if (job !== this.job) { next.dispose(); return; }
    this.close();
    this.model = next;
    this.shown = { id, state };
    this.step = this.before = 0;
    this.fixed = false;
    next.show(state);
    this.scene.add(next.root);
    if (view) this.orbit.set(view);
    this.expose();
    this.invalidate();
  }

  close(): void {
    if (!this.model) return;
    this.scene.remove(this.model.root);
    this.model.dispose();
    this.model = null;
  }

  invalidate(): void {
    this.moved = true;
    this.request();
  }

  /** 動いている間の、解像度の段（1 が元の解像度） */
  get sharpness(): number { return STEPS[this.step]!; }
  /** 露出の調整が終わっているか（撮影や検査で、明るさが落ち着くのを待つために使う） */
  get settled(): boolean { return !this.moved && !this.reading && Math.abs(Math.log(this.goal / this.light.uEnergy.value)) <= 0.02; }

  private request(): void {
    this.waiting ||= requestAnimationFrame((now) => { this.waiting = 0; this.draw(now); });
  }

  /** WebGL のコンテキストが戻ったら、GPU から消えた形とテクスチャを読み込み直す */
  private async revive(): Promise<void> {
    if (!this.shown) return;
    try {
      await this.open(this.shown.id, this.shown.state, null);
      this.notice('');
    } catch (e) {
      this.notice('描画を復元できませんでした。ページを読み込み直してください');
      console.error(e);
    }
  }

  private draw(now: number): void {
    if (!this.model) return;
    // 1 コマに REST より長くかかる端末でも、前のコマのあとに操作があれば、動いているとみなす
    const moving = this.touched > this.last || now - this.touched < REST, { uEnergy, uFocus } = this.light, spent = Math.min(100, now - this.last);
    this.last = now;
    clearTimeout(this.rest);
    if (moving && this.adaptive) {
      requestAnimationFrame((next) => { this.pace(next - now); });
      if (this.step) this.rest = window.setTimeout(() => { this.request(); }, REST + 10);
    }
    this.scale(moving && this.adaptive ? STEPS[this.step]! : 1);
    this.collect();
    const far = Math.log(this.goal / uEnergy.value);
    uEnergy.value *= Math.exp(far * (1 - Math.exp(-spent / 120)));
    uFocus.value = this.orbit.distance;
    if (this.moved && !this.reading && ++this.age > 3) this.measure();
    this.renderer.render(this.scene, this.orbit.camera);
    if (this.moved || this.reading || Math.abs(far) > 0.02) this.request();
  }

  private scale(share: number): void {
    const ratio = Math.min(devicePixelRatio, 2) * share;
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

  /** 測光用の小さな画面に描く。画素が少ないので、奥行きだけを先に描く手間は省く */
  private sense(): void {
    const { camera } = this.orbit;
    camera.layers.disable(DEPTH_LAYER);
    this.renderer.setRenderTarget(this.meter);
    this.renderer.render(this.scene, camera);
    camera.layers.enable(DEPTH_LAYER);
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

  /** 最初の画面の露出を、その場で合わせる */
  private expose(): void {
    const { uEnergy } = this.light;
    uEnergy.value = START;
    for (let i = 0; i < 12; i++) {
      this.sense();
      this.renderer.readRenderTargetPixels(this.meter, 0, 0, ...METER, this.pixels);
      const gap = this.gap();
      uEnergy.value *= Math.exp(0.9 * gap);
      if (Math.abs(gap) < 0.03) break;
    }
    this.renderer.setRenderTarget(null);
    this.goal = uEnergy.value;
  }

  /** 測光を始める。GPU の処理を待つと描画が滞るので、結果はあとのコマで受け取る */
  private measure(): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    this.moved = false;
    this.age = 0;
    this.sense();
    if (!this.buffer) { this.buffer = gl.createBuffer(); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, this.buffer); gl.bufferData(gl.PIXEL_PACK_BUFFER, this.pixels.length, gl.STREAM_READ); }
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, this.buffer);
    gl.readPixels(0, 0, ...METER, gl.RGBA, gl.UNSIGNED_BYTE, 0);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    this.renderer.setRenderTarget(null);
    this.reading = sync && { sync, energy: this.light.uEnergy.value };
  }

  private collect(): void {
    const r = this.reading;
    if (!r) return;
    const gl = this.renderer.getContext() as WebGL2RenderingContext, state = gl.clientWaitSync(r.sync, 0, 0);
    if (state === gl.TIMEOUT_EXPIRED) return;
    gl.deleteSync(r.sync);
    this.reading = null;
    if (state === gl.WAIT_FAILED) return;
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, this.buffer);
    gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, this.pixels);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    const gap = this.gap();
    this.goal = Math.max(DIMMEST, Math.min(BRIGHTEST, r.energy * Math.exp(gap)));
    if (Math.abs(gap) > 1) this.moved = true;      // 白飛びや黒つぶれで測りきれなかったときは、もう一度測る
  }

  /** 画面の中央に写る面までの距離 */
  private reach(): number | null {
    if (!this.model) return null;
    this.ray.setFromCamera(new Vector2(0, 0), this.orbit.camera);
    const hits = this.ray.intersectObjects(this.model.root.children.filter((c) => c.visible).map((c) => c.children[1]!), false);
    return hits[0]?.distance ?? null;
  }

  private resize(): void {
    const c = this.renderer.domElement;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.setSize(c.clientWidth, c.clientHeight, false);
    this.orbit.fit();
    if (this.model) { this.draw(performance.now()); this.invalidate(); }
  }
}
