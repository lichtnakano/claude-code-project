// 削除した機能の語と識別子、使われていないファイルや書き出しが残っていないかを調べる。
// 過去の報告と計画（docs/）は履歴なので対象にしない。
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { PROCEDURES } from '../src/procedures/index.ts';

const ROOT = path.join(import.meta.dirname, '..'), SELF = 'tests/residue.mjs', TEXT = /\.(ts|js|mjs|cjs|json|html|css|md|py|txt)$|^\.gitignore$/;
const WORDS = {
  胸腔: /胸腔|胸膜|縦隔|肋間|気管支|肺|thorac|thorax|pleura|\blungs?\b|\bvats/i,
  クイズ: /クイズ|確認問題|構造あて|quiz/i,
  '3D アトラス': /アトラス|atlas/i,
  重要な展開: /重要な展開|nextExpo|goView|\bEXPO\b/,
  'V20 の画面処理': /\b(swapMats|openLap|closeMode|openHome|lessons\.js|learn\.js)\b/,
  S状結腸切除術: /S\s?状結腸(切除|間膜の内側アプローチ)|\bsigm\b|sigm[-_.]|sigmoidectomy|inferiorMesenteric|imaPedicle/i,
  下腹神経: /下腹神経|腰内臓神経|上下腹神経叢|hypogastric|(?<!mesenteric_)splanchnic/i,
  'V21 までの棒状の鉗子と視点': /\b(graspFundus|graspInfundibulum|graspMesoappendix|Orbit)\b/,
};
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8'), walk = (d) => fs.readdirSync(path.join(ROOT, d), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${d}/${e.name}`) : [`${d}/${e.name}`]));
const sources = execFileSync('git', ['-c', 'core.quotepath=off', 'ls-files', '-co', '--exclude-standard'], { cwd: ROOT, encoding: 'utf8' }).split('\n').filter((f) => f && fs.existsSync(path.join(ROOT, f)) && !f.startsWith('docs/') && f !== SELF);
const built = [...walk('dist'), ...walk('packs')].filter((f) => TEXT.test(path.basename(f)));

const found = [], look = (name, text) => { for (const [label, re] of Object.entries(WORDS)) { const m = re.exec(text); if (m) found.push(`${name}：${label}「${text.slice(Math.max(0, m.index - 20), m.index + 40).replace(/\s+/g, ' ')}」`); } };
for (const f of sources) { look(f, f); if (TEXT.test(path.basename(f))) look(f, read(f)); }
for (const f of built) look(f, f.endsWith('.json') ? read(f).replace(/"data":"[^"]*"/, '') : read(f));

// 形の原本（GLB）に入っている構造の名前と説明
const glb = fs.readFileSync(path.join(ROOT, 'geometry/abdomen.glb')), info = glb.toString('utf8', 20, 20 + glb.readUInt32LE(12)); look('geometry/abdomen.glb', info);

// どこからも使われていないモジュールと書き出し
const src = sources.filter((f) => /^(src|pipeline)\/.*\.(ts|mjs|cjs)$/.test(f)), code = new Map(src.map((f) => [f, read(f)])), unused = [];
for (const f of src.filter((f) => f.startsWith('src/') && f !== 'src/main.ts')) if (![...code].some(([g, t]) => g !== f && t.includes(`/${path.basename(f)}`))) unused.push(`${f}（読み込まれていない）`);
for (const [f, t] of code) for (const m of t.matchAll(/^export (?:async )?(?:const|function|class|interface|type) (\w+)/gm)) if (![...code].some(([g, u]) => g !== f && new RegExp(`\\b${m[1]}\\b`).test(u)) && !new RegExp(`\\b${m[1]}\\b`).test(t.slice(m.index + m[0].length))) unused.push(`${f} の ${m[1]}`);

// 術式の一覧にない配信データと画像、索引にないテクスチャ、画面にない部品への装飾
const listed = new Set(PROCEDURES.flatMap(({ id }) => [`packs/${id}.json`, `title/${id}.webp`, `title/${id}-small.webp`])), index = JSON.parse(read('textures/index.json')), screen = [...code].filter(([f]) => f.startsWith('src/')).map(([, t]) => t).join('\n') + read('index.html');
for (const f of [...walk('packs'), ...walk('title')]) if (!listed.has(f)) unused.push(f);
for (const name of new Set([...read('src/ui/styles.css').replace(/\{[^{}]*\}/g, '{}').matchAll(/[#.]([a-z][\w-]*)/g)].map((m) => m[1]))) if (!new RegExp(`\\b${name}\\b`).test(screen)) unused.push(`src/ui/styles.css の ${name}`);
for (const f of walk('textures').filter((f) => f.endsWith('.webp'))) { const [, size, name] = f.split('/'), tissue = name.split('_')[0]; if (!index.sizes.includes(+size) || !(tissue in index.tissues)) unused.push(f); }

console.log(`削除した機能の語・識別子：${found.length} 件（ソース ${sources.length} 件、組み立てた結果 ${built.length} 件、原本の構造名を検索）`); for (const s of found) console.log('  ' + s);
console.log(`使われていないファイル・書き出し：${unused.length} 件`); for (const s of unused) console.log('  ' + s);
process.exit(found.length + unused.length ? 1 : 0);
