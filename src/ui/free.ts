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
const WITHIN: readonly StructureId[] = ['commonHepaticDuct', 'commonBileDuct', 'portalVein', 'commonHepaticArtery', 'properHepaticArtery', 'gastroduodenalArtery', 'leftGastricArtery', 'appendicularArtery', 'leftColicArtery', 'sigmoidArteries', 'sigmoidVeins', 'marginalArtery'];
/** 間膜の根部にあるもの。間膜・脂肪か、腹膜・腹壁を消したときに描く。WITHIN にもここにもないものは、腹膜・腹壁を消したときに描く */
const ROOTS: readonly StructureId[] = ['celiacTrunk', 'splenicArtery', 'splenicVein', 'sma', 'smv', 'ileocolicArtery', 'rightColicArtery', 'rightColicVein', 'ima', 'imv', 'superiorRectalArtery'];

export interface FreeActs { look: (look: Look) => void; home: () => void; labels: (on: boolean) => void }

export class Free {
  private readonly acts: FreeActs;
  private readonly tagged = find('#free-labels', HTMLButtonElement);
  private state = '';
  private first: readonly GroupId[] = [];
  private under: NonNullable<Procedure['free']['under']> = {};
  /** 消している群。範囲（三角など）は、はじめは描かない */
  private hidden = new Set<GroupId>(['zone']);

  constructor(acts: FreeActs) {
    this.acts = acts;
    find('#free-home', HTMLButtonElement).addEventListener('click', acts.home);
    this.tagged.addEventListener('click', () => { const on = !this.labelled; this.tagged.setAttribute('aria-pressed', String(on)); acts.labels(on); });
  }

  get labelled(): boolean { return this.tagged.getAttribute('aria-pressed') === 'true'; }

  /** はじめの見せ方。術式を開くときに使う */
  start(p: Procedure): Look {
    this.state = p.free.state;
    this.first = p.free.first;
    this.under = p.free.under ?? {};
    this.hidden = new Set(['zone']);
    find('#chips', HTMLElement).replaceChildren();
    return this.look();
  }

  /** その状態にある群のボタンを並べる */
  fill(present: ReadonlySet<StructureId>): void {
    const groups = new Set([...present].filter((id) => STRUCTURES[id].tissue !== 'line').map((id) => STRUCTURES[id].group)), order = (of: readonly GroupId[]): number => { const k = this.first.indexOf(of[0]!); return k < 0 ? CHIPS.length : k; };
    find('#chips', HTMLElement).replaceChildren(...CHIPS.filter(([, of]) => of.some((g) => groups.has(g))).sort(([, a], [, b]) => order(a) - order(b)).map(([name, of]) => {
      const b = make('button', { type: 'button' }, name);
      b.setAttribute('aria-pressed', String(!this.hidden.has(of[0]!)));
      b.addEventListener('click', () => {
        const on = this.hidden.has(of[0]!);
        for (const g of of) if (on) this.hidden.delete(g); else this.hidden.add(g);
        b.setAttribute('aria-pressed', String(on));
        this.acts.look(this.look());
      });
      return b;
    }));
  }

  /** 群を消したときは、その奥に隠れていた構造を描く */
  private look(): Look {
    const { hidden } = this, under = [...hidden].flatMap((g) => this.under[g] ?? []), bare = (id: StructureId): boolean => (hidden.has('mesentery') && (WITHIN.includes(id) || ROOTS.includes(id))) || (hidden.has('peritoneum') && !WITHIN.includes(id)) || under.includes(id);
    return { state: this.state, hide: IDS.filter((id) => hidden.has(STRUCTURES[id].group)), show: IDS.filter((id) => STRUCTURES[id].tissue !== 'line' && (STRUCTURES[id].tissue === 'zone' || bare(id))) };
  }
}
