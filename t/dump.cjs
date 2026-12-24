// 実行中のページから、腹腔の全メッシュ（実行時の加工後）を書き出す
const { chromium } = require('./pw.cjs'), fs = require('fs');
(async () => { const b = await chromium.connectOverCDP('http://localhost:9333'); const p = b.contexts()[0].pages()[0];
  await p.goto('http://localhost:8765/fast.html'); await p.waitForFunction(() => !document.getElementById('loading'), null, { timeout: 100000 });
  const r = await p.evaluate(() => { const L = window.__lv; L.start(); const o = {}; const enc = (a) => { const u = new Uint8Array(a.buffer, a.byteOffset, a.byteLength); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); };
    const add = (k, m) => { const g = m.geometry; if (!g.attributes.position) return; const c = g.attributes.color; o[k] = { p: enc(Float32Array.from(g.attributes.position.array)), c: c ? enc(Float32Array.from(c.array)) : null, i: enc(Uint32Array.from(g.index.array)), ja: m.userData.ja || '' }; };
    for (const m of L.scene.children) if (m.isMesh && m.userData.key) add(m.userData.key, m);
    L.scene.traverse((m) => { if (m.isMesh && m.userData.key && !o[m.userData.key]) add(m.userData.key, m); });
    for (const k in L.ORG) if (L.ORG[k].mesh && !o[k]) add(k, L.ORG[k].mesh);
    return { o, omd: enc(L.OM.d), ports: L.PORTS.map((P) => P.p.toArray()), sec: L.LOMEN.sec }; });
  fs.writeFileSync(__dirname + '/../dump.json', JSON.stringify(r)); console.log(Object.keys(r.o).length, r.ports); process.exit(0); })();
