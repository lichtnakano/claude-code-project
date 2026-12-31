// 手順の間の動きの検査。手順の位置を細かく進めたり、仮の時刻で「次へ」「前へ」を続けて押したりして、描画に使う行列と頂点から、
// 鏡筒、器具、組織がどこでも跳ばないこと、途中の 30 %・60 % が前後の場面の間にあること、かかる時間を確かめる
const { test, expect, PROCEDURES, MOVED } = require('./fixture.cjs');

/** 許す跳びの大きさ（cm） */
const JUMP = 0.01;
/** 1 遷移を分ける数 */
const PARTS = 240;

/** 検査のページに、測る道具を置く */
const install = async (id) => {
  const { engine, open, procedures, THREE } = globalThis.lab, { steps, moves } = procedures.find((p) => p.id === id), V = THREE.Vector3;
  await open(id, 0);
  engine.request = () => {};      // 時刻は、この検査が進める
  const { clock, scope, rig, model } = engine;
  /** 位置 u の場面にする */
  const at = (u) => { engine.hold = 0; clock.set(u); scope.home(engine.course(), true); engine.pose(); };
  /** いまの場面の点の位置（cm）。鏡筒は、レンズと、10 cm 先、5 cm 上の 3 点、器具は、先端、軸、ジョーの開き、組織は頂点（jump 個おき）で表す */
  const sample = (jump = 5) => {
    const all = new Map(), { camera } = scope, eye = new V().setFromMatrixPosition(camera.matrixWorld);
    all.set('鏡筒', Float32Array.from([...eye.toArray(), ...new V(0, 0, -10).applyMatrix4(camera.matrixWorld).toArray(), ...new V(0, 5, 0).applyMatrix4(camera.matrixWorld).toArray()]));
    for (const g of rig.root.children) {
      const tool = g.children.find((c) => c.isGroup && c.visible);
      if (!tool) continue;
      const { uOpen } = tool.children[0].material.uniforms, points = [[0, 0, 0], [0, 0, 5], [1, 0, 3]].flatMap((p) => new V(...p).applyMatrix4(tool.matrixWorld).toArray());
      all.set(`器具 ${g.name} ${tool.name}`, Float32Array.from([...points, 1.85 * uOpen.value, 0, 0]));
    }
    model.root.children.forEach((g, k) => {
      if (!g.visible) return;
      const { geometry, material } = g.children[1], P = geometry.getAttribute('from').array, Q = geometry.getAttribute('position').array, t = material[0].uniforms.uMix.value, size = model.root.scale.x, n = Math.ceil(P.length / 4 / jump), p = new Float32Array(3 * n);
      for (let v = 0; v < n; v++) for (let j = 0; j < 3; j++) { const i = 4 * jump * v + j; p[3 * v + j] = (P[i] + (Q[i] - P[i]) * t) * size; }
      all.set(`組織 ${g.name} ${k}`, p);
    });
    return all;
  };
  /** 2 つの場面の、同じ名前の点の隔たりの最大値（cm） */
  const apart = (a, b) => new Map([...a].filter(([k]) => b.has(k)).map(([k, p]) => { const q = b.get(k); let most = 0; for (let i = 0; i < p.length; i += 3) most = Math.max(most, (p[i] - q[i]) ** 2 + (p[i + 1] - q[i + 1]) ** 2 + (p[i + 2] - q[i + 2]) ** 2); return [k, Math.sqrt(most)]; }));
  const kind = (k) => k.split(' ')[0];
  globalThis.motion = { engine, clock, steps, moves, at, sample, apart, kind, cues: engine.flow.cues.map((c) => ({ at: c.at, state: c.state, spent: [...c.stands.values()].filter((s) => s.hold.spent).map((s) => s.hold.port) })) };
  return globalThis.motion.cues;
};

/** 遷移 k を細かく進め、動きの向きと速さが急に変わる所を選んで、区間を半分ずつに縮め、残る跳びを求める */
const walk = async ([k, parts]) => {
  const { at, sample, apart, kind, engine, moves } = globalThis.motion, most = { 鏡筒: 0, 器具: 0, 組織: 0 }, fast = { 鏡筒: [0], 器具: [0], 組織: [0] }, where = {}, swaps = [], depth = (name) => { const [, port] = name.split(' '); return engine.rig.trocars.get(port).depth; };
  /** 器具の先端が画面に入っているか（ほかの組織に隠れているかは調べない） */
  const inside = (p) => { const v = new globalThis.lab.THREE.Vector3(p[0], p[1], p[2]).project(engine.scope.camera); return Math.abs(v.x) < 1 && Math.abs(v.y) < 1 && v.z < 1; };
  /** a と b の間の、名前 key の点の跳び。key がなければ全部 */
  const shrink = (key, a, b) => { at(a); let p = sample(); at(b); let q = sample(); for (let i = 0; i < 16 && b - a > 1e-9; i++) { const m = (a + b) / 2; at(m); const c = sample(), left = apart(p, c).get(key) ?? 0, right = apart(c, q).get(key) ?? 0; if (left > right) { b = m; q = c; } else { a = m; p = c; } } return [apart(p, q).get(key) ?? 0, a]; };
  let old = null, prior = null;
  for (let i = 0; i <= parts; i++) {
    const u = k + i / parts;
    at(u);
    const now = sample();
    if (old) {
      const d = apart(old, now);
      for (const [name, far] of d) { const v = (far * parts) / moves[k].time, type = kind(name); if (v > fast[type][0] && (type !== '器具' || inside(now.get(name)))) fast[type] = [v, `${name} ${u.toFixed(2)}`]; }
      if (prior) for (const [name, far] of d) {
        if (Math.abs(far - (prior.get(name) ?? far)) < 0.004) continue;
        const [left, spot] = shrink(name, u - 1 / parts, u), type = kind(name);
        if (left > most[type]) { most[type] = left; where[type] = `${name} ${spot.toFixed(3)}`; }
      }
      prior = d;
      // 器具が現れるときと消えるときは、先がカニューレの中にある
      for (const name of [...old.keys(), ...now.keys()]) if (kind(name) === '器具' && old.has(name) !== now.has(name)) {
        let a = u - 1 / parts, b = u;
        const here = now.has(name);
        for (let j = 0; j < 20; j++) { const m = (a + b) / 2; at(m); if (sample(1000).has(name) === here) b = m; else a = m; }
        at(here ? b : a);
        swaps.push([name, +(here ? b : a).toFixed(3), +depth(name).toFixed(2)]);
      }
    }
    old = now;
  }
  return { most, where, swaps, fast };
};

/** 場面の区切り c の直前と直後で、面が入れ替わる組織の、面どうしの隔たりの最大値（cm）。クリップなどの器材と、奥に隠れている間に現れる組織は、画像の検査で調べる */
const swap = async (c) => {
  const { at, engine } = globalThis.motion, { surfaceGrid } = await import('/pipeline/geometry/near.mjs'), { STRUCTURES } = await import('/src/generated/structures.ts'), { isTissue } = await import('/src/scene/material.ts');
  const list = (u) => { at(u); return engine.model.root.children.flatMap((g, k) => { if (!g.visible) return []; const { geometry, material } = g.children[1], P = geometry.getAttribute('from').array, Q = geometry.getAttribute('position').array, t = material[0].uniforms.uMix.value, s = engine.model.root.scale.x, pos = new Float32Array((P.length / 4) * 3); for (let v = 0; v < P.length / 4; v++) for (let j = 0; j < 3; j++) pos[3 * v + j] = (P[4 * v + j] + (Q[4 * v + j] - P[4 * v + j]) * t) * s; return [{ k, id: g.name, pos, idx: geometry.index.array }]; }); };
  const was = list(c - 1e-7), now = list(c), ids = new Set([...was, ...now].map((m) => m.id)), rows = [];
  const far = (from, to) => { if (!to.length) return 99; const grid = surfaceGrid(to, 0.6); let most = 0; for (const m of from) { const used = new Set(m.idx); for (let v = 0; v < m.pos.length / 3; v++) { if (!used.has(v)) continue; most = Math.max(most, grid.distance(m.pos[3 * v], m.pos[3 * v + 1], m.pos[3 * v + 2], '')); } } return most; };
  for (const id of ids) {
    const a = was.filter((m) => m.id === id), b = now.filter((m) => m.id === id);
    if (a.length && b.length && isTissue(STRUCTURES[id].tissue) && a.map((m) => m.k).join() !== b.map((m) => m.k).join()) rows.push({ id, far: Math.max(far(a, b), far(b, a)) });
  }
  return rows;
};

/** 区切り c の直前と直後を描き、画素の差を返す */
const picture = (c) => {
  const { at, engine } = globalThis.motion, { renderer, scene, scope: { camera } } = engine, gl = renderer.getContext(), [w, h] = [gl.drawingBufferWidth, gl.drawingBufferHeight];
  const shot = (u) => { at(u); renderer.setRenderTarget(null); renderer.render(scene, camera); const p = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, p); return p; };
  const a = shot(c - 1e-6), b = shot(c);
  let sum = 0, many = 0, box = [w, h, 0, 0];
  for (let i = 0; i < w * h; i++) { const d = Math.max(Math.abs(a[4 * i] - b[4 * i]), Math.abs(a[4 * i + 1] - b[4 * i + 1]), Math.abs(a[4 * i + 2] - b[4 * i + 2])); sum += d; if (d > 24) { many++; const x = i % w, y = h - 1 - Math.floor(i / w); box = [Math.min(box[0], x), Math.min(box[1], y), Math.max(box[2], x), Math.max(box[3], y)]; } }
  return { mean: sum / (w * h), many: many / (w * h), box: many ? box : null };
};

/** 遷移の 0・30・60・100 % での、鏡筒、器具、組織の位置。組織は、よく動く頂点 1 % の平均で表す */
const stages = (k) => {
  const { at, sample, kind } = globalThis.motion, list = [0, 0.3, 0.6, 1].map((s) => { at(k + s - (s === 1 ? 1e-7 : 0)); return sample(3); }), out = {}, d = (p, q, i) => Math.hypot(p[i] - q[i], p[i + 1] - q[i + 1], p[i + 2] - q[i + 2]);
  for (const type of ['鏡筒', '器具', '組織']) {
    const rows = [];
    for (const [name, first] of list[0]) { if (kind(name) !== type || !list.every((l) => l.has(name))) continue; const many = type === '鏡筒' ? 6 : type === '器具' ? 3 : first.length; for (let i = 0; i < many; i += 3) { const p = list.map((l) => l.get(name)), whole = d(p[0], p[3], i); if (whole > 0.05) rows.push([whole, d(p[0], p[1], i), d(p[0], p[2], i), d(p[1], p[3], i), d(p[2], p[3], i)]); } }
    rows.sort((a, b) => b[0] - a[0]);
    const top = rows.slice(0, Math.max(1, Math.ceil(rows.length / 100)));
    out[type] = top.length ? [0, 1, 2, 3, 4].map((j) => top.reduce((s, r) => s + r[j], 0) / top.length) : null;
  }
  return out;
};

/** 仮の時刻で遷移を 1 つ進めるのにかかる時間（秒） */
const timing = ([from, to]) => {
  const { clock, at } = globalThis.motion;
  at(from);
  clock.go(to);
  let t = 0, low = Infinity, high = -Infinity;
  for (; clock.running && t < 10; t += 1 / 240) { clock.tick(1 / 240); low = Math.min(low, clock.u); high = Math.max(high, clock.u); }
  return { t, end: clock.u, low, high };
};

/** 「次へ」「前へ」「規定視野」を、動いている途中で続けて押す。押した瞬間の跳びと、押した直後の速さの変わり方、止まったあとの場面を調べる */
const mash = async ([times, seed]) => {
  const { engine, clock, steps, at, sample, apart, kind } = globalThis.motion, last = steps.length - 1, random = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const most = { 押した瞬間: {}, '押した直後の 1 ms': {} }, settle = {}, note = (box, d, u) => { for (const [name, far] of d) if (far > (box[kind(name)]?.[0] ?? -1)) box[kind(name)] = [far, `${name} ${u.toFixed(3)}`]; };
  let now = 1000, goal = 0, pushed = 0, kinks = 0;
  at(0);
  engine.beat = null;
  const run = (ms) => { now += ms; engine.advance(now); };
  for (let i = 0; i < times; i++) {
    // 0〜700 ms おきに、次へ（多め）、前へ、離れた手順、視野の回転のあとの「規定視野」のどれかを押す
    for (let left = random() * (random() < 0.3 ? 80 : 700); left > 0 && engine.moving; left -= 16) run(Math.min(16, left));
    const c = random(), before = sample(11), speed = clock.v, u = clock.u;
    if (c < 0.5) goal = Math.min(last, goal + 1); else if (c < 0.8) goal = Math.max(0, goal - 1); else if (c < 0.9) goal = Math.floor(random() * steps.length); else { engine.scope.drag?.(30 * (random() - 0.5), 30 * (random() - 0.5)); }
    const still = !engine.moving, base = c < 0.9 ? before : (engine.pose(), sample(11));
    engine.go(goal);
    pushed++;
    if (still) { engine.beat = null; run(0); }
    engine.pose();
    note(most.押した瞬間, apart(base, sample(11)), u);
    if (Math.abs(clock.v - speed) > 1e-9) kinks++;
    run(1);
    note(most['押した直後の 1 ms'], apart(base, sample(11)), u);
  }
  for (let i = 0; i < 2000 && engine.moving; i++) run(16);
  const rest = sample(3);
  at(goal);
  note(settle, apart(rest, sample(3)), clock.u);
  return { most, settle, pushed, kinks, ends: clock.u === goal };
};

for (const p of PROCEDURES) {
  const last = p.steps.length - 1, done = MOVED.includes(p.id), check = (value, name) => (done ? expect.soft(value, name) : { toEqual() {}, toBeLessThanOrEqual() {} });
  test(`${p.title}：遷移のどこでも、鏡筒、器具、組織が跳ばない`, async ({ lab }) => {
    const cues = await lab.evaluate(install, p.id), all = { 鏡筒: 0, 器具: 0, 組織: 0 }, lines = [], speeds = [];
    for (let k = 0; k < last; k++) {
      const { most, where, swaps, fast } = await lab.evaluate(walk, [k, PARTS]);
      speeds.push(`${k + 1}→${k + 2} ${Object.entries(fast).map(([type, [v, name]]) => `${type} ${v.toFixed(0)}${name && type !== '鏡筒' ? `（${name.replace(`${type} `, '')}）` : ''}`).join('、')}`);
      for (const type of Object.keys(all)) { all[type] = Math.max(all[type], most[type]); if (most[type] > JUMP) lines.push(`${k + 1}→${k + 2} ${where[type]}：${most[type].toFixed(3)} cm`); }
      for (const [name, u, depth] of swaps) if (depth > 2.6) lines.push(`${name} が、位置 ${u} で、深さ ${depth} cm の所に急に出入りする`);
    }
    for (const { at } of cues) if (at > 0) for (const { id, far } of await lab.evaluate(swap, at)) if (far > JUMP) lines.push(`位置 ${at.toFixed(2)} ${id}：面が入れ替わるときの隔たり ${far.toFixed(3)} cm`);
    console.log(`${p.title}：1 遷移 ${PARTS} 区間、場面の区切り ${cues.length} か所。跳び 最大 鏡筒 ${all.鏡筒.toExponential(1)} cm、器具 ${all.器具.toExponential(1)} cm、組織 ${all.組織.toExponential(1)} cm\n  画面の中での速さの最大（cm／秒）\n  ${speeds.join('\n  ')}${lines.length ? `\n  ${lines.join('\n  ')}` : ''}`);
    check(lines, '跳び').toEqual([]);
  });

  test(`${p.title}：場面の区切りの直前と直後が、同じ画像になる`, async ({ lab }) => {
    const cues = await lab.evaluate(install, p.id), rows = [];
    for (const { at } of cues) if (at > 0) rows.push({ at, ...(await lab.evaluate(picture, at)) });
    const bad = rows.filter((r) => r.mean > 0.6 || r.many > 0.002);
    console.log(`${p.title}：区切り ${rows.length} か所。画素の差の平均 最大 ${Math.max(...rows.map((r) => r.mean)).toFixed(3)}／255、大きく変わる画素 最大 ${(100 * Math.max(...rows.map((r) => r.many))).toFixed(2)} %${bad.length ? `\n  ${bad.map((r) => `位置 ${r.at.toFixed(2)}：平均 ${r.mean.toFixed(2)}、${(100 * r.many).toFixed(2)} %、範囲 ${r.box}`).join('\n  ')}` : ''}`);
    check(bad.map((r) => r.at), '区切りで画像が変わる').toEqual([]);
  });

  test(`${p.title}：遷移の 30 %・60 % が、前後の場面の間にあり、時間が決めたとおりになる`, async ({ lab }) => {
    await lab.evaluate(install, p.id);
    const lines = [];
    for (let k = 0; k < last; k++) {
      const at = await lab.evaluate(stages, k), go = await lab.evaluate(timing, [k, k + 1]), back = await lab.evaluate(timing, [k + 1, k]), { time } = p.moves[k];
      lines.push(`${k + 1}→${k + 2} ${time.toFixed(1)} 秒（計測 ${go.t.toFixed(2)}・${back.t.toFixed(2)}）  ${Object.entries(at).map(([type, v]) => `${type} ${v ? `${v[0].toFixed(1)} cm：30 % ${v[1].toFixed(1)}、60 % ${v[2].toFixed(1)}` : 'なし'}`).join('　')}`);
      expect.soft(Math.abs(go.t - time), `${k + 1}→${k + 2} の時間`).toBeLessThanOrEqual(0.01);
      expect.soft(Math.abs(back.t - time), `${k + 2}→${k + 1} の時間`).toBeLessThanOrEqual(0.01);
      expect.soft([go.low >= k, go.high <= k + 1, go.end, back.low >= k, back.high <= k + 1, back.end], '行き過ぎない').toEqual([true, true, k + 1, true, true, k]);
      if (!at.鏡筒) continue;
      const [whole, a, b, c, d] = at.鏡筒;
      expect.soft(a > 0.02 * whole && b > a && d < c && d > 0.02 * whole, `${k + 1}→${k + 2} の鏡筒が、30 %、60 % の順に進む`).toBe(true);
    }
    console.log(`${p.title}\n  ${lines.join('\n  ')}`);
  });

  test(`${p.title}：動いている途中で続けて押しても、跳ばずに、押した先の手順で止まる`, async ({ lab }) => {
    await lab.evaluate(install, p.id);
    const { most, settle, pushed, kinks, ends } = await lab.evaluate(mash, [400, 20261231]), text = (box) => Object.entries(box).map(([type, [far, where]]) => `${type} ${far.toExponential(1)} cm（${where}）`).join('、');
    console.log(`${p.title}：${pushed} 回。押した瞬間の跳び ${text(most.押した瞬間)}\n  押した直後の 1 ms ${text(most['押した直後の 1 ms'])}\n  速さが変わった回数 ${kinks}、止まったあとの場面との差 ${text(settle)}`);
    for (const [name, box] of [['押した瞬間', most.押した瞬間], ['止まったあと', settle]]) for (const [type, [far]] of Object.entries(box)) expect.soft(far, `${name}の${type}`).toBeLessThanOrEqual(JUMP);
    expect.soft([kinks, ends]).toEqual([0, true]);
  });
}
