module.exports = async ({ p, wait, shot, log }) => {
  await shot('l1_menu'); await p.evaluate(() => document.getElementById('goLearn').click()); await wait(300); await shot('l1_home');
  await p.evaluate(() => { document.getElementById('learn').scrollTop = 9999; }); await wait(200); await shot('l1_home2');
  await p.evaluate(() => { document.querySelector('[data-c="b1"][data-p="p"]').click(); }); await wait(2500); await shot('l1_b1');
  log(await p.evaluate(() => ({ s: __ln.LN.s && __ln.LN.s.t, turn: __ln.LN.turn, t: __ln.LN.t })));
};
