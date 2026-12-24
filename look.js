/* ================= 見たい構造へスコープを向ける（「見る」）と、代表的な視野 =================
   ポート・深さ・斜視の向きの候補ごとに、先端までまっすぐ入るか、先端から構造の表面が見えるかをレイで調べ、いちばんよく見える向きを選ぶ。
   どの候補でも見えないときは、手前で遮っている構造の名前を出す。 */
const viewOf = (ax, ob, phi, out) => { const up = V3().copy(W.up).addScaledVector(ax, -ax.dot(W.up)); if (up.lengthSq() < 1e-4) up.copy(W.fwd); up.normalize(); const rt = V3().crossVectors(ax, up).normalize();
  return out.copy(ax).multiplyScalar(Math.cos(ob)).addScaledVector(up, -Math.cos(phi) * Math.sin(ob)).addScaledVector(rt, Math.sin(phi) * Math.sin(ob)).normalize(); };
const angOf = (v) => { _sd.crossVectors(W.fwd, W.up); return [Math.atan2(v.dot(_sd), v.dot(W.fwd)), Math.asin(clamp(-v.dot(W.up), -1, 1))]; };
function aimAt(P, T, dep, ob, phi) {                      // 先端から見て T が画面の中央に来る、軸の向き（ヨー・ピッチ）
  const ax = V3(), vw = V3(), want = V3(); let [yaw, pitch] = angOf(want.subVectors(T, P).normalize()); pitch = clamp(pitch, W.pmin, W.pmax);
  for (let i = 0; i < 24; i++) { axisOf(yaw, pitch, ax); viewOf(ax, ob, phi, vw); want.copy(T).sub(P).addScaledVector(ax, -dep).normalize();
    const [y1, p1] = angOf(want), [y2, p2] = angOf(vw); let dy = y1 - y2; dy -= 2 * Math.PI * Math.round(dy / (2 * Math.PI)); yaw += dy * 0.6; pitch = clamp(pitch + (p1 - p2) * 0.6, W.pmin, W.pmax); }
  axisOf(yaw, pitch, ax); viewOf(ax, ob, phi, vw); want.copy(T).sub(P).addScaledVector(ax, -dep); return { yaw, pitch, ax, vw, tip: V3().copy(P).addScaledVector(ax, dep), off: vw.angleTo(want) };
}
const LK = { v: null, wait: null, t: 0 };
const lookRay = new THREE.Raycaster(); lookRay.firstHitOnly = true;
function findView(meshes, o = {}) {
  const set = new Set(meshes), n = V3(), c = V3(); let pts = [];
  for (const m of meshes) { const g = m.geometry, P = g.attributes.position, N = g.attributes.normal, I = g.index ? g.index.array : null, cnt = I ? I.length : P.count, K = Math.ceil((o.near ? 3000 : 90) / meshes.length); m.updateMatrixWorld();
    for (let q = 0; q < K; q++) { const j = Math.floor((q + 0.5) / K * cnt), i = I ? I[j] : j; pts.push([V3().fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld), V3().fromBufferAttribute(N, i).transformDirection(m.matrixWorld), m.material.side === THREE.DoubleSide]); } }
  if (o.near) { pts = pts.filter((q) => q[0].distanceTo(o.aim) < o.near); const st = Math.max(1, pts.length / 90); pts = Array.from({ length: Math.min(90, pts.length) }, (_, i) => pts[Math.floor(i * st)]); }   // 広い構造は、見たい所のまわりだけを調べる
  const box = new THREE.Box3().setFromPoints(pts.map((p) => p[0])), size = box.getSize(V3()).length(), dBest = clamp(size * 0.9, 4.5, 10);
  const occ = live(W.pickables).filter((m) => m.geometry.boundsTree), sol = live(W.solids).filter((m) => m.geometry.boundsTree), block = new Map(); let best = null;
  const see = (tip, vw, cone) => { let ok = 0, near = 0; c.set(0, 0, 0);                                       // 見える点の数と中心
    for (const [p, nn, ds] of pts) { n.subVectors(p, tip); const d = n.length(); n.multiplyScalar(1 / d); if (n.dot(vw) < cone) continue; const f = -n.dot(nn); if (ds ? Math.abs(f) < 0.12 : f < 0.12) continue;
      lookRay.set(tip, n); lookRay.far = d + 0.3; const h = lookRay.intersectObjects(occ, false)[0];
      if (!h || h.distance > d - 0.25 || set.has(h.object)) { const w = Math.min(1, 1.4 * Math.abs(f)); ok += w; near += d * w; c.addScaledVector(p, w); } else block.set(h.object.userData.ja, (block.get(h.object.userData.ja) || 0) + 1); }
    return { ok, d: ok ? near / ok : 0, c: ok ? c.clone().multiplyScalar(1 / ok) : null }; };
  const free = (tip, vw) => { let mn = 9; const u = V3(0.3, 1, 0.2).cross(vw).normalize(), q = V3().crossVectors(vw, u);                                    // 画面の中に、レンズのすぐ手前を塞ぐ物がないか
    for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2, r = k % 2 ? 0.62 : 0.36; n.copy(vw).addScaledVector(u, Math.cos(a) * r).addScaledVector(q, Math.sin(a) * r).normalize(); lookRay.set(tip, n); lookRay.far = 4; const h = lookRay.intersectObjects(occ, false)[0]; if (h) mn = Math.min(mn, h.distance); }
    return 0.35 + 0.65 * sm(0.8, 3.6, mn); };
  const mid = o.aim ? o.aim.clone() : box.getCenter(V3()), phis = S.ob > 0.1 ? [0, 0.8, -0.8, 1.6, -1.6, Math.PI] : [0];
  for (let pi = 0; pi < W.ports.length; pi++) for (const dep of [2, 4, 6, 8, 10.5]) for (const phi of phis) {
    const P = W.ports[pi].p; let T = mid, a, s;
    for (let it = 0; it < 2; it++) { a = aimAt(P, T, dep, S.ob, phi); if (a.off > 0.3) break;                   // 1回目は構造の中央、2回目は見えた部分の中央へ向ける
      lookRay.set(P.clone().addScaledVector(a.ax, 0.3), a.ax); lookRay.far = dep + 1.2; if (lookRay.intersectObjects(sol, false).some((h) => h.object !== W.wall || h.distance > 0.6)) { s = null; break; }
      s = see(a.tip, a.vw, 0.8); if (!s.c || it) break; T = s.c.clone(); }
    if (!s || !s.ok || a.off > 0.3) continue;
    const sc = s.ok * free(a.tip, a.vw) * Math.exp(-(((s.d - dBest) / 4.5) ** 2)) * (pi === 0 ? 1.15 : 1) * (phi === 0 ? 1.12 : Math.abs(phi) < 1 ? 1.05 : 1);
    if (!best || sc > best.sc) best = { sc, port: pi, yaw: a.yaw, pitch: a.pitch, depth: dep, phi, seen: s.ok, d: s.d };
  }
  const by = [...block].sort((x, y) => y[1] - x[1])[0]; return { best: best && best.sc > (o.min ?? 2) ? best : null, by: by ? by[0] : '' };
}
const settled = () => !SI.dirty && !OM.dirty && AP.a === (AP.on ? 1 : 0) && !AP.dirty && GB.a === (GB.stage > 0 ? 1 : 0) && GB.b === (GB.stage > 1 ? 1 : 0) && !GB.dirty;
function flyTo(v) { LK.v = v; LK.t = 0; }
function lookStep(dt) {                                    // 引いてから向きを変え、そろったら進む（途中で臓器に当たらないように）
  if (LK.wait && settled()) { const f = LK.wait; LK.wait = null; f(); }
  const v = LK.v; if (!v) return; LK.t += dt;
  if (S.port !== v.port) { if (S.depth > 1.6 && LK.t < 1) { S.td = 1; return; } setPort(v.port, true); S.depth = S.td = 1; const y = S.yaw; S.yaw = S.ty = y; }
  const y = v.yaw + 2 * Math.PI * Math.round((S.yaw - v.yaw) / (2 * Math.PI)); S.ty = y; S.tp = v.pitch; S.tphi = v.phi ?? 0;
  const al = Math.abs(S.yaw - y) + Math.abs(S.pitch - v.pitch) < 0.05;
  S.td = al && settled() ? v.depth : Math.min(S.td, 1.6);
  if ((al && settled() && Math.abs(S.depth - v.depth) < 0.08) || LK.t > 6) LK.v = null;
}
function lookCancel() { LK.v = null; LK.wait = null; }     // 利用者が操作したら、自動の誘導はやめる
function applyState(q) {                                   // 体位・大網・小腸・胆嚢・虫垂の状態をまとめて切り替える
  if (AP.on && !q.ap) { AP.prev = null; setAP(false, true); }
  if (GB.stage !== (q.gb ?? 0)) setGB(q.gb ?? 0, true);
  if (q.ap) { if (!AP.on) setAP(true, true); }
  else if (!q.gb) { if (OM.flipped !== !!q.om) setOmentum(!!q.om, true); if (!!SI.retract !== !!q.si) setRetract(!!q.si, true); if (pose !== (q.pose ?? 0)) setPose(q.pose ?? 0, true); }
}
const stName = (q) => (q.gb ? ['', '胆嚢を挙上', 'Calot三角を剥離'][q.gb] : q.ap ? '虫垂を挙上' : [q.pose ? POSES[q.pose].n : '', q.om ? '大網を頭側へめくり' : '', q.si ? '小腸をよけた' : ''].filter(Boolean).join('・'));
function lookItem(it, tried) {                             // いまの状態で見えなければ、見える状態（it.st）に変えて探し直す
  if (!it.on) setItem(it, true); if (TOUCH || innerWidth < 900) togglePanel(false);
  const st = it.st || {};                                  // it.st がない構造は、最初の状態なら見える
  LK.v = null; const go = () => { const r = findView(it.meshes.filter((m) => !m.userData.off), it);
    if (r.best) { flyTo(r.best); selectItem(it); toast(`${it.ja}（${W.ports[r.best.port].name}のポートから${tried ? (stName(st) ? '。' + stName(st) + '状態' : '。体位・大網などは最初の状態に戻した') : ''}）`); }
    else if (!it.hid && !tried) { applyState(st); lookItem(it, true); }
    else toast(it.hid ? `${it.ja}は腹腔鏡では直接見えません：${it.hid}` : `${it.ja}は${r.by ? `${r.by}に` : ''}隠れて見えません`, 'warn'); };
  toast(`${it.ja}：見える向きを探しています`); LK.wait = go;
}
/* 代表的な視野：体位・大網・小腸・胆嚢の状態と、スコープの位置 */
const VIEWS = [
  { n: '最初の視野', st: {}, v: { port: 0, yaw: 0, pitch: 0.42, depth: 3 }, how: '臍のポートから頭側を見る' },
  { n: '肝臓と胆嚢', st: { pose: 4 }, v: { port: 0, yaw: -0.421, pitch: 0.309, depth: 6 }, how: '頭高位。肝の下縁から胆嚢の底部がのぞく' },
  { n: 'Calot三角（剥離前）', st: { gb: 1 }, v: { port: 0, yaw: -0.29, pitch: 0.391, depth: 8.5 }, how: '胆嚢を挙上し、漏斗部を右・尾側へ引く。左下の溝が Rouvière 溝' },
  { n: 'Calot三角（剥離後）', st: { gb: 2 }, v: { port: 0, yaw: -0.29, pitch: 0.427, depth: 9.5 }, how: '胆嚢に入るのは胆嚢管と胆嚢動脈の2本だけになる' },
  { n: '胃', st: { pose: 4 }, v: { port: 1, yaw: -0.369, pitch: 0.114, depth: 4, phi: -0.8 }, how: '頭高位、左側腹部のポートから。大彎に大網がつく' },
  { n: '横行結腸', st: { om: 1 }, v: { port: 0, yaw: -0.194, pitch: 0.557, depth: 2 }, how: '大網を頭側へめくると、横行結腸が現れる' },
  { n: '小腸', st: { om: 1 }, v: { port: 0, yaw: 2.931, pitch: 0.394, depth: 2 }, how: '大網をめくり、臍から骨盤の方を見る' },
  { n: '上行結腸と回盲部', st: { pose: 2, om: 1 }, v: { port: 0, yaw: -2.0, pitch: 0.5, depth: 5 }, how: '頭低位＋左下。回腸末端が盲腸の内側に入り、白っぽい帯（自由ひも）が虫垂の根部へ向かう' },
  { n: '虫垂', st: { pose: 2, om: 1, si: 1 }, v: { port: 0, yaw: -2.716, pitch: 0.514, depth: 10.5 }, how: '頭低位＋左下で小腸をよける。虫垂は3本の結腸ひもが集まる所から出る' },
  { n: '虫垂間膜の展開', st: { ap: 1 }, v: { port: 0, yaw: -2.648, pitch: 0.515, depth: 10.5 }, how: '虫垂間膜をつまんで持ち上げる。自由縁の近くを虫垂動脈が走る' },
  { n: '骨盤', st: { pose: 1, om: 1, si: 1 }, v: { port: 0, yaw: Math.PI, pitch: 0.339, depth: 6 }, how: '頭低位で小腸を頭側へよける' },
  { n: '右の鼠径部', st: { pose: 1, om: 1, si: 1 }, v: { port: 0, yaw: -2.854, pitch: 0.787, depth: 5, phi: Math.PI }, how: '斜視を腹側へ向け、前腹壁の裏を見る' },
];
function goView(i) {
  const V = VIEWS[i], q = V.st || {}; lookCancel(); if (TOUCH || innerWidth < 900) togglePanel(false);
  applyState(q);
  S.ob = V.ob ?? Math.PI / 6; flyTo({ ...V.v }); toast(`${V.n}：${V.how}`); syncBar();
}
