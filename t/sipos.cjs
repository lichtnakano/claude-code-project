// 頭低位＋右下・小腸よけでの、小腸の中心線の分布
module.exports = async ({ p, log }) => {
  const r = await p.evaluate(async () => { const L = window.__lv, N = window.__ln; L.start(); const o = {}; const G = (st) => { L.applyState(st); L.snapAbd(); return L.SI.cur.map((c, k) => { const b = L.SI.base[k]; return [b.x + c.x, b.y + c.y, b.z + c.z].map((v) => +v.toFixed(2)); }); };
    o.n = L.SI.n; o.r = L.SI.r; o.p3 = G({ pose: 3, om: 1, si: 1, sex: 'm' }); const P = L.SI.pts || null; o.has = Object.keys(L.SI); o.path = L.SI.path ? L.SI.path.length : 0; return o; });
  log(r.n, r.r, r.has.join(' '));
  const g = {}; for (const [x, y, z] of r.p3) { const k = Math.floor(x / 2) * 2 + ',' + Math.floor(z / 2) * 2; (g[k] = g[k] || []).push(y); }
  const xs = [], zs = []; for (let x = -14; x <= 12; x += 2) xs.push(x); for (let z = -14; z <= 16; z += 2) zs.push(z);
  log('x→ ' + xs.map((v) => String(v).padStart(8)).join('')); for (const z of zs) log(String(z).padStart(3) + ' ' + xs.map((x) => { const q = g[x + ',' + z]; return (q ? Math.min(...q).toFixed(0) + '~' + Math.max(...q).toFixed(0) + '(' + q.length + ')' : '.').padStart(8); }).join(''));
};
