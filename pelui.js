/* ================= 骨盤の構造の名前・標本点・強調（V17） =================
   骨盤の腹膜は1枚の面なので、構造は頂点ごとの標識で区別する。名前の位置（標識の範囲の中心にいちばん近い頂点）、
   「見る」で調べる標本点、名前を押したときに光らせる範囲を、いま表示している面から求める。 */
{
  const LI = Object.fromEntries(PEL.lab.map((q, i) => [q[0], i])), act = () => PEL.vs[PEL.cur];
  PEL.pts = (k, inn) => { const v = act(); if (!v.bl) { v.bl = {}; v.bi = {}; for (const m of v.surf) { const L = m.userData.L, I = m.geometry.index.array, u = new Uint8Array(L.length), e = new Uint8Array(L.length); for (let i = 0; i < I.length; i += 3) { const a = I[i], b = I[i + 1], c = I[i + 2]; if (L[a] !== L[b] || L[a] !== L[c]) e[a] = e[b] = e[c] = 1; }
    for (let i = 0; i < I.length; i++) { const a = I[i]; if (!u[a]) { u[a] = 1; (v.bl[L[a]] || (v.bl[L[a]] = [])).push([m, a]); if (!e[a]) (v.bi[L[a]] || (v.bi[L[a]] = [])).push([m, a]); } } } } const q = inn && v.bi[LI[k]]; return q && q.length > 5 ? q : v.bl[LI[k]] || []; };      // inn：ほかの構造との境目の頂点を除く（名札の点が隣の構造の上に見えないように）
  PEL.at = (k) => { const v = act(), C = v.at || (v.at = {}), w = Math.round(PEL.UT.w * 20), o = C[k]; if (o && o.w === w) return o.p; const Q = PEL.pts(k), r = C[k] = { w, p: null }; if (Q.length < 3) return null;
    const c = V3(), p = V3(); for (const [m, i] of Q) c.add(p.fromBufferAttribute(m.geometry.attributes.position, i)); c.multiplyScalar(1 / Q.length);
    let b = 1e9; for (const [m, i] of PEL.pts(k, true)) { p.fromBufferAttribute(m.geometry.attributes.position, i); const d = p.distanceToSquared(c); if (d < b) { b = d; r.p = p.clone(); } } return r.p; };
  /* 名前の置き場所の候補：標識の範囲から、互いに離れた点を 10 個えらぶ（中心の点が隠れているときに、見えている所へ名前を移す） */
  PEL.alts = (k) => { const v = act(), C = v.al || (v.al = {}), w = Math.round(PEL.UT.w * 20), o = C[k]; if (o && o.w === w) return o.p; const p0 = PEL.at(k), r = C[k] = { w, p: [] }; if (!p0) return r.p; const S = PEL.sample([k], 160, true).map((q) => q[0]), D = S.map((p) => p.distanceTo(p0));
    for (let n = 0; n < 10; n++) { let b = 0; for (let i = 1; i < S.length; i++) if (D[i] > D[b]) b = i; if (!(D[b] > 0.25)) break; r.p.push(S[b]); for (let i = 0; i < S.length; i++) D[i] = Math.min(D[i], S[i].distanceTo(S[b])); } return r.p; };
  PEL.sample = (labs, K = 90, inn = false) => { const Q = labs.flatMap((k) => PEL.pts(k, inn)), out = [], n = Math.min(K, Q.length); for (let q = 0; q < n; q++) { const [m, i] = Q[Math.floor((q + 0.5) / n * Q.length)]; out.push([V3().fromBufferAttribute(m.geometry.attributes.position, i), V3().fromBufferAttribute(m.geometry.attributes.normal, i), false]); } return out; };
  PEL.tubes = (ids) => (ids || []).flatMap((k) => act().tube.filter((m) => m.userData.id === k || m.userData.id === k + 'L' || m.userData.id === k + 'R'));
  let hl = null;                                                                 // 強調：頂点の色を琥珀色へ寄せ、1.2 秒で戻す
  const hlOff = () => { if (!hl) return; clearTimeout(hl.t); for (const [A, i, r, g, b] of hl.o) { A.array[3 * i] = r; A.array[3 * i + 1] = g; A.array[3 * i + 2] = b; A.needsUpdate = true; } hl = null; };
  PEL.hl = (labs, ids) => { hlOff(); const o = [], add = (A, i) => { const c = A.array, e = 3 * i; o.push([A, i, c[e], c[e + 1], c[e + 2]]); }; for (const [m, i] of (labs || []).flatMap((k) => PEL.pts(k))) add(m.geometry.attributes.color, i); for (const m of PEL.tubes(ids)) { const A = m.geometry.attributes.color; for (let i = 0; i < A.count; i++) add(A, i); }
    for (const [A, i, r, g, b] of o) { A.array[3 * i] = r * 0.55 + 0.62; A.array[3 * i + 1] = g * 0.6 + 0.34; A.array[3 * i + 2] = b * 0.6 + 0.03; A.needsUpdate = true; } if (o.length) hl = { o, t: setTimeout(hlOff, 1300) }; };
  /* 名前を出す構造。状態（性別・視野の展開）ごとに、[標識または管の名前, 画面に出す短い名前] */
  const LR = (k, ja) => [[k + 'L', ja], [k + 'R', ja]], NM = {
    all: [['prom', '岬角'], ['rect', '直腸'], ['blad', '膀胱'], ['median', '正中臍ひだ'], ...LR('medial', '内側臍ひだ'), ...LR('ring', '内鼠径輪'), ...LR('ure', '尿管'), ...LR('eia', '外腸骨動脈')],
    m: [['rvp', '直腸膀胱窩'], ...LR('vas', '精管'), ...LR('gon', '精巣動静脈'), ...LR('lat', '外側臍ひだ')],
    f: [['uter', '子宮'], ['pod', 'ダグラス窩'], ['vup', '膀胱子宮窩'], ...LR('tube', '卵管'), ...LR('ov', '卵巣'), ...LR('rl', '子宮円索'), ...LR('ip', '卵巣提索'), ...LR('usl', '仙骨子宮靱帯')],
    tri: [...LR('ring', '内鼠径輪'), ...LR('vas', '精管'), ...LR('gon', '精巣動静脈'), ...LR('lat', '下腹壁動静脈'), ...LR('medial', '内側臍ひだ')],
    mt: [['coop', 'Cooper靱帯'], ['iptr', '腸恥靱帯'], ['rabd', '腹直筋'], ['hesm', 'Hesselbach三角'], ['frng', '大腿輪'], ['drng', '内鼠径輪'], ['retz', '膀胱前腔（Retzius腔）'], ['psfa', '腸腰筋'], ['flap', 'めくった腹膜'], ['xeaR', '下腹壁動静脈'], ['xvdR', '精管'], ['xtaR', '精巣動静脈'], ['xiaR', '外腸骨動脈'], ['xivR', '外腸骨静脈'], ['xcmR', 'corona mortis'], ['xobR', '閉鎖神経'], ['xgfR', '陰部大腿神経'], ['xlnR', '外側大腿皮神経']],
    fs: [['uter', '子宮'], ['rlR', '子宮円索'], ['mleaf', '広間膜の後葉'], ['card', '基靱帯'], ['prsp', '直腸側腔'], ['pvsp', '膀胱側腔'], ['psfa', '腸腰筋'], ['ovR', '卵巣'], ['uslR', '仙骨子宮靱帯'], ['xurR', '尿管'], ['xutR', '子宮動脈'], ['xiiR', '内腸骨動脈'], ['xumR', '臍動脈'], ['xiaR', '外腸骨動脈'], ['xivR', '外腸骨静脈'], ['xobR', '閉鎖神経'], ['xooR', '卵巣動静脈'], ['xsvR', '上膀胱動脈']],
    p: [['disc', '岬角（L5/S1 椎間板）'], ['psac', '仙骨前面'], ['xciR', '右総腸骨動脈'], ['xcvL', '左総腸骨静脈'], ['xms', '正中仙骨動静脈'], ['xsh2', '上下腹神経叢'], ['xhnR', '右下腹神経'], ['xhnL', '左下腹神経'], ['ureR', '右尿管']],
  }; NM.fp = NM.p; NM.mp = [...NM.p];
  /* Hesselbach三角の名札は、重ねた三角の重心（内側臍ひだの上に当たる）ではなく、内側臍ひだと外側臍ひだの間＝内側鼠径窩の中央に置く */
  const hsP = (m, w) => { const u = m.userData; if (w || !u.ov.startsWith('hess')) return u.mid; if (!u.mi2) { const Q = PEL.pts('mif', true).map(([q, i]) => V3().fromBufferAttribute(q.geometry.attributes.position, i)).filter((q) => q.x * u.mid.x > 0), c = V3(); if (Q.length < 6) return u.mid; for (const q of Q) c.addScaledVector(q, 1 / Q.length); u.mi2 = Q.reduce((a, b) => (a.distanceToSquared(c) <= b.distanceToSquared(c) ? a : b)); } return u.mi2; };
  PEL.labels = () => { if (!act() || PEL.UT.a < 1) return []; const s = PEL.sex, w = PEL.win === 'r' ? '' : PEL.win, L = [], on = PEL.tri && s === 'm' && (w === '' || w === 't');
    if (on) for (const m of PEL.over[w ? 'mt' : 'm'] || []) if (m.userData.mid) L.push({ k: 'ov_' + m.userData.ov, ja: m.userData.short, p: hsP(m, w), m: null, t: 0.4 });
    for (const [k, ja] of w ? NM[s + w] : on ? NM.tri : [...NM[s], ...NM.all]) { const tk = { lat: 'iea', gon: 'tesV' }[k.slice(0, -1)], t = act().tube.find((m) => m.userData.id === (tk ? tk + k.slice(-1) : k)), p = t ? t.userData.mid : PEL.at(k); if (p) L.push({ k: 'pv_' + k, ja, p, m: t || null, t: 0.35, alt: t ? () => t.userData.path || [] : () => PEL.alts(k).filter((q) => !k.startsWith('medial') || q.y > 2.5) }); }          // 内側臍ひだの名前は、前腹壁〜膀胱の外側だけに出す（骨盤側壁を下りる部分は臍動脈の走行で、ひだではない）
    return L; };
}
/* 鼠径部の三角の重ね表示。名前と一緒に出す */
function setTri(on, quiet) { PEL.tri = on; PEL.triShow(); if (!quiet) toast(on ? (PEL.sex === 'm' ? '鼠径部の三角を重ねた：青 triangle of doom、黄 triangle of pain、緑 Hesselbach三角' : '鼠径部の三角は、男性の骨盤で表示します') : '鼠径部の三角を消した'); syncBar(); }
