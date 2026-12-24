const fs = require('fs');
module.exports = async ({ p, log }) => { const d = JSON.parse(fs.readFileSync(__dirname + '/../si18/311.json')); const r = await p.evaluate((d) => { const S = window.__lv.SI; return S.base.map((b, i) => [b.x + d[3 * i] / 100, b.y + d[3 * i + 1] / 100, b.z + d[3 * i + 2] / 100].map((v) => v.toFixed(1)).join()).slice(-26).join(' | '); }, d); log(r); };
