// 容量の上限を調べる。テクスチャは 1 組織ごと、初期ロードは 1 術式ごと（圧縮転送を見込まない、ファイルそのままの大きさ）
import fs from 'node:fs';
import path from 'node:path';
import { STRUCTURES } from '../src/generated/structures.ts';

const ROOT = path.join(import.meta.dirname, '..'), size = (f) => fs.statSync(path.join(ROOT, f)).size, KB = (n) => (n / 1000).toFixed(0).padStart(5), LIMIT = { 1024: 500e3, 512: 150e3 }, FIRST = 5e6;
const tissues = Object.keys(JSON.parse(fs.readFileSync(path.join(ROOT, 'textures/index.json'), 'utf8')).tissues), sum = (id, px) => ['albedo', 'normal', 'roughness', 'ao'].reduce((n, m) => n + size(`textures/${px}/${id}_${m}.webp`), 0);
let bad = 0; const row = (name, values) => { console.log(`${name.padEnd(12)}${values.map(([n, limit]) => { if (n > limit) bad++; return `${KB(n)} KB${n > limit ? ' 超過' : ''}`; }).join('  ')}`); };

console.log('テクスチャ 1 組（4 枚の合計）  1024 px（上限 500 KB）、512 px（上限 150 KB）'); for (const id of tissues) row(id, [1024, 512].map((px) => [sum(id, px), LIMIT[px]]));
const shell = ['dist/index.html', ...fs.readdirSync(path.join(ROOT, 'dist/assets')).filter((f) => /\.(js|css)$/.test(f)).map((f) => `dist/assets/${f}`)].reduce((n, f) => n + size(f), 0);
console.log(`初期ロード（画面と処理 ${KB(shell).trim()} KB ＋ 形 ＋ その術式で使うテクスチャ）  1024 px、512 px（どちらも上限 5 MB）`);
for (const f of fs.readdirSync(path.join(ROOT, 'dist/packs'))) {
  const used = new Set(JSON.parse(fs.readFileSync(path.join(ROOT, 'dist/packs', f), 'utf8')).meshes.flatMap((m) => [STRUCTURES[m.id].tissue, ...(m.also ?? []), ...(m.blend ? ['fat'] : [])]).filter((t) => tissues.includes(t)));
  row(f.replace('.json', ''), [1024, 512].map((px) => [shell + size(`dist/packs/${f}`) + [...used].reduce((n, t) => n + sum(t, px), 0), FIRST]));
}
process.exit(bad ? 1 : 0);
