import type { SurfaceKind } from './generated/structures.ts';
import type { Vec3 } from './scene/codec.ts';

export type { Vec3 };

/** 写真から作ったテクスチャをもつ組織（textures/index.json の見出しと同じ） */
export type TissueId = Exclude<SurfaceKind, 'steel' | 'zone'>;

export type ProcedureId = 'chole' | 'appe' | 'tapp' | 'sigm' | 'tlh';

/** 内視鏡の位置と向き（cm）。fov は、画面の短い辺が見込む角度（度） */
export interface View {
  eye: Vec3;
  dir: Vec3;
  up: Vec3;
  fov: number;
}

export interface Procedure {
  id: ProcedureId;
  title: string;
  /** 最初に示す形の状態（配信データの states の 1 つ） */
  state: string;
  view: View;
}
