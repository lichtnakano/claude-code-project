// 描画の土台。変化があったときだけ描き、露出を内視鏡の自動調光のように合わせる。
import { Color, LinearSRGBColorSpace, NoToneMapping, Raycaster, Scene, Vector2, WebGLRenderer, WebGLRenderTarget } from 'three';
import type { ProcedureId, View } from '../types.ts';
import { Orbit } from './camera.ts';
import type { Light } from './material.ts';
import { loadModel, type Model } from './pack.ts';
import { textureSize } from './textures.ts';

/** 測光する画面の大きさと、画面の明るさの中央付近（60 パーセンタイル）に当てる光量 */
const METER = [40, 30] as const, KEY = 0.75;

export class Engine {
  readonly renderer: WebGLRenderer;
  readonly orbit: Orbit;
  model: Model | null = null;
  private readonly scene = new Scene();
  private readonly light: Light = { uEnergy: { value: 30 }, uFocus: { value: 10 } };
  private readonly meter = new WebGLRenderTarget(...METER);
  private readonly pixels = new Uint8Array(METER[0] * METER[1] * 4);
  private readonly ray = new Raycaster();
  private waiting = 0;
  private job = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = LinearSRGBColorSpace;      // 画面に出す値は、材質の中で決める
    this.renderer.toneMapping = NoToneMapping;
    this.scene.background = new Color(0x000000);
    this.scene.matrixWorldAutoUpdate = false;
    this.orbit = new Orbit(canvas, () => { this.invalidate(); }, () => this.reach());
    new ResizeObserver(() => { this.resize(); }).observe(canvas);
    this.resize();
  }

  /** 術式を読み込む。読み込みの途中で別の術式が選ばれたら、古いほうは捨てる */
  async open(id: ProcedureId, state: string, view: View): Promise<void> {
    const job = ++this.job, next = await loadModel(this.renderer, id, textureSize(), this.light);
    if (job !== this.job) { next.dispose(); return; }
    this.close();
    this.model = next;
    next.show(state);
    this.scene.add(next.root);
    this.orbit.set(view);
    this.expose(12);
    this.invalidate();
  }

  close(): void {
    if (!this.model) return;
    this.scene.remove(this.model.root);
    this.model.dispose();
    this.model = null;
  }

  invalidate(): void {
    this.waiting ||= requestAnimationFrame(() => { this.waiting = 0; this.draw(); });
  }

  private draw(): void {
    if (!this.model) return;
    this.light.uFocus.value = this.orbit.distance;
    if (this.expose(1)) this.invalidate();
    this.renderer.render(this.scene, this.orbit.camera);
  }

  /** 小さな画面に描いて明るさを測り、露出を近づける。まだ合っていなければ true */
  private expose(times: number): boolean {
    let gap = 0;
    for (let i = 0; i < times; i++) {
      this.renderer.setRenderTarget(this.meter);
      this.renderer.render(this.scene, this.orbit.camera);
      this.renderer.readRenderTargetPixels(this.meter, 0, 0, ...METER, this.pixels);
      const seen: number[] = [];
      for (let k = 0; k < this.pixels.length; k += 4) { const v = (0.2126 * this.pixels[k]! + 0.7152 * this.pixels[k + 1]! + 0.0722 * this.pixels[k + 2]!) / 255; if (v > 0.004) seen.push(v / (1.14 - v)); }
      seen.sort((a, b) => a - b);
      const level = seen[Math.floor(seen.length * 0.6)];
      if (level === undefined) break;
      gap = Math.log(KEY / level);
      this.light.uEnergy.value *= Math.exp(Math.max(-1.5, Math.min(1.5, gap)) * (times > 1 ? 0.9 : 0.35));
      if (Math.abs(gap) < 0.03) break;
    }
    this.renderer.setRenderTarget(null);
    return Math.abs(gap) > 0.03;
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
    if (this.model) { this.draw(); this.invalidate(); }
  }
}
