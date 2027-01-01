import type { GroupId, LandmarkId, StructureId, SurfaceKind } from './generated/structures.ts';
import type { SourceId } from './procedures/sources.ts';
import type { Vec3 } from './scene/codec.ts';

export type { StructureId, Vec3 };

/** 名札を付けられるもの。構造か、面の上の目印 */
export type LabelId = StructureId | LandmarkId;

/** テクスチャを貼らずに描くもの。steel：クリップと糸、mesh：ヘルニア用のメッシュ、line：切開線など、zone：範囲 */
export type PlainKind = 'steel' | 'mesh' | 'line' | 'zone';

/** 写真から作ったテクスチャで描く組織（textures/index.json の見出しと同じ） */
export type TissueId = Exclude<SurfaceKind, PlainKind>;

export type ProcedureId = 'chole' | 'appe' | 'tapp' | 'tlh';

/**
 * 臍部のポートを支点とする 30°斜視鏡の姿勢。角度は度、depth は cm。
 * yaw：鏡筒の左右の向き（頭側が 0、患者の左が正）、pitch：水平から背側への傾き、depth：挿入の深さ、spin：光学軸の回転（0 で背側、180 で腹側を向く）
 */
export interface Pose { yaw: number; pitch: number; depth: number; spin: number }

/** 器具。順に、把持鉗子、メリーランド剥離鉗子、L 字フック電極、剪刀、クリップアプライヤー、エネルギーデバイス、結紮ループ、タッカー、持針器、吸引管 */
export type ToolKind = 'grasper' | 'maryland' | 'hook' | 'scissors' | 'clipper' | 'energy' | 'loop' | 'tacker' | 'driver' | 'suction';

/** 処置用のポート。順に、心窩部、右季肋部、右側腹部（胆嚢摘出術）、左下腹部、右下腹部、下腹部の正中、右側腹部と左側腹部（TAPP） */
export type PortId = 'EPI' | 'MCL' | 'AAL' | 'LLQ' | 'RLQ' | 'SUP' | 'RT' | 'LT';

/** トロッカー。at は腹壁の内面での位置（cm）、inward は、そこでの腹壁に垂直で体の中へ向かう向き、size は径（mm） */
export interface Port { id: PortId; ja: string; at: Vec3; inward: Vec3; size: 5 | 12 }

/** 器具 1 本の置き方。シャフトは必ずポートの点を通るので、先端の位置、軸のまわりの回転、開きだけで決まる */
export type Hold = Grasp & ({
  /** 先端の位置（cm） */
  at: Vec3;
  keep?: undefined;
} | {
  /** 前の場面でつまんだ（触れた）所から離れずに、組織と一緒に動く。先端の位置は、組織の動きから決まる */
  keep: true;
  at?: undefined;
});

interface Grasp {
  port: PortId;
  tool: ToolKind;
  /** 書けば、この構造の面のうち at にいちばん近い点に付いて、組織と一緒に動く */
  on?: StructureId;
  /** つまんだときに、一緒に引かれる隣の構造 */
  with?: readonly StructureId[];
  /** 軸のまわりの回転（度） */
  roll?: number;
  /** ジョーの開き（度）。結紮ループでは、輪の大きさ（%） */
  open?: number;
  /** つまんだ組織を、ポートの側へ引き上げる高さ（cm） */
  grip?: number;
  /** 前の場面からここへ来る途中で通る点（cm） */
  via?: readonly Vec3[];
  /** 来る途中で、ジョーを開閉する回数 */
  beats?: number;
  /** 運んできたクリップや針を、ここで放した */
  spent?: true;
}

/** 構造ごとの見せ方。書いていない構造は、その状態でふつうに見えるものだけを描く */
export interface Look {
  /** 縁取って強調する */
  focus?: readonly StructureId[] | undefined;
  /** 半透明にする */
  ghost?: readonly StructureId[] | undefined;
  /** 消す */
  hide?: readonly StructureId[] | undefined;
  /** ふだんは描かないもの（奥の血管など、作図の線と範囲）のうち、描くもの */
  show?: readonly StructureId[] | undefined;
}

/** ガイドモードの 1 手順 */
export interface Step extends Look {
  /** URL に使う短い名前 */
  id: string;
  /** 画面に出す手順名（1 行） */
  title: string;
  /** 組織の形。配信データの states の 1 つ */
  state: string;
  /** 規定視野。縦長の画面では tall を使う */
  pose: Pose;
  tall?: Pose;
  tools: readonly Hold[];
  /** 名札を付けるもの（6 つまで） */
  labels: readonly LabelId[];
  /** 手順の根拠とした文献。タイトル画面の「出典」にまとめて載せる */
  sources: readonly SourceId[];
}

/** 手順と手順の間の場面。s は遷移の中での進み（0〜1）。書いたものだけが、前の場面から変わる */
export interface Key {
  s: number;
  state?: string;
  tools?: readonly Hold[];
  /** トロッカーの中へ引き抜いておくポート */
  out?: readonly PortId[];
  /** この場面では止まらず、次に書いた場面まで続けて動く器具のポート */
  pass?: readonly PortId[];
  /** 前の場面からここまでのうち、組織が動きはじめる所（0〜1） */
  from?: number;
}

/** 遷移の途中で鏡筒が通る所。s は遷移の中での進み（0〜1）。鉗子を入れ直すときなどに、鏡筒をいったん引く。書いた値だけが、ここを通る */
export type Way = { s: number } & Partial<Pose>;

/** 手順 k から k + 1 への動き。time は標準の時間（秒）、from は最後の場面から次の手順までのうち、組織が動きはじめる所（0〜1） */
export interface Move { time: number; from?: number; keys?: readonly Key[]; way?: readonly Way[] }

export interface Procedure {
  id: ProcedureId;
  title: string;
  ports: readonly Port[];
  /** 始めに間近に映すトロッカーと、そのときの姿勢 */
  intro: { port: PortId; pose: Pose };
  steps: readonly Step[];
  moves: readonly Move[];
  /** フリーモードで開く手順、表示を切り替えるボタンのうち先に並べる臓器の群、群を消したときにその奥に現れる構造 */
  free: { step: string; first: readonly GroupId[]; under?: Partial<Record<GroupId, readonly StructureId[]>> };
}
