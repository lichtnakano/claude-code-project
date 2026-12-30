// 通信なしで開ける HTML を作る。画面、処理、形、テクスチャ、画像を 1 枚に収め、dist-single/ に書き出す。
// 全術式を 1 枚にすると、zip に圧縮しても 9 MB になるので、7 MB 以下に収まるように術式で 2 枚に分ける。
// 使い方：node pipeline/offline.mjs [術式,術式… …]      既定は chole,appe,tapp sigm,tlh
import fs from 'node:fs';
import path from 'node:path';
import { build } from 'vite';

const ROOT = path.join(import.meta.dirname, '..'), OUT = path.join(ROOT, 'dist-single'), NAMES = { chole: '胆嚢', appe: '虫垂', tapp: '鼠径', sigm: 'S状結腸', tlh: '子宮' };
const sets = (process.argv.length > 2 ? process.argv.slice(2) : ['chole,appe,tapp', 'sigm,tlh']).map((s) => s.split(','));

/** 術式の一覧を ids に絞り、その術式の形のデータを、HTML に埋め込んだ文字から読むようにする */
const embed = (ids) => ({
  name: 'embed', enforce: 'pre',
  load(id) {
    const pack = /\/packs\/(\w+)\.json\?/.exec(id)?.[1];
    if (pack) return ids.includes(pack) ? `export default URL.createObjectURL(new Blob([document.getElementById('pack-${pack}').textContent], { type: 'application/json' }))` : `export default ''`;
    if (/\/title\/(\w+)[\w-]*\.webp\?/.test(id) && !ids.includes(/\/title\/(\w+)/.exec(id)[1])) return `export default ''`;
    return null;
  },
  transform(code, id) {
    if (!id.endsWith('/src/procedures/index.ts')) return null;
    const list = /PROCEDURES([^=]*)= \[[^\]]*\]/; if (!list.test(code)) throw new Error('術式の一覧が見つからない');
    return { code: code.replace(list, `PROCEDURES$1= [${ids.join(', ')}]`), map: null };
  },
});

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT);
for (const ids of sets) {
  const { output } = await build({ root: ROOT, configFile: path.join(ROOT, 'vite.config.ts'), logLevel: 'warn', plugins: [embed(ids)], build: { write: false, assetsInlineLimit: Infinity, chunkSizeWarningLimit: 1e5, rolldownOptions: { output: { codeSplitting: false } } } });
  const only = (end) => { const files = output.filter((f) => f.fileName.endsWith(end)); if (files.length !== 1) throw new Error(`${end} が 1 つにまとまっていない：${files.map((f) => f.fileName).join('、')}`); return String(files[0].code ?? files[0].source); };
  const data = ids.map((id) => `<script type="application/json" id="pack-${id}">${fs.readFileSync(path.join(ROOT, `packs/${id}.json`), 'utf8').replaceAll('<', '\\u003c')}</script>`).join('\n');
  const html = only('.html')
    .replace(/<meta name="claude:search"[^>]*>\n/, '')
    .replace(/<link rel="stylesheet"[^>]*>/, () => `<style>${only('.css')}</style>`)
    .replace(/<script type="module"[^>]*><\/script>\n?/, '')
    .replace('</body>', () => `${data}\n<script type="module">${only('.js').replaceAll('</script', '<\\/script')}</script>\n</body>`);
  const file = path.join(OUT, `LAP_VIEW_${ids.map((id) => NAMES[id]).join('・')}.html`);
  if (/(src|href)="\.\//.test(html)) throw new Error('外のファイルへの参照が残っている');
  fs.writeFileSync(file, html);
  console.log(path.relative(ROOT, file), `${(fs.statSync(file).size / 1e6).toFixed(1)} MB`);
}
