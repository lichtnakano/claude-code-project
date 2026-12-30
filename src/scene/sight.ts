// 画面に写っている構造を調べる。画面を STEP 分の 1 に縮めて、色の代わりに構造の番号と距離を描き、読み取る。名札の位置を決めるために使う。
import { NearestFilter, WebGLRenderTarget, type PerspectiveCamera, type Scene, type WebGLRenderer } from 'three';
import { FAR } from './material.ts';
import { TRACE_LAYER, type Model } from './pack.ts';
import { Probe } from './probe.ts';

/** 1 画素が受け持つ画面の幅（px） */
export const STEP = 4;

/** 画素ごとの構造の番号（Model.names の順に 1 から。0 は何もない）と、視点からの距離（cm）。行は画面の上から並ぶ */
export interface Layer { number: Uint8Array; far: Float32Array }
export interface Field { width: number; height: number; /** 不透明な構造 */ solid: Layer; /** 半透明な構造と範囲。不透明な構造に隠れる所は 0 */ glass: Layer }

export class Sight {
  private readonly renderer: WebGLRenderer;
  private readonly probe: Probe;
  private target = blank();
  private pixels = new Uint8Array(0);

  constructor(renderer: WebGLRenderer) { this.renderer = renderer; this.probe = new Probe(renderer); }

  get busy(): boolean { return this.probe.busy; }

  /** width × height（px）の画面に写るものを描き、読み取りを始める。上半分に不透明なもの、下半分に半透明なものを描く */
  look(scene: Scene, camera: PerspectiveCamera, model: Model, width: number, height: number): void {
    const w = Math.max(1, Math.round(width / STEP)), h = Math.max(1, Math.round(height / STEP)), { target } = this, layers = camera.layers.mask;
    if (target.width !== w || target.height !== 2 * h) { target.setSize(w, 2 * h); this.pixels = new Uint8Array(8 * w * h); }
    target.scissorTest = true;
    camera.layers.set(TRACE_LAYER);
    for (const pass of [0, 1] as const) {
      model.trace(pass);
      target.viewport.set(0, pass * h, w, h);
      target.scissor.set(0, pass * h, w, h);
      this.renderer.setRenderTarget(target);
      this.renderer.render(scene, camera);
    }
    this.probe.start(w, 2 * h);
    this.renderer.setRenderTarget(null);
    camera.layers.mask = layers;
  }

  /** 結果が届いていれば返す */
  read(): Field | null {
    if (!this.probe.poll(this.pixels)) return null;
    const width = this.target.width, height = this.target.height / 2, p = this.pixels;
    const [solid, glass] = [0, 1].map((pass): Layer => {
      const number = new Uint8Array(width * height), far = new Float32Array(width * height);
      for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
        const i = y * width + x, q = 4 * ((pass * height + height - 1 - y) * width + x);
        number[i] = p[q]!;
        far[i] = ((p[q + 1]! + p[q + 2]! / 255) / 255) * FAR;
      }
      return { number, far };
    }) as [Layer, Layer];
    return { width, height, solid, glass };
  }

  /** WebGL のコンテキストが途切れたときに、描画先を作り直す */
  reset(): void { this.probe.reset(); this.target = blank(); }
}

const blank = (): WebGLRenderTarget => new WebGLRenderTarget(1, 1, { minFilter: NearestFilter, magFilter: NearestFilter });
