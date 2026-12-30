// 腹腔の内側から全方向を描き、何も写らない画素（面のすき間）がないかを調べる。
// 視点は、V20 の術式ガイドの視野（geometry/viewpoints.json）。各視点を中心とする立方体の 6 面を、すべての状態で描く。
// さらに、術野を回して見たときのために、視野の中心を支点に上下左右へ 20° ずつ回した視点からも、正面を描く。
// 使い方：node tests/holes.cjs [術式 …]
const fs = require('node:fs'), path = require('node:path'), stage = require('../pipeline/compare/stage.cjs');

const VIEWS = JSON.parse(fs.readFileSync(path.join(__dirname, '../geometry/viewpoints.json'), 'utf8')), LIMIT = 0.01, TURN = 20, only = process.argv.slice(2);      // LIMIT：1 視点の全画素に占める割合（%）
stage({ width: 320, height: 240 }, async (page) => {
  for (const id of only.length ? only : Object.keys(VIEWS)) {
    const rows = await page.evaluate(async ([id, views, turn]) => {
      const { engine, THREE } = globalThis, SIZE = 256, first = await (await fetch(`/packs/${id}.json`)).json();
      await engine.open(id, first.states[0], null);
      const { root } = engine.model, target = new THREE.WebGLRenderTarget(SIZE, SIZE), pixels = new Uint8Array(SIZE * SIZE * 4), camera = new THREE.PerspectiveCamera(90, 1, 0.05, 200), rows = [], turned = [], ray = new THREE.Raycaster();
      const count = (eye, dir, up) => {
        let empty = 0;
        camera.position.copy(eye); camera.up.copy(up); camera.lookAt(eye.clone().add(dir)); camera.updateMatrixWorld();
        engine.renderer.setRenderTarget(target); engine.renderer.render(root.parent, camera); engine.renderer.readRenderTargetPixels(target, 0, 0, SIZE, SIZE, pixels);
        for (let i = 0; i < pixels.length; i += 4) if (pixels[i] < 128) empty++;
        return empty;
      };
      root.traverse((o) => { if (o.isMesh && o.renderOrder >= 0) for (const m of [o.material].flat()) { m.fragmentShader = m.fragmentShader.replace(/oColor = vec4\(1\.14[^\n]*\n/, 'oColor = vec4(1.0);\n'); m.needsUpdate = true; } });
      for (const state of first.states) {
        engine.model.show(state);
        const solid = root.children.filter((g) => g.visible).map((g) => g.children[1]);
        for (const { eye, dir } of views) {
          const from = new THREE.Vector3(...eye), d = new THREE.Vector3(...dir).normalize(), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1); let empty = 0;
          for (const a of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) empty += count(from, new THREE.Vector3(...a), a[1] ? Z : Y);
          rows.push({ state, eye, share: (100 * empty) / (6 * SIZE * SIZE) });
          ray.set(from, d); const hit = ray.intersectObjects(solid, false)[0], up = Y.clone().addScaledVector(d, -d.y).normalize(), right = new THREE.Vector3().crossVectors(d, up);
          for (const [axis, a] of hit ? [[up, turn], [up, -turn], [right, turn], [right, -turn]] : []) {
            const spin = (v) => v.clone().applyAxisAngle(axis, (a * Math.PI) / 180), look = spin(d), at = hit.point.clone().addScaledVector(look, -hit.distance);
            ray.set(at, look); if (!(ray.intersectObjects(solid, false)[0]?.distance > 0.8 * hit.distance)) continue;      // 手前に別の面があれば、視点が臓器の中に入っている
            turned.push({ state, eye: at.toArray().map((v) => +v.toFixed(2)), share: (100 * count(at, look, spin(up))) / (SIZE * SIZE) });
          }
        }
      }
      engine.renderer.setRenderTarget(null); target.dispose();
      return { 定位置の全方向: rows, [`${turn}° 回した視点の正面`]: turned };
    }, [id, VIEWS[id], TURN]);
    for (const [name, list] of Object.entries(rows)) {
      const worst = list.toSorted((a, b) => b.share - a.share)[0];
      if (worst.share > LIMIT) process.exitCode = 1;
      console.log(`${id.padEnd(6)}${name}：視点と状態の組 ${list.length}、何も写らない画素の割合は最大 ${worst.share.toFixed(4)} %（${worst.state}、${worst.eye.join(', ')}）${worst.share > LIMIT ? '、超過' : ''}`);
    }
  }
}).catch((e) => { console.error(e); process.exit(1); });
