// 名札の指す点を決める。画面に写っている構造の番号の画像（sight.ts）から、構造ごとに、いちばん広く写っている部分を選び、その中で、縁から離れていて画面の中央に近い所を指す。
import type { Field, Layer } from './sight.ts';

/** 縁からの距離は、これ（画素。1 画素は画面の 4 px）より大きくても同じとみなす。広い臓器では、縁から十分に離れた所のうち中央に近い所を選ぶため */
const DEEP = 12;
/** 画面の中央から短い辺の長さだけ離れるごとの割り引き。1 は、縁からの距離の点数の全部に当たる */
const PULL = 0.9;
/** 離れた部分どうしを比べるとき、画面に占める割合がこれより広ければ、広さは同じとみなす */
const WIDE = 0.02;

/** 構造の写っている広さ（画素）と、名札の指す画素、そこまでの距離（cm） */
export interface Spot { area: number; x: number; y: number; far: number }

/** 縁からの距離。隣の画素を 1、斜めの画素を 1.4 として、上からと下からの 2 回で求める。番号の違う画素と画面の端を縁とみなす */
function inward({ number: n }: Layer, w: number, h: number): Float32Array {
  const d = new Float32Array(n.length), step = [[-1, 0, 1], [0, -1, 1], [-1, -1, 1.4], [1, -1, 1.4]] as const;
  for (const way of [1, -1] as const) for (let k = 0; k < n.length; k++) {
    const i = way > 0 ? k : n.length - 1 - k, x = i % w, y = (i - x) / w;
    if (!n[i]) continue;
    let best = way > 0 ? Infinity : d[i]!;
    for (const [dx, dy, long] of step) {
      const a = x + way * dx, b = y + way * dy, j = b * w + a;
      best = Math.min(best, a < 0 || b < 0 || a >= w || b >= h || n[j] !== n[i] ? 1 : d[j]! + long);
    }
    d[i] = best;
  }
  return d;
}

/** 続いている画素の集まり */
interface Patch { n: number; area: number; deep: number; near: number; cells: number[] }

/** 同じ番号の画素が続いている部分ごとに分ける */
function patches({ number: n }: Layer, w: number, h: number, inner: Float32Array, off: (i: number) => number): Patch[] {
  const seen = new Uint8Array(n.length), list: Patch[] = [];
  for (let k = 0; k < n.length; k++) {
    if (!n[k] || seen[k]) continue;
    const p: Patch = { n: n[k]!, area: 0, deep: 0, near: Infinity, cells: [k] };
    seen[k] = 1;
    for (const i of p.cells) {      // 調べながら、続いている画素を後ろへ足していく
      const x = i % w;
      p.deep = Math.max(p.deep, inner[i]!);
      p.near = Math.min(p.near, off(i));
      for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < w * h && !seen[j] && n[j] === p.n) { seen[j] = 1; p.cells.push(j); }
    }
    p.area = p.cells.length;
    list.push(p);
  }
  return list;
}

/** 層に写っている構造の番号 → 名札の指す点 */
export function spots(field: Field, layer: Layer): Map<number, Spot> {
  const { width: w, height: h } = field, inner = inward(layer, w, h), off = (i: number): number => Math.hypot((i % w) - w / 2, Math.floor(i / w) - h / 2) / Math.min(w, h);
  const total = new Map<number, number>(), chosen = new Map<number, Patch>(), worth = (p: Patch): number => Math.min(1, p.area / (WIDE * w * h)) * (1.4 - Math.min(1, p.near));
  for (const p of patches(layer, w, h, inner, off)) {
    total.set(p.n, (total.get(p.n) ?? 0) + p.area);
    const q = chosen.get(p.n);
    if (!q || worth(p) > worth(q)) chosen.set(p.n, p);
  }
  return new Map([...chosen].map(([n, p]) => {
    const full = Math.min(p.deep, DEEP);
    let at = p.cells[0]!, best = -Infinity;
    for (const i of p.cells) { const score = Math.min(inner[i]!, DEEP) / full - PULL * off(i); if (score > best) { best = score; at = i; } }
    return [n, { area: total.get(n)!, x: at % w, y: Math.floor(at / w), far: layer.far[at]! }];
  }));
}
