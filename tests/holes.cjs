// 腹腔の内側から見て、何も写らない画素（面のすき間）がないかと、鏡筒が動ける範囲の外へ出ないかを調べる。
// 1．geometry/viewpoints.json の視点（V20 の術式ガイドの視野）から、すべての状態で全方向を描く。視野の中心を支点に、上下左右へ 20° ずつ回した視点からも、正面を描く。
// 2．ガイドモードの全手順と、フリーモードの最初の視野から、実際の操作と同じ計算で、8 方向に振り、光学軸を回し、いちばん遠くまで引く。横長と縦長の画面で行う。
// 器具とトロッカーも描き、腹壁の孔の縁とカニューレの間にすき間がないことを、あわせて調べる。
// 使い方：node tests/holes.cjs [術式 …]
const fs = require('node:fs'), path = require('node:path'), stage = require('../pipeline/compare/stage.cjs'), { PROCEDURES } = require('../src/procedures/index.ts');

const VIEWS = JSON.parse(fs.readFileSync(path.join(__dirname, '../geometry/viewpoints.json'), 'utf8')), LIMIT = 0.01, TURN = 20, only = process.argv.slice(2);      // LIMIT：1 視点の全画素に占める割合（%）

/** ページの中に、何も写らない画素を数える道具を置く。不透明な面と器具を白、半透明な組織を透明に塗り、黒いままの画素を数える */
const equip = () => {
  const { engine, THREE } = globalThis.lab, SIZE = 256, target = new THREE.WebGLRenderTarget(SIZE, SIZE), pixels = new Uint8Array(SIZE * SIZE * 4), eye = new THREE.PerspectiveCamera(), done = new WeakSet();
  const paint = (m, color) => { if (done.has(m)) return; done.add(m); const text = m.fragmentShader.replace(/oColor = vec4\([^;]*;/, `oColor = ${color};`); if (text === m.fragmentShader) throw new Error('材質の出力を書き換えられない'); m.fragmentShader = text; m.needsUpdate = true; };
  globalThis.empty = (camera) => {
    const { root } = engine.model, scene = root.parent, { background } = scene;
    root.traverse((o) => { if (o.isGroup && o.children.length === 3) for (const m of [o.children[1].material].flat()) paint(m, 'vec4(vec3(1.0), step(0.99, alpha))'); });
    engine.rig.root.traverse((o) => { if (o.isMesh && o.layers.mask === 1) paint(o.material, 'vec4(1.0)'); });
    eye.copy(camera);
    eye.layers.set(0);
    eye.updateMatrixWorld();
    scene.background = null;
    engine.renderer.setRenderTarget(target); engine.renderer.render(scene, eye); engine.renderer.readRenderTargetPixels(target, 0, 0, SIZE, SIZE, pixels); engine.renderer.setRenderTarget(null);
    scene.background = background;
    let n = 0;
    for (let i = 0; i < pixels.length; i += 4) if (pixels[i] < 128) n++;
    return (100 * n) / (SIZE * SIZE);
  };
};

/** 1．決まった視点から、すべての状態で */
const fixed = async ([id, views, turn]) => {
  const { empty, lab } = globalThis, { engine, THREE } = lab, camera = new THREE.PerspectiveCamera(90, 1, 0.05, 200), rows = [], turned = [], ray = new THREE.Raycaster(), look = {};
  await lab.open(id, 0, look);
  const { model } = engine, { root, states } = model, count = (eye, dir, up) => { camera.position.copy(eye); camera.up.copy(up); camera.lookAt(eye.clone().add(dir)); return empty(camera); };
  for (const state of states) {
    model.show({ from: state, to: state, t: 0, look, next: look, s: 1 });
    const solid = root.children.filter((g) => g.visible).map((g) => g.children[1]);
    for (const { eye, dir } of views) {
      const from = new THREE.Vector3(...eye), d = new THREE.Vector3(...dir).normalize(), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1); let sum = 0;
      for (const a of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) sum += count(from, new THREE.Vector3(...a), a[1] ? Z : Y);
      rows.push({ at: `${state}、${eye.join(', ')}`, share: sum / 6 });
      ray.set(from, d); const hit = ray.intersectObjects(solid, false)[0], up = Y.clone().addScaledVector(d, -d.y).normalize(), right = new THREE.Vector3().crossVectors(d, up);
      for (const [axis, a] of hit ? [[up, turn], [up, -turn], [right, turn], [right, -turn]] : []) {
        const spin = (v) => v.clone().applyAxisAngle(axis, (a * Math.PI) / 180), way = spin(d), at = hit.point.clone().addScaledVector(way, -hit.distance);
        ray.set(at, way); if (!(ray.intersectObjects(solid, false)[0]?.distance > 0.8 * hit.distance)) continue;      // 手前に別の面があれば、視点が臓器の中に入っている
        turned.push({ at: `${state}、${at.toArray().map((v) => v.toFixed(2)).join(', ')}`, share: count(at, way, spin(up)) });
      }
    }
  }
  return [['定位置の全方向', rows], [`${turn}° 回した視点の正面`, turned]];
};

/** 2．各手順の規定視野から、操作で動かして。outside は、レンズが動ける範囲の外に出た組。reached は、8 方向のそれぞれで視線が回った角度 */
const moved = async (names) => {
  const { empty, lab } = globalThis, { engine } = lab, { scope } = engine, rows = [], outside = [], reached = [];
  await new Promise((next) => { setTimeout(next, 100); });      // 画面の大きさが変わったあとの調整を待つ
  for (const { name, step, look } of names) {
    engine.start({ step, look });
    const cavity = engine.range(), base = scope.pose, see = (what) => { scope.follow(base, 0); rows.push({ at: `${name}、${what}`, share: empty(scope.camera) }); if (!cavity.holds(scope.camera.position)) outside.push(`${name}、${what}`); };
    const start = scope.camera.quaternion.clone();
    see('規定視野');
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4, [x, y] = [Math.cos(a), Math.sin(a)];
      scope.home(base, true); scope.measure();
      for (let i = 0; i < 20; i++) scope.pivot(15 * x, 15 * y);
      see(`${k * 45}° の向きに振る`);
      reached.push((start.angleTo(scope.camera.quaternion) * 180) / Math.PI);
      scope.roll(k % 2 ? 80 : -80);
      see(`${k * 45}° の向きに振って回す`);
      scope.push(4);
      see(`${k * 45}° の向きに振り、回して引く`);
    }
  }
  return { rows, outside, reached };
};

const judge = (id, name, list, more = '') => {
  const worst = list.toSorted((a, b) => b.share - a.share)[0], bad = list.filter((r) => r.share > LIMIT);
  if (bad.length) process.exitCode = 1;
  console.log(`${id.padEnd(6)}${name}：${list.length} 組、何も写らない画素の割合は最大 ${worst.share.toFixed(4)} %${bad.length ? `、超過 ${bad.length} 組（${bad.toSorted((a, b) => b.share - a.share).slice(0, 4).map((r) => `${r.at}：${r.share.toFixed(2)} %`).join('／')}）` : ''}${more}`);
};

const check = (id) => stage({ width: 640, height: 400 }, async (page) => {
  const { steps, free } = PROCEDURES.find((p) => p.id === id);
  await page.evaluate(equip);
  for (const [name, list] of await page.evaluate(fixed, [id, VIEWS[id], TURN])) judge(id, name, list);
  for (const tall of [false, true]) {
    await page.setViewportSize(tall ? { width: 390, height: 750 } : { width: 640, height: 400 });
    const names = [...steps.map((s, step) => ({ name: s.id, step })), { name: 'フリーモード', step: steps.findIndex((s) => s.id === free.step), look: {} }], { rows, outside, reached } = await page.evaluate(moved, names);
    if (outside.length) process.exitCode = 1;
    judge(id, `規定視野からの操作（${tall ? '縦長' : '横長'}）`, rows, `。範囲の外に出た視点 ${outside.length}${outside.length ? `（${outside.slice(0, 3).join('／')}）` : ''}。300 px の首振りで視線が 5° 以上回った向き ${reached.filter((a) => a >= 5).length}／${reached.length}、中央値 ${reached.toSorted((a, b) => a - b)[reached.length >> 1].toFixed(0)}°`);
  }
});

// 3 つずつ並べて調べる
const queue = only.length ? only : Object.keys(VIEWS), work = async () => { for (let id = queue.shift(); id; id = queue.shift()) await check(id); };
Promise.all([work(), work(), work()]).catch((e) => { console.error(e); process.exit(1); });
