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
/** 手順でも遷移の途中でも使わない状態・面・形を除く。形 0 は、法線と展開図の基準なので残す */
function prune(base, { steps, moves, free }) {
  const used = new Set([free, ...steps, ...moves.flatMap((m) => m.keys ?? [])].map((s) => s.state)), keep = base.states.map((s) => used.has(s)), left = (list, ok) => list.filter((_, k) => ok[k]);
  for (const m of base.meshes) m.of = left(m.of, keep);
  base.states = left(base.states, keep); base.landmarks = Object.fromEntries(base.states.map((s) => [s, base.landmarks[s]])); base.meshes = base.meshes.filter((m) => m.of.some((k) => k >= 0));
  for (const m of base.meshes) { const ok = m.out.position.map((_, k) => k === 0 || m.of.includes(k)); m.of = m.of.map((k) => (k < 0 ? k : left([...ok.keys()], ok).indexOf(k))); m.out.position = left(m.out.position, ok); m.out.color = left(m.out.color, ok); }
}

/** 術式 proc の中間データ base に、作図を書き加える */
export function draw(proc, base) { const plan = PROCEDURES.find((p) => p.id === proc), S = new Stage(base); STAGES[proc](base); dome(S); pierce(S, plan.ports); prune(base, plan); }
