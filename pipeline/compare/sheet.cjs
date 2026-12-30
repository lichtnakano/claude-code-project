// 比較シート：V20（変更前）、V21、実写を並べた画像を 2 枚作る。shoot.cjs と measure.py のあとに動かす。
// 使い方：node pipeline/compare/sheet.cjs <組織の比較.jpg> <視野の比較.jpg>
const fs = require('node:fs'), path = require('node:path'), { chromium } = require('playwright');

const OUT = path.join(__dirname, 'out'), read = (f) => JSON.parse(fs.readFileSync(f, 'utf8')), report = read(path.join(OUT, 'report.json')), { scenes: views } = read(path.join(__dirname, 'views.json'));
const picture = (f) => `data:image/${f.endsWith('png') ? 'png' : 'jpeg'};base64,${fs.readFileSync(f).toString('base64')}`, one = (v, n = 1) => v.toFixed(n);
const STYLE = `*{box-sizing:border-box;margin:0}body{font:15px/1.5 "Noto Sans CJK JP","IPAGothic",sans-serif;background:#101418;color:#e8ecef;padding:28px 32px;width:var(--w)}h1{font-size:23px;margin-bottom:4px}p{color:#aab4bd}small{font-size:12.5px;color:#aab4bd}img{display:block;width:100%;object-fit:cover}
table{border-collapse:collapse;width:100%;font-size:13.5px;margin-top:6px}td,th{padding:1px 8px 1px 0;text-align:right;font-weight:400;white-space:nowrap}td:first-child,th:first-child{text-align:left;color:#aab4bd}th{color:#aab4bd}td b{font-weight:600;color:#8fe0b0}`;
const CREDIT = '実写：Dresden Surgical Anatomy Dataset（Carstens M ほか. Sci Data. 2023;10:3. doi:10.1038/s41597-022-01719-2、CC BY 4.0）から切り抜き。V20・V21 は同じ視点の描画。';

const tissue = ([, m]) => `<section><h2>${m.name}</h2><div class="three">${['before', 'after', 'real'].map((k) => `<figure><img src="${picture(path.join(OUT, `tile_${Object.keys(report).find((q) => report[q] === m)}_${k}.jpg`))}"><figcaption>${{ before: 'V20', after: 'V21', real: `実写 ${m.frame}` }[k]}</figcaption></figure>`).join('')}</div>
<table><tr><th></th><th>V20</th><th>V21</th><th>実写</th></tr>
<tr><td>実写との色差 ΔE*ab</td><td>${one(m.error.before.color)}</td><td>${m.error.after.color < m.error.before.color ? `<b>${one(m.error.after.color)}</b>` : one(m.error.after.color)}</td><td>–</td></tr>
<tr><td>反射で白くなった画素（%）</td><td>${one(m.before.shine, 2)}</td><td>${one(m.after.shine, 2)}</td><td>${one(m.real.shine, 2)}</td></tr>
<tr><td>細部の濃淡（0.25〜0.75／〜2.2／〜6.6 mm）</td>${['before', 'after', 'real'].map((k) => `<td>${m[k].detail.map((v) => one(100 * v, 0)).join('／')}</td>`).join('')}</tr></table><small>1 辺 ${m.side} cm。計測した区画：描画 ${m.after.tiles}、実写 ${m.real.tiles}</small></section>`;

const tissues = `<style>${STYLE}body{--w:1500px}main{display:grid;grid-template-columns:1fr 1fr;gap:22px 36px;margin:18px 0}h2{font-size:17px;margin-bottom:6px}.three{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}figure{position:relative}img{aspect-ratio:1}figcaption{font-size:13px;color:#cfd6db;padding-top:2px}</style>
<h1>組織ごとの比較：V20・V21・実写（同じ縮尺）</h1><p>各組織で、細部の強さが中央の値に近い区画を選んで切り抜いた。数値は区画全体の集計。色差は明るさをそろえて比べた値で、V20 より小さくなったものを緑で示す。</p><main>${Object.entries(report).map(tissue).join('')}</main><small>${CREDIT}</small>`;
const scenes = `<style>${STYLE}body{--w:1800px}.row{display:grid;grid-template-columns:1fr 1fr 1fr;gap:10px;margin-top:16px}img{aspect-ratio:3/2}h2{grid-column:1/-1;font-size:17px;display:flex;justify-content:space-between}h2 span{font-weight:400;font-size:14px;color:#aab4bd}.head{font-size:15px;color:#cfd6db;margin-top:14px}.head div{text-align:center}</style>
<h1>視野ごとの比較：V20・V21・実写</h1><p>V20 の術式ガイドの視点を、V21 で同じ位置・向き・画角（70°）で描いた。実写は、似た組織が写る別の症例の場面で、同じ術野ではない。</p>
<div class="row head"><div>V20（変更前）</div><div>V21</div><div>実写（DSAD）</div></div>${views.map((v) => `<div class="row"><h2>${v.title}<span>実写：${v.scene}（${v.photo}）</span></h2><img src="${picture(path.join(__dirname, 'before', `${v.id}.jpg`))}"><img src="${picture(path.join(OUT, `${v.id}.png`))}"><img src="${picture(path.join(OUT, `${v.id}_real.jpg`))}"></div>`).join('')}<p style="margin-top:16px"><small>${CREDIT}</small></p>`;

(async () => {
  const [first, second] = process.argv.slice(2);
  if (!second) throw new Error('書き出し先を 2 つ指定する');
  const browser = await chromium.launch();
  for (const [html, file, width] of [[tissues, first, 1500], [scenes, second, 1800]]) {
    const page = await browser.newPage({ viewport: { width, height: 900 }, deviceScaleFactor: 1.3 });
    await page.setContent(`<!DOCTYPE html><meta charset="utf-8">${html}`);
    await page.screenshot({ path: path.resolve(file), fullPage: true, type: 'jpeg', quality: 88 });
    console.log(file, `${(fs.statSync(file).size / 1000).toFixed(0)} KB`);
  }
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
