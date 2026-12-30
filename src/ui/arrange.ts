// 名札の配置。指す点のまわりの候補の中から、ほかの名札や引き出し線、見せたい構造に重ならない所を選ぶ。

export interface Rect { x: number; y: number; w: number; h: number }

/** x, y：指す点。w, h：名札の大きさ。dx, dy：指す点から名札の中心までのずれ。placed：置けたか */
export interface Tag { x: number; y: number; w: number; h: number; dx: number; dy: number; placed: boolean }

/** 画面の縁と、名札どうしの間に空ける幅（px） */
const MARGIN = 8, GAP = 6;
/** 指す点から名札の縁までの距離の候補（px）と、向きの数 */
const REACH = [16, 28, 44, 64, 90, 124], WAYS = 16;

const boxOf = (t: Tag, pad = 0): Rect => ({ x: t.x + t.dx - t.w / 2 - pad, y: t.y + t.dy - t.h / 2 - pad, w: t.w + 2 * pad, h: t.h + 2 * pad });
export const overlap = (a: Rect, b: Rect): boolean => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/** 引き出し線の、名札の側の端。名札の縁のうち、指す点にいちばん近い所 */
export function joint(t: Tag): { x: number; y: number } {
  const clamp = (v: number, half: number): number => Math.max(-half, Math.min(half, v));
  return { x: t.x + t.dx + clamp(-t.dx, t.w / 2 - 6), y: t.y + t.dy + clamp(-t.dy, t.h / 2) };
}

/** 引き出し線が、見せたい構造をどれだけまたぐか。指す点のすぐそばは数えない */
function crossed(t: Tag, covers: (r: Rect) => number): number {
  const end = joint(t), long = Math.hypot(end.x - t.x, end.y - t.y);
  let most = 0;
  for (let d = 10; d < long; d += 6) most = Math.max(most, covers({ x: t.x + ((end.x - t.x) * d) / long - 4, y: t.y + ((end.y - t.y) * d) / long - 4, w: 8, h: 8 }));
  return most;
}

type Point = Pick<Tag, 'x' | 'y'>;
const side = (a: Point, b: Point, c: Point): number => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
const cross = (a: Point, b: Point, c: Point, d: Point): boolean => side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;
/** 線分 ab が、長方形 r を通るか */
function through(a: Point, b: Point, r: Rect): boolean {
  let from = 0, to = 1;
  for (const [p, d, low, high] of [[a.x, b.x - a.x, r.x, r.x + r.w], [a.y, b.y - a.y, r.y, r.y + r.h]] as const) {
    if (Math.abs(d) < 1e-6) { if (p < low || p > high) return false; continue; }
    const s = (low - p) / d, e = (high - p) / d;
    from = Math.max(from, Math.min(s, e));
    to = Math.min(to, Math.max(s, e));
  }
  return from < to;
}

/**
 * tags の名札を、幅 width、高さ height の画面の中に並べる。前にあるものほど優先する。
 * blocked は名札を置かない所、covers は、長方形に置いた k 番目の名札が、見せたい構造をどれだけ隠すか（0〜1）を返す
 */
export function arrange(tags: Tag[], width: number, height: number, blocked: readonly Rect[], covers: (r: Rect, k: number) => number): void {
  const inside = (r: Rect): boolean => r.x >= MARGIN && r.y >= MARGIN && r.x + r.w <= width - MARGIN && r.y + r.h <= height - MARGIN && !blocked.some((b) => overlap(r, b));
  const options = tags.map((t, k) => {
    const list = REACH.flatMap((reach) => Array.from({ length: WAYS }, (_, i) => {
      const a = (i / WAYS) * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a), q = { ...t, dx: Math.round(c * (t.w / 2 + reach)), dy: Math.round(s * (t.h / 2 + reach)), placed: true };
      return { q, cost: 0.7 * reach + 12 * Math.abs(c) + 130 * covers(boxOf(q), k) + 60 * crossed(q, (r) => covers(r, k)) + (t.placed ? Math.min(40, 0.25 * Math.hypot(q.dx - t.dx, q.dy - t.dy)) : 0) };
    })).filter(({ q }) => inside(boxOf(q)));
    return list.sort((a, b) => a.cost - b.cost);
  });
  for (const t of tags) t.placed = false;
  // 1 枚ずつ、ほかの名札をいまの所に置いたまま、いちばんよい候補へ移す。動かなくなるまで繰り返す
  for (let round = 0; round < 6; round++) {
    let moved = false;
    for (const [k, t] of tags.entries()) {
      let best: Tag | null = null, least = Infinity;
      for (const { q, cost } of options[k]!) {
        if (cost >= least) break;
        let sum = cost;
        const box = boxOf(q), wide = boxOf(q, GAP), end = joint(q);
        for (const [j, o] of tags.entries()) {
          if (j === k) continue;
          if (o.placed && overlap(wide, boxOf(o))) { sum = Infinity; break; }
          if (overlap(wide, { x: o.x - 3, y: o.y - 3, w: 6, h: 6 })) sum += 160;
          if (!o.placed) continue;
          const far = joint(o);
          if (cross(q, end, o, far)) sum += 140;
          if (through(o, far, box)) sum += 160;
          if (through(q, end, boxOf(o))) sum += 160;
        }
        if (sum < least) { least = sum; best = q; }
      }
      if (best && (!t.placed || best.dx !== t.dx || best.dy !== t.dy)) { t.dx = best.dx; t.dy = best.dy; t.placed = true; moved = true; } else if (!best) t.placed = false;
    }
    if (!moved) break;
  }
}
