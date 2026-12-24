// 段階ごとの画面：node r.cjs l3.cjs 科目 部 番号,番号…
module.exports = async ({ p, wait, shot, log, args }) => {
  const go = (f, a) => p.evaluate(f, a), [c, part, list] = args;
  for (const i of list.split(',').map(Number)) {
    const r = await go(async ([c, part, i]) => { const N = window.__ln, raf = () => new Promise((r) => requestAnimationFrame(r)); if (!N.LN.on || N.LN.c.id !== c || N.LN.part !== part) { document.getElementById('goLearn').click(); document.querySelector(`[data-c="${c}"][data-p="${part}"]`).click(); for (let k = 0; k < 400 && !(N.LN.on && N.LN.s); k++) await raf(); } N.lnGo(i); const t0 = performance.now(); while (performance.now() - t0 < 9000) { await raf(); if (!N.LK.v && !N.LK.wait && N.settled()) break; } return { t: N.LN.s.t || N.LN.s.q, ms: Math.round(performance.now() - t0), lk: !!N.LK.v, w: !!N.LK.wait, set: N.settled() }; }, [c, part, i]);
    log(r); await shot(`l3_${c}_${part}${i}`);
  }
};
