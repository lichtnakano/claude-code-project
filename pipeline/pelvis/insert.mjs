// groin.py が書き出した鼠径部の壁（右）を、形の原本 geometry/abdomen.glb へ収める。
// 使い方：node pipeline/pelvis/insert.mjs <groin.json>
// ・状態 tapp.open の骨盤は、腹膜を開いた面ではなく「腹膜を除いた壁」（pelvisOpen）と、閉じた腹膜（pelvis）の組にする。腹膜の切開と剥離は、作図（pipeline/steps/tapp.mjs）で閉じた腹膜を変形させて表す
// ・壁の上の血管・神経・精管と、領域（triangle of doom・pain、Hesselbach三角）も、新しい壁に沿うものへ入れ替える
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { readGLB, writeGLB } from '../geometry/glb.mjs'; import { PARTS } from '../geometry/structures.mjs';

const FILE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../geometry/abdomen.glb'), STATE = 'tapp.open';
/** groin.py での名前 → 構造の識別子 */
const TUBES = { xiaR: 'externalIliacArteryR', xivR: 'externalIliacVeinR', xeaR: 'inferiorEpigastricArteryR', xevR: 'inferiorEpigastricVeinR', xtaR: 'testicularArteryR', xtvR: 'testicularVeinR', xvdR: 'vasR', xcmR: 'coronaMortisR', xobR: 'obturatorNerveR', xoaR: 'obturatorArteryR', xovR: 'obturatorVeinR', xggR: 'genitofemoralGenitalR', xgfR: 'genitofemoralFemoralR', xlnR: 'lateralFemoralCutaneousR', xfnR: 'femoralNerveR' };
const ZONES = { doomR: 'zoneDoomR', painR: 'zonePainR', hessR: 'zoneHesselbachR' };

const { meshes, extras } = readGLB(FILE), groin = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')), only = (m) => Object.keys(m.extras.shape).join() === STATE;
/** 開いた状態だけのメッシュ id の、面と頂点を入れ替える */
const swap = (id, q, col, mix = null) => { const m = meshes.find((a) => a.extras.id === id && only(a)), n = q.pos.length / 3; if (!m) throw new Error(`${id} の開いた状態の形がない`); Object.assign(m, { pos: Float32Array.from(q.pos), nrm: Float32Array.from(q.nrm), idx: Uint32Array.from(q.idx), col: Uint8Array.from({ length: 4 * n }, (_, i) => (i % 4 === 3 ? 255 : col ? col[3 * (i >> 2) + (i % 4)] : 255)), mix }); };

const ids = extras.parts.map((p) => p.id), { bed } = groin;
swap('pelvisOpen', bed, bed.col, Uint8Array.from({ length: (4 * bed.pos.length) / 3 }, (_, i) => (i % 4 === 3 ? 1 + ids.indexOf(PARTS[bed.part[i >> 2]].id) : bed.mix[3 * (i >> 2) + (i % 4)])));
for (const [k, id] of Object.entries(TUBES)) swap(id, groin.tubes[k], groin.tubes[k].col);
for (const [k, id] of Object.entries(ZONES)) swap(id, groin.zones[k], null);
// 開いた状態の腹膜と、腹膜越しのふくらみは、閉じた形をそのまま使う
for (const id of ['pelvis', 'vasRidgeR', 'epigastricRidgeR', 'gonadalRidgeR']) { const at = meshes.findIndex((m) => m.extras.id === id && only(m)); if (at < 0) continue; meshes.splice(at, 1); const m = meshes.find((a) => a.extras.id === id && 'tapp.base' in a.extras.shape); m.extras.shape[STATE] = m.extras.shape['tapp.base']; }
writeGLB(FILE, meshes, extras); console.log('壁の頂点', bed.pos.length / 3, '三角形', bed.idx.length / 3, '管', Object.keys(TUBES).length, `${(fs.statSync(FILE).size / 1e6).toFixed(1)} MB`);
