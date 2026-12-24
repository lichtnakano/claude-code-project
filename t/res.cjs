// 結果の画面：実践課題（ヒント・お手本・誤答を混ぜる）と確認問題（誤答を混ぜる）を実際の操作で終え、結果と学習一覧を撮る：node r.cjs res.cjs 印
module.exports = async ({ p, wait, shot, log, args, errs }) => {
  const tag = args[0] || 'res', g = (f, a) => p.evaluate(f, a);
  await g(() => localStorage.clear());
  const still = () => p.waitForFunction(() => { const N = window.__ln; return !N.LK.v && !N.LK.wait && N.settled(); }, null, { timeout: 15000 }).catch(() => 0);
  const box = () => g(() => { const e = document.querySelector('.ov:not(.hidden) .panel'); if (!e) return null; const R = e.getBoundingClientRect(), w = e.scrollWidth - e.clientWidth, o = [...e.querySelectorAll('*')].filter((x) => { const r = x.getBoundingClientRect(); return r.width && (r.right > R.right + 1 || r.left < R.left - 1); }).length; return { w: Math.round(R.width), h: Math.round(R.height), 横あふれ: w, はみ出し: o, 画面: innerWidth + 'x' + innerHeight }; });
  // 確認問題：2問目と4問目を間違える
  await g(() => { document.getElementById('goLearn').click(); document.querySelector('[data-c="chole"][data-p="q"]').click(); }); await p.waitForFunction(() => window.__ln.LN.on && window.__ln.LN.s, null, { timeout: 20000 });
  const n = await g(() => window.__ln.LN.S.length);
  for (let i = 0; i < n; i++) { await p.waitForFunction((i) => window.__ln.LN.i === i, i); await g((i) => { const N = window.__ln, O = N.LN.s.O; N.lnAnswer(O.findIndex((o) => (i === 1 || i === 3 ? !o.ok : o.ok))); }, i); await wait(120); await g(() => document.getElementById('lnNext').click()); await wait(80); }
  await wait(300); log('確認問題の結果', await box()); await shot(tag + '_q');
  // 実践課題：play.cjs で通したあとの成績へ、同じ科目をもう一度（途中でヒントとお手本を使う）
  await require('./play.cjs')({ p, log, args: ['b1:p'] }); log('実践課題の結果', await box()); await shot(tag + '_p');
  await g(() => document.getElementById('rsHome').click()); await wait(200); log('学習一覧', await box()); await shot(tag + '_h'); await g(() => { document.getElementById('learn').scrollTop = 1e5; }); await wait(200); await shot(tag + '_h2');
  await g(() => { document.querySelector('details.src').open = true; document.getElementById('learn').scrollTop = 1e5; }); await wait(200); log('出典', await box()); await shot(tag + '_h3');
};
