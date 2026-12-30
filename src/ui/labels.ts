// 名札。構造の名前を、引き出し線つきで 3D の上に重ねる。視点が動く間は指す点を追い、止まったら重ならないように並べ直す。
import { Vector3, type PerspectiveCamera } from 'three';
import { LANDMARKS, STRUCTURES, type LandmarkId, type StructureId, type StructureInfo } from '../generated/structures.ts';
import { spots, type Spot } from '../scene/anchor.ts';
import type { Model } from '../scene/pack.ts';
import type { Field, Layer } from '../scene/sight.ts';
import type { LabelId } from '../types.ts';
import { arrange, joint, type Rect, type Tag } from './arrange.ts';

const SVG = 'http://www.w3.org/2000/svg';
/** 名札を付ける、写っている広さの下限（画素。1 画素は画面の 4 px 四方） */
const LEAST = 2;
/** 目印が、手前の面にこれより深く（cm）隠れているときは、名札を付けない */
const BEHIND = 0.7;
/** 選ばずに付けるときの、名札の数の上限と、写っている広さの下限（画面に占める割合） */
const MOST = 8, SHARE = 0.0015;

interface Label extends Tag { id: LabelId; at: Vector3; box: HTMLElement; lead: SVGGElement }

const isMark = (id: LabelId): id is LandmarkId => id in LANDMARKS;

/** 元データに形がなく、位置関係から描いた構造。器具・線・範囲は、描いたものであることが名前から分かるので付けない */
function drawn(id: LabelId): boolean {
  if (isMark(id)) return false;
  const s: StructureInfo = STRUCTURES[id];
  return s.group !== 'tool' && s.group !== 'zone' && (s.drawn === true || s.part === true);      // 骨盤の面は、どの部分も作図
}

export class Labels {
  private list: Label[] = [];
  private wanted: readonly LabelId[] | null = [];
  private readonly host: HTMLElement;
  private readonly leads: SVGSVGElement;
  /** 名札を置かない所（戻るボタンなど） */
  private readonly blocked: () => Rect[];

  constructor(host: HTMLElement, leads: SVGSVGElement, blocked: () => Rect[]) {
    this.host = host;
    this.leads = leads;
    this.blocked = blocked;
  }

  /** 名札を付けるものを決める。null なら、写っている主な構造から選ぶ。いまの名札は消え、次に視点が止まったときに付く */
  want(list: readonly LabelId[] | null): void {
    this.wanted = list;
    for (const l of this.list) this.drop(l);
    this.list = [];
  }

  /** 視点が止まったときに、名札を付け直す */
  update(field: Field, camera: PerspectiveCamera, model: Model): void {
    const { width: w, height: h } = field, W = this.host.clientWidth, H = this.host.clientHeight, solid = spots(field, field.solid), glass = spots(field, field.glass);
    const number = new Map(model.names.map((id, i) => [id, i + 1])), place = (q: { x: number; y: number }): { x: number; y: number } => ({ x: ((q.x + 0.5) * W) / w, y: ((q.y + 0.5) * H) / h });
    /** 前に付けた名札の指す点が、まだその構造の上に見えていれば、そのまま使う */
    const kept = (layer: Layer, n: number, at: Vector3): boolean => {
      const p = this.project(at, camera), x = Math.floor((p.x * w) / W), y = Math.floor((p.y * h) / H), i = y * w + x;
      return p.front && x > 1 && y > 1 && x < w - 2 && y < h - 2 && layer.number[i] === n && Math.abs(layer.far[i]! - at.distanceTo(camera.position)) < 0.5;
    };
    const find = (id: LabelId, old: Label | undefined): Vector3 | null => {
      if (isMark(id)) {
        const p = model.point(id);
        if (!p) return null;
        const at = new Vector3(...p), q = this.project(at, camera);
        if (!q.front || q.x < 4 || q.y < 4 || q.x > W - 4 || q.y > H - 4) return null;
        const far = field.solid.far[Math.floor((q.y * h) / H) * w + Math.floor((q.x * w) / W)]!;
        return far > 0 && far < at.distanceTo(camera.position) - BEHIND ? null : at;
      }
      const n = number.get(id) ?? 0, [layer, s] = (solid.get(n)?.area ?? 0) >= LEAST ? [field.solid, solid.get(n)] : [field.glass, glass.get(n)];
      if (!s || s.area < LEAST) return null;
      return old && kept(layer, n, old.at) ? old.at : this.lift(place(s), s, camera, W, H);
    };
    const before = new Map(this.list.map((l) => [l.id, l])), next: Label[] = [];
    for (const id of this.wanted ?? this.choose(solid, glass, model, w, h)) {
      const old = before.get(id), at = find(id, old);
      if (!at) continue;
      before.delete(id);
      const { x, y } = this.project(at, camera), l = old ?? this.make(id);
      next.push(Object.assign(l, { at, x, y }));
    }
    for (const l of before.values()) this.drop(l);
    this.list = next;
    arrange(next, W, H, this.blocked(), this.weigh(field, next.map((l) => (isMark(l.id) ? 0 : number.get(l.id) ?? 0)), next.map((l) => (isMark(l.id) || STRUCTURES[l.id].tissue === 'line' ? 0 : 0.7)), solid, W, H));
    this.follow(camera);
  }

  /** 視点に合わせて、名札と引き出し線を動かす */
  follow(camera: PerspectiveCamera): void {
    const W = this.host.clientWidth, H = this.host.clientHeight;
    for (const l of this.list) {
      const p = this.project(l.at, camera), { box, lead } = l;
      l.x = p.x;
      l.y = p.y;
      const on = l.placed && p.front && p.x > 0 && p.y > 0 && p.x < W && p.y < H, end = joint(l), dot = lead.lastElementChild!;
      box.classList.toggle('on', on);
      lead.classList.toggle('on', on);
      box.style.transform = `translate(${(p.x + l.dx - l.w / 2).toFixed(1)}px, ${(p.y + l.dy - l.h / 2).toFixed(1)}px)`;
      for (const line of lead.querySelectorAll('path')) line.setAttribute('d', `M${p.x.toFixed(1)} ${p.y.toFixed(1)}L${end.x.toFixed(1)} ${end.y.toFixed(1)}`);
      dot.setAttribute('cx', p.x.toFixed(1));
      dot.setAttribute('cy', p.y.toFixed(1));
    }
  }

  private project(at: Vector3, camera: PerspectiveCamera): { x: number; y: number; front: boolean } {
    const v = at.clone().project(camera);
    return { x: ((v.x + 1) / 2) * this.host.clientWidth, y: ((1 - v.y) / 2) * this.host.clientHeight, front: v.z < 1 };
  }

  /** 画面の点と、そこまでの距離から、空間の点を求める */
  private lift(q: { x: number; y: number }, s: Spot, camera: PerspectiveCamera, W: number, H: number): Vector3 {
    const at = new Vector3((2 * q.x) / W - 1, 1 - (2 * q.y) / H, 0.5).unproject(camera).sub(camera.position).normalize();
    return at.multiplyScalar(s.far).add(camera.position);
  }

  /** 写っている主な構造を選ぶ。小さくても、画面の中央に近いものと、範囲（三角など）を優先する。同じ名前は 1 つだけにする */
  private choose(solid: Map<number, Spot>, glass: Map<number, Spot>, model: Model, w: number, h: number): LabelId[] {
    const nameOf = (n: number): StructureId => model.names[n - 1]!, seen = [...new Map([...glass, ...solid])].filter(([n, s]) => s.area > SHARE * w * h && STRUCTURES[nameOf(n)].tissue !== 'line');
    const score = ([n, s]: [number, Spot]): number => Math.sqrt(s.area / (w * h)) * (1.4 - Math.hypot(s.x / w - 0.5, s.y / h - 0.5) * 1.4) * (STRUCTURES[nameOf(n)].tissue === 'zone' ? 3 : 1);
    const ranked = seen.sort((a, b) => score(b) - score(a)).map(([n]) => nameOf(n));
    return ranked.filter((id, i) => ranked.findIndex((q) => STRUCTURES[q].ja === STRUCTURES[id].ja) === i).slice(0, this.host.clientWidth < 600 ? MOST - 2 : MOST);
  }

  /**
   * 長方形に置いた k 番目の名札が、見せたい構造をどれだけ隠すか。細い管のように画面で小さい構造ほど重く、名札を付けた構造（named）はさらに重く数える。
   * 自分の指す構造に重なるときは、重さを lenient の割合だけ軽くする（作図の線は、自分の名札でも隠さないように 0 とする）
   */
  private weigh(field: Field, named: readonly number[], lenient: readonly number[], solid: Map<number, Spot>, W: number, H: number): (r: Rect, k: number) => number {
    const { width: w, height: h, solid: { number } } = field, worth = new Float32Array(256);
    for (const [n, s] of solid) worth[n] = Math.max(0, 1 - s.area / (0.12 * w * h)) * (named.includes(n) ? 1 : 0.35);
    /** 左上からの重みの合計。長方形の中の合計を、四隅の値だけで求めるため */
    const pile = (of: (n: number) => number): Float32Array => {
      const sum = new Float32Array((w + 1) * (h + 1));
      for (let y = 0; y < h; y++) for (let x = 0, line = 0; x < w; x++) { line += of(number[y * w + x]!); sum[(y + 1) * (w + 1) + x + 1] = sum[y * (w + 1) + x + 1]! + line; }
      return sum;
    };
    const all = pile((n) => worth[n]!), own = named.map((k, i) => (k && lenient[i]! * worth[k]! > 0 ? pile((n) => (n === k ? lenient[i]! * worth[k]! : 0)) : null)), at = (v: number, size: number, cells: number): number => Math.max(0, Math.min(cells, Math.round((v * cells) / size)));
    return (r, k) => {
      const x0 = at(r.x, W, w), x1 = at(r.x + r.w, W, w), y0 = at(r.y, H, h) * (w + 1), y1 = at(r.y + r.h, H, h) * (w + 1), inside = (sum: Float32Array): number => sum[y1 + x1]! - sum[y0 + x1]! - sum[y1 + x0]! + sum[y0 + x0]!, mine = own[k];
      return (inside(all) - (mine ? inside(mine) : 0)) / Math.max(1, ((x1 - x0) * (y1 - y0)) / (w + 1));
    };
  }

  private make(id: LabelId): Label {
    const box = document.createElement('span'), lead = document.createElementNS(SVG, 'g');
    box.dataset.id = id;
    box.textContent = isMark(id) ? LANDMARKS[id] : STRUCTURES[id].ja;
    if (drawn(id)) { const s = document.createElement('small'); s.textContent = '作図'; box.append(s); }
    lead.append(document.createElementNS(SVG, 'path'), document.createElementNS(SVG, 'path'), document.createElementNS(SVG, 'circle'));
    lead.lastElementChild!.setAttribute('r', '3.5');
    this.host.append(box);
    this.leads.append(lead);
    return { id, at: new Vector3(), box, lead, x: 0, y: 0, w: box.offsetWidth, h: box.offsetHeight, dx: 0, dy: 0, placed: false };
  }

  /** 薄くなって消えるのを待ってから、取り除く */
  private drop({ box, lead }: Label): void {
    for (const e of [box, lead]) { e.classList.remove('on'); setTimeout(() => { e.remove(); }, 200); }
  }
}
