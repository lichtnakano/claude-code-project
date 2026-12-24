// 大網の「体位で動く割合」が、書き換えの前後で同じか
module.exports = async (H) => { const r = await H.p.evaluate(() => { const O = window.__lv.OM; if (!O) return null; return Array.from(O.wt); }); require('fs').writeFileSync(H.args[0], JSON.stringify(r)); H.log(r && r.length); };
