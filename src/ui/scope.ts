// 3D の画面。内視鏡の視野と名札、下のバー。ガイドモードとフリーモードで同じ描画を使う。
import { viewOf } from '../procedures/index.ts';
import { Engine } from '../scene/engine.ts';
import type { Frame, Look, Procedure } from '../types.ts';
import { find } from './dom.ts';
import { Free } from './free.ts';
import { Guide } from './guide.ts';
import { Labels } from './labels.ts';
import { nameOf, type Route } from './route.ts';
import { posterOf } from './title.ts';

export class Scope {
  private readonly field = find('#field', HTMLElement);
  private readonly canvas = find('#view', HTMLCanvasElement);
  private readonly cover = find('#cover', HTMLImageElement);
  private readonly status = find('#status', HTMLElement);
  private readonly amount = find('#amount', HTMLProgressElement);
  private readonly again = find('#again', HTMLButtonElement);
  private readonly tags = find('#tags', HTMLElement);
  private readonly engine: Engine;
  private readonly labels: Labels;
  private readonly guide: Guide;
  private readonly free: Free;
  private route: Route | null = null;
  /** いま 3D に出ている術式（読み込みの途中は null）と、読み込んでいる術式 */
  private loaded: Procedure | null = null;
  private loading: Procedure | null = null;
  private frame: Frame | null = null;

  constructor(step: (index: number) => void) {
    const back = find('#back', HTMLElement);
    this.labels = new Labels(this.tags, find('#leads', SVGSVGElement), () => { const a = back.getBoundingClientRect(), b = this.field.getBoundingClientRect(); return [{ x: a.x - b.x - 6, y: a.y - b.y - 6, w: a.width + 12, h: a.height + 12 }]; });
    this.engine = new Engine(this.canvas, {
      notice: (message) => { this.say(message); },
      drawn: (camera) => { this.labels.follow(camera); },
      seen: (field) => {
        const { model, orbit } = this.engine;
        if (!model || !this.route || !this.loaded) return;
        this.labels.update(field, orbit.camera, model);
        document.body.dataset.ready = nameOf(this.route);      // 視点と形が止まり、名札まで並んだ
      },
    });
    const home = (): void => { this.engine.home(); };
    this.guide = new Guide({ step, home, labels: (on) => { this.tag(on); } });
    this.free = new Free({ look: (look) => { delete document.body.dataset.ready; this.engine.go(look, null); this.labels.want(null); }, home, labels: (on) => { this.tag(on); } });
    this.again.addEventListener('click', () => { if (this.route) void this.show(this.route); });
    matchMedia('(orientation: portrait)').addEventListener('change', () => { requestAnimationFrame(() => { this.reframe(); }); });
  }

  private get tall(): boolean { return this.canvas.clientHeight > this.canvas.clientWidth; }

  async show(route: Route): Promise<void> {
    const { mode, procedure, step } = route, before = this.route;
    this.route = route;
    delete document.body.dataset.ready;
    if (mode === 'guide') this.guide.show(procedure, step);
    if (this.loading === procedure) return;      // 読み終えたときに、そのときの画面を出す
    if (this.loaded === procedure) this.present(route, before?.mode === mode && before.procedure === procedure);
    else await this.load(procedure);
  }

  /** 読み込んである術式を、画面 route の見せ方と視野にする */
  private present(route: Route, smooth: boolean): void {
    const { mode, procedure, step } = route, { look, frame } = this.plan(route);
    this.frame = frame;
    this.labels.want(mode === 'guide' ? procedure.steps[step]!.labels : null);
    this.tag(mode === 'guide' ? this.guide.labelled : this.free.labelled);
    this.engine.go(look, viewOf(frame, this.tall), smooth);
    if (mode === 'free' && this.engine.model) this.free.fill(this.engine.model.present());
    const next = mode === 'guide' ? procedure.steps[step + 1] : undefined;
    if (next) setTimeout(() => { if (this.loaded === procedure) this.engine.prepare(next, viewOf(next.view, this.tall)); }, 1200);      // 次の手順の準備を、手の空いたときに済ませておく
  }

  private plan({ mode, procedure, step }: Route): { look: Look; frame: Frame } {
    const now = procedure.steps[step]!;
    return mode === 'guide' ? { look: now, frame: now.view } : { look: this.free.start(procedure), frame: procedure.free.view };
  }

  /** 画面を離れるときに、読み込みの途中なら結果を捨てる */
  leave(): void {
    this.route = null;
    this.say('');
    delete document.body.dataset.ready;
  }

  /** 術式の形とテクスチャを読み込み、終わったときの画面を出す。待つ間に、手順やモードが変わっていることもある */
  private async load(procedure: Procedure): Promise<void> {
    const { look, frame } = this.plan(this.route!);
    this.loaded = null;
    this.loading = procedure;
    this.cover.src = posterOf(procedure);
    this.cover.classList.add('on');
    this.say('読み込み中', 0);
    try {
      if (!(await this.engine.open(procedure.id, look, viewOf(frame, this.tall), (share) => { if (this.loading === procedure) this.say('読み込み中', share); }))) return;
    } catch (e) {
      if (this.loading !== procedure) return;      // もう別の術式を読み込んでいる
      this.loading = null;
      this.say('読み込めませんでした。通信状態を確かめてください');
      this.again.hidden = false;
      console.error(e);
      return;
    }
    this.loading = null;
    this.loaded = procedure;
    this.cover.classList.remove('on');
    this.say('');
    if (this.route?.procedure === procedure) this.present(this.route, false);
  }

  /** 画面の向きが変わったときに、向きに合った規定視野へ移る */
  private reframe(): void { if (this.loaded && this.frame) this.engine.frame(viewOf(this.frame, this.tall)); }

  private tag(on: boolean): void { this.field.classList.toggle('plain', !on); }

  /** 画面の中央に出す知らせ。share は、読み込みの進み具合 */
  private say(message: string, share?: number): void {
    this.again.hidden = true;
    this.status.textContent = message;
    this.amount.hidden = share === undefined;
    if (share !== undefined) this.amount.value = share;
  }
}
