// 比較用の撮影：views.json の視野を描き、画像と、画素ごとの組織・距離を out/ に書き出す。
// 使い方：node pipeline/compare/shoot.cjs [視野 …]
const fs = require('node:fs'), path = require('node:path'), stage = require('./stage.cjs');

const OUT = path.join(__dirname, 'out'), { scenes, closeups } = JSON.parse(fs.readFileSync(path.join(__dirname, 'views.json'), 'utf8')), TISSUES = Object.keys(JSON.parse(fs.readFileSync(path.join(__dirname, '../../textures/index.json'), 'utf8')).tissues), only = process.argv.slice(2);

stage({ width: 1440, height: 960 }, async (page) => {
  fs.mkdirSync(OUT, { recursive: true });
  const shot = async (name) => { await page.waitForTimeout(500); await page.screenshot({ path: path.join(OUT, name) }); };
  for (const { id, proc, step, view } of [...scenes, ...closeups].filter((v) => !only.length || only.includes(v.id))) {
    await page.evaluate(async ([proc, step, view]) => { const { lab } = globalThis; await lab.open(proc, lab.procedures.find((p) => p.id === proc).steps.findIndex((s) => s.id === step), {}); lab.engine.arm(false); lab.view(view); }, [proc, step, view]);
    await page.waitForFunction(() => globalThis.lab.engine.settled, null, { timeout: 60000 });
    await shot(`${id}.png`);
    // 色の代わりに、組織の番号（赤）と、カメラからの距離 cm の整数部（緑）・小数部（青）を描く
    await page.evaluate((names) => { const { engine } = globalThis.lab; engine.model.root.traverse((o) => { if (!o.isMesh || o.renderOrder < 0) return; const own = [o.material].flat(), cord = own.length === 1 && own[0].name === 'areolar';      // 神経や尿管は、結合組織のテクスチャを使う細い構造で、剥離層の代表にはしない
      for (const m of own) { m.fragmentShader = m.fragmentShader.replace(/oColor = vec4\(shown[^\n]*\n/, `float id = ${cord ? 0 : names.indexOf(m.name) + 1}.0;\n#ifdef BLEND\nif (k > 0.5) id = ${names.indexOf('fat') + 1}.0;\n#endif\noColor = vec4(id / 255.0, floor(d) / 255.0, fract(d), 1.0);\n`); m.needsUpdate = true; } }); engine.invalidate(); }, TISSUES);
    await shot(`${id}_id.png`);
    console.log(id);
  }
  fs.writeFileSync(path.join(OUT, 'tissues.json'), JSON.stringify(TISSUES));
}).catch((e) => { console.error(e); process.exit(1); });
