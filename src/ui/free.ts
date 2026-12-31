// フリーモードのバー。臓器の群ごとの表示の切り替え、名札、最初の視野
import { STRUCTURES, type GroupId, type StructureId } from '../generated/structures.ts';
import type { Look, Procedure } from '../types.ts';
import { find, make } from './dom.ts';

/** 画面のボタンと、それで切り替える群 */
const CHIPS: readonly [name: string, groups: readonly GroupId[]][] = [
  ['腹膜・腹壁', ['wall', 'peritoneum']], ['間膜・脂肪', ['mesentery']], ['肝臓', ['liver']], ['胆嚢・胆管', ['biliary']], ['消化管', ['bowel']], ['脾臓・膵臓', ['solid']], ['生殖器', ['genital']],
  ['尿路', ['urinary']], ['血管', ['vessel']], ['神経', ['nerve']], ['筋・靱帯', ['muscle']], ['結合組織', ['areolar']], ['器具', ['tool']], ['領域', ['zone']],
];
const IDS = Object.keys(STRUCTURES) as StructureId[];
/** 奥の構造のうち、間膜の中を通るもの。間膜・脂肪を消したときに描く */
const WITHIN: readonly StructureId[] = ['commonHepaticDuct', 'commonBileDuct', 'portalVein', 'commonHepaticArtery', 'properHepaticArtery', 'gastroduodenalArtery', 'leftGastricArtery', 'appendicularArtery'];
/** 間膜の根部にあるもの。間膜・脂肪か、腹膜・腹壁を消したときに描く。WITHIN にもここにもないものは、腹膜・腹壁を消したときに描く */
const ROOTS: readonly StructureId[] = ['celiacTrunk', 'splenicArtery', 'splenicVein', 'sma', 'smv', 'ileocolicArtery', 'rightColicArtery', 'rightColicVein', 'ima', 'superiorRectalArtery'];

export interface FreeActs { look: (look: Look) => void; tools: (on: boolean) => void; home: () => void; labels: (on: boolean) => void }

export class Free {
  private readonly acts: FreeActs;
  private readonly tagged = find('#free-labels', HTMLButtonElement);
  private first: readonly GroupId[] = [];
  private under: NonNullable<Procedure['free']['under']> = {};
  /** 消している群。範囲（三角など）は、はじめは描かない */
  private hidden = new Set<GroupId>(['zone']);
  /** 鉗子とトロッカーを描くか */
  armed = true;

  constructor(acts: FreeActs) {
    this.acts = acts;
    find('#free-home', HTMLButtonElement).addEventListener('click', acts.home);
    this.tagged.addEventListener('click', () => { const on = !this.labelled; this.tagged.setAttribute('aria-pressed', String(on)); acts.labels(on); });
  }

  get labelled(): boolean { return this.tagged.getAttribute('aria-pressed') === 'true'; }

  /** はじめの見せ方。術式を開くときに使う */
  start(p: Procedure): Look {
    this.first = p.free.first;
    this.under = p.free.under ?? {};
    this.hidden = new Set(['zone']);
    this.armed = true;
    find('#chips', HTMLElement).replaceChildren();
    return this.look();
  }

  /** 鉗子とトロッカー、その状態にある群の順に、ボタンを並べる */
  fill(present: ReadonlySet<StructureId>): void {
    const groups = new Set([...present].filter((id) => STRUCTURES[id].tissue !== 'line').map((id) => STRUCTURES[id].group)), order = (of: readonly GroupId[]): number => { const k = this.first.indexOf(of[0]!); return k < 0 ? CHIPS.length : k; };
    const chip = (name: string, on: boolean, turn: (on: boolean) => void): HTMLButtonElement => {
      const b = make('button', { type: 'button' }, name);
      b.setAttribute('aria-pressed', String(on));
      b.addEventListener('click', () => { const next = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(next)); turn(next); });
      return b;
    };
    find('#chips', HTMLElement).replaceChildren(
      chip('鉗子・トロッカー', this.armed, (on) => { this.armed = on; this.acts.tools(on); }),
      ...CHIPS.filter(([, of]) => of.some((g) => groups.has(g))).sort(([, a], [, b]) => order(a) - order(b)).map(([name, of]) => chip(name, !this.hidden.has(of[0]!), (on) => {
        for (const g of of) if (on) this.hidden.delete(g); else this.hidden.add(g);
        this.acts.look(this.look());
      })),
    );
  }

  /** 群を消したときは、その奥に隠れていた構造を描く */
  private look(): Look {
    const { hidden } = this, under = [...hidden].flatMap((g) => this.under[g] ?? []), bare = (id: StructureId): boolean => (hidden.has('mesentery') && (WITHIN.includes(id) || ROOTS.includes(id))) || (hidden.has('peritoneum') && !WITHIN.includes(id)) || under.includes(id);
    return { hide: IDS.filter((id) => hidden.has(STRUCTURES[id].group)), show: IDS.filter((id) => STRUCTURES[id].tissue !== 'line' && (STRUCTURES[id].tissue === 'zone' || bare(id))) };
  }
}
