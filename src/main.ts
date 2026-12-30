import { PROCEDURES } from './procedures/index.ts';
import { Engine } from './scene/engine.ts';
import type { Procedure } from './types.ts';

const find = <T extends Element>(selector: string, kind: new () => T): T => { const e = document.querySelector(selector); if (!(e instanceof kind)) throw new Error(`${selector} がない`); return e; };
const status = find('#status', HTMLElement), list = find('#list', HTMLElement), engine = new Engine(find('#view', HTMLCanvasElement), (message) => { status.textContent = message; });

async function choose(p: Procedure): Promise<void> {
  status.textContent = '読み込み中';
  for (const b of list.querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.id === p.id));
  try {
    await engine.open(p.id, p.state, p.view);
    status.textContent = '';
    document.body.dataset.ready = p.id;
  } catch (e) {
    status.textContent = '読み込めませんでした。通信状態を確かめてください';
    console.error(e);
  }
}

for (const p of PROCEDURES) {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = p.title;
  b.dataset.id = p.id;
  b.addEventListener('click', () => { void choose(p); });
  list.append(b);
}

const first = PROCEDURES.find((p) => p.id === location.hash.slice(1)) ?? PROCEDURES[0]!;
void choose(first);
