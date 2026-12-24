// 試験用の共通部品：ページを開いて、腹腔モードに入る
const { chromium } = require('playwright');
module.exports.open = async (url = 'http://localhost:8765/index.html', opt = {}) => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await b.newContext({ viewport: { width: opt.w ?? 1280, height: opt.h ?? 800 }, hasTouch: !!opt.touch, isMobile: !!opt.touch });
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', (e) => errs.push('pageerror ' + String(e))); p.on('console', (m) => { if (m.type() === 'error') errs.push('console ' + m.text()); });
  const t0 = Date.now(); await p.goto(url);
  await p.waitForFunction(() => !document.getElementById('loading'), null, { timeout: 600000 });
  return { b, p, errs, ms: Date.now() - t0 };
};
