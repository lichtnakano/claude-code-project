// 術式ガイドの共通形式（科目の tpl）の検査：FRESH=1 VP=900x560 node r.cjs fmt.cjs（V=1 で段階の一覧も表示）
// 段階の数（ガイド 6・実践 6・確認 6）、種類の並び（act → see×5）、各段階の項目（名札・操作内容・なぜ・注意）の欠落、確認項目が指す名札の有無、文献番号が一覧にあるかを、全段階で調べる
module.exports = async ({ p, log }) => { const r = await p.evaluate(() => { const N = window.__ln, bad = [], list = []; window.__draw = false; document.getElementById('goLearn').click(); const refs = document.querySelectorAll('.src ol li').length, C = N.COURSES.filter((c) => c.tpl), sup = (s) => [...JSON.stringify(s, (k, v) => (v instanceof RegExp ? undefined : v)).matchAll(/<sup>([^<]+)<\/sup>/g)].flatMap((m) => m[1].split(',').map(Number));
    for (const c of C) { const ng = (i, t) => bad.push(`${c.id} ${i} ${t}`); for (const q of ['g', 'p', 'q']) if ((c[q] || []).length !== 6) ng(q, `${(c[q] || []).length} 段階`);
      c.g.forEach((s, i) => { const at = `g${i + 1}`; if (s.ty !== (i ? 'see' : 'act')) ng(at, '種類 ' + s.ty); if (!s.t) ng(at, '題名なし');
        if (s.ty === 'act') { if (!s.q) ng(at, '問いなし'); if (s.o.length !== 3 || s.o.filter((o) => o.ok).length !== 1) ng(at, '3 択・正答 1 つでない'); if (s.o.some((o) => !o.n || !o.x || !o.st)) ng(at, '選択肢の名前・説明・状態の欠落'); }
        else { for (const [k, n] of [['d', '操作内容'], ['w', 'なぜ'], ['c', '注意']]) if (!s[k]) ng(at, n + 'なし'); if (!(s.lab || []).length) ng(at, '名札なし'); }
        if (!!s.cv !== (i === 3)) ng(at, s.cv ? '余分な確認項目' : '確認項目なし'); for (const q of s.cv || []) { if (!q.n || !q.k.length) ng(at, '確認項目の欠落'); for (const k of q.k) if (!s.lab.includes(k)) ng(at, `確認項目の名札 ${k} がこの段階にない`); }
        list.push(`${c.id} ${at} ${s.ty}｜${s.t}｜名札 ${(s.lab || []).length}｜確認項目 ${(s.cv || []).length}｜文献 ${[...new Set(sup(s))].sort((a, b) => a - b).join(',') || 'なし'}`); });
      for (const q of c.q) if (q.o.length !== 4 || new Set(q.o).size !== 4 || !q.x) ng('q', q.q); for (const q of ['g', 'p', 'q']) for (const n of sup(c[q])) if (!(n >= 1 && n <= refs)) ng(q, `文献 ${n} が一覧にない`); }
    return { 科目: C.map((c) => c.id), 文献の数: refs, bad, list }; }); if (process.env.V) for (const l of r.list) log(l); delete r.list; log(r); };
