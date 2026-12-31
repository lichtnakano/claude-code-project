// 3D の画面。内視鏡の視野と名札、下のバー。ガイドモードとフリーモードで同じ描画を使う。
import { Engine, type Opening } from '../scene/engine.ts';
import type { Procedure } from '../types.ts';
import type { Rect } from './arrange.ts';
import { Dial } from './dial.ts';
import { find } from './dom.ts';
import { Free } from './free.ts';
import { Guide } from './guide.ts';
import { Labels } from './labels.ts';
import { nameOf, type Route } from './route.ts';
import { posterOf } from './title.ts';

export class Monitor {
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

  constructor(step: (index: number) => void) {
    const dial = new Dial(find('#dial', HTMLElement), (angle) => { this.engine.roll(angle); }), solid = [find('#back', HTMLElement), dial.host];
    /** 名札を置かない所。画面の部品の、6 px 外まで */
    const blocked = (): Rect[] => { const b = this.field.getBoundingClientRect(); return solid.map((e) => e.getBoundingClientRect()).filter((a) => a.width).map((a) => ({ x: a.x - b.x - 6, y: a.y - b.y - 6, w: a.width + 12, h: a.height + 12 })); };
    this.labels = new Labels(this.tags, find('#leads', SVGSVGElement), blocked);
    this.engine = new Engine(this.canvas, {
      notice: (message) => { this.say(message); },
      drawn: (camera) => { this.labels.follow(camera); dial.show(this.engine.scope.pose.spin); },
      seen: (field) => {
        const { model, scope } = this.engine;
        if (!model || !this.route || !this.loaded) return;
        this.labels.update(field, scope.camera, model);
        document.body.dataset.ready = nameOf(this.route);      // 視野と形が止まり、名札まで並んだ
      },
    });
    const home = (): void => { delete document.body.dataset.ready; this.engine.home(); }, labels = (on: boolean): void => { this.tag(on); };
    this.guide = new Guide({ step, home, labels });
    this.free = new Free({ look: (look) => { delete document.body.dataset.ready; this.engine.look(look); this.labels.want(null); }, tools: (on) => { delete document.body.dataset.ready; this.engine.arm(on); this.labels.want(null); }, home, labels });
    this.again.addEventListener('click', () => { if (this.route) void this.show(this.route); });
  }

  async show(route: Route): Promise<void> {
    const { mode, procedure, step } = route, before = this.route, same = before?.mode === mode && before.procedure === procedure;
    this.route = route;
    delete document.body.dataset.ready;
    if (mode === 'guide') this.guide.show(procedure, step);
    if (this.loading === procedure) return;      // 読み終えたときに、そのときの画面を出す
    if (this.loaded !== procedure) { await this.load(procedure); return; }
    if (mode === 'guide' && same) { this.dress(route); this.engine.go(step); } else this.present(route);
  }

  /** 読み込んである術式を、画面 route の見せ方と視野で、初めから描く */
  private present(route: Route): void {
    this.engine.start(this.opening(route));
    this.dress(route);
    if (route.mode === 'free' && this.engine.model) this.free.fill(this.engine.model.present());
  }

  private dress({ mode, procedure, step }: Route): void {
    this.labels.want(mode === 'guide' ? procedure.steps[step]!.labels : null);
    this.tag(mode === 'guide' ? this.guide.labelled : this.free.labelled);
  }

  private opening({ mode, procedure, step }: Route): Opening {
    if (mode === 'guide') { this.engine.arm(true); return { step, intro: true }; }
    const look = this.free.start(procedure);
    this.engine.arm(this.free.armed);
    return { step: procedure.steps.findIndex((s) => s.id === procedure.free.step), look };
  }

  /** 画面を離れるときに、読み込みの途中なら結果を捨てる */
  leave(): void {
    this.route = null;
    this.say('');
    delete document.body.dataset.ready;
  }

  /** 術式の形とテクスチャを読み込み、終わったときの画面を出す。待つ間に、手順やモードが変わっていることもある */
  private async load(procedure: Procedure): Promise<void> {
    const route = this.route!;
    this.loaded = null;
    this.loading = procedure;
    this.cover.src = posterOf(procedure);
    this.cover.classList.add('on');
    this.say('読み込み中', 0);
    try {
      if (!(await this.engine.open(procedure, this.opening(route), (share) => { if (this.loading === procedure) this.say('読み込み中', share); }))) return;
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
    if (this.route?.procedure === procedure) this.present(this.route);
  }

  private tag(on: boolean): void { this.field.classList.toggle('plain', !on); }

  /** 画面の中央に出す知らせ。share は、読み込みの進み具合 */
  private say(message: string, share?: number): void {
    this.again.hidden = true;
    this.status.textContent = message;
    this.amount.hidden = share === undefined;
    if (share !== undefined) this.amount.value = share;
  }
}
