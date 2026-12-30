// ガイドモードのバー。手順の番号と名前、前後の手順への移動、一覧、規定視野、名札の切り替え
import type { Procedure } from '../types.ts';
import { find, make } from './dom.ts';

export interface GuideActs { step: (index: number) => void; home: () => void; labels: (on: boolean) => void }

export class Guide {
  private readonly marks = find('#marks', HTMLElement);
  private readonly sheet = find('#steps', HTMLDialogElement);
  private readonly before = find('#before', HTMLButtonElement);
  private readonly after = find('#after', HTMLButtonElement);
  private readonly tagged = find('#guide-labels', HTMLButtonElement);
  private procedure: Procedure | null = null;
  private index = 0;

  constructor(acts: GuideActs) {
    this.before.addEventListener('click', () => { acts.step(this.index - 1); });
    this.after.addEventListener('click', () => { acts.step(this.index + 1); });
    find('#guide-home', HTMLButtonElement).addEventListener('click', acts.home);
    find('#all', HTMLButtonElement).addEventListener('click', () => { this.sheet.showModal(); });
    this.tagged.addEventListener('click', () => { const on = !this.labelled; this.tagged.setAttribute('aria-pressed', String(on)); acts.labels(on); });
    find('#step-list', HTMLElement).addEventListener('click', (e) => {
      const b = e.target instanceof Element ? e.target.closest('button') : null;
      if (!b) return;
      this.sheet.close();
      acts.step(Number(b.dataset.step));
    });
    document.addEventListener('keydown', (e) => {
      if (document.body.dataset.mode !== 'guide' || document.querySelector('dialog[open]') || e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === 'ArrowLeft' && !this.before.disabled) acts.step(this.index - 1);
      if (e.key === 'ArrowRight' && !this.after.disabled) acts.step(this.index + 1);
    });
  }

  get labelled(): boolean { return this.tagged.getAttribute('aria-pressed') === 'true'; }

  show(p: Procedure, index: number): void {
    if (p !== this.procedure) {
      this.procedure = p;
      this.marks.replaceChildren(...p.steps.map(() => make('i')));
      find('#steps-title', HTMLElement).textContent = p.title;
      find('#step-list', HTMLElement).replaceChildren(...p.steps.map((s, i) => { const b = make('button', { type: 'button' }, make('b', {}, String(i + 1)), make('span', {}, s.title)); b.dataset.step = String(i); return make('li', {}, b); }));
    }
    this.index = index;
    [...this.marks.children].forEach((m, i) => { m.className = i < index ? 'done' : i === index ? 'now' : ''; });
    find('#number', HTMLElement).textContent = String(index + 1);
    find('#total', HTMLElement).textContent = String(p.steps.length);
    find('#step-title', HTMLElement).textContent = p.steps[index]!.title;
    this.before.disabled = index === 0;
    this.after.disabled = index === p.steps.length - 1;
    find('#step-list', HTMLElement).querySelectorAll('button').forEach((b, i) => { if (i === index) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); });
  }
}
