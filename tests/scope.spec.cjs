// フリーモードの鏡筒の検査。ドラッグ、ホイール、2 本指の操作、光学軸の回転を、乱数で続けて与え、描画に使うカメラの行列から、
// 臍部の支点、30°の斜視、可動域、腹腔の中にあること、鉗子に当たらないことを、操作のたびに確かめる
const { test, expect, PROCEDURES, MOVED } = require('./fixture.cjs');

/** 乱数で与える操作の数 */
const TIMES = 2500;

const wander = async ([id, step, times, hide]) => {
  const { engine, distance, crossing, open, UMBILICUS, THREE, procedures } = globalThis.lab, { scope } = engine, { camera } = scope, V = THREE.Vector3, canvas = document.querySelector('canvas'), { ports } = procedures.find((p) => p.id === id);
  await open(id, step, { hide, show: [] });
  engine.arm(true);
  canvas.setPointerCapture = () => {};
  // 毎回同じ並びになる乱数
  let seed = 20261231;
  const random = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }, between = (a, b) => a + (b - a) * random();
  const point = (type, pointerId, x, y, o = {}) => canvas.dispatchEvent(new PointerEvent(type, { pointerId, clientX: x, clientY: y, bubbles: true, buttons: 1, ...o })), wheel = (o) => canvas.dispatchEvent(new WheelEvent('wheel', { cancelable: true, bubbles: true, ...o }));
  const drag = (o) => { const x = between(0, 480), y = between(0, 300), dx = between(-160, 160), dy = between(-160, 160); point('pointerdown', 1, x, y, o); for (let i = 1; i <= 4; i++) point('pointermove', 1, x + (dx * i) / 4, y + (dy * i) / 4, o); point('pointerup', 1, x + dx, y + dy, o); };
  const two = () => { const c = [between(100, 380), between(60, 240)], r = between(30, 90), a = between(0, 6), k = between(0.4, 2.2), b = between(-1.2, 1.2), at = (s, t) => { const q = r * (1 + (k - 1) * t), w = a + b * t; return [c[0] + s * q * Math.cos(w), c[1] + s * q * Math.sin(w)]; }; point('pointerdown', 1, ...at(1, 0)); point('pointerdown', 2, ...at(-1, 0)); for (let i = 1; i <= 4; i++) { point('pointermove', 1, ...at(1, i / 4)); point('pointermove', 2, ...at(-1, i / 4)); } point('pointerup', 1, ...at(1, 1)); point('pointerup', 2, ...at(-1, 1)); };
  const acts = { ドラッグ: () => { drag(); }, 右ドラッグ: () => { drag({ buttons: 2 }); }, ホイール: () => { for (let i = 0; i < 3; i++) wheel({ deltaY: between(-140, 140) }); }, '横のスクロール': () => { wheel({ deltaX: between(-140, 140), deltaY: 2 }); }, ピンチ: () => { wheel({ deltaY: between(-30, 30), ctrlKey: true }); }, '2 本の指': two, 回転のつまみ: () => { engine.roll(between(-60, 60)); } }, names = Object.keys(acts);
  const U = UMBILICUS.clone(), wrong = [], most = { support: 0, lens: 0 }, seen = { depth: [99, 0], pitch: [99, 0], tool: 99 }, moved = Object.fromEntries(names.map((n) => [n, [0, 0]])), told = new Set();
  const cavity = engine.range(), rods = engine.rig, look = (name) => {
    scope.follow(scope.pose, 0);
    // カメラの行列だけから求める。支点からレンズへの向きと、視線のなす角が 30°で、レンズは支点を通る軸の上にある
    const eye = new V().setFromMatrixPosition(camera.matrixWorld), view = new V(0, 0, -1).transformDirection(camera.matrixWorld), arm = eye.clone().sub(U), depth = arm.length(), axis = arm.clone().normalize(), lens = Math.abs(THREE.MathUtils.radToDeg(axis.angleTo(view)) - 30), pitch = THREE.MathUtils.radToDeg(Math.asin(-axis.y)), said = globalThis.lab.sightline(scope.pose), support = said.axis.clone().multiplyScalar(-scope.pose.depth).add(eye).distanceTo(U);
    most.support = Math.max(most.support, support);
    most.lens = Math.max(most.lens, lens);
    seen.depth = [Math.min(seen.depth[0], depth), Math.max(seen.depth[1], depth)];
    seen.pitch = [Math.min(seen.pitch[0], pitch), Math.max(seen.pitch[1], pitch)];
    const fail = (why) => { if (wrong.length < 12) wrong.push(`${name}：${why}（左右 ${scope.pose.yaw.toFixed(1)}、傾き ${pitch.toFixed(1)}、深さ ${depth.toFixed(1)}）`); };
    if (!cavity.holds(eye)) fail('レンズが動ける範囲の外');
    // 臍部のトロッカーの筒（2.6 cm）から先の鏡筒が、組織を貫かず、鉗子（半径 0.255 cm）とカニューレ（外側の半径は口径ごと）に触れない。鏡筒の半径は 0.5 cm
    const met = depth > 2.6 && crossing(U.clone().addScaledVector(axis, 2.6), eye);
    if (met) fail(`鏡筒が ${met.id} を貫く`);
    for (const { id: port, size } of ports) for (const [part, long, r] of [['カニューレ', 2.6, size === 12 ? 0.765 : 0.415], ['鉗子', rods.trocars.get(port).depth, 0.255]]) {
      const t = rods.trocars.get(port), gap = long >= 2.6 ? distance(U, axis, depth, t.root.position, t.axis, long) - 0.5 - r : 99;
      seen.tool = Math.min(seen.tool, gap);
      if (gap < 0) fail(`${port} の${part}に当たる（${gap.toFixed(2)}）`);
    }
    told.add([scope.pose.yaw / 15, pitch / 10, depth / 3].map(Math.round).join());
  };
  look('はじめ');
  for (let i = 0; i < times; i++) {
    const name = names[Math.floor(random() * names.length)], before = { ...scope.pose };
    acts[name]();
    look(name);
    const { pose } = scope;
    moved[name][1]++;
    if (['yaw', 'pitch', 'depth', 'spin'].some((k) => Math.abs(pose[k] - before[k]) > 0.2)) moved[name][0]++;
    // ときどき、最初の視野へ戻してから続ける
    if (i % 250 === 249) { engine.home(); scope.home(scope.pose, true); engine.seek(engine.at); look('最初の視野'); }
  }
  return { wrong, most, seen, moved, places: told.size };
};

for (const p of PROCEDURES) for (const [name, hide] of [['すべての臓器', []], ['腸と間膜を消したとき', ['smallBowel', 'ascendingColon', 'transverseColon', 'greaterOmentum', 'cecum', 'sigmoidColon']]]) {
  test(`${p.title}：フリーモードの鏡筒が、支点と可動域を外れない（${name}）`, async ({ lab }) => {
    const { wrong, most, seen, moved, places } = await lab.evaluate(wander, [p.id, p.steps.findIndex((s) => s.id === p.free.step), TIMES / 2, hide]), done = Object.values(moved).reduce((s, [a]) => s + a, 0);
    console.log(`${p.title}（${name}）：操作 ${TIMES / 2} 回（動いた ${done} 回）、訪れた姿勢 ${places} 通り。支点からのずれ 最大 ${most.support.toExponential(1)} cm、30°からのずれ 最大 ${most.lens.toExponential(1)}°、深さ ${seen.depth.map((v) => v.toFixed(1)).join('〜')} cm、傾き ${seen.pitch.map((v) => v.toFixed(0)).join('〜')}°、鉗子・カニューレとのすき間 最小 ${seen.tool.toFixed(2)} cm`);
    expect.soft(wrong).toEqual([]);
    expect.soft(most.support).toBeLessThanOrEqual(1e-6);
    expect.soft(most.lens).toBeLessThanOrEqual(1e-4);
    expect.soft(seen.depth[0]).toBeGreaterThanOrEqual(3 - 1e-6);
    expect.soft(seen.depth[1]).toBeLessThanOrEqual(28 + 1e-6);
    expect.soft(seen.pitch[0]).toBeGreaterThanOrEqual(8 - 1e-6);
    expect.soft(seen.pitch[1]).toBeLessThanOrEqual(85 + 1e-6);
    // 端で動けなくなっていない。どの操作でも、半分以上は視野が変わる
    for (const [k, [a, n]] of Object.entries(moved)) expect.soft(a / n, `${k}で動いた割合`).toBeGreaterThan(0.5);
  });
}

for (const [shape, width, height] of [['横', 1280, 800], ['縦', 390, 844]]) test(`全手順の規定視野と、ガイドモードの視野の移動が、支点と可動域の中にある（${shape}の画面）`, async ({ lab }) => {
  await lab.setViewportSize({ width, height });
  const rows = await lab.evaluate(async (tall) => {
    const { engine, open, procedures, crossing, UMBILICUS, sightline } = globalThis.lab, out = [], FINE = 40;
    for (const p of procedures) {
      await open(p.id, 0);
      for (let i = 0; i <= FINE * (p.steps.length - 1); i++) {
        const u = i / FINE, whole = i % FINE === 0;
        engine.seek(u);
        const { pose } = engine.scope, { eye, axis } = sightline(pose), met = pose.depth > 2.6 && crossing(UMBILICUS.clone().addScaledVector(axis, 2.6), eye), inside = !whole || engine.range().holds(eye), clear = engine.rig.clear(axis, pose.depth);
        const plan = (tall && p.steps[Math.round(u)].tall) || p.steps[Math.round(u)].pose, kept = !whole || Object.entries(plan).every(([k, v]) => Math.abs((((pose[k] - v) % 360) + 540) % 360 - 180) < 1e-6);
        if (met || !inside || !clear || !kept) out.push(`${p.id} 位置 ${u}：${[met && `鏡筒が ${met.id} を貫く`, !inside && 'レンズが動ける範囲の外', !clear && '鉗子かカニューレに当たる', !kept && '規定視野と違う'].filter(Boolean).join('、')}`);
      }
    }
    return out;
  }, shape === '縦');
  expect(rows).toEqual([]);
});

/** 規定視野で、短いドラッグ（45 px）による 4 方向の首振り、左右 30°の回転、距離を 0.7 倍・1.4 倍にする挿入・引き抜きを与え、求めた量のうち実際に動いた割合を測る */
const freedom = async (id) => {
  const { engine, open } = globalThis.lab, { scope } = engine, out = [], rad = Math.PI / 180;
  const drag = (x, y) => (n) => { scope.pivot((45 * x) / n, (45 * y) / n); }, roll = (a) => (n) => { scope.roll(a / n); }, push = (k) => (n) => { scope.push(k ** (1 / n)); };
  const acts = { 左: drag(-1, 0), 右: drag(1, 0), 上: drag(0, -1), 下: drag(0, 1), 右回し: roll(30), 左回し: roll(-30), 挿入: push(0.7), 引き抜き: push(1.4) };
  await open(id, 0);
  for (const [k, step] of engine.flow.procedure.steps.entries()) {
    const row = {};
    for (const [name, act] of Object.entries(acts)) {
      engine.seek(k);
      scope.home(engine.course(), true);
      scope.measure();
      const a = { ...scope.pose }, far = scope.distance;
      for (let i = 0; i < 10; i++) act(10);
      const b = scope.own ?? a, turn = Math.hypot((b.yaw - a.yaw) * Math.cos(a.pitch * rad), b.pitch - a.pitch);
      row[name] = name === '挿入' ? Math.log(scope.distance / far) / Math.log(0.7) : name === '引き抜き' ? Math.log(scope.distance / far) / Math.log(1.4) : name.endsWith('回し') ? Math.abs(b.spin - a.spin) / 30 : turn / ((45 * 0.315 * far) / (far + a.depth));
    }
    scope.home(engine.course(), true);
    out.push([step.id, row]);
  }
  return out;
};

for (const p of PROCEDURES) test(`${p.title}：どの手順の規定視野からも、鏡筒を動かせる`, async ({ lab }) => {
  for (const [shape, width, height] of [['横', 1280, 800], ['縦', 390, 844]]) {
    await lab.setViewportSize({ width, height });
    const rows = await lab.evaluate(freedom, p.id), tight = rows.map(([id, row]) => [id, Object.entries(row).filter(([, v]) => v < 0.3).map(([k, v]) => `${k} ${Math.round(100 * v)} %`)]).filter(([, v]) => v.length);
    console.log(`${p.title}（${shape}の画面）：動ける量が求めた量の 3 割に満たない操作：${tight.map(([id, v]) => `${id}（${v.join('、')}）`).join(' ') || 'なし'}`);
    // 狭い所でも、8 つの操作のうち 7 つは動く
    if (MOVED.includes(p.id)) for (const [id, v] of tight) expect.soft(v.length, `${id}（${shape}）：${v.join('、')}`).toBeLessThanOrEqual(1);
  }
});

test('フリーモードの操作の向き：ドラッグで首振り、ホイールで挿入と引き抜き、右ドラッグで光学軸の回転', async ({ lab }) => {
  const pose = () => lab.evaluate(() => ({ ...globalThis.lab.engine.scope.pose })), rest = () => lab.waitForFunction(() => globalThis.lab.engine.settled, null, { timeout: 30000 });
  const start = async () => { await lab.evaluate(async () => { const { open, engine } = globalThis.lab; await open('chole', 3, { hide: [], show: [] }); engine.arm(true); }); await rest(); };
  await start();
  const a = await pose(), centre = await lab.evaluate(() => { const { scope } = globalThis.lab.engine; scope.measure(); return scope.camera.position.clone().addScaledVector(scope.camera.getWorldDirection(scope.camera.position.clone()), scope.distance).toArray(); });
  // 右へ 40 px ドラッグすると、画面の中央にあった組織が右へ動く
  await lab.mouse.move(240, 150);
  await lab.mouse.down();
  await lab.mouse.move(280, 150, { steps: 5 });
  await lab.mouse.up();
  await rest();
  const on = await lab.evaluate((c) => { const { engine, THREE } = globalThis.lab, v = new THREE.Vector3(...c).project(engine.scope.camera); return [(v.x + 1) * 240, (1 - v.y) * 150]; }, centre), b = await pose();
  expect(on[0], '指に付いてくる').toBeGreaterThan(265);
  expect(on[0]).toBeLessThan(300);
  expect(Math.abs(on[1] - 150)).toBeLessThan(12);
  expect(b.depth).toBeCloseTo(a.depth, 6);
  expect(b.spin).toBeCloseTo(a.spin, 6);
  // 奥へ回すと入り、手前へ回すと抜ける
  await start();
  await lab.mouse.wheel(0, -120);
  await rest();
  const deep = await pose();
  await lab.mouse.wheel(0, 240);
  await rest();
  const back = await pose();
  expect(deep.depth).toBeGreaterThan(a.depth + 0.3);
  expect(back.depth).toBeLessThan(deep.depth - 0.3);
  // 右ドラッグと横のスクロールで、光学軸のまわりに回る
  await start();
  await lab.mouse.move(240, 150);
  await lab.mouse.down({ button: 'right' });
  await lab.mouse.move(300, 150, { steps: 5 });
  await lab.mouse.up({ button: 'right' });
  await rest();
  const c = await pose();
  expect(Math.abs(c.spin - a.spin)).toBeGreaterThan(10);
  // ひと押しで、もとの視野へ戻る
  await lab.evaluate(() => { globalThis.lab.engine.home(); });
  await rest();
  const d = await pose();
  for (const k of ['yaw', 'pitch', 'depth', 'spin']) expect(d[k], k).toBeCloseTo(a[k], 3);
});
