// アトラスの見え方：node atv.cjs <出力名> '<JSON: [{n, st, solo:[id], off:[id], on:[id], az, el, dist, tgt:[x,y,z], sel, ui}]>'
// 常駐ページで撮る（新しいページは読み込みに時間がかかるため）。KIND=thorax で胸腔、RELOAD=1 で読み込み直す
const { chromium } = require('./pw.cjs'); const { execFileSync } = require('child_process');
const W15 = __dirname + '/../';
(async () => {
  const [name, js] = process.argv.slice(2), items = JSON.parse(js), [w, h] = (process.env.VP || '640x640').split('x').map(Number), kind = process.env.KIND || 'abd';
  const b = await chromium.connectOverCDP('http://localhost:9333'), p = b.contexts()[0].pages()[0], vp0 = p.viewportSize(), errs = [], t0 = Date.now();
  p.on('pageerror', (e) => errs.push(String(e))); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  try {
    await p.setViewportSize({ width: w, height: h });
    if (process.env.RELOAD) await p.goto(process.env.URL || 'http://localhost:8765/fast.html'); await p.waitForFunction(() => !document.getElementById('loading'), null, { timeout: 90000 });
    const files = [];
    for (const it of items) {
      const r = await p.evaluate(async ([s, kind]) => {
        const L = window.__lv, X = window.__tx, T = L.THREE, raf = () => new Promise((q) => requestAnimationFrame(q));
        if (X.A) document.getElementById('tbLap').click();
        L.start(); if (kind === 'abd' && L.applyState) { L.applyState(s.st || {}); L.snapAbd(); }
        X.enterAtlas(kind); for (let i = 0; i < 200 && !X.A; i++) await new Promise((q) => setTimeout(q, 50));
        const A = X.A; for (const q of A.items) if (q.kind !== 'info') { X.tSetOn(q, s.solo ? s.solo.includes(q.id) : q.on0); X.tSetOp(q, q.op0); }
        for (const q of s.off || []) X.tSetOn(A.byId[q], false);
        for (const q of s.on || []) X.tSetOn(A.byId[q], true);
        for (const [q, v] of Object.entries(s.op || {})) X.tSetOp(A.byId[q], v);
        const t = s.tgt ? new T.Vector3(...s.tgt) : A.home.tgt.clone(), d = s.dist || A.home.pos.distanceTo(A.home.tgt), az = s.az || 0, el = s.el || 0;
        // 患者座標（x+左, y+腹側, z−頭側）。az=0 は腹側から、正で患者の左から。el は頭側から見下ろす角
        X.tCam.position.set(t.x + d * Math.sin(az) * Math.cos(el), t.y + d * Math.cos(az) * Math.cos(el), t.z - d * Math.sin(el)); X.tCtl.target.copy(t); X.tCtl.update();
        if (s.sel) X.tSelect(A.byId[s.sel]);
        document.querySelectorAll('#tbarT,#tfoot,#tlist,#tlabels,#toast,.toast').forEach((e) => { e.style.visibility = s.ui ? '' : 'hidden'; });
        for (let i = 0; i < 4; i++) await raf();
        return { 表示: A.items.filter((q) => q.on).length, 全: A.items.length };
      }, [it, kind]);
      const f = `${W15}_${name}_${it.n}.png`; await p.screenshot({ path: f }); files.push(f); console.log(((Date.now() - t0) / 1000).toFixed(1), it.n, JSON.stringify(r));
    }
    execFileSync('python3', [W15 + 't/grid2.py', `${W15}${name}.png`, String(Math.min(+(process.env.COLS || 3), files.length)), ...files]);
  } finally { if (vp0) await p.setViewportSize(vp0); }
  console.log('errors', JSON.stringify(errs.slice(0, 5))); process.exit(0);
})().catch((e) => { console.error(String(e)); process.exit(1); });
