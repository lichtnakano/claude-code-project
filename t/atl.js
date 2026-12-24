// アトラスの動作：入室・ボタン・新しい項目・把持鉗子を隠すこと・戻したときの復元
const o = {}, all = (q) => [...document.querySelectorAll(q)];
const vis = (e) => !!e && getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().width > 0;
if (L.start && document.getElementById('menu') && getComputedStyle(document.getElementById('menu')).display !== 'none') L.start();
L.applyState({ gb: 2 }); L.snapAbd(); await raf(); await raf();
const S0 = { gb: L.GB.e.toFixed(2), stage: L.GB.stage, tool: L.GB.tools.map((t) => t.m.visible).join() };
document.getElementById('btnAtlas').click(); await wait(700); await raf(); await raf();
o.入室後のクラス = document.body.className;
o.挙上の状態 = { 前: S0, 後: { gb: L.GB.e.toFixed(2), tool: L.GB.tools.map((t) => t.m.visible).join(), 虫垂鉗子: L.AP.tool.m.visible } };
const b = document.getElementById('tbLung'); o.肺ボタン = { 見える: vis(b), 文字: b.textContent };
const seq = []; for (let i = 0; i < 3; i++) { b.click(); await raf(); seq.push(b.textContent); } o.押したとき = seq;
o.VATS用ボタンの表示 = vis(document.getElementById('tbLungV'));
const ids = all('[id]').map((e) => e.id); o.重複id = ids.filter((x, i) => ids.indexOf(x) !== i);
o.一覧の行数 = all('.plr').length;
o.作図の項目 = all('.plr').filter((e) => /作図/.test(e.textContent)).length;
return o;
