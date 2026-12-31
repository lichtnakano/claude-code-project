// 術式ごとの、手順の作図
import { PROCEDURES } from '../../src/procedures/index.ts';
import { appe } from './appe.mjs';
import { chole } from './chole.mjs';
import { pierce } from './port.mjs';
import { Stage } from './stage.mjs';
import { tapp } from './tapp.mjs';
import { tlh } from './tlh.mjs';
import { dome } from './wall.mjs';

const STAGES = { chole, appe, tapp, tlh };
/** 術式 proc の中間データ base に、作図を書き加える */
export function draw(proc, base) { STAGES[proc](base); const S = new Stage(base); dome(S); pierce(S, PROCEDURES.find((p) => p.id === proc).ports); }
