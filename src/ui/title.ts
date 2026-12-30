// タイトル画面。術式を 1 つ選び、ガイドモードかフリーモードを始める。3D は読み込まず、あらかじめ描いた画像を使う。
import { PROCEDURES } from '../procedures/index.ts';
import { SOURCES, type SourceId } from '../procedures/sources.ts';
import type { Procedure } from '../types.ts';
import { find, make } from './dom.ts';

const images = import.meta.glob<string>('/title/*.webp', { query: '?url', import: 'default', eager: true });
export const posterOf = (p: Procedure): string => images[`/title/${p.id}.webp`]!;

export class Title {
  private chosen = PROCEDURES[0]!;
  private readonly poster = find('#poster', HTMLElement);

  constructor(start: (mode: 'guide' | 'free', procedure: Procedure) => void) {
    find('#list', HTMLElement).append(...PROCEDURES.map((p) => {
      const input = make('input', { type: 'radio', name: 'procedure', id: `pick-${p.id}`, value: p.id });
      input.addEventListener('change', () => { this.choose(p); });
      return make('label', {}, input, make('img', { src: images[`/title/${p.id}-small.webp`]!, alt: '', width: 132, height: 100 }), make('span', {}, p.title, make('small', {}, `${p.steps.length} 手順`)));
    }));
    for (const mode of ['guide', 'free'] as const) find(`#${mode}`, HTMLButtonElement).addEventListener('click', () => { start(mode, this.chosen); });
    this.credits();
  }

  choose(p: Procedure): void {
    this.chosen = p;
    find(`#pick-${p.id}`, HTMLInputElement).checked = true;
    let image = [...this.poster.querySelectorAll('img')].find((i) => i.dataset.id === p.id);
    if (!image) {
      image = make('img', { src: posterOf(p), alt: '' });
      image.dataset.id = p.id;
      this.poster.append(image);
    }
    const front = image;
    // 画像が届いてから重ねるので、前の画像が先に消えることはない
    void front.decode().catch(() => undefined).then(() => { if (this.chosen === p) for (const i of this.poster.querySelectorAll('img')) i.classList.toggle('on', i === front); });
  }

  /** 「出典」に、術式ごとの文献と、その文献によった手順の番号を並べる */
  private credits(): void {
    const about = find('#about', HTMLDialogElement);
    find('#credit', HTMLButtonElement).addEventListener('click', () => { about.showModal(); });
    find('#sources', HTMLElement).append(...PROCEDURES.flatMap((p) => {
      const used = new Map<SourceId, number[]>();
      p.steps.forEach((s, i) => { for (const q of s.sources) used.set(q, [...(used.get(q) ?? []), i + 1]); });
      return [make('h3', {}, p.title), make('ul', {}, ...[...used].map(([doi, steps]) => make('li', {}, make('a', { href: `https://doi.org/${doi}`, target: '_blank', rel: 'noopener' }, SOURCES[doi]), make('small', {}, `手順 ${steps.join('・')}`))))];
    }));
  }
}
