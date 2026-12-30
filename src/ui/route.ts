// いまの画面と、URL の # 以降の文字との対応。タイトルは空、ガイドモードは「術式-guide-手順」、フリーモードは「術式-free」
import { PROCEDURES } from '../procedures/index.ts';
import type { Procedure } from '../types.ts';

export interface Route {
  mode: 'title' | 'guide' | 'free';
  procedure: Procedure;
  /** ガイドモードの手順（0 から） */
  step: number;
}

export function nameOf({ mode, procedure, step }: Route): string {
  return mode === 'title' ? '' : mode === 'free' ? `${procedure.id}-free` : `${procedure.id}-guide-${procedure.steps[step]!.id}`;
}

/** 知らない名前は、タイトル画面とみなす */
export function routeOf(name: string): Route {
  const [id, mode, step] = name.split('-'), found = PROCEDURES.find((p) => p.id === id), procedure = found ?? PROCEDURES[0]!;
  if (!found || (mode !== 'guide' && mode !== 'free')) return { mode: 'title', procedure, step: 0 };
  return { mode, procedure, step: Math.max(0, procedure.steps.findIndex((s) => s.id === step)) };
}
