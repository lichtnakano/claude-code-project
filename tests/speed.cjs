// 描画時間（1 コマの平均、ms）。900×600、解像度の自動調整なしで測る。
// ソフトウェア描画なので、値は実機の速さではなく、版どうし、手順どうしの負荷の比を表す。ほかの処理を止めて実行する。
// 使い方：node tests/speed.cjs           術式ごとに、フリーモードの最初の視野で光学軸を少しずつ回しながら測る
//         node tests/speed.cjs --steps   ガイドモードの全手順の規定視野
//         node tests/speed.cjs --moves   手順の間の、組織と器具が動いている途中
const stage = require('../pipeline/compare/stage.cjs'), { PROCEDURES } = require('../src/procedures/index.ts');

const kind = process.argv[2], jobs = PROCEDURES.flatMap(({ id, title, steps, moves, free }) => (kind === '--steps' ? steps.map((_, k) => ({ id, title, column: k + 1, at: k })) : kind === '--moves' ? moves.map((_, k) => ({ id, title, column: `${k + 1}→${k + 2}`, at: k + 0.35, to: k + 0.95 })) : [{ id, title, column: 'ms', at: steps.findIndex((s) => s.id === free.step) }]));

stage({ width: 900, height: 600 }, async (page) => {
  const out = {};
  for (const { title, column, ...job } of jobs) (out[title] ??= {})[column] = await page.evaluate(async ({ id, at, to, count }) => {
    const { engine, open } = globalThis.lab, next = () => new Promise((r) => { requestAnimationFrame(r); });
    if (engine.model?.id === id) engine.seek(at); else await open(id, at);
    engine.adaptive = false;
    const run = async (frames) => { const from = performance.now(); for (let i = 0; i < frames; i++) { if (to) engine.seek(at + ((to - at) * (i % count)) / count); else engine.roll(i % 2 ? 0.4 : -0.4); await next(); } return (performance.now() - from) / frames; };
    await run(to ? 3 : 8);
    return Math.round(await run(count));
  }, { ...job, count: kind ? 12 : 24 });
  console.table(out);
}).catch((e) => { console.error(e); process.exit(1); });
