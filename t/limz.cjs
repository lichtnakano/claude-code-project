module.exports = async ({ p, log }) => { const r = await p.evaluate(() => { const L = window.__lv, SI = L.SI, out = []; L.start(); 
  for (let z = -16; z <= 16; z += 4) { const row = []; for (const x of [-14, -12, -11, -10, -8, -6, -4, 0, 4, 6, 8, 10, 11, 12, 14]) row.push(x + ':' + L.RET.y(x, z).toFixed(1) + '–' + L.wallTop(x, z).toFixed(1)); out.push('z ' + z + '  ' + row.join('  ')); }
  let a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9], len = 0; SI.base.forEach((q, i) => { [q.x, q.y, q.z].forEach((v, k) => { a[k] = Math.min(a[k], v); b[k] = Math.max(b[k], v); }); if (i) len += q.distanceTo(SI.base[i - 1]); });
  out.push('base ' + a.map((v) => v.toFixed(1)) + ' … ' + b.map((v) => v.toFixed(1)) + ' 長さ ' + len.toFixed(0) + ' r ' + SI.r + ' n ' + SI.n + ' skip ' + SI.skip);
  return out; }); for (const l of r) log(l); };
