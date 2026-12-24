// 標識ごとの頂点の数。20 個より少ないものを挙げる
const out = []; for (const n of ['m', 'f', 'mt', 'fs', 'fp', 'mp', 'fr']) { L.PEL.make(n); L.setPelvis(n[0], n[1] && n[1] !== 'r' ? n[1] : '', n[1] === 'r' ? 2 : 0, true); await raf(); const q = L.PEL.lab.map((x) => [x[0], L.PEL.pts(x[0]).length]); out.push(n + '  少ない：' + q.filter((x) => x[1] > 0 && x[1] < 25).map((x) => x.join(':')).join(' ') + '   なし：' + q.filter((x) => !x[1]).map((x) => x[0]).join(' ')); }
return out.join('\n');
