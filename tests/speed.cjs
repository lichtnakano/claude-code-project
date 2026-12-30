// 描画時間（1 コマの平均、ms）。900×600、解像度の自動調整なしで、少しずつ回しながら測る。
// ソフトウェア描画なので、値は実機の速さではなく、版どうしの負荷の比を表す。ほかの処理を止めて実行する。
// 使い方：node tests/speed.cjs
const stage = require('../pipeline/compare/stage.cjs');

stage({ width: 900, height: 600 }, async (page) => {
  const out = await page.evaluate(async () => {
    const { engine } = globalThis, { PROCEDURES } = await import('/src/procedures/index.ts'), next = () => new Promise((r) => { requestAnimationFrame(r); }), out = {};
    for (const p of PROCEDURES) {
      await engine.open(p.id, p.state, p.view);
      engine.adaptive = false;
      const run = async (frames) => { const from = performance.now(); for (let i = 0; i < frames; i++) { engine.orbit.turn(i % 2 ? 0.4 : -0.4, 0); await next(); } return (performance.now() - from) / frames; };
      await run(8);
      out[p.title] = Math.round(await run(24));
    }
    return out;
  });
  console.table(out);
}).catch((e) => { console.error(e); process.exit(1); });
