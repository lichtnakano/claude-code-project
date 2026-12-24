const fs = require('fs');
module.exports = async ({ p, log, args }) => { for (const key of args[0].split(',')) { const D = JSON.parse(fs.readFileSync(__dirname + '/../si18/' + key + '.json'));
  const r = await p.evaluate(([D]) => { const L = window.__lv, SI = L.SI, out = []; L.start(); const s = []; SI.base.forEach((b, i) => s.push([b.x + D[3 * i] / 100, b.y + D[3 * i + 1] / 100, b.z + D[3 * i + 2] / 100])); for (let i = 0; i < SI.n; i += 6) out.push(i + ':' + s[i].map((v) => v.toFixed(0)).join('/')); return out.join(' '); }, [D]); log(key, r); } };
