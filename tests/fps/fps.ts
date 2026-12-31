// 実機での描画速度を測るページ。教材と同じ描画を続けて動かし、1 秒あたりのコマ数を場面ごとに求める。公開版には含めない。
import { PROCEDURES } from '../../src/procedures/index.ts';
import { Engine } from '../../src/scene/engine.ts';
import { textureSize } from '../../src/scene/textures.ts';

interface Run { mean: number; low: number; sharp: number }
interface Row { title: string; full: Run; auto: Run; load: number; textures: number; geometries: number }

const find = <T extends HTMLElement>(id: string, kind: new () => T): T => { const e = document.getElementById(id); if (!(e instanceof kind)) throw new Error(`#${id} がない`); return e; };
const canvas = find('view', HTMLCanvasElement), now = find('now', HTMLParagraphElement), start = find('start', HTMLButtonElement), result = find('result', HTMLElement), text = find('text', HTMLTextAreaElement), copy = find('copy', HTMLButtonElement);
const engine = new Engine(canvas), rows: Row[] = [], frame = (): Promise<number> => new Promise((done) => { requestAnimationFrame(done); }), mean = (v: number[]): number => v.reduce((a, b) => a + b, 0) / v.length;

/** seconds 秒のあいだ左右に回し続け、コマの間隔を集める。最初の 0.6 秒は数えない。low は、遅いほうから 5 % のコマの平均 */
async function run(seconds: number, adaptive: boolean): Promise<Run> {
  engine.adaptive = adaptive;
  const from = await frame(), gaps: number[] = [];
  let last = from, angle = 0;
  while (last - from < seconds * 1000) {
    const next = 60 * Math.sin((last - from) / 900);      // 1 コマの長さによらず、同じ速さで往復する
    engine.scope.pivot(next - angle, 0);
    engine.invalidate();
    angle = next;
    const at = await frame();
    if (last - from > 600) gaps.push(at - last);
    last = at;
  }
  const slow = gaps.toSorted((a, b) => b - a).slice(0, Math.max(1, Math.round(gaps.length * 0.05)));
  return { mean: 1000 / mean(gaps), low: 1000 / mean(slow), sharp: adaptive ? engine.sharpness : 1 };
}

const gpuName = (): string => {
  const gl = engine.renderer.getContext(), info = gl.getExtension('WEBGL_debug_renderer_info');
  return String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
};

function show(): void {
  const body = find('rows', HTMLTableSectionElement), goal = matchMedia('(pointer: coarse)').matches ? 30 : 60, worst = Math.min(...rows.map((r) => r.auto.mean)), again = rows.at(-1)!, first = rows[0]!;
  // 画面の更新が 60 Hz のとき、平均は 60 をわずかに下回るので、57 以上なら 60 fps を保てているとみなす
  const kept = worst >= goal * 0.95, steady = again.textures === first.textures && again.geometries === first.geometries;
  body.replaceChildren(...rows.slice(0, -1).map((r) => {
    const tr = document.createElement('tr');
    for (const v of [r.title, `${r.full.mean.toFixed(0)}（${r.full.low.toFixed(0)}）`, `${r.auto.mean.toFixed(0)}（${r.auto.low.toFixed(0)}）`, `${(r.load / 1000).toFixed(1)} 秒`]) { const td = document.createElement('td'); td.textContent = v; tr.append(td); }
    return tr;
  }));
  find('verdict', HTMLParagraphElement).textContent = `目標の ${goal} fps を${kept ? '保てています' : `下回る場面があります（最も遅い場面で ${worst.toFixed(0)} fps）`}。`;
  const device = `GPU：${gpuName()}／画面 ${innerWidth}×${innerHeight}、画素比 ${devicePixelRatio}、3D の描画 ${canvas.width}×${canvas.height}、テクスチャ ${textureSize()} px`;
  find('device', HTMLParagraphElement).textContent = `単位は fps。括弧の中は、遅いほうから 5 % のコマの平均。${device}`;
  text.value = [
    'LAP VIEW 描画速度（V22）', device,
    ...rows.slice(0, -1).map((r) => `${r.title}：元の解像度 ${r.full.mean.toFixed(1)}（${r.full.low.toFixed(1)}）、自動調整 ${r.auto.mean.toFixed(1)}（${r.auto.low.toFixed(1)}、解像度 ${Math.round(r.auto.sharp * 100)} %）、読み込み ${(r.load / 1000).toFixed(1)} 秒`),
    `GPU に置いた数（最初 → 一巡後）：テクスチャ ${first.textures} → ${again.textures}、形 ${first.geometries} → ${again.geometries}${steady ? '' : '（増減あり）'}`,
    `ブラウザー：${navigator.userAgent}`,
  ].join('\n');
  result.hidden = false;
}

start.addEventListener('click', () => { void (async () => {
  start.hidden = result.hidden = true;
  document.body.dataset.running = '';      // 測っている間は、教材と同じように 3D を画面いっぱいに出す
  rows.length = 0;
  try {
    // 最後にもう一度最初の場面を開き、GPU に残ったものがないかを数える
    for (const [i, p] of [...PROCEDURES, PROCEDURES[0]!].entries()) {
      const lap = i === PROCEDURES.length;
      now.textContent = lap ? '後始末を確かめています' : `${p.title}を計測しています（${i + 1}／${PROCEDURES.length}）`;
      const from = performance.now();
      await engine.open(p, { step: p.steps.findIndex((s) => s.id === p.free.step), look: {} });
      const load = performance.now() - from;
      await frame();
      await frame();
      const { textures, geometries } = engine.renderer.info.memory, none = { mean: Infinity, low: Infinity, sharp: 1 }, full = lap ? none : await run(5, false), auto = lap ? none : await run(5, true);
      rows.push({ title: p.title, full, auto, load, textures, geometries });
    }
    now.textContent = '終わりました。この画面を撮るか、下の文字を写して送ってください。';
    show();
  } catch (e) {
    now.textContent = '計測できませんでした。通信状態を確かめて、もう一度始めてください。';
    console.error(e);
  }
  delete document.body.dataset.running;
  start.textContent = 'もう一度測る';
  start.hidden = false;
})(); });

copy.addEventListener('click', () => {
  navigator.clipboard.writeText(text.value).then(() => { copy.textContent = '写しました'; }, () => { text.focus(); text.select(); copy.textContent = '下の文字を選びました。長押しか Ctrl＋C で写してください'; });
});
