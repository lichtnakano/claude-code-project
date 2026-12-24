// ページを開いて、起動までの時間と、エラー・コンソールの警告を出す
const { chromium } = require('./pw.cjs');
(async () => { const b = await chromium.connectOverCDP(''), p = b.contexts()[0].pages()[0], L = []; p.on('pageerror', (e) => L.push('PE ' + String(e.stack || e).slice(0, 700))); p.on('console', (m) => { if (m.type() !== 'log') L.push(m.type() + ' ' + m.text().slice(0, 900)); });
  const t = Date.now(); await p.goto('http://localhost:8765/fast.html'); try { await p.waitForFunction(() => !document.getElementById('loading'), null, { timeout: 25000 }); console.log('起動', Date.now() - t, 'ms'); } catch (e) { console.log('起動しない'); } console.log([...new Set(L)].slice(0, 8).join('\n')); process.exit(0); })();
