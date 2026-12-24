// 学習一覧と、最初の課題の画面
module.exports = async ({ p, wait, shot, log }) => {
  const go = (f, a) => p.evaluate(f, a);
  await go(() => document.getElementById('goLearn').click()); await shot('l2_home'); await go(() => { document.getElementById('learn').scrollTop = 9999; }); await shot('l2_home2');
  await go(() => document.querySelector('[data-c="b1"][data-p="p"]').click()); await wait(1500); await shot('l2_b1');
  log(await go(() => ({ s: __ln.LN.s && __ln.LN.s.t, turn: __ln.LN.turn, t: __ln.LN.t, ok: __ln.LN.ok, lk: !!__ln.LK.v, set: __ln.settled() })));
};
