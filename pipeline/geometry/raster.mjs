// 視点から見える三角形を、奥行きの比較（Z バッファ）で求める
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); };

/** 調べる画面：名前、幅、高さ（CSS 画素）、画素密度。src/scene/camera.ts と同じ画角（横長は縦 70°、縦長は広げて最大 100°）で描く */
export const SCREENS = [{ name: 'スマートフォン', W: 390, H: 744, density: 2 }, { name: 'PC', W: 1280, H: 720, density: 1 }];

/**
 * items: [{ P（cm、1 頂点 3 値）, idx }] を、view（eye、dir）から screen に描く。
 * 返す値は、頂点ごとの画面の位置と奥行き at、画素ごとの奥行き Z・構造の番号 of・三角形の番号 tri（何もなければ −1）
 */
export function raster(items, view, { W, H }) {
  const d = unit(view.dir), up = unit([0, 1, 0].map((v, k) => v - d[1] * d[k])), right = cross(d, up), half = Math.tan((35 * Math.PI) / 180), F = H / 2 / Math.min(Math.tan((50 * Math.PI) / 180), W < H ? half * (H / W) * 0.72 : half);
  const Z = new Float32Array(W * H).fill(1e9), of = new Int32Array(W * H).fill(-1), tri = new Int32Array(W * H).fill(-1);
  const at = items.map(({ P }) => { const o = new Float32Array(P.length); for (let i = 0; i < P.length; i += 3) { const r = [P[i] - view.eye[0], P[i + 1] - view.eye[1], P[i + 2] - view.eye[2]], z = dot(r, d); o[i] = W / 2 + (F * dot(r, right)) / z; o[i + 1] = H / 2 - (F * dot(r, up)) / z; o[i + 2] = z; } return o; });
  items.forEach(({ idx }, q) => {
    const Q = at[q];
    for (let t = 0; t < idx.length; t += 3) {
      const a = 3 * idx[t], b = 3 * idx[t + 1], c = 3 * idx[t + 2], za = Q[a + 2], zb = Q[b + 2], zc = Q[c + 2]; if (za < 0.05 || zb < 0.05 || zc < 0.05) continue;
      const ax = Q[a], ay = Q[a + 1], bx = Q[b], by = Q[b + 1], cx = Q[c], cy = Q[c + 1], area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay); if (!area) continue;
      const x0 = Math.max(0, Math.ceil(Math.min(ax, bx, cx) - 0.5)), x1 = Math.min(W - 1, Math.floor(Math.max(ax, bx, cx) - 0.5)), y0 = Math.max(0, Math.ceil(Math.min(ay, by, cy) - 0.5)), y1 = Math.min(H - 1, Math.floor(Math.max(ay, by, cy) - 0.5));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const px = x + 0.5, py = y + 0.5, u = ((bx - px) * (cy - py) - (cx - px) * (by - py)) / area, v = ((cx - px) * (ay - py) - (ax - px) * (cy - py)) / area, w = 1 - u - v; if (u < 0 || v < 0 || w < 0) continue;
        const z = 1 / (u / za + v / zb + w / zc), k = y * W + x; if (z < Z[k]) { Z[k] = z; of[k] = q; tri[k] = t / 3; }
      }
    }
  });
  return { at, Z, of, tri };
}
