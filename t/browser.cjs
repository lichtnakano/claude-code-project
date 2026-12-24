// 常駐ブラウザ：ページを開いたままにし、撮影スクリプトは CDP でつなぐ
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--remote-debugging-port=9333'] });
  const c = await b.newContext({ viewport: { width: 900, height: 560 } }); const p = await c.newPage(); await p.goto('about:blank'); console.log('ready'); await new Promise(() => {}); })();
