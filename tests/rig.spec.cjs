// 器具とトロッカーの検査。手順の位置を、始めに映すトロッカー（−1）から最後の手順まで細かく進め、描画に使う頂点と行列から、
// どの器具のシャフトもトロッカーのカニューレの中心を通り、途中の組織を貫かず、腹壁の外まで続いていることを確かめる
const { test, expect, PROCEDURES, MOVED } = require('./fixture.cjs');

/** 手順の位置の間隔 */
const STEP = 0.05;
/** 先端から、この長さ（cm）までは、組織に触れたり、つまんだりしてよい */
const NEAR = 3;

/** 術式 id の、位置 u ごとの測定値 */
const measure = async ([id, step, near]) => {
  const { engine, distance, crossing, open, procedures, THREE } = globalThis.lab, { ports, steps } = procedures.find((p) => p.id === id), rows = [], V = THREE.Vector3;
  await open(id, 0);
  /** 太さのそろった輪 2 つの中心を通る直線。頂点の座標だけから求める */
  const axisOf = (mesh, low, high) => {
    const { geometry: g, matrixWorld } = mesh, P = g.getAttribute('position'), rings = new Map();
    for (let i = 0; i < P.count; i++) { const z = P.getZ(i), r = Math.hypot(P.getX(i), P.getY(i)); if (z < low || z > high || r < 0.15) continue; const k = z.toFixed(3); if (!rings.has(k)) rings.set(k, []); rings.get(k).push(i); }
    const full = [...rings].filter(([, list]) => list.length >= 24).sort(([a], [b]) => a - b), centre = ([, list]) => list.reduce((s, i) => s.add(new V().fromBufferAttribute(P, i)), new V()).divideScalar(list.length).applyMatrix4(matrixWorld), a = centre(full[0]), b = centre(full.at(-1));
    return { a, d: b.sub(a).normalize() };
  };
  /** 点 p から直線までの距離 */
  const off = (p, { a, d }) => { const v = p.clone().sub(a); return v.addScaledVector(d, -v.dot(d)).length(); };
  for (let k = 0, n = Math.round((steps.length) / step); k <= n; k++) {
    const u = Math.min(steps.length - 1, k * step - 1);
    engine.seek(u);
    const { acts } = engine.flow.at(u), residuals = engine.rig.residuals(), axes = [];
    for (const { id: port, at, size } of ports) {
      const group = engine.rig.root.children.find((g) => g.name === port), pivot = new V(...at), sleeve = axisOf(group.children[0], -1.2, 1.6), tool = group.children.find((c) => c.isGroup && c.visible), act = acts.get(port), inside = pivot.clone().addScaledVector(sleeve.d, -2.6), row = { u: +u.toFixed(2), port, moved: group.position.distanceTo(pivot), sleeve: off(pivot, sleeve) };
      // カニューレの先の口が、腹腔の中の空いた所に開いている（中心までの線と、中心から縁までの 8 本の線が、組織と交わらない）
      const side = new V(0.6, 0, 0.8).cross(sleeve.d).normalize().multiplyScalar(size === 12 ? 0.765 : 0.415), hit = crossing(pivot.clone().addScaledVector(sleeve.d, -0.3), inside) ?? [0, 1, 2, 3, 4, 5, 6, 7].map((k) => crossing(inside, side.clone().applyAxisAngle(sleeve.d, (k * Math.PI) / 4).add(inside))).find(Boolean);
      if (hit && !act.grip?.ids.includes(hit.id)) row.buried = hit.id;      // つまんでいる臓器は、引き出すときにカニューレへ入る
      if (tool) {
        const [body] = tool.children, { uCut } = body.material.uniforms, shaft = axisOf(body, 6, 40), tip = new V(...engine.rig.tool(tool.name).tip).applyMatrix4(tool.matrixWorld), top = body.geometry.getAttribute('position').array.reduce((m, v, i) => (i % 3 === 2 ? Math.max(m, v) : m), 0), depth = -tool.position.z;
        Object.assign(row, { tool: tool.name, shaft: off(pivot, shaft), bend: off(inside, shaft), residual: residuals[port], tip: act.placing.out ? 0 : tip.distanceTo(act.placing.tip), outside: Math.min(uCut.value, top) - depth });
        if (depth > 2.6 + near) { const met = crossing(inside, pivot.clone().addScaledVector(sleeve.d, near - depth)); if (met) row.through = `${met.id} ${(depth - 2.6 - met.far).toFixed(1)}`; }
        if (depth > 0.5) axes.push([port, pivot, sleeve.d.clone().negate(), depth, size]);
      }
      rows.push(row);
    }
    axes.forEach(([a, p, d, long], i) => { for (const [b, q, e, far] of axes.slice(i + 1)) rows.push({ u: +u.toFixed(2), port: `${a}–${b}`, apart: distance(p, d, long, q, e, far) }); });
  }
  return rows;
};

for (const p of PROCEDURES) {
  test(`${p.title}：すべての器具のシャフトが、トロッカーの中心を通る`, async ({ lab }) => {
    const rows = await lab.evaluate(measure, [p.id, STEP, NEAR]), most = (key) => Math.max(0, ...rows.flatMap((r) => r[key] ?? [])), tools = rows.filter((r) => r.tool), pairs = rows.filter((r) => r.apart !== undefined), closest = pairs.reduce((a, b) => (b.apart < a.apart ? b : a), { apart: Infinity }), whole = (r) => Number.isInteger(r.u) && r.u >= 0, name = (r) => `位置 ${r.u} ${r.port} ${r.tool ?? ''}`.trimEnd();
    console.log(`${p.title}：${new Set(rows.map((r) => r.u)).size} 点、器具 ${tools.length} 本。支点の残差 最大 ${most('residual').toExponential(1)} cm、頂点から求めた軸のずれ 最大 ${most('shaft').toExponential(1)} cm、カニューレの先でのずれ 最大 ${most('bend').toExponential(1)} cm、先端の位置の誤差 最大 ${most('tip').toExponential(1)} cm、器具どうしの軸の間隔 最小 ${closest.apart.toFixed(2)} cm（${closest.port}、位置 ${closest.u}）`);
    for (const k of ['residual', 'shaft', 'bend', 'sleeve', 'moved']) expect.soft(most(k), k).toBeLessThanOrEqual(0.001);
    expect.soft(most('tip'), '先端').toBeLessThanOrEqual(0.01);
    expect.soft(tools.filter((r) => r.outside < 0.4).map(name), '腹壁の外まで続かない').toEqual([]);
    expect.soft(rows.filter((r) => r.buried && whole(r)).map((r) => `${name(r)}：${r.buried}`), 'カニューレが組織に埋まる').toEqual([]);
    expect.soft(rows.filter((r) => r.through && whole(r)).map((r) => `${name(r)}：${r.through}`), '手順の場面で、シャフトが組織を貫く').toEqual([]);
    const between = [...rows.filter((r) => (r.through || r.buried) && !whole(r)).map((r) => `${name(r)}：${r.through ?? `カニューレ ${r.buried}`}`), ...pairs.filter((r) => r.apart < 0.5).map((r) => `${name(r)}：間隔 ${r.apart.toFixed(2)}`)];
    if (MOVED.includes(p.id)) expect.soft(between, '遷移の途中で、シャフトが組織を貫くか、シャフトどうしがぶつかる').toEqual([]);
    else if (between.length) console.log(`${p.title}：遷移の途中でぶつかる所 ${between.length}\n  ${between.join('\n  ')}`);
    // 手順のデータに書いた器具が、すべて、書いたポートに出ている
    for (const [k, s] of p.steps.entries()) expect.soft(tools.filter((r) => r.u === k).map((r) => `${r.port} ${r.tool}`).sort(), s.title).toEqual(s.tools.map((h) => `${h.port} ${h.tool}`).sort());
  });
}
