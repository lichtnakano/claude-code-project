// 描画時間（1 コマの平均、ms）。900×600、解像度の自動調整なしで、少しずつ回しながら測る。
// ソフトウェア描画なので、値は実機の速さではなく、版どうし、手順どうしの負荷の比を表す。ほかの処理を止めて実行する。
// 使い方：node tests/speed.cjs           比較用の 5 視野（pipeline/compare/views.json）
//         node tests/speed.cjs --steps   ガイドモードの全手順の規定視野
const stage = require('../pipeline/compare/stage.cjs'), { scenes } = require('../pipeline/compare/views.json'), { PROCEDURES, viewOf } = require('../src/procedures/index.ts');

const steps = process.argv.includes('--steps'), jobs = steps
  ? PROCEDURES.flatMap((p) => p.steps.map((s, i) => ({ row: p.title, column: i + 1, id: p.id, look: { state: s.state, focus: s.focus, ghost: s.ghost, hide: s.hide, show: s.show }, view: viewOf(s.view, false) })))
  : scenes.map((s) => ({ row: s.title, column: 'ms', id: s.proc, look: { state: s.state }, view: s.view }));

stage({ width: 900, height: 600 }, async (page) => {
  const out = {};
  for (const { row, column, id, look, view } of jobs) (out[row] ??= {})[column] = await page.evaluate(async ({ id, look, view, count }) => {
    const { engine } = globalThis, next = () => new Promise((r) => { requestAnimationFrame(r); });
    await engine.open(id, look, view);
    engine.adaptive = false;
    const run = async (frames) => { const from = performance.now(); for (let i = 0; i < frames; i++) { engine.orbit.turn(i % 2 ? 0.4 : -0.4, 0); await next(); } return (performance.now() - from) / frames; };
    await run(8);
    return Math.round(await run(count));
  }, { id, look, view, count: steps ? 12 : 24 });
  console.table(out);
}).catch((e) => { console.error(e); process.exit(1); });
