// 形の検査（shape.mjs：つなぎ目と法線、surface.mjs：裏返り・刺さり合い・輪郭の角、anatomy.mjs：作図の位置）を、術式ごとに分けて 4 つずつ並行して動かす。
// 使い方：node tests/form.mjs
import { execFile } from 'node:child_process';
import path from 'node:path';
import { PROCEDURES } from '../src/procedures/index.ts';

const jobs = [['anatomy'], ...['shape', 'surface'].flatMap((test) => PROCEDURES.map(({ id }) => [test, id]))].map(([test, ...args]) => ({ test, args, code: 1, text: '' })), queue = jobs.toReversed();      // 時間のかかる surface.mjs から始める
const run = (job) => new Promise((done) => { execFile(process.execPath, [path.join(import.meta.dirname, `${job.test}.mjs`), ...job.args], (error, out, warnings) => { Object.assign(job, { code: error ? 1 : 0, text: out + warnings }); done(); }); });
await Promise.all(Array.from({ length: 4 }, async () => { for (let job = queue.shift(); job; job = queue.shift()) await run(job); }));
for (const { text } of jobs) process.stdout.write(text);
process.exitCode = jobs.some((j) => j.code) ? 1 : 0;
