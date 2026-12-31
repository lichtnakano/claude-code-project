// 画面の働きの検査：タイトル画面、読み込み、2 つのモードの操作、エラーからの復帰。パソコンとスマートフォンの縦の画面で行う
const { test, expect, PROCEDURES, apart } = require('./fixture.cjs');

const [chole, appe, tapp, tlh] = PROCEDURES, isPhone = (info) => info.project.name === 'スマートフォン';
const button = (page, name) => page.getByRole('button', { name, exact: true }), mode = (page, name) => page.getByRole('button', { name: new RegExp(`^${name}`) });
const jump = (page, hash) => page.evaluate((h) => { location.hash = h; }, hash), overlap = (a, b) => Math.min(a[2], b[2]) - Math.max(a[0], b[0]) > 0.5 && Math.min(a[3], b[3]) - Math.max(a[1], b[1]) > 0.5;
/** 露出の調整は目標から 2 % 以内で終えるので、同じ視野でも、画素の値はこの程度まで違いうる（0〜255） */
const SAME = 2;
/** 読み込んだ形のデータの術式 */
const packs = (app) => app.asked.flatMap((p) => /^\/packs\/(\w+)-/.exec(p)?.[1] ?? []);
/** 見えている要素の長方形 [左, 上, 右, 下]（px）と、画面からのはみ出し。見出しと段落は、左右を文字の端までとする */
const boxes = (page, query) => page.evaluate((q) => ({
  over: [document.documentElement.scrollWidth - innerWidth, document.documentElement.scrollHeight - innerHeight], screen: [innerWidth, innerHeight],
  list: [...document.querySelectorAll(q)].filter((e) => e.checkVisibility()).map((e) => { const text = document.createRange(); text.selectNodeContents(e); const r = e.getBoundingClientRect(), x = /^(H\d|P)$/.test(e.tagName) ? text.getBoundingClientRect() : r; return [x.left, r.top, x.right, r.bottom]; }),
}), query);
/** 指で押せる範囲が 44 px 四方に満たない要素の名前。要素の中心から上下左右へ 21 px の所で、その要素に当たるかを調べる */
const small = (page, query) => page.evaluate((q) => [...document.querySelectorAll(q)].filter((e) => e.checkVisibility()).filter((e) => {
  e.scrollIntoView({ block: 'nearest', inline: 'center' });
  const r = e.getBoundingClientRect(), x = (r.left + r.right) / 2, y = (r.top + r.bottom) / 2;
  return ![[0, 0], [-21, 0], [21, 0], [0, -21], [0, 21]].every(([dx, dy]) => { const hit = document.elementFromPoint(x + dx, y + dy); return hit && (e.contains(hit) || hit.contains(e)); });
}).map((e) => e.textContent.trim() || e.ariaLabel), query);

/** 画面の中央から (x, y) px だけ、1 本指かマウスでなぞる */
async function drag(page, x, y) {
  const box = await page.locator('#view').boundingBox(), cx = box.x + box.width / 2, cy = box.y + box.height / 2;
  if (await page.evaluate(() => matchMedia('(pointer: coarse)').matches)) {
    const touch = await page.context().newCDPSession(page), send = (type, points) => touch.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([px, py], id) => ({ x: px, y: py, id })) });
    await send('touchStart', [[cx, cy]]);
    for (let i = 1; i <= 8; i++) await send('touchMove', [[cx + (x * i) / 8, cy + (y * i) / 8]]);
    await send('touchEnd', []);
  } else { await page.mouse.move(cx, cy); await page.mouse.down(); await page.mouse.move(cx + x, cy + y, { steps: 8 }); await page.mouse.up(); }
}
/** 画面の中央を、2 本指のピンチかホイールで拡大する */
async function magnify(page) {
  const box = await page.locator('#view').boundingBox(), cx = box.x + box.width / 2, cy = box.y + box.height / 2;
  if (await page.evaluate(() => matchMedia('(pointer: coarse)').matches)) {
    const touch = await page.context().newCDPSession(page), send = (type, points) => touch.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([px, py], id) => ({ x: px, y: py, id })) });
    await send('touchStart', [[cx - 40, cy], [cx + 40, cy]]);
    for (let i = 1; i <= 6; i++) await send('touchMove', [[cx - 40 - 8 * i, cy], [cx + 40 + 8 * i, cy]]);
    await send('touchEnd', []);
  } else { await page.mouse.move(cx, cy); for (let i = 0; i < 3; i++) await page.mouse.wheel(0, -80); }
}

test('タイトル画面は、どの大きさでもスクロールせずに術式とモードを選べ、3D のデータを読み込まない', async ({ page, app }) => {
  await page.goto('/');
  await app.ready('title');
  const own = page.viewportSize();
  for (const size of [own, { width: 360, height: 640 }, { width: 320, height: 568 }, { width: 844, height: 390 }, { width: 768, height: 1024 }, { width: 1920, height: 1080 }]) {
    await page.setViewportSize(size);
    const at = await boxes(page, '#title h1, #title header p, #credit, #list label, #modes button'), name = `${size.width}×${size.height}`;
    expect.soft(at.over, `${name}：はみ出し`).toEqual([0, 0]);
    expect.soft(at.list.length, name).toBe(5 + PROCEDURES.length);
    expect.soft(at.list.filter(([l, t, r, b]) => l < 0 || t < 0 || r > size.width + 0.5 || b > size.height + 0.5), `${name}：画面の外`).toEqual([]);
    expect.soft(await small(page, '#credit, #list label, #modes button'), `${name}：押しにくいボタン`).toEqual([]);
    expect.soft(at.list.flatMap((a, i) => at.list.slice(i + 1).filter((b) => overlap(a, b))), `${name}：重なり`).toEqual([]);
  }
  expect(app.asked.filter((p) => /packs|monitor|textures/.test(p))).toEqual([]);
});

test('選んだ術式で両方のモードを始められ、タイトルへ戻っても選択が残り、形のデータは 1 度だけ読み込む', async ({ page, app }) => {
  await page.goto('/');
  await app.ready('title');
  await page.locator('#list label', { hasText: tapp.title }).click();
  await expect(page.getByRole('radio', { name: new RegExp(tapp.title.replace(/[（）]/g, '.')) })).toBeChecked();
  await expect(page.locator('#poster img.on')).toHaveAttribute('data-id', 'tapp');
  await mode(page, 'フリーモード').click();
  await app.ready('tapp-free');
  await button(page, 'タイトルへ戻る').click();
  await app.ready('title');
  await expect(page.locator('#pick-tapp')).toBeChecked();
  await mode(page, 'ガイドモード').click();
  await app.ready(`tapp-guide-${tapp.steps[0].id}`);
  expect(packs(app)).toEqual(['tapp']);
});

for (const p of PROCEDURES) {
  test(`${p.title}：その術式のデータだけを読み込んで表示する`, async ({ page, app }, info) => {
    await page.goto(`/#${p.id}-free`);
    await app.ready(`${p.id}-free`);
    const seen = await app.look();
    expect(seen.lit).toBeGreaterThan(0.9);
    expect(seen.mean).toBeGreaterThan(45);
    expect(seen.mean).toBeLessThan(190);
    expect(packs(app)).toEqual([p.id]);
    const size = isPhone(info) ? 512 : 1024, images = app.asked.filter((q) => q.startsWith(`/textures/${size}/`));
    expect(images.length).toBeGreaterThanOrEqual(16);
    expect(new Set(images).size).toBe(images.length);
    expect(await page.evaluate(async (list) => Promise.all(list.map(async (q) => (await createImageBitmap(await (await fetch(q)).blob())).height)), images)).toEqual(images.map(() => size));
  });
}

test('ガイドモード：ボタン、一覧、キー、URL、ブラウザーの戻る・進むで手順を移れる', async ({ page, app }) => {
  const at = async (i) => { await app.ready(`chole-guide-${chole.steps[i].id}`); await expect(page.locator('#step-title')).toHaveText(chole.steps[i].title); await expect(page.locator('#number')).toHaveText(String(i + 1)); };
  await page.goto('/');
  await mode(page, 'ガイドモード').click();
  await at(0);
  await expect(button(page, '前へ')).toBeDisabled();
  await button(page, '次へ').click();
  await at(1);
  await page.keyboard.press('ArrowRight');
  await at(2);
  await page.keyboard.press('ArrowLeft');
  await at(1);
  // 一覧
  await button(page, '一覧').click();
  const rows = page.locator('#step-list button');
  await expect(rows).toHaveText(chole.steps.map((s, i) => `${i + 1}${s.title}`));
  await expect(page.locator('#step-list [aria-current="step"]')).toHaveText(`2${chole.steps[1].title}`);
  await page.keyboard.press('ArrowRight');      // 一覧を開いている間は、手順を動かさない
  await expect(page.locator('#number')).toHaveText('2');
  await rows.nth(6).click();
  await at(6);
  await expect(page.locator('#steps')).toBeHidden();
  await button(page, '前へ').click();
  await at(5);
  expect(new URL(page.url()).hash).toBe(`#chole-guide-${chole.steps[5].id}`);
  // 手順の移動は履歴を増やさないので、1 回でタイトルへ戻る
  await page.goBack();
  await app.ready('title');
  await expect(page.locator('#title')).toBeVisible();
  await page.goForward();
  await at(5);
  await page.reload();
  await at(5);
  await jump(page, 'chole-guide-check');
  await at(8);
  await expect(button(page, '次へ')).toBeDisabled();
});

test('一覧と出典は、どの大きさでも画面に収まり、ボタン、Esc、外側のクリックで閉じる', async ({ page, app }) => {
  const own = page.viewportSize(), fits = async (id) => {
    for (const size of [own, { width: 360, height: 640 }, { width: 844, height: 390 }]) {
      await page.setViewportSize(size);
      const { over, list: [[l, t, r, b]] } = await boxes(page, id);
      expect.soft(over, `${id} ${size.width}×${size.height}`).toEqual([0, 0]);
      expect.soft(l >= 0 && t >= 0 && r <= size.width && b <= size.height, `${id} ${size.width}×${size.height}：${[l, t, r, b]}`).toBe(true);
      expect.soft(await small(page, `${id} button`), `${id} ${size.width}×${size.height}：押しにくいボタン`).toEqual([]);
    }
    await page.setViewportSize(own);
  };
  await page.goto('/');
  await app.ready('title');
  const about = page.locator('#about');
  await button(page, '出典').click();
  await expect(about).toBeVisible();
  await fits('#about');
  for (const name of ['Z-Anatomy', 'BodyParts3D', 'DSAD', '作図']) await expect(about).toContainText(name);
  const links = await about.locator('#sources a').evaluateAll((list) => list.map((a) => a.href)), cited = PROCEDURES.flatMap((p) => [...new Set(p.steps.flatMap((s) => s.sources))].map((doi) => `https://doi.org/${doi}`));
  expect(links).toEqual(cited);
  await about.getByRole('button', { name: '閉じる' }).click();
  await expect(about).toBeHidden();
  await button(page, '出典').click();
  await page.keyboard.press('Escape');
  await expect(about).toBeHidden();
  await button(page, '出典').click();
  await page.mouse.click(4, 4);
  await expect(about).toBeHidden();
  await page.goto('/#tlh-guide');
  await app.ready('tlh-guide-field');
  await button(page, '一覧').click();
  await fits('#steps');
  await page.locator('#steps').getByRole('button', { name: '閉じる' }).click();
  await expect(page.locator('#steps')).toBeHidden();
});

test('ガイドモード：回転と拡大のあと、「規定視野」で元の視野に戻る', async ({ page, app }) => {
  await page.goto('/#chole-guide-cvs');
  await app.ready('chole-guide-cvs');
  const start = await app.look();
  await drag(page, 70, 30);
  const turned = await app.look();
  await magnify(page);
  const near = await app.look();
  expect(apart(turned, start)).toBeGreaterThan(4);
  expect(apart(near, turned)).toBeGreaterThan(3);
  for (const s of [turned, near]) expect(s.lit).toBeGreaterThan(0.9);
  await button(page, '規定視野').click();
  await app.ready('chole-guide-cvs');
  expect(apart(await app.look(), start)).toBeLessThan(SAME);
});

test('ガイドモード：名札を消して出せる', async ({ page, app }) => {
  await page.goto('/#tlh-guide-ureter');
  await app.ready('tlh-guide-ureter');
  const shown = page.locator('#tags > .on');
  await expect(shown.first()).toBeVisible();
  await button(page, '名札').click();
  await expect(button(page, '名札')).toHaveAttribute('aria-pressed', 'false');
  await expect(shown.first()).toBeHidden();
  await button(page, '次へ').click();      // 消したまま次の手順へ進む
  await app.ready('tlh-guide-uterine');
  await expect(shown.first()).toBeHidden();
  await button(page, '名札').click();
  await expect(shown.first()).toBeVisible();
});

test('OS で視差効果を減らしていても、手順の移動は途切れず、視点はゆっくり動く', async ({ page, app }) => {
  const spent = [];
  for (const reducedMotion of ['no-preference', 'reduce']) {
    await page.emulateMedia({ reducedMotion });
    await page.goto('about:blank');
    await page.goto('/#appe-guide-base');
    await app.ready('appe-guide-base');
    const start = Date.now();
    await button(page, '次へ').click();
    await app.ready('appe-guide-whole');
    spent.push(Date.now() - start);
  }
  console.log(`移動の時間（ms）：${spent.join('、')}`);
  expect(spent[1]).toBeGreaterThan(spent[0] + 300);
});

test('手順を進めると、視点が途中の視野を通って動く', async ({ page, app }) => {
  // 描くたびに、3D の画面を縮めて記録する。ソフトウェア描画でもコマ数が足りるように、画面を小さくする
  await page.addInitScript(() => {
    const next = window.requestAnimationFrame.bind(window), g = new OffscreenCanvas(48, 48).getContext('2d', { willReadFrequently: true });
    window.film = null;
    window.requestAnimationFrame = (f) => next((t) => {
      f(t);
      if (!window.film) return;
      g.clearRect(0, 0, 48, 48);
      g.drawImage(document.querySelector('#view'), 0, 0, 48, 48);
      const { data } = g.getImageData(0, 0, 48, 48);
      if (data.some((v, i) => i % 4 < 3 && v > 20)) window.film.push([...data]);      // 何も描かなかったコマは空になる
    });
  });
  await page.setViewportSize({ width: 360, height: 300 });
  await page.goto('/#chole-guide-field');
  await app.ready('chole-guide-field');
  await page.evaluate(() => { window.film = []; });
  await button(page, '次へ').click();
  await app.ready('chole-guide-fundus');
  const film = await page.evaluate(() => window.film), diff = (a, b) => a.reduce((s, v, i) => s + Math.abs(v - b[i]), 0) / a.length, end = film.at(-1), whole = diff(film[0], end), left = film.map((f) => diff(f, end) / whole), jumps = film.slice(1).map((f, i) => diff(f, film[i]) / whole);
  console.log(`コマ数 ${film.length}、終わりの画面との差 ${left.map((v) => v.toFixed(2)).join(' ')}`);
  expect(whole).toBeGreaterThan(8);
  expect(left.filter((v) => v > 0.1 && v < 0.95).length).toBeGreaterThanOrEqual(3);
  expect(Math.max(...jumps)).toBeLessThan(0.85);
});

test('読み込みの途中で手順を進めても、読み込みは 1 度で、進めた先の手順が出る', async ({ page, app }) => {
  await page.goto('/#appe-guide-meso');
  await app.ready('appe-guide-meso');
  const goal = await app.look();
  await page.goto('/');
  await page.reload();
  await app.ready('title');
  app.asked.length = 0;
  await page.locator('#list label', { hasText: appe.title }).click();
  await mode(page, 'ガイドモード').click();
  for (let i = 0; i < 3; i++) await button(page, '次へ').click();
  await app.ready('appe-guide-meso');
  await expect(page.locator('#number')).toHaveText('4');
  expect(packs(app)).toEqual(['appe']);
  expect(apart(await app.look(), goal)).toBeLessThan(SAME);
  // 動いている途中で続けて押しても、最後の手順の視野に落ち着く
  await button(page, '次へ').click();
  await button(page, '次へ').click();
  await button(page, '前へ').click();
  await button(page, '前へ').click();
  await app.ready('appe-guide-meso');
  expect(apart(await app.look(), goal)).toBeLessThan(SAME);
});

test('フリーモード：臓器の群を消して戻せる。名札は重ならず、最初の視野に戻せる', async ({ page, app }) => {
  await page.goto('/#chole-free');
  await app.ready('chole-free');
  const start = await app.look(), chips = page.locator('#chips button'), names = await chips.allTextContents();
  expect(names[0]).toBe('鉗子・トロッカー');
  expect(names.slice(1, 3).every((n) => ['胆嚢・胆管', '肝臓', '間膜・脂肪', '血管'].includes(n))).toBe(true);
  expect((await boxes(page, '#free-bar button')).over).toEqual([0, 0]);
  expect(await small(page, '#free-bar button, #back, #dial')).toEqual([]);
  const { screen, list: [view] } = await boxes(page, '#view');
  expect(((view[2] - view[0]) * (view[3] - view[1])) / (screen[0] * screen[1])).toBeGreaterThanOrEqual(0.8);
  for (const name of ['鉗子・トロッカー', '肝臓', '間膜・脂肪']) {
    const chip = button(page, name);
    await expect(chip).toHaveAttribute('aria-pressed', 'true');
    await chip.click();
    await expect(chip).toHaveAttribute('aria-pressed', 'false');
    await app.ready('chole-free');
    const gone = await app.look();
    expect(apart(gone, start), name).toBeGreaterThan(name === '鉗子・トロッカー' ? 1.5 : 3);
    expect(gone.lit).toBeGreaterThan(0.9);
    await chip.click();
    await app.ready('chole-free');
    expect(apart(await app.look(), start)).toBeLessThan(SAME);
  }
  await button(page, '名札').click();
  await expect.poll(async () => (await boxes(page, '#tags > .on')).list.length).toBeGreaterThanOrEqual(4);
  await page.waitForTimeout(400);
  const { list } = await boxes(page, '#tags > .on, #back, #dial');
  expect(list.flatMap((a, i) => list.slice(i + 1).filter((b) => overlap(a, b)))).toEqual([]);
  await drag(page, -60, 20);
  expect(apart(await app.look(), start)).toBeGreaterThan(4);
  await button(page, '最初の視野に戻す').click();
  await app.ready('chole-free');
  expect(apart(await app.look(), start)).toBeLessThan(SAME);
});

test('フリーモード：つまみで光学軸を回せ、矢印キーでも回る。ガイドモードには出さない', async ({ page, app }) => {
  await page.goto('/#appe-free');
  await app.ready('appe-free');
  const start = await app.look(), dial = page.getByRole('slider', { name: '光学軸の回転' }), angle = async () => Number(await dial.getAttribute('aria-valuenow')), first = await angle(), { x, y, width, height } = await dial.boundingBox(), cx = x + width / 2, cy = y + height / 2;
  await page.mouse.move(cx + 20, cy);
  await page.mouse.down();
  for (let i = 1; i <= 8; i++) await page.mouse.move(cx + 20 * Math.cos(i * 0.1), cy - 20 * Math.sin(i * 0.1));
  await page.mouse.up();
  await expect.poll(async () => Math.abs((await angle()) - first)).toBeGreaterThan(15);
  expect(apart(await app.look(), start)).toBeGreaterThan(3);
  const turned = await angle();
  await dial.focus();
  await page.keyboard.press('ArrowLeft');
  await expect.poll(angle).toBeLessThan(turned);
  await button(page, '最初の視野に戻す').click();
  await app.ready('appe-free');
  expect(await angle()).toBe(first);
  await jump(page, 'appe-guide');
  await app.ready('appe-guide-field');
  await expect(dial).toBeHidden();
});

test('フリーモード：群を消すと、その奥にある構造が現れて名札が付く', async ({ page, app }) => {
  const tags = () => page.locator('#tags > .on').allTextContents();
  for (const [id, group, behind] of [['chole', '間膜・脂肪', /総肝管|総胆管|膵臓/], ['tlh', '生殖器', /膀胱/]]) {
    await page.goto(`/#${id}-free`);
    await app.ready(`${id}-free`);
    if ((await button(page, '名札').getAttribute('aria-pressed')) === 'false') await button(page, '名札').click();
    await expect.poll(async () => (await tags()).length).toBeGreaterThanOrEqual(4);
    expect((await tags()).join()).not.toMatch(behind);
    await button(page, group).click();
    await expect.poll(async () => (await tags()).join(), { timeout: 15000 }).toMatch(behind);
  }
});

test('読み込みに失敗したら知らせ、「もう一度読み込む」で表示できる', async ({ page, app }) => {
  let broken = true;
  await page.route('**/packs/appe-*.json', (r) => (broken ? r.abort() : r.continue()));
  app.forgive(/packs\/appe|Failed to fetch|ERR_FAILED/);
  await page.goto('/#appe-guide');
  await expect(page.locator('#status')).toHaveText('読み込めませんでした。通信状態を確かめてください');
  broken = false;
  await button(page, 'もう一度読み込む').click();
  await app.ready('appe-guide-field');
  await expect(page.locator('#status')).toHaveText('');
  await expect(button(page, 'もう一度読み込む')).toBeHidden();
  expect((await app.look()).lit).toBeGreaterThan(0.9);
});

test('WebGL のコンテキストが途切れても、同じ視野に戻る。途切れている間に進めた手順も表示する', async ({ page, app }) => {
  await page.goto('/#tapp-guide-mpo');
  await app.ready('tapp-guide-mpo');
  const goal = await app.look(), status = page.locator('#status');
  await app.cut();
  await expect(status).toHaveText('描画を復元しています');
  await app.restore();
  await expect(status).toHaveText('', { timeout: 60000 });
  expect(apart(await app.look(), goal)).toBeLessThan(SAME);
  await button(page, '前へ').click();
  await app.ready('tapp-guide-medial');
  await app.cut();
  await expect(status).toHaveText('描画を復元しています');
  await button(page, '次へ').click();
  await app.restore();
  await expect(status).toHaveText('', { timeout: 60000 });
  await app.ready('tapp-guide-mpo');
  await page.waitForTimeout(1200);
  expect(apart(await app.look(), goal)).toBeLessThan(SAME);
});

/** GPU に置いたもの（バッファ、テクスチャ、プログラムなど）を、作った数から消した数を引いて数える */
const countGpu = (page) => page.addInitScript(() => {
  const live = {}, g = WebGL2RenderingContext.prototype, sizes = new Map(), flat = new Map();
  window.gpu = { live, bytes: 0 };
  for (const kind of ['Buffer', 'Texture', 'Framebuffer', 'Renderbuffer', 'Program', 'VertexArray']) {
    const [make, drop] = [g[`create${kind}`], g[`delete${kind}`]];
    live[kind] = 0;
    g[`create${kind}`] = function () { const o = make.call(this); live[kind]++; return o; };
    g[`delete${kind}`] = function (o) { if (o) { live[kind]--; window.gpu.bytes -= sizes.get(o) ?? 0; sizes.delete(o); } drop.call(this, o); };
  }
  const { bufferData, texStorage2D, texImage2D, generateMipmap } = g, put = (o, n) => { window.gpu.bytes += n - (sizes.get(o) ?? 0); sizes.set(o, n); };
  g.bufferData = function (target, data, ...rest) { const at = { [this.ARRAY_BUFFER]: this.ARRAY_BUFFER_BINDING, [this.ELEMENT_ARRAY_BUFFER]: this.ELEMENT_ARRAY_BUFFER_BINDING, [this.PIXEL_PACK_BUFFER]: this.PIXEL_PACK_BUFFER_BINDING, [this.UNIFORM_BUFFER]: this.UNIFORM_BUFFER_BINDING }[target]; put(this.getParameter(at), typeof data === 'number' ? data : data.byteLength); bufferData.call(this, target, data, ...rest); };
  g.texStorage2D = function (target, levels, format, w, h) { put(this.getParameter(this.TEXTURE_BINDING_2D), Array.from({ length: levels }, (_, k) => 4 * Math.max(1, w >> k) * Math.max(1, h >> k)).reduce((a, b) => a + b, 0)); texStorage2D.call(this, target, levels, format, w, h); };
  g.texImage2D = function (...a) { const [w, h] = a.length > 6 ? [a[3], a[4]] : [a[5].width, a[5].height], o = this.getParameter(this.TEXTURE_BINDING_2D); flat.set(o, 4 * w * h); put(o, 4 * w * h); texImage2D.apply(this, a); };
  g.generateMipmap = function (target) { const o = this.getParameter(this.TEXTURE_BINDING_2D); if (flat.has(o)) put(o, (flat.get(o) * 4) / 3); generateMipmap.call(this, target); };
});
/** 測光の読み取りなどの一時的なものが消えて、数が変わらなくなるまで待つ */
const gpu = async (page) => { let last = ''; for (;;) { await page.waitForTimeout(500); const now = await page.evaluate(() => JSON.stringify({ ...window.gpu.live, KB: Math.round(window.gpu.bytes / 1000) })); if (now === last) return JSON.parse(now); last = now; } };

test('4 術式を 2 周しても、GPU に置くものが増えず、最初の術式が同じように写る', async ({ page, app }, info) => {
  await countGpu(page);
  await page.goto('/#chole-free');
  await app.ready('chole-free');
  const first = await app.look(), laps = [await gpu(page)];
  for (let lap = 0; lap < 2; lap++) {
    for (const p of [appe, tapp, tlh, chole]) { await jump(page, `${p.id}-free`); await app.ready(`${p.id}-free`); }
    laps.push(await gpu(page));
  }
  console.log(info.project.name, JSON.stringify(laps));
  expect(laps[0].Texture).toBeGreaterThan(8);
  expect(laps[0].KB).toBeGreaterThan(5000);
  expect(laps[1]).toEqual(laps[0]);
  expect(laps[2]).toEqual(laps[0]);
  expect(apart(await app.look(), first)).toBeLessThan(SAME);
});

test('全手順を 2 回たどっても、GPU に置くものが増えない', async ({ page, app }, info) => {
  await countGpu(page);
  await page.goto('/#tlh-guide');
  const laps = [];
  for (let lap = 0; lap < 3; lap++) {
    for (const s of tlh.steps) { await jump(page, `tlh-guide-${s.id}`); await app.ready(`tlh-guide-${s.id}`); }
    laps.push(await gpu(page));
  }
  console.log(info.project.name, JSON.stringify(laps));
  expect(laps[1]).toEqual(laps[0]);
  expect(laps[2]).toEqual(laps[0]);
});

test('動いている間だけ解像度を下げ、止まると元へ戻す', async ({ page, app }) => {
  await page.goto('/#tlh-free');
  await app.ready('tlh-free');
  await page.waitForTimeout(700);
  const seen = await page.evaluate(async () => {
    const v = document.querySelector('#view'), full = Math.floor(v.clientWidth * Math.min(devicePixelRatio, 2)), seen = [], r = v.getBoundingClientRect(), send = (type, x, buttons) => { v.dispatchEvent(new PointerEvent(type, { pointerId: 1, isPrimary: true, bubbles: true, clientX: r.x + x, clientY: r.y + 150, buttons })); };
    v.setPointerCapture = () => undefined;      // 合成した操作には、本物のポインターがない
    send('pointerdown', 100, 1);
    for (let i = 0; i < 90; i++) { send('pointermove', 100 + (i % 2 ? 6 : 0), 1); await new Promise((ok) => { requestAnimationFrame(ok); }); seen.push(v.width); }
    send('pointerup', 100, 0);
    await new Promise((ok) => { setTimeout(ok, 1500); });
    return { full, moving: Math.min(...seen), rest: v.width };
  });
  expect(seen.moving).toBeLessThan(seen.full);      // ソフトウェア描画では、必ず 1 コマの時間が目安を超える
  expect(seen.rest).toBe(seen.full);
});

test('画面の向きを変えると、その向きの規定視野になり、戻すと元の視野に戻る', async ({ page, app }) => {
  const own = page.viewportSize(), turned = { width: own.height, height: own.width };
  await page.goto('/#chole-guide-fundus');
  await app.ready('chole-guide-fundus');
  const start = await app.look();
  await page.setViewportSize(turned);
  await page.waitForTimeout(1200);
  const wide = await app.look(), at = await boxes(page, '#view, #guide-bar, #tags > .on');
  expect(at.over).toEqual([0, 0]);
  expect(at.list.filter(([l, t, r, b]) => l < -0.5 || t < -0.5 || r > turned.width + 0.5 || b > turned.height + 0.5)).toEqual([]);
  expect(at.list.length).toBeGreaterThanOrEqual(5);
  expect(wide.lit).toBeGreaterThan(0.9);
  await page.setViewportSize(own);
  await page.waitForTimeout(1200);
  expect(apart(await app.look(), start)).toBeLessThan(SAME);
});
