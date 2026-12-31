// ガイドモードの全術式・全手順を、4 つの大きさの画面で「次へ」を押して進み、配置、名札、3D の写り方を確かめる
const { test, expect, PROCEDURES } = require('./fixture.cjs');

/** 画面の配置。長方形は [左, 上, 右, 下]（px） */
const layout = (page) => page.evaluate(() => {
  const rect = (e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; }, all = (q) => [...document.querySelectorAll(q)].filter((e) => e.checkVisibility()), title = document.querySelector('#step-title');
  return {
    screen: [0, 0, innerWidth, innerHeight], over: [document.documentElement.scrollWidth - innerWidth, document.documentElement.scrollHeight - innerHeight],
    view: rect(document.querySelector('#view')), bar: rect(document.querySelector('#guide-bar')), heading: rect(document.querySelector('#guide-bar h2')), cut: title.scrollWidth - title.clientWidth, title: title.textContent, number: document.querySelector('#number').textContent,
    keys: all('#guide-bar button').map((b) => [b.textContent, rect(b)]), back: rect(document.querySelector('#back')),
    labels: all('#tags > .on').map((l) => [l.dataset.id, rect(l)]),
  };
});
const meet = (a, b, slack = 0.5) => Math.min(a[2], b[2]) - Math.max(a[0], b[0]) > slack && Math.min(a[3], b[3]) - Math.max(a[1], b[1]) > slack, within = (a, b, slack = 0.5) => a[0] >= b[0] - slack && a[1] >= b[1] - slack && a[2] <= b[2] + slack && a[3] <= b[3] + slack;

for (const p of PROCEDURES) {
  test(`${p.title}：全 ${p.steps.length} 手順`, async ({ page, app }, info) => {
    const rows = [];
    await page.goto(`/#${p.id}-guide`);
    for (const [i, s] of p.steps.entries()) {
      if (i) await page.getByRole('button', { name: '次へ', exact: true }).click();
      await app.ready(`${p.id}-guide-${s.id}`);
      const { lit, mean } = await app.look(), at = await layout(page), share = ((at.view[2] - at.view[0]) * (at.view[3] - at.view[1])) / (at.screen[2] * at.screen[3]), name = `手順 ${i + 1} ${s.title}`;
      rows.push({ 手順: `${i + 1} ${s.title}`, '3D の割合': +(100 * share).toFixed(1), 名札: `${at.labels.length} / ${s.labels.length}`, 写っていない名札: s.labels.filter((id) => !at.labels.some(([l]) => l === id)).join(' ') || '-', 写る割合: +(100 * lit).toFixed(1), 明るさ: Math.round(mean) });
      expect.soft([at.number, at.title], name).toEqual([String(i + 1), s.title]);
      expect.soft(at.over, `${name}：画面からのはみ出し`).toEqual([0, 0]);
      expect.soft(at.cut, `${name}：手順名が途中で切れる`).toBeLessThanOrEqual(0);
      expect.soft(share, `${name}：3D の領域`).toBeGreaterThanOrEqual(0.8);
      // 重なり：3D とバー、手順名とボタン、ボタンどうし、名札どうし、名札と戻るボタン
      const boxes = [['手順名', at.heading], ...at.keys], met = [];
      if (meet(at.view, at.bar)) met.push('3D とバー');
      for (const list of [boxes, [['戻る', at.back], ...at.labels]]) list.forEach(([a, r], k) => { for (const [b, q] of list.slice(k + 1)) if (meet(r, q)) met.push(`${a} と ${b}`); });
      expect.soft(met, `${name}：重なり`).toEqual([]);
      expect.soft([...boxes.filter(([, r]) => !within(r, at.bar)), ...at.labels.filter(([, r]) => !within(r, at.view))].map(([n]) => n), `${name}：枠の外`).toEqual([]);
      expect.soft(at.keys.filter(([, r]) => r[3] - r[1] < 43.5 || r[2] - r[0] < 43.5).map(([n]) => n), `${name}：44 px より小さいボタン`).toEqual([]);
      expect.soft(at.labels.length, `${name}：名札の数`).toBeGreaterThanOrEqual(Math.min(3, s.labels.length));
      expect.soft(s.focus.filter((id) => s.labels.includes(id) && !at.labels.some(([l]) => l === id)), `${name}：強調した構造の名札が出ない`).toEqual([]);
      expect.soft(lit, `${name}：写っている割合`).toBeGreaterThan(0.9);
      expect.soft(mean, `${name}：明るさ`).toBeGreaterThan(45);
      expect.soft(mean, `${name}：明るさ`).toBeLessThan(190);
    }
    await expect(page.getByRole('button', { name: '次へ', exact: true })).toBeDisabled();
    info.annotations.push({ type: 'rows', description: JSON.stringify(rows) });
    console.log(`${info.project.name} ${p.title}\n${rows.map((r) => Object.values(r).join('  ')).join('\n')}`);
  });
}
