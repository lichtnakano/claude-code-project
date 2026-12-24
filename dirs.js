const DP = { k: '' };                                       // 方位を置ける枠（左上のボタン・右上の表示・操作説明・小窓を避ける）
function dirPad() {
  const k = `${innerWidth}x${innerHeight} ${document.body.className}`; if (DP.k === k) return; DP.k = k;
  const H = innerHeight, tall = H > innerWidth, r = $('inset').getBoundingClientRect(), hb = TOUCH ? 0 : $('hudBL').offsetHeight;
  DP.x = TOUCH ? 48 : 70; DP.t = TOUCH ? (tall ? 128 : 100) : 92; DP.b = TOUCH ? (tall ? 128 : 100) : hb ? hb + 36 : 40;
  dirEls[4].textContent = W.kind === 'vats' ? '腹側' : '腹壁側';          // 胸腔鏡では「腹壁側」といわない
  DP.ix = r.width ? r.left - DP.x + 26 : 1e9; DP.iy = r.width ? r.top - 18 : 1e9;
}
function drawDirs() {
  dirPad(); const c = camera.position.clone().addScaledVector(_vw, 8), s0 = toScreen(c), W2 = innerWidth / 2, H2 = innerHeight / 2, put = [], ls = [];
  DIRS.forEach((x, i) => {
    const s1 = toScreen(c.clone().addScaledVector(x.d, 1.2)), dx = s1.x - s0.x, dy = s1.y - s0.y, L = Math.hypot(dx, dy);
    if (L < 18 || s1.z > 1) { dirEls[i].style.display = 'none'; return; } ls.push({ e: dirEls[i], L, dx: dx / L || 1e-6, dy: dy / L || 1e-6 });
  });
  for (const q of ls.sort((a, b) => b.L - a.L)) {           // 画面の中での向きがはっきりしているものから置く
    let k = Math.min((W2 - DP.x) / Math.abs(q.dx), (H2 - (q.dy < 0 ? DP.t : DP.b)) / Math.abs(q.dy));
    if (q.dx > 0 && q.dy > 0) k = Math.min(k, Math.max((DP.ix - W2) / q.dx, (DP.iy - H2) / q.dy));
    let x = W2 + q.dx * k, y = H2 + q.dy * k; const o = clamp((q.L - 18) / 40, 0.25, 1), hit = put.find((p) => Math.abs(p.x - x) < 72 && Math.abs(p.y - y) < 27);
    if (hit) { if (o < 0.6) { q.e.style.display = 'none'; continue; } if (Math.abs(y - H2) > Math.abs(x - W2) * H2 / W2) x = hit.x + (x < hit.x ? -76 : 76); else y = hit.y + (y < hit.y ? -30 : 30); }
    put.push({ x, y }); q.e.style.display = ''; q.e.style.left = x + 'px'; q.e.style.top = y + 'px'; q.e.style.opacity = o;
  }
}
