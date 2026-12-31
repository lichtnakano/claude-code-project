// 画面の切り替え。タイトル画面は本体だけで動き、3D の処理は、モードを選んだときに読み込む。
import { find } from './ui/dom.ts';
import type { Monitor } from './ui/monitor.ts';
import { nameOf, routeOf, type Route } from './ui/route.ts';
import { Title } from './ui/title.ts';

let route = routeOf(''), monitor: Monitor | null = null;
const title = new Title((mode, procedure) => { move({ mode, procedure, step: 0 }); });

async function show(next: Route): Promise<void> {
  route = next;
  document.body.dataset.mode = next.mode;
  if (next.mode === 'title') {
    title.choose(next.procedure);
    monitor?.leave();
    document.body.dataset.ready = 'title';
    return;
  }
  if (!monitor) {
    const status = find('#status', HTMLElement);
    delete document.body.dataset.ready;
    status.textContent = '読み込み中';
    try {
      const { Monitor } = await import('./ui/monitor.ts');
      monitor ??= new Monitor((step) => { move({ ...route, step }, true); });
    } catch (e) {
      status.textContent = '3D を表示できませんでした。ページを読み込み直してください';
      console.error(e);
      return;
    }
    if (route !== next) return;      // 待つ間に、別の画面へ移っていた
  }
  await monitor.show(next);
}

/** 画面を移り、URL の # 以降にも残す。手順の移動（replace）では、戻るボタンの履歴を増やさない */
function move(next: Route, replace = false): void {
  void show(next);
  const url = `#${nameOf(next)}`;
  if (replace) location.replace(url); else location.hash = url;
}

addEventListener('hashchange', () => {
  const next = routeOf(location.hash.slice(1));
  if (nameOf(next) !== nameOf(route)) void show(next.mode === 'title' ? { ...next, procedure: route.procedure } : next);
});
find('#back', HTMLButtonElement).addEventListener('click', () => { move({ ...route, mode: 'title' }); });
for (const d of document.querySelectorAll('dialog')) d.addEventListener('click', (e) => { if (e.target === d || (e.target instanceof Element && e.target.closest('[data-close]'))) d.close(); });

void show(routeOf(location.hash.slice(1)));
