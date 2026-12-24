// 学習モードの流れの試験：ヒント・お手本・とばす・やめる・キーボード・間違えた問題・記録の保存・自由観察への移行（実際のクリックとキー入力）
module.exports = async ({ p, log, args }) => {
  const R = [], ok = (n, c, x = '') => { R.push([n, !!c]); log(c ? '○' : '×', n, c ? '' : x); };
  const g = (f, a) => p.evaluate(f, a), vis = (id) => g((id) => { const e = document.getElementById(id); return !!e && getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().width > 0; }, id), txt = (s) => g((s) => { const e = document.querySelector(s); return e ? e.innerText : ''; }, s);
  const wait = (f, a, ms = 15000) => p.waitForFunction(f, a, { timeout: ms }).then(() => true).catch(() => false), still = () => wait(() => { const N = window.__ln; return !N.LK.v && !N.LK.wait && N.settled(); });
  const click = (s) => g((s) => { const e = document.querySelector(s); if (!e) throw new Error('ない ' + s); e.click(); }, s);
  await g(() => { localStorage.clear(); });
  // 1 実践課題：ヒント、お手本、とばす、やめる
  await click('#goLearn'); ok('学習一覧が開く', await vis('learn')); await click('[data-c="chole"][data-p="p"]'); await wait(() => window.__ln.LN.on && window.__ln.LN.s); await still();
  ok('課題カードが出る', await vis('mission')); await click('#lnHint'); ok('ヒントの文が出る', /ヒント/.test(await txt('#mission .h')));
  const v0 = await g(() => { const S = window.__ln.S; return [S.yaw, S.pitch, S.depth]; }); await click('#lnDemo'); await wait(() => window.__ln.LN.dm && window.__ln.LN.dm.p === 2); await wait(() => !window.__ln.LN.dm); await still(); await p.waitForTimeout(400); const v1 = await g(() => { const S = window.__ln.S; return [S.yaw, S.pitch, S.depth]; });
  ok('お手本のあと元の向きへ戻る', Math.hypot(v0[0] - v1[0], v0[1] - v1[1], v0[2] - v1[2]) < 0.08, JSON.stringify([v0, v1])); await click('#lnSkip'); ok('とばすと次へ進む', (await g(() => window.__ln.LN.i)) === 1);
  await p.keyboard.press('Escape'); ok('Esc で学習一覧へ戻る', (await vis('learn')) && !(await g(() => window.__ln.LN.on)));
  // 2 確認問題：キーボードで答える。1問目はわざと間違える
  await click('[data-c="chole"][data-p="q"]'); await wait(() => window.__ln.LN.on && window.__ln.LN.s); const n = await g(() => window.__ln.LN.S.length), w = [];
  for (let i = 0; i < n; i++) { await wait((i) => window.__ln.LN.i === i && window.__ln.LN.s.O, i); await still(); const k = await g((bad) => { const O = window.__ln.LN.s.O; return O.findIndex((o) => !!o.ok !== bad) + 1; }, i === 0); if (i === 0) w.push(await g(() => window.__ln.LN.s.id)); await p.keyboard.press('Digit' + k); await wait(() => window.__ln.LN.ok); await p.keyboard.press('Enter'); }
  await wait(() => getComputedStyle(document.getElementById('result')).display !== 'none'); const rt = await txt('#resultP'); ok('結果の正答数', rt.includes(`${n - 1}/${n}`), rt.slice(0, 80)); ok('間違えた問題が記録される', await g((id) => !!JSON.parse(localStorage.getItem('lapview.learn.v1')).w[id], w[0]));
  // 3 読み込み直しても記録が残る → 間違えた問題を解き直すと消える
  await p.reload(); await p.waitForFunction(() => !document.getElementById('loading'), null, { timeout: 60000 }); await g(() => { window.__draw = false; }); await click('#goLearn'); ok('読み込み直しても記録が残る', /間違えた問題\s*1 問/.test(await txt('#lnWrong')), await txt('#lnWrong')); ok('一覧に前回の成績が出る', /前回/.test(await txt('[data-c="chole"][data-p="q"]')));
  await click('#lnWrong'); await wait(() => window.__ln.LN.on && window.__ln.LN.s && window.__ln.LN.s.O); await still(); await p.keyboard.press('Digit' + (await g(() => window.__ln.LN.s.O.findIndex((o) => o.ok) + 1))); await wait(() => window.__ln.LN.ok); await click('#lnNext'); await wait(() => getComputedStyle(document.getElementById('result')).display !== 'none'); ok('正解すると間違えた問題から消える', await g(() => Object.keys(JSON.parse(localStorage.getItem('lapview.learn.v1')).w).length === 0));
  // 4 結果から自由観察へ：カードと学習の表示が残らない
  await click('#rsFree'); await p.waitForTimeout(300); ok('自由観察へ移るとカードが消える', !(await vis('mission')) && !(await g(() => window.__ln.LN.on || document.body.classList.contains('learn')))); const d0 = await g(() => window.__ln.S.ty); await p.mouse.move(450, 280); await p.mouse.down(); await p.mouse.move(560, 280, { steps: 4 }); await p.mouse.up(); ok('自由観察でドラッグが効く', Math.abs((await g(() => window.__ln.S.ty)) - d0) > 0.05);
  // 5 学習中に開始を呼んでも、カードが残らない
  await g(() => { window.__lv.toMenu ? window.__lv.toMenu() : 0; }); await click('#goLearn'); await click('[data-c="b1"][data-p="p"]'); await wait(() => window.__ln.LN.on); await g(() => window.__lv.start()); await p.waitForTimeout(200); ok('学習中に腹腔鏡を始めると学習が終わる', !(await vis('mission')) && !(await g(() => window.__ln.LN.on)));
  // 6 記録を消す（2回押す）
  await click('#goLearn'); await click('#lnClear'); ok('1回目では消えない', await g(() => Object.keys(JSON.parse(localStorage.getItem('lapview.learn.v1')).q).length === 1)); await click('#lnClear'); ok('2回目で消える', await g(() => Object.keys(JSON.parse(localStorage.getItem('lapview.learn.v1')).q).length === 0));
  log('合格', R.filter((r) => r[1]).length + '/' + R.length);
};
