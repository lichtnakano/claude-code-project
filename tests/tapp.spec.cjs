// 鼠径ヘルニア修復術の見え方の検査。検査のページ（tests/lab/）で規定の視野を描き、パソコンとスマートフォンの大きさの画面で、
// ヘルニア門の陥凹の深さ・開口・明るさと、外側大腿皮神経が剥離に伴って露出する長さ・太さ・見分けやすさを、描いた画素から測る
const { test, expect, PROCEDURES } = require('./fixture.cjs');

const SCREENS = [{ width: 1280, height: 800 }, { width: 390, height: 844 }], NERVE = 'lateralFemoralCutaneousR';
const { steps } = PROCEDURES.find((p) => p.id === 'tapp'), at = (id) => steps.findIndex((s) => s.id === id);

/** 位置 u の規定の視野を、強調せずに描く。hide に挙げた構造は消す */
async function shoot(lab, u, hide = []) {
  await lab.evaluate(([u, hide]) => { const { engine } = globalThis.lab, { steps } = engine.flow.procedure, { show = [] } = steps[Math.ceil(u)], look = { focus: [], ghost: [], hide, show }; engine.free = { was: look, now: look, share: 1 }; engine.seek(u); engine.rig.show(true); engine.invalidate(); }, [u, hide]);
  await lab.waitForFunction(() => globalThis.lab.engine.settled, null, { timeout: 60000 });
  return (await lab.locator('canvas').screenshot()).toString('base64');
}

/** ページの中で使う関数：画像の相対輝度（0〜1） */
const tools = () => {
  globalThis.light = async (png) => {
    const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${png}`)).blob()), { width, height } = image, g = new OffscreenCanvas(width, height).getContext('2d');
    g.drawImage(image, 0, 0);
    const { data } = g.getImageData(0, 0, width, height), lin = (v) => (v <= 10 ? v / 3294.6 : ((v / 255 + 0.055) / 1.055) ** 2.4), Y = new Float32Array(width * height);
    for (let i = 0; i < Y.length; i++) Y[i] = 0.2126 * lin(data[4 * i]) + 0.7152 * lin(data[4 * i + 1]) + 0.0722 * lin(data[4 * i + 2]);
    return { width, height, data, Y };
  };
};

/** 神経の画素（神経を消した画像と比べて色の変わる画素）から、写っている長さと太さ（px）、まわりとのコントラスト比を求める */
const nerve = async ([shown, hidden]) => {
  const a = await globalThis.light(shown), b = await globalThis.light(hidden), { width: w, height: h } = a, on = new Uint8Array(w * h), list = [];
  for (let i = 0; i < on.length; i++) if ([0, 1, 2].some((k) => Math.abs(a.data[4 * i + k] - b.data[4 * i + k]) > 12)) { on[i] = 1; list.push([i % w, Math.floor(i / w)]); }
  if (list.length < 12) return { length: 0, width: 0, contrast: 0, pixels: list.length };
  const c = [0, 1].map((k) => list.reduce((s, p) => s + p[k], 0) / list.length), [xx, xy, yy] = list.reduce(([p, q, r], [x, y]) => [p + (x - c[0]) ** 2, q + (x - c[0]) * (y - c[1]), r + (y - c[1]) ** 2], [0, 0, 0]), t = Math.atan2(2 * xy, xx - yy) / 2;
  const bins = new Set(list.map(([x, y]) => Math.round((x - c[0]) * Math.cos(t) + (y - c[1]) * Math.sin(t)))), mean = (q) => q.reduce((s, i) => s + a.Y[i], 0) / q.length, near = new Set();
  for (const [x, y] of list) for (let dy = -10; dy <= 10; dy += 2) for (let dx = -10; dx <= 10; dx += 2) { const X = x + dx, Y = y + dy, r = Math.hypot(dx, dy); if (r > 3 && r <= 10 && X >= 0 && X < w && Y >= 0 && Y < h && !on[Y * w + X]) near.add(Y * w + X); }
  return { length: bins.size, width: list.length / bins.size, contrast: (mean(list.map(([x, y]) => y * w + x)) + 0.05) / (mean([...near]) + 0.05), pixels: list.length };
};

/**
 * ヘルニア門の、深さ（cm）、開口の横幅（px）、底とまわりの輝度の比を求める。
 * 深さ：入り口の中央から、まわりの腹膜の面に垂直な向きの 60° 以内へレイを飛ばし、組織に当たるまでの長さの最大値（平らな面なら 0 に近い）。
 * 開口：陥凹が、手前の縁の陰から始まる（視点からの距離が 0.4 cm 以上跳ぶ）列の数
 */
const orifice = async (png) => {
  const { engine, THREE, crossing } = globalThis.lab, { Y } = await globalThis.light(png), sight = new engine.sight.constructor(engine.renderer), { clientWidth: w, clientHeight: h } = engine.renderer.domElement, { camera } = engine.scope, eye = camera.position, V = THREE.Vector3;
  sight.look(engine.scene, camera, engine.model, 4 * w, 4 * h);
  let field = sight.read(); while (!field) { await new Promise((next) => { setTimeout(next, 10); }); field = sight.read(); }
  const { number, far } = field.solid, { names } = engine.model, pit = new Set(['deepRingPeritoneumR', 'vasRidgeR', 'gonadalRidgeR'].map((id) => names.indexOf(id) + 1)), wall = new Set(['pelvis', 'deepRingPeritoneumR', 'lateralInguinalFossa', 'medialInguinalFossa', 'lateralFoldR', 'psoasPeritoneum', 'anteriorWall'].map((id) => names.indexOf(id) + 1));
  const point = (x, y) => new V(((x + 0.5) / w) * 2 - 1, 1 - ((y + 0.5) / h) * 2, 0.5).unproject(camera).sub(eye).normalize().multiplyScalar(far[y * w + x]).add(eye), C = new V(...engine.model.point('herniaOrifice')), near = [];
  for (let y = 0; y < h; y += 3) for (let x = 0; x < w; x += 3) if (wall.has(number[y * w + x])) { const p = point(x, y), d = p.distanceTo(C); if (d > 1.6 && d < 2.6) near.push(p); }
  // まわりの面に平面を当てはめる。法線は、散らばりが最も小さい向き
  const c = near.reduce((s, p) => s.add(p), new V()).divideScalar(near.length), M = new THREE.Matrix3().set(0, 0, 0, 0, 0, 0, 0, 0, 0);
  for (const p of near) { const v = p.clone().sub(c).toArray(); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) M.elements[3 * j + i] += v[i] * v[j]; }
  const main = (skip) => { const v = new V(1, 0.7, 0.4); for (let i = 0; i < 300; i++) { v.applyMatrix3(M); if (skip) v.addScaledVector(skip, -v.dot(skip)); v.normalize(); } return v; }, u = main(null), n = u.clone().cross(main(u)).normalize(); if (n.dot(C.clone().sub(eye)) < 0) n.negate();
  const a = u.clone().addScaledVector(n, -u.dot(n)).normalize(), b = n.clone().cross(a), from = C.clone().addScaledVector(n, -0.3); let depth = 0;
  for (let t = 0; t <= 60; t += 10) for (let q = 0; q < 360; q += t ? 20 : 360) { const [r, s] = [(t * Math.PI) / 180, (q * Math.PI) / 180], d = n.clone().multiplyScalar(Math.cos(r)).addScaledVector(a, Math.sin(r) * Math.cos(s)).addScaledVector(b, Math.sin(r) * Math.sin(s)); const hit = crossing(C, C.clone().addScaledVector(d, 6)); if (hit) depth = Math.max(depth, hit.far); }
  // 画面の列ごとに、手前の縁の陰から始まる陥凹を探す
  const floor = [], edge = []; for (let x = 0; x < w; x++) for (let y = 1; y < h; y++) { const i = y * w + x, lip = far[i - w]; if (!pit.has(number[i]) || !pit.size || far[i] - lip < 0.4 || point(x, y).distanceTo(C) > 3.2) continue; edge.push([x, y]); for (let k = y; k < h && pit.has(number[k * w + x]) && far[k * w + x] - lip > 1; k++) floor.push(k * w + x); break; }
  const X = edge.map((q) => q[0]), wide = X.length, mid = [X.reduce((s, v) => s + v, 0) / wide, edge.reduce((s, q) => s + q[1], 0) / wide], ring = []; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const d = Math.hypot(x - mid[0], y - mid[1]) / wide; if (d > 0.8 && d < 1.4 && wall.has(number[y * w + x])) ring.push(y * w + x); }
  const mean = (list) => list.reduce((s, i) => s + Y[i], 0) / list.length; return { depth, wide, dark: mean(floor) / mean(ring), floor: floor.length, from: from.toArray() };
};

for (const size of SCREENS) {
  const name = `${size.width}x${size.height}`, short = Math.min(size.width, size.height);

  test(`TAPP ${name}：ヘルニア門が、深く、暗い陥凹として写る`, async ({ lab }) => {
    await lab.setViewportSize(size); await lab.evaluate(tools); await lab.evaluate(() => globalThis.lab.open('tapp', 1));
    const png = await shoot(lab, at('ring')), m = await lab.evaluate(orifice, png);
    console.log(`${name} ヘルニア門：深さ ${m.depth.toFixed(2)} cm、開口の幅 ${((100 * m.wide) / short).toFixed(1)} %（短辺に対する割合）、底とまわりの輝度の比 ${m.dark.toFixed(2)}`);
    expect(m.depth).toBeGreaterThanOrEqual(1.5);
    expect(m.wide / short).toBeGreaterThanOrEqual(0.12);
    expect(m.dark).toBeLessThanOrEqual(0.3);
  });

  test(`TAPP ${name}：外側大腿皮神経が、外側の剥離に伴って露出する`, async ({ lab }) => {
    await lab.setViewportSize(size); await lab.evaluate(tools); await lab.evaluate(() => globalThis.lab.open('tapp', 2));
    const from = at('incision'), rows = [];
    for (const s of [0, 0.3, 0.6, 1]) rows.push({ s, ...await lab.evaluate(nerve, [await shoot(lab, from + s), await shoot(lab, from + s, [NERVE])]) });
    for (const { s, length, width, contrast } of rows) console.log(`${name} 外側大腿皮神経 ${100 * s} %：長さ ${((100 * length) / short).toFixed(1)} %（短辺に対する割合）、太さ ${width.toFixed(1)} px、コントラスト比 ${contrast.toFixed(2)}`);
    const [start, early, half, end] = rows;
    for (const r of [start, early]) expect(r.length / short, `${100 * r.s} % では見えない`).toBeLessThan(0.01);
    expect(half.length).toBeGreaterThan(early.length); expect(end.length).toBeGreaterThan(half.length);
    expect(end.length / short).toBeGreaterThanOrEqual(0.25);
    expect(end.width).toBeGreaterThanOrEqual(size.width > size.height ? 5 : 3);
    expect(end.contrast).toBeGreaterThanOrEqual(3);
  });
}
