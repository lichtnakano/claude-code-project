import type { GroupId, LandmarkId, StructureId, SurfaceKind } from './generated/structures.ts';
import type { SourceId } from './procedures/sources.ts';
import type { Vec3 } from './scene/codec.ts';

export type { StructureId, Vec3 };

/** 名札を付けられるもの。構造か、面の上の目印 */
export type LabelId = StructureId | LandmarkId;

/** テクスチャを貼らずに描くもの。steel：器具と糸、mesh：ヘルニア用のメッシュ、line：切開線など、zone：範囲 */
export type PlainKind = 'steel' | 'mesh' | 'line' | 'zone';

/** 写真から作ったテクスチャで描く組織（textures/index.json の見出しと同じ） */
export type TissueId = Exclude<SurfaceKind, PlainKind>;

export type ProcedureId = 'chole' | 'appe' | 'tapp' | 'sigm' | 'tlh';

/** 内視鏡の位置と向き（cm）。fov は、画面の短い辺が見込む角度（度） */
export interface View {
  eye: Vec3;
  dir: Vec3;
  up: Vec3;
  fov: number;
}

/** 形の状態と、構造ごとの見せ方。書いていない構造は、その状態でふつうに見えるものだけを描く */
export interface Look {
  /** 配信データの states の 1 つ */
  state: string;
  /** 縁取って強調する */
  focus?: readonly StructureId[] | undefined;
  /** 半透明にする */
  ghost?: readonly StructureId[] | undefined;
  /** 消す */
  hide?: readonly StructureId[] | undefined;
  /** ふだんは描かないもの（奥の血管など、作図の線と範囲）のうち、描くもの */
  show?: readonly StructureId[] | undefined;
}

/** 視点の位置 eye と、画面の中央に見る点 at（cm）。up は画面の上に来る向きで、省けば腹側 */
export interface Pose { eye: Vec3; at: Vec3; up?: Vec3 }

/** 規定視野。縦長の画面では tall を使う */
export interface Frame extends Pose { tall?: Pose }

/** ガイドモードの 1 手順 */
export interface Step extends Look {
  /** URL に使う短い名前 */
  id: string;
  /** 画面に出す手順名（1 行） */
  title: string;
  view: Frame;
  /** 名札を付けるもの（5 つまで） */
  labels: readonly LabelId[];
  /** 手順の根拠とした文献。タイトル画面の「出典」にまとめて載せる */
  sources: readonly SourceId[];
}

export interface Procedure {
  id: ProcedureId;
  title: string;
  /** フリーモードの形の状態、最初の視野、表示を切り替えるボタンのうち先に並べる臓器の群 */
  free: { state: string; view: Frame; first: readonly GroupId[]; /** 群を消したときに、その奥に現れる構造 */ under?: Partial<Record<GroupId, readonly StructureId[]>> };
  steps: readonly Step[];
}
