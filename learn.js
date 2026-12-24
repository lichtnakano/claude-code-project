/* ================= 学習モード（V18） =================
   課題は段階の並びで表す。see：視野を見ながら読む解説　aim：目標を視野の中央に捉える　pick：画面の中の構造を選ぶ
   act：体位や操作を選んで、その結果を見る　ask：選択式の問題　do：操作そのものの練習　quiz：構造あて
   成績は、所要時間・先端の移動距離・レンズの接触回数と、ヒントやお手本を使ったかどうかだけを記録する（合否や点数の基準は設けない） */
const LN = { on: false, c: null, part: '', S: [], i: -1, s: null, R: [], ok: 0, hold: 0, t: 0, path: 0, c0: 0, hint: 0, demo: 0, miss: 0, dm: null, turn: 0, rot: 0, ph: 0, q: 0, in: 0, d: 0, msg: '', used: [], shuffle: null };
const PARTN = { g: '解説つきガイド', p: '実践課題', q: '確認問題', z: '構造あてクイズ', w: '間違えた問題' }, HOLD = 1.2, PH = ['体位と視野', '目印', '危険領域', 'critical view', '変異と出血', '深部と対応'];      // PH：術式のガイド（tpl）に共通の 6 段階
const REC = { k: 'lapview.learn.v1', ok: true, d: { g: {}, p: {}, q: {}, z: {}, w: {} } };
try { const a = JSON.parse(localStorage.getItem(REC.k) || 'null'); if (a && a.g && a.w) Object.assign(REC.d, a); } catch { REC.ok = false; }
const recSave = () => { try { localStorage.setItem(REC.k, JSON.stringify(REC.d)); } catch { REC.ok = false; } };
const mmss = (t) => `${Math.floor(t / 60)}分${String(Math.floor(t % 60)).padStart(2, '0')}秒`;
const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const mixUp = (a) => { const b = a.slice(), r = LN.shuffle || Math.random; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };

/* ---- 画面の点にある構造。k：標識（目標の判定に使う）、ja・en：名前 ---- */
const lnRay = new THREE.Raycaster(); lnRay.firstHitOnly = true;
const _ln2 = new THREE.Vector2(), _lt = V3(), _la = V3(), _lp = V3();
function whatIs(h) {
  const u = h.object.userData; let ja = u.ja || '', en = u.en || '', k = [u.key];
  if (u.L) { const q = PEL.lab[u.L[h.face.a]]; if (q) { k = [q[0]]; ja = q[1]; en = q[2]; } }
  else if (h.object === RET.mesh) { const r = RET.under(h.point.x, h.point.z, h.point.y); k = ['ret']; if (r) { k.push(r.mesh.userData.key); ja = `後腹膜越しに${r.ja}`; en = `${r.en} (under peritoneum)`; } }
  else { if (u.id) k = [u.id, u.id.replace(/[LR]$/, '')]; if (u.under) { const r = u.under(h); if (r) { ja = r.ja; en = r.en; } } }
  return { k, ja, en, d: h.distance, o: h.object };
}
const lnObjs = () => live(W.pickables).filter((m) => m.geometry.boundsTree);
function hitAt(x, y, objs = lnObjs()) { const n = fromScreen(x, y); _ln2.set(n.x, n.y); lnRay.setFromCamera(_ln2, camera); lnRay.far = 45; return lnRay.intersectObjects(objs, false)[0] || null; }
const isT = (w, T) => (T.k && w.k.some((x) => T.k.includes(x))) || (T.ja && T.ja.test(w.ja));
/* 目標のある場所の候補（ヒントの矢印・標識に使う） */
function tPtsOf(T) {
  if (T.pt) return [T.pt()]; if (T.a) return [V3(...T.a)]; const out = [];
  for (const k of T.k || []) {
    const tb = PEL.tubes([k]); if (W.kind === 'abd' && tb.length) { for (const m of tb) out.push(m.userData.mid, ...(m.userData.path || [])); continue; }
    if (W.kind === 'abd' && PEL.pts(k).length) { out.push(PEL.at(k), ...PEL.alts(k)); continue; }
    if (k === 'sig') { const n = SIG.C.length - 1; out.push(...[0.3, 0.5, 0.7].map((u) => SIG.C[Math.round(u * n)])); continue; }
    if (k === 'si') { out.push(SI.fc[SI.fc.length >> 1]); continue; }
    const o = ORG[k]; if (o && o.mesh && W.kind === 'abd') { out.push(...altOf(o.mesh)); continue; }
    const mk = W.kind === 'abd' && markBy(k); if (mk) out.push(...altOf(mk));
  }
  if (W.labels && T.lb) out.push(...W.labels().filter((L) => T.lb.includes(L.k) && L.p).map((L) => L.p));
  return out.filter(Boolean);
}
const seesPt = (p, t = 0.6) => { const d = camera.position.distanceTo(p); lnRay.set(camera.position, _lp.subVectors(p, camera.position).normalize().clone()); lnRay.far = d + 0.5; const h = lnRay.intersectObjects(lnObjs(), false)[0]; return !h || h.distance > d - t; };
function bestPt(T) { let b = null, c = 1e9; const f = _vw; for (const p of tPtsOf(T)) { _lp.subVectors(p, camera.position); const d = _lp.length(), a = _lp.multiplyScalar(1 / d).angleTo(f) + (seesPt(p, T.tol) ? 0 : 0.6); if (a < c) { c = a; b = p; } } return b; }

/* ---- 目標が視野の中央（照準の輪の中）にあるか。細い血管でも判定できるよう、輪の中の 13 点を調べる ---- */
const RINGP = [[0, 0]]; for (let i = 0; i < 4; i++) RINGP.push([Math.cos(i * Math.PI / 2) * 14, Math.sin(i * Math.PI / 2) * 14]); for (let i = 0; i < 8; i++) RINGP.push([Math.cos(i * Math.PI / 4 + 0.39) * 29, Math.sin(i * Math.PI / 4 + 0.39) * 29]);
const ringF = () => Math.max(30, 0.05 * innerHeight) / 33;                                  // 照準の輪の大きさは画面の高さに合わせる（半径は視野の約 3.5°）
function lnAim(T) {
  const cx = innerWidth / 2, cy = innerHeight / 2, rf = ringF(); let d = 0, on = 0;
  if (T.pt) { const p = T.pt(), s = toScreen(p); if (s.z < 1 && Math.hypot(s.x - cx, s.y - cy) < 33 * rf && seesPt(p, T.tol)) { on = 1; d = camera.position.distanceTo(p); } }
  else { const objs = lnObjs(); for (const [x, y] of RINGP) { const h = hitAt(cx + x * rf, cy + y * rf, objs); if (h && isT(whatIs(h), T)) { on = 1; d = h.distance; break; } } }
  if (!on || (T.when && !T.when())) return { in: 0, d: 0 };
  const [a, b] = T.cm || [0, 99]; return { in: d > b ? 2 : d < a ? 3 : 1, d };
}

/* ---- 画面の部品 ---- */
const LQ = (q) => $('mission').querySelector(q);
function lnCard() {
  const s = LN.s, m = $('mission'), n = LN.S.length, T = s.ty, done = LN.ok, ex = done && s.x;
  LQ('.no').textContent = `${LN.c.n} · ${LN.c.tpl && LN.part === 'g' ? PH[LN.i] : PARTN[LN.part]}　${LN.i + 1}/${n}`;
  LQ('.t').innerHTML = (done && T !== 'see' ? (LN.ok === 1 ? '<em class="ok">✓</em>' : LN.ok === 2 ? '<em class="ng">×</em>' : '') : '') + esc(s.t || s.q || '');
  LQ('.d').innerHTML = ((s.q && s.t ? `<p>${s.q}</p>` : '') + (s.d && !ex ? `<p>${s.d}</p>` : '') + (s.cv ? `<div class="cv">${s.cv.map((q, i) => `<button data-i="${i}" aria-pressed="false"><i></i><span>${q.n}</span></button>`).join('')}</div>` : '') + (T === 'see' ? [['why', 'なぜ', s.w], ['cau', '注意', s.c]].filter((q) => q[2]).map((q) => `<p class="${q[0]}"><b>${q[1]}</b>${q[2]}</p>`).join('') : '') + (ex ? `<p class="ex">${s.x}</p>` : '')).replace(/<sup>/g, '&#8288;<sup>');      // 文献番号だけが次の行へ落ちないようにする
  LQ('.d').querySelectorAll('.cv button').forEach((b, i) => { b.onclick = () => lnCv(i); });
  LQ('.h').innerHTML = LN.note || '';
  const op = $('qopts'); op.innerHTML = '';
  if (T === 'ask' || T === 'act' || T === 'quiz') (s.O || []).forEach((o, i) => { const b = document.createElement('button'); b.innerHTML = `<i>${i + 1}</i>${esc(o.n)}`; b.dataset.i = i; if (LN.pk && LN.pk.includes(i)) b.className = o.ok ? 'ok' : 'ng'; else if (done && o.ok) b.className = 'ok'; b.disabled = !!done && T !== 'act'; b.onclick = () => lnAnswer(i); op.appendChild(b); });
  op.classList.toggle('on', !!op.children.length);
  const B = [], add = (id, t, f, p) => B.push([id, t, f, p]);
  if (LN.i > 0 && T === 'see') add('lnBack', '戻る', () => lnGo(LN.i - 1));
  if (!done && (T === 'aim' || T === 'pick' || (T === 'quiz' && s.T))) { add('lnHint', 'ヒント', lnHint); add('lnDemo', T === 'aim' ? 'お手本' : '答えを見る', lnDemo); }
  if (done || T === 'see') add('lnNext', LN.i + 1 < n ? '次へ' : '結果を見る', () => lnNext(), 1); else if (T !== 'quiz' || s.O || s.T) add('lnSkip', 'とばす', () => { LN.ok = 4; lnNext(); });
  const bx = LQ('.b'); bx.innerHTML = ''; for (const [id, t, f, p] of B) { const b = document.createElement('button'); b.id = id; b.textContent = t; if (p) b.className = 'p'; b.onclick = f; bx.appendChild(b); }
  const dt = LQ('.dots'); dt.innerHTML = n <= 24 ? LN.S.map((_, i) => `<i class="${i === LN.i ? 'cur' : LN.R[i] ? (LN.R[i].ok === 1 && !LN.R[i].demo ? 'on' : 'part') : ''}"></i>`).join('') : '';
  m.classList.toggle('mini', !done && (T === 'aim' || T === 'pick' || T === 'do')); m.classList.toggle('tpl', !!(LN.c.tpl && LN.part === 'g')); m.scrollTop = LQ('.d').scrollTop = 0; lnFade(); DP.k = '';
}
const lnFade = () => { const d = LQ('.d'); d.classList.toggle('more', d.scrollHeight - d.clientHeight - d.scrollTop > 6); };      // スマホの術式ガイドは本文だけを縦に送る。続きがあるときは下端を薄くする
/* critical view の確認項目（s.cv）：押すと確認済みの印を付け、その所見にあたる構造を光らせ、名札の色を変える。押した数は「次へ」の条件にも、記録にもしない */
function lnCv(i) {
  const q = LN.s.cv[i]; if (!q) return; LN.cv.add(i); Object.assign(LN, { ch: q.k, cq: q.k, cw: 0, cm: 0, cf: 0, sp: null }); if (!HK.labKeep || !q.k.every(lnShown)) { HK.labKeep = null; HK.labTop = q.k; }      // その行の名札がすべて出ていれば、置き方は変えない
  LQ('.d').querySelectorAll('.cv button').forEach((b, j) => { b.classList.toggle('ok', LN.cv.has(j)); b.setAttribute('aria-pressed', LN.cv.has(j)); });
}
const lnShown = (k) => !!labelEls[k] && labelEls[k].style.display !== 'none';
function lnCvStep(dt) {
  if (LN.ch) for (const k in labelEls) labelEls[k].classList.toggle('hot', LN.ch.includes(k));
  const K = LN.cq; if (!K) return; if (mouseDrag || tp.size || keys.size) LN.cf = 2;      // 押したあとで利用者が動かしはじめたら、自動では視野を変えない
  if (LK.v || LK.wait) return;
  if (Math.abs(S.yaw - S.ty) + Math.abs(S.pitch - S.tp) + Math.abs(S.depth - S.td) + Math.abs(S.phi - S.tphi) > 0.02 && (LN.cm += dt) < 3) { LN.cw = 0; return; }      // 動いている間は、名札が出ていてもこのあと画面から外れるかもしれない。止まってから判定する
  const on = K.filter(lnShown).length, o = lnCvOff(); if (LN.cf < 2 && (!on || (on < K.length && !LN.cf && (o.far || o.off > 0.02)))) {      // 利用者が視野を動かしたあとで一部でも出ていないときと、段階の視野で 1 つも出ていないとき
    if ((LN.cw += dt) < 0.45 || LN.lt > -0.4) return; if (lnCvMove(K, o)) return; }
  LN.cq = null; const Q = labList().filter((L) => K.includes(L.k)), T = Q.map(lnKeyT), n = T.findIndex((t) => !t.k); hiT({ k: T.flatMap((t) => t.k || []) });
  if (n >= 0) { const e = labelEls[Q[n].k], q = (e && e._p) || Q[n].p; LN.sp = q ? q.clone() : null; }      // 単独の形がない領域（Calot三角・胆嚢板）は、位置を輪で示す
}
const lnWr = (a) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));
function lnCvOff() { const V = lnView(viewRef(LN.s.go)), dy = lnWr(V.yaw - S.yaw), off = Math.abs(dy) + Math.abs(V.pitch - S.pitch); return { V, dy, off, far: S.ob !== obOf(LN.i) || S.port !== V.port || Math.abs(S.td - V.depth) > 0.3 || Math.abs(lnWr(V.phi - S.tphi)) > 0.05 || off > 0.6 }; }      // 段階の視野からのずれ
function lnCvMove(K, { V, dy, off, far }) {               // はじめに段階の視野へ戻し、それでも 1 つも出なければ、その構造が中央へ来るように向きを変える
  LN.cw = LN.cm = 0;
  if (!LN.cf) { LN.cf = 1; if (far) { S.ob = obOf(LN.i); syncBar(); flyTo(V); return true; } if (off > 0.02) { S.ty = S.yaw + dy; S.tp = V.pitch; return true; } }
  LN.cf = 2; const T = labList().filter((L) => K.includes(L.k)).map((L) => L.p || (L.alt && L.alt()[0])).find(Boolean); if (!T) return false;
  const a = aimAt(W.ports[S.port].p, T, S.depth, S.ob, S.phi); S.ty = S.yaw + lnWr(a.yaw - S.yaw); S.tp = a.pitch; return true;
}
const setRing = (f, far) => { $('xhp').style.strokeDashoffset = 226 * (1 - f); $('xh').classList.toggle('far', !!far); };

/* ---- 段階の開始 ---- */
const port0 = () => { const P = W.ports[0]; return { port: 0, yaw: P.yaw, pitch: P.pitch, depth: P.depth }; };          // 胸腔鏡：ポートを入れた直後の向き
const viewRef = (g) => (typeof g === 'string' ? VIEWS.find((v) => v.n === g) || { v: port0() } : g);
/* 段階ごとの斜視の角度。書いていない段階は、前の段階の角度を引き継ぐ（お手本の視野は、この角度を前提に求めてある）。はじめは 30° */
const obOf = (i) => { for (; i >= 0; i--) { const s = LN.S[i], V = s.go && viewRef(s.go); if (s.ob !== undefined || V) return s.ob ?? V.ob ?? Math.PI / 6; } return Math.PI / 6; };
/* 段階の視野。スマホの術式ガイドでは、カードに隠れずに名札が多く出るように別に解いた視野（LV のキーの末尾：縦 P・横 L）を使う */
const lnView = (V) => { const pt = innerHeight > innerWidth, q = LN.part === 'g' && document.body.classList.contains('touch') && (pt || innerHeight < 500) && LV[`${LN.c.id}.g${LN.i}${pt ? 'P' : 'L'}`]; return { port: 0, phi: 0, ...(q ? { port: q[0], yaw: q[1], pitch: q[2], depth: q[3], phi: q[4] } : V.v) }; };
function lnGo(i) {
  const s = LN.S[i]; LN.i = i; LN.s = s; HK.labPt = HK.labTop = HK.labKeep = null; Object.assign(LN, { lt: 0, lr: 0, gr: null, ok: 0, hold: 0, t: 0, path: 0, turn: 0, rot: 0, hint: 0, demo: 0, miss: 0, dm: null, in: 0, msg: '', note: '', pk: null, sp: null, cv: new Set(), ch: null, cq: null, cw: 0, cf: 0, c0: S.contact, q: 0 });
  HK.names = s.nm ?? (s.ty === 'see' || s.ty === 'do' || s.ty === 'act'); HK.lock = null; HK.axm = !!s.axm; $('spot').style.display = 'none'; $('xh').classList.remove('hint');
  const V = s.go && viewRef(s.go), st = s.st || (V && V.st); lookCancel();
  if (W.kind === 'abd') { if (st) applyState(st); if (s.tri !== undefined && PEL.tri !== s.tri) setTri(s.tri, true); setR4U(!!s.r4u, V && V.v && lnView(V)); } else if (s.lung !== undefined) setLungPos(s.lung, true);
  S.ob = obOf(i);
  LN.vw = V && V.v ? lnView(V) : null; if (LN.vw) flyTo(LN.vw); else if (s.from) flyTo({ port: 0, phi: 0, ...(s.from === 'port0' ? port0() : s.from) });
  if (W.kind === 'abd') { setHDClear(!!s.clear); const c = $('plClear'); if (c) c.checked = !!s.clear; } HK.lab = s.lab || null; showLabels = !!s.lab; LAUTO = false; if (!s.lab) drawLabels(); else for (const k in labelEls) { labelEls[k].remove(); delete labelEls[k]; }
  if ((s.ty === 'ask' || s.ty === 'act') && !s.O) s.O = s.ty === 'ask' && !s.fix ? mixUp(s.o.map((n, j) => ({ n, ok: j === 0 }))) : s.o.map((o) => (typeof o === 'string' ? { n: o } : o));
  if (s.ty === 'quiz') { s.O = s.T = null; s.t = '構造を選んでいます…'; s.q = ''; }
  document.body.style.setProperty('--rf', ringF().toFixed(3)); setRing(0); syncBar(); lnCard(); if (s.lock) LN.lk = 1; else LN.lk = 0;
}
/* スマートフォンの向きを変えると、カードの置き場所と、段階のお手本の視野（縦・横）が変わる。スコープを段階の視野から動かしていなければ、新しい向きの視野へ移し、名札を置き直す */
function lnTurn() {
  if (!LN.on) return; lnFade(); const s = LN.s, o = LN.vw; if (!s || !s.lab || !LN.c.tpl || !o) return; LN.lt = LN.lr = 0; const n = lnView(viewRef(s.go)); if (Object.keys(n).every((k) => n[k] === o[k])) return;
  LN.vw = n; if (LK.v || LK.wait || (S.port === o.port && Math.abs(lnWr(o.yaw - S.yaw)) + Math.abs(o.pitch - S.pitch) < 0.02 && Math.abs(S.td - o.depth) < 0.3)) { if (s.r4u) setR4U(true, n); S.ob = obOf(LN.i); syncBar(); flyTo(n); }
}
function lnNext(first) {
  if (first !== true && LN.s) { const s = LN.s; if (s.ty !== 'see' || LN.part === 'g') LN.R[LN.i] = { ty: s.ty, n: s.sn || s.t || s.q, ok: LN.ok || 1, t: LN.t, path: LN.path, c: S.contact - LN.c0, hint: LN.hint, demo: LN.demo, miss: LN.miss, id: s.id, ans: s.ty === 'ask' ? s.o[0] : s.an, x: s.x }; }
  const i = first === true ? 0 : LN.i + 1; if (i >= LN.S.length) lnEnd(); else lnGo(i);
}
function lnPass(ok = 1) {                                 // 段階を終えたとき。ok：1 できた　2 まちがえた
  LN.ok = ok; LN.hold = 0; LN.msg = ''; LN.note = ''; HK.lock = null; LN.dm = null; $('xh').classList.remove('hint'); setRing(0);
  const s = LN.s; if (s.id && s.ty === 'ask') { if (ok === 1) delete REC.d.w[s.id]; else REC.d.w[s.id] = 1; recSave(); }
  if (s.ty === 'aim' || s.ty === 'pick') { HK.names = true; toast(`✓ ${s.sn || s.t}`, 'ok'); } if (s.ty === 'aim') setRing(1);
  if (s.auto) { lnCard(); setTimeout(() => { if (LN.on && LN.s === s && LN.ok) lnNext(); }, 900); } else lnCard();
}
function lnAnswer(i) {
  const s = LN.s, o = s.O[i]; if (LN.ok && s.ty !== 'act') return; LN.pk = LN.pk || []; if (!LN.pk.includes(i)) LN.pk.push(i);
  if (s.ty === 'act') { if (o.st) applyState(o.st); if (o.lung !== undefined) setLungPos(o.lung, true); if (o.f) o.f(); if (o.v) LK.wait = () => flyTo({ port: 0, phi: 0, ...o.v });
    if (o.ok) { if (!LN.ok) { LN.ok = LN.pk.length > 1 ? 2 : 1; } LN.note = ''; s.x = o.x; } else { LN.miss++; if (!LN.ok) LN.note = `<b>${esc(o.n)}</b>：${o.x}`; } lnCard(); return; }
  if (s.ty === 'quiz') { LN.ok = o.ok ? 1 : 2; HK.names = true; s.x = s.des; lnCard(); return; }
  lnPass(o.ok ? 1 : 2);
}
/* ---- ヒントとお手本 ---- */
function lnHint() { const s = LN.s, T = s.T || s; LN.hint++; HK.names = true; $('xh').classList.toggle('hint', s.ty === 'aim'); LN.note = s.h ? `<b>ヒント</b>${s.h}` : '<b>ヒント</b>視野の中央にある構造の名前を出しました'; if (s.ty !== 'aim') { const p = bestPt(T); if (p) LN.note += `<br>${dirWord(p)}のあたりを見てください`; } lnCard(); LN.q = 0; }
const dirWord = (p) => { const s = toScreen(p), x = (s.x - innerWidth / 2) / innerWidth, y = (s.y - innerHeight / 2) / innerHeight; if (s.z > 1) return '視野の外'; const v = Math.abs(y) < 0.1 ? '' : y < 0 ? '上' : '下', h = Math.abs(x) < 0.08 ? '' : x < 0 ? '左' : '右'; return v || h ? `画面の${h}${v}` : '画面の中央'; };
function hiT(T) { const lb = (T.k || []).filter((k) => W.kind === 'abd' && PEL.pts(k).length); if (W.kind === 'abd') PEL.hl(lb, T.k || []); for (const k of T.k || []) { const m = (ORG[k] && ORG[k].mesh) || (k === 'sig' && SIG.mesh); if (m && W.kind === 'abd' && m.material.emissive) { m.material.emissive.setHex(0x5a3a10); clearTimeout(m.userData.hl); m.userData.hl = setTimeout(() => m.material.emissive.setHex(0), 1600); } } }
function lnDemo() {
  const s = LN.s, T = s.T || s; LN.demo++;
  if (s.ty === 'aim') { const v = { port: S.port, phi: 0, ...s.v }; LN.dm = { p: 1, t: 0, back: { port: S.port, yaw: S.yaw, pitch: S.pitch, depth: S.depth, phi: S.phi }, ob: S.ob, lk: LN.lk }; HK.lock = null; S.ob = obOf(LN.i); flyTo(v); LN.note = 'お手本：この視野を目標にします。見終わると、元の位置に戻ります'; lnCard(); return; }
  hiT(T); const p = bestPt(T); if (p) { LN.sp = p.clone(); LN.spt = 1e9; } HK.names = true; LN.ok = 3; LN.note = ''; lnCard();
}
/* ---- 画面を押したとき ---- */
function lnClick(x, y, touch) {
  if (!LN.on || (LN.s && LN.s.ty === 'see')) { tellAt(x, y); return; }
  const s = LN.s, T = s && (s.T || (s.ty === 'pick' ? s : null)); if (!T || LN.ok || LK.v || LK.wait) return;
  const objs = lnObjs(), r = touch ? 9 : 5; let c = null, hit = null;
  for (let n = 0; n < 17 && !hit; n++) { const q = n === 0 ? 0 : n < 9 ? r : 2 * r, a = n * Math.PI / 4, h = hitAt(x + q * Math.cos(a), y + q * Math.sin(a), objs); if (!h) continue; const w = whatIs(h); if (n === 0) c = w; if (isT(w, T) || (T.pt && h.point.distanceTo(T.pt()) < (T.r ?? 0.7))) hit = w; }
  if (hit) { hiT(T); LN.sp = null; if (s.ty === 'quiz') { LN.ok = 1; HK.names = true; s.x = s.des; lnCard(); toast('✓ ' + s.an, 'ok'); } else lnPass(); return; }
  LN.miss++; const nm = c ? c.ja : '何もない所', no = s.no && c && s.no.find((q) => isT(c, q));
  if (s.ty === 'quiz') { LN.ok = 2; HK.names = true; s.x = `選んだのは${nm}です。${s.an}は、印をつけた所にあります。${s.des}`; const p = s.p || bestPt(T); if (p) LN.sp = p.clone(); hiT(T); lnCard(); return; }
  LN.note = no ? `そこは<b>${nm}</b>です。${no.x}` : `そこは<b>${nm}</b>です。もう一度さがしてください`; toast(`そこは${nm}`, 'warn'); lnCard();
}
/* 自由に観察しているとき：押した構造の名前と短い説明 */
const TELL = { t: 0 };
function tellAt(x, y) {
  const h = hitAt(x, y); if (!h) return; const w = whatIs(h), d = descOf(w), e = $('tell');
  e.innerHTML = `<b>${w.ja}</b><small>${w.en}　·　先端から ${w.d.toFixed(1)} cm</small>${d ? `<p>${d}</p>` : ''}`; e.classList.add('on'); TELL.t = d ? 9 : 4;
  if (w.o.userData.L) PEL.hl([w.k[0]], []); else if (w.o.userData.id) PEL.hl([], [w.k[0]]); else hiT({ k: w.k });
}
const descOf = (w) => { const v = W.kind === 'vats' && DESC['v:' + w.ja.replace(/^.*越しに/, '')]; if (v) return v; for (const k of w.k) { const d = DESC[k] || DESC[String(k).replace(/[LR]$/, '')] || DESC[String(k).replace(/\d+$/, '')]; if (d) return d.replace(/【作図】.*$/, ''); } if (W.kind === 'vats') { const it = TX.items.find((i) => i.desc && (w.ja === i.ja || w.ja.startsWith(i.ja.replace(/（.*/, '')) || i.ja.startsWith(w.ja.replace(/（.*/, '')))); return it ? it.desc : ''; } return ''; };

/* ---- 構造あてクイズ：いまの視野で見えている構造から出題する ---- */
function lnAnchors() {
  const bx = ['mission', 'inset', 'tbar', 'dial', 'hudBL', 'hudTR'].map((i) => $(i).getBoundingClientRect()).filter((b) => b.width), out = []; labPut = [];
  if (W.kind === 'vats') {                                // 胸腔：胸膜越しに見えている構造を、画面を格子状に調べて集める
    const objs = lnObjs(), G = new Map(), st = innerHeight / 26; for (let y = st; y < innerHeight; y += st) for (let x = st; x < innerWidth; x += st) { if (Math.hypot(x - innerWidth / 2, y - innerHeight / 2) > 0.5 * innerHeight || bx.some((b) => x > b.left - 8 && x < b.right + 8 && y > b.top - 8 && y < b.bottom + 8)) continue; const h = hitAt(x, y, objs); if (!h || h.distance > 18) continue; const ja = whatIs(h).ja.replace(/^.*越しに/, '').replace(/（虚脱）/, ''); if (/肋|胸膜$|^壁側/.test(ja)) continue; if (!G.has(ja)) G.set(ja, []); G.get(ja).push({ x, y, p: h.point.clone() }); }
    for (const [ja, H] of G) { if (H.length < 2) continue; const mx = H.reduce((a, q) => a + q.x, 0) / H.length, my = H.reduce((a, q) => a + q.y, 0) / H.length, q = H.reduce((a, b) => (Math.hypot(a.x - mx, a.y - my) < Math.hypot(b.x - mx, b.y - my) ? a : b)); out.push({ L: { k: 'v:' + ja, ja, p: q.p }, p: q.p, s: { x: q.x, y: q.y } }); } return out; }
  for (const L of labList()) { if (/^(ov_|rib)/.test(L.k) || L.ja === '剥離の外側端') continue;
    const C = [L.p, ...(L.alt ? L.alt() : [])].filter(Boolean); let n = 0;
    for (const p of C) { if (n > 9) break; const s = toScreen(p); if (!labOn(s, 40) || Math.hypot(s.x - innerWidth / 2, s.y - innerHeight / 2) > 0.62 * innerHeight || bx.some((b) => s.x > b.left - 14 && s.x < b.right + 14 && s.y > b.top - 14 && s.y < b.bottom + 14)) continue; n++; if (labSee(L, p, 40) && camera.position.distanceTo(p) < 17) { out.push({ L, p: p.clone(), s }); break; } } }
  return out;
}
const lnKeyT = (L) => (L.k.startsWith('pv_') ? { k: [L.k.slice(3)] } : L.k === 'siT' ? { ja: /回腸末端/, pt: () => L.p } : L.k === 'apb' ? { ja: /虫垂（根部）/, pt: () => L.p } : L.k === 'apa' ? { ja: /虫垂動脈/, pt: () => L.p } : L.k === 'rouv' ? { ja: /Rouvière/, pt: () => L.p } : L.k === 'plate' ? { ja: /胆嚢板/ } : L.k === 'calot' ? { pt: () => L.p, r: 1.3, tol: 1.4, on: /Calot/ } : L.k === 'hdl' || L.k === 'cov' ? { ja: /肝十二指腸間膜/ } : W.labels ? { ja: new RegExp(L.ja.replace(/（.*/, '').replace(/[.*+?^${}()|[\]\\]/g, '.')), pt: () => L.p } : { k: [L.k] });
const NEAR2 = [['Calot三角', '胆嚢管リンパ節', '胆嚢動脈', '胆嚢管', 'Calot三角の脂肪'], ['上直腸動脈', '下腸間膜動脈（IMA）'], ['虫垂', '虫垂根部'], ['虫垂間膜', '虫垂動脈'], ['広間膜の後葉', '基靱帯'], ['肝十二指腸間膜（小網の右の自由縁）', '肝胃間膜（小網）'], ['肝十二指腸間膜（小網の右の自由縁）', 'Calot三角'], ['内側臍ひだ', '臍動脈']], twin = (a, b) => NEAR2.some((q) => q.includes(a) && q.includes(b));      // 一方が他方に含まれる、または連続する構造は、互いの誤答にしない
const VQ = { r: ['上大静脈', '奇静脈', '食道', '気管', '横隔神経', '迷走神経', '交感神経幹', '下大静脈', '心膜', '主気管支'], l: ['大動脈弓', '下行大動脈', '左鎖骨下動脈', '食道', '横隔神経', '迷走神経', '交感神経幹', '心膜', '左総頸動脈', '主気管支'] };       // 胸腔の誤答の候補
/* mk：印を置く点を探すとき。名札の点に近いだけの所は除き、その名前が出る面の上に限る。見えている面が点のように小さい所も除く */
/* 構造ごとの、印をつける点：指している点から外へ順に調べ、まわり（半径 12 画素）を押しても正解と判定される点を選ぶ。n はまわりの 16 点のうち正解になる数 */
function lnSpot(a, T, mk) {
  const O = lnObjs(), ok = (x, y) => { const h = hitAt(x, y, O); if (!h) return null; const w = whatIs(h); return (mk && T.on ? T.on.test(w.ja) : isT(w, T)) || (!mk && T.pt && h.point.distanceTo(T.pt()) < (T.r ?? 0.7)) ? h : null; }; let b = null;
  for (const R of [0, 9, 18, 30, 44]) { for (let i = 0; i < (R ? 8 : 1); i++) { const x = a.s.x + R * Math.cos(i * Math.PI / 4), y = a.s.y + R * Math.sin(i * Math.PI / 4), h = ok(x, y); if (!h) continue; let n = 0; for (let j = 0; j < 16; j++) if (ok(x + (j < 8 ? 6 : 12) * Math.cos(j * Math.PI / 4), y + (j < 8 ? 6 : 12) * Math.sin(j * Math.PI / 4))) n++; if (mk && n < 2) continue; if (!b || n - R / 15 > b.c) b = { c: n - R / 15, n, x, y, p: h.point.clone() }; } if (b && b.n > 13) break; }
  return b;
}
/* 誤答の候補になる名前。印 P の輪の中に入っている別の構造（並走する動脈と静脈など）は、どちらとも取れるので外す */
const lnLL = () => (W.kind === 'vats' ? VQ[VS.side].map((n) => ({ k: 'v:' + n, ja: n, p: null })) : labList());
const ZONE = /三角|輪$|腔|窩$|溝$|根部/;
function lnDs(a, P) {
  const ja = a.L.ja, q = toScreen(P), O = lnObjs(), rg = [], LL = lnLL(); for (const r of [0, 11, 22]) for (let i = 0; i < (r ? 8 : 1); i++) { const h = hitAt(q.x + r * Math.cos(i * Math.PI / 4), q.y + r * Math.sin(i * Math.PI / 4), O); if (h) rg.push(whatIs(h)); }
  const amb = new Set(LL.filter((L) => { const K = lnKeyT(L); return rg.some((w) => isT(w, { k: K.k, ja: K.ja })); }).map((L) => L.ja));
  for (const L of LL) if (L.p && ZONE.test(L.ja) && [L.p, ...(L.alt ? L.alt() : [])].some((p) => { if (!p) return false; const t = toScreen(p); return p.distanceTo(P) < 1.2 || (t.z < 1 && Math.hypot(t.x - q.x, t.y - q.y) < 60); })) amb.add(L.ja);      // 三角・輪・腔などの領域は、印がその中や縁にあると、どちらとも取れる
  return [...new Set([...LL.map((L) => L.ja), ...LN.used])].filter((n) => n !== ja && !amb.has(n) && !twin(n, ja) && n !== '剥離の外側端' && !n.startsWith(ja) && !ja.startsWith(n));
}
function lnQuizMake() {
  const s = LN.s, all = lnAnchors(), us = (a) => LN.used.includes(a.L.ja), pool = [...mixUp(all.filter((a) => !us(a))), ...mixUp(all.filter(us))], odd = LN.i % 2 === 1 && !W.labels; let a = null;
  for (const c of pool) { a = c; s.O = s.T = null; const ja = a.L.ja, T = lnKeyT(a.L), b = W.labels ? null : lnSpot(a, T, !odd); if (b) { a.p = b.p; a.s = { x: b.x, y: b.y }; } else if (!W.labels) { a = null; continue; } s.an = ja; s.sn = ja; s.p = a.p; s.des = descOf({ k: [a.L.k.replace(/^pv_/, ''), ...(T.k || [])], ja }) || '';
    if (odd && b.n <= 4) { const m = lnSpot(a, T, true); if (!m) { a = null; continue; } a.p = s.p = m.p; a.s = { x: m.x, y: m.y }; }      // 輪や間隙のように、押せる範囲が狭い構造は、名前を選ぶ問題にする
    if (odd && b.n > 4) { s.T = T;
      s.t = `「${ja}」はどこか`; s.q = '画面の中のその構造を押してください。視野は動かせます。'; LN.sp = null; }
    else {
      const nm = lnDs(a, a.p), near = all.map((q) => q.L.ja).filter((n) => nm.includes(n)), bs = (n) => n.replace(/（.*?）/g, ''), ds = [...new Set([...mixUp(near).slice(0, 3), ...mixUp(nm)])].filter((n, i, q) => q.findIndex((m) => bs(m) === bs(n)) === i).slice(0, 3);      // 補足の有無だけが違う同じ構造（心膜と「心膜（下に心臓）」）を並べない
      { const z = ZONE.test(ja) && !W.labels; s.t = z ? '印の部位はどこか' : '印の構造は何か'; s.q = z ? '黄色の輪が指している部位（くぼみ・間隙・三角など）の名前を選んでください。' : '黄色の輪が指している構造の名前を選んでください。'; } s.O = mixUp([{ n: ja, ok: 1 }, ...ds.map((n) => ({ n }))]); LN.sp = a.p; }
    lnCard(); const e = a.s; if (['mission', 'inset', 'dial'].some((i) => { const b = $(i).getBoundingClientRect(); return b.width && e.x > b.left - 30 && e.x < b.right + 30 && e.y > b.top - 30 && e.y < b.bottom + 30; })) a = null; else break; }      // カードの大きさは問題で変わる。目標がカードに隠れるときは、別の構造にする
  if (!a) { LN.S.splice(LN.i, 1); if (LN.i >= LN.S.length) lnEnd(); else lnGo(LN.i); return; }
  LN.used.push(a.L.ja); LN.t = 0;
}

/* ガイドの名前のうち、決めておいた点からは出せなかったものを、いま見えている面の上の点に付ける（一部だけ見えている膜や、ほかの臓器に大半を隠された構造のため） */
const lnSig = () => [S.port, S.yaw, S.pitch, S.depth, S.phi, S.ob, innerWidth, innerHeight, $('mission').offsetHeight];      // 名札の置き方が変わる条件：視野、画面、カードの大きさ
function lnLabFix() {
  const miss = labList().filter((L) => LN.s.lab.includes(L.k) && !lnShown(L.k)); if (!miss.length) return; const O = lnObjs(), st = Math.max(15, innerHeight / 36), sig = lnSig().join(), ui = (x, y, m) => labPut.some((q) => q.ui && Math.abs(q.x - x) < q.w / 2 + m && Math.abs(q.y - y) < q.h / 2 + m);
  if (!LN.gr || LN.gr.sig !== sig) { LN.gr = { sig, h: [], f: {} }; for (let y = 40; y < innerHeight - 40; y += st) for (let x = 40; x < innerWidth - 40; x += st) { const h = !ui(x, y, 6) && hitAt(x, y, O); if (h) LN.gr.h.push({ x, y, p: h.point.clone(), w: whatIs(h) }); } }      // 画面を格子状に調べた結果は、視野が同じ間は使い回す
  const dots = labPut.filter((q) => q.dot).map((q) => [q.x, q.y]), fits = (q, w) => LABO.some((_, j) => { const [x, y] = labAt(j, q, w); return labFree(x, y, w, q); });
  for (const L of miss) {
    const T = lnKeyT(L), W0 = labW(L.ja), R = L.r > 3 ? 50 : 14, far = (q) => dots.every((u) => Math.hypot(u[0] - q.x, u[1] - q.y) > R), see = (q) => labSee({ ...L, fx: q.p }, q.p);
    // 見えている範囲の中ほどから順に、ほかの名札の点から離れ、文字を置く余地があり、名札を出すときの判定にも通る点を選ぶ
    const pick = (g) => { if (!g.length) return null; const mx = g.reduce((a, q) => a + q.x, 0) / g.length, my = g.reduce((a, q) => a + q.y, 0) / g.length, d = (q) => Math.hypot(q.x - mx, q.y - my), g1 = g.slice().sort((a, b) => d(a) - d(b)); return g1.find((q) => far(q) && fits(q, W0) && see(q)) || g1.find((q) => fits(q, W0) && see(q)) || g1.find(see); };
    // 見えている範囲が狭く、格子の間をすり抜けた構造や、縁しか当たらなかった構造は、決めた点のまわりを細かく探す
    const fine = () => { const F = LN.gr.f; if (!F[L.k]) { const g = F[L.k] = [], c = L.p && toScreen(L.p); if (c && c.z < 1) for (const f of [7, 2.5]) { if (g.length > 3) break; for (let y = c.y - 42; y <= c.y + 42; y += f) for (let x = c.x - 42; x <= c.x + 42; x += f) { const h = x > 24 && x < innerWidth - 24 && y > 24 && y < innerHeight - 24 && !ui(x, y, 0) && hitAt(x, y, O); if (h && isT(whatIs(h), T)) g.push({ x, y, p: h.point.clone() }); } } } return F[L.k]; };
    const c = pick(LN.gr.h.filter((h) => isT(h.w, T))) || pick(fine()); if (!c) continue;
    dots.push([c.x, c.y]); (HK.labPt = HK.labPt || {})[L.k] = c.p.clone(); const e = labelEls[L.k]; if (e) e._w = 0;
  }
}

/* 名札は、いまの置き方で足りている間は動かさない。視野が動いている間に決まった置き方が、あとから置く名札の場所をふさいで残ることがあるので、
   止まった視野でまだ欠けている名札があれば、一度だけ全部を置き直す。それでも欠けるときは、欠けた名札を先に置く順番に変えて試し、いちばん多く出た置き方を使う。押した確認項目の名札（LN.ch）は、ほかの名札より優先する。
   すべて出た置き方は、視野かカードの大きさが変わるまで固定する（HK.labKeep） */
function lnLabRe() {
  const H = LN.ch || [], E = LN.s.lab.map((k) => labelEls[k]).filter(Boolean), off = () => LN.s.lab.filter((k) => labelEls[k] && !lnShown(k)), n = (m) => m.length + 9 * m.filter((k) => H.includes(k)).length, save = (m) => ({ m, top: HK.labTop, pt: HK.labPt, s: E.map((e) => [e._o, e._a, e._w]) });
  HK.labKeep = null; let top = [...new Set([...H, ...(HK.labTop || [])])], b = save(off());
  for (let t = 0; t < 6 && b.m.length; t++) {
    HK.labPt = null; HK.labTop = top.length ? top : null; for (const e of E) { e._o = e._a = -1; e._w = 0; } drawLabels(); lnLabFix(); drawLabels();      // 前の候補点と待ち回数も消し、結果が視野と順番だけで決まるようにする
    const m = off(); if (!m.length) { HK.labKeep = lnSig(); return; } if (n(m) < n(b.m)) b = save(m); top = [...new Set([...H, ...m, ...top])];
  }
  HK.labTop = b.top; HK.labPt = b.pt; E.forEach((e, i) => { [e._o, e._a, e._w] = b.s[i]; }); drawLabels();
}

/* ---- 毎フレームの処理 ---- */
HK.pre = () => { if (LN.on && LN.lk && !LN.ok && !LN.dm && !LK.v && !LK.wait && HK.lock) { const k = HK.lock; S.ty = k.yaw; S.tp = k.pitch; S.td = k.depth; } };
HK.step = (dt) => {
  if (HK.labKeep) { const q = lnSig(); if (q.some((v, i) => Math.abs(v - HK.labKeep[i]) > 0.003)) HK.labKeep = null; }
  if (R4U.on) r4uStep(); if (LN.on && LN.s && LN.s.cv) lnCvStep(dt);
  if (TELL.t > 0 && (TELL.t -= dt) <= 0) $('tell').classList.remove('on');
  if (!LN.on || !LN.s || state !== 'run') return; const s = LN.s, free = !LK.v && !LK.wait, ready = free && settled();
  if (free && !LN.dm) { LN.path += _lt.distanceTo(_tip); LN.turn += _la.angleTo(_ax); LN.rot += Math.abs(S.phi - LN.ph); } _lt.copy(_tip); _la.copy(_ax); LN.ph = S.phi;
  if (LN.dm) { const d = LN.dm; if (d.p === 1 && !LK.v) { d.t += dt; if (d.t > 2.2) { d.p = 2; S.ob = d.ob; flyTo(d.back); } } else if (d.p === 2 && !LK.v) { LN.dm = null; LN.note = '元の位置に戻しました。同じ視野を自分で出してください'; lnCard(); } }
  if (s.lab) { if (!ready) { LN.lt = LN.lr = 0; HK.labKeep = null; if (!free) HK.labPt = null; } else if (LN.lt >= 0) { if ((LN.lt += dt) > 0.6) { LN.lt = -0.01; lnLabFix(); } } else if (LN.lt > -9 && (LN.lt -= dt) < -0.9) { LN.lt = -9; const f = labList().filter((L) => s.lab.includes(L.k) && (!labelEls[L.k] || labelEls[L.k].style.display === 'none')).map((L) => L.ja); if (f.length && !LN.lr) { LN.lr = 1; LN.lt = -0.01; lnLabRe(); } else { if (!f.length) HK.labKeep = lnSig(); const n = f.length ? `<b>画面に出ていない構造</b>${[...new Set(f)].join('、')}。視野を動かして探してください` : ''; if (s.ty === 'see' && !s.cv && LN.note !== n) { LN.note = n; LQ('.h').innerHTML = n; } } } }      // 止まってから 0.6 秒たっても出ない名前を補う
  if (ready && LN.lk && !HK.lock && !LN.dm) HK.lock = { yaw: S.yaw, pitch: S.pitch, depth: S.depth };
  if (ready && !LN.dm && !LN.ok) {
    LN.t += dt; LN.q -= dt;
    if (s.ty === 'quiz' && !s.O && !s.T) { lnQuizMake(); return; }
    if (s.ty === 'aim') {
      if (LN.q <= 0) { LN.q = 0.1; const r = lnAim(s); LN.in = r.in; LN.d = r.d; LN.msg = r.in === 2 ? `あと ${(r.d - s.cm[1]).toFixed(1)} cm 近づく` : r.in === 3 ? `近すぎる。${(s.cm[0] - r.d).toFixed(1)} cm 引く` : ''; if (LN.hint) lnArrow(bestPt(s)); }
      LN.hold = LN.in === 1 ? LN.hold + dt : Math.max(0, LN.hold - 3 * dt); setRing(Math.min(1, LN.hold / HOLD), LN.in > 1); if (LN.hold >= HOLD) lnPass();
    } else if (s.ty === 'do' && s.test(LN)) lnPass();
  }
  { const e = $('spot'), p = LN.sp; HK.sp = null; if (p && (s.ty === 'quiz' || s.ty === 'pick' || s.cv) && ready) { const q = toScreen(p); if (q.z < 1) HK.sp = q; e.style.display = q.z < 1 ? 'block' : 'none'; e.style.transform = `translate(${q.x.toFixed(1)}px,${q.y.toFixed(1)}px)`; } else e.style.display = 'none'; }
};
function lnArrow(p) { const e = $('xh'); if (!p) { e.classList.remove('hint'); return; } const s = toScreen(p), v = _lp.copy(p).applyMatrix4(camera.matrixWorldInverse), a = Math.atan2(-v.y, v.x), g = Math.round(_lp.subVectors(p, camera.position).angleTo(_vw) * 180 / Math.PI), off = Math.hypot(s.x - innerWidth / 2, s.y - innerHeight / 2) > 30 || s.z > 1; e.classList.toggle('hint', off); $('xhu').style.transform = `rotate(${a}rad) translateX(52px)`; $('xhs').textContent = `${g}°`; $('xhs').style.transform = `translate(${Math.cos(a) * 78}px,${Math.sin(a) * 78}px) translate(-50%,-50%)`; }
/* 中央の構造名。共通形式のガイドでは、段階の視野で止まっている間は消す。名札の点が名前の下に隠れず、名札を置く場所も広くなる。スコープを動かすと戻る */
const lnRest = () => { const s = LN.s; if (!LN.on || !s || !s.lab || !s.go || !LN.c.tpl || !LN.lt) return false; const o = lnCvOff(); return !o.far && o.off < 0.02; };
HK.center = (h, ja, en) => (h && !lnRest() ? (HK.names ? `${ja}<small>${en} · ${h.distance.toFixed(1)} cm</small>` : `<small>先端から ${h.distance.toFixed(1)} cm</small>`) : '') + (LN.on && LN.msg ? `<em>${LN.msg}</em>` : '');
HK.click = lnClick;
HK.key = (e) => {                                         // 学習中のキー：Enter 次へ、数字 選択肢・確認項目、Esc やめる
  if (!LN.on || state !== 'run') return false; if (e.code === 'Escape') { lnQuit(); return true; }
  if (e.code === 'Enter' || e.code === 'NumpadEnter') { const b = $('lnNext'); if (b) b.click(); return true; }
  const o = /^Digit([1-6])$/.exec(e.code), O = LN.s && LN.s.O; if (o && O && !(LN.ok && LN.s.ty !== 'act')) { if (O[o[1] - 1]) lnAnswer(o[1] - 1); return true; }
  if (o && LN.s && LN.s.cv) { lnCv(o[1] - 1); return true; }
  return /^(Key[VGNXUTKPIOBL]|Digit[0-9])$/.test(e.code) && !(LN.s && LN.s.keys);   // 課題の状態が変わる操作は、課題の中のボタンで行う
};

/* 視野を即座に合わせる（お手本の視野を求める計算と、試験に使う） */
const lnPlace = (v) => { if (S.port !== v.port) setPort(v.port, true); S.yaw = S.ty = v.yaw; S.pitch = S.tp = v.pitch; S.depth = S.td = v.depth; S.phi = S.tphi = v.phi ?? 0; colT = 0; updateScope(0, 0); camera.updateMatrixWorld(); return S.lim; };
/* ---- 始める・終える ---- */
const CID = {}; for (const c of COURSES) { CID[c.id] = c; for (const p of ['g', 'p', 'q']) (c[p] || []).forEach((s, i) => { const id = `${c.id}.${p}${i}`, L = LV[id]; if (s.ty === 'ask') s.id = id; if (L) { const v = { port: L[0], yaw: L[1], pitch: L[2], depth: L[3], phi: L[4] }; if (L[5]) s.a = L[5]; if (s.ty === 'aim') s.v = v; else if (s.ty === 'act') s.o.forEach((o) => { if (o.v) { o.v0 = o.v; o.v = { ...v, phi: o.v.phi }; } }); else { s.v0 = s.go && s.go.v; s.go = { ...(s.go || {}), v }; } } }); }      // v0：本文に書いた視野。お手本の視野を解き直すときの出発点にする
for (const F of FIELDS) F.v.forEach((q, i) => { const L = LV[`${F.id}.z${i}`]; if (L && typeof q === 'object') q.go = { v: { port: L[0], yaw: L[1], pitch: L[2], depth: L[3], phi: L[4] } }; });
function lnBegin(c, part, L) {
  const go = () => { for (const id of ['menu', 'learn', 'result']) show(id, false); $('ghint').classList.remove('on'); $('tell').classList.remove('on'); S.contact = 0; if (!LN.on) LN.ob0 = S.ob; Object.assign(LN, { on: true, c, part, S: (L || c[part]).map((s) => ({ ...s, O: null, x: s.x })), R: [], i: -1, s: null, used: [], sp: null }); document.body.classList.add('learn'); setHud(false); toastT = 0;
    if (c.from) { const v = { port: 0, phi: 0, ...c.from }; setPort(v.port, true); S.yaw = S.ty = v.yaw; S.pitch = S.tp = v.pitch; S.depth = S.td = v.depth; S.phi = S.tphi = v.phi; } _lt.copy(_tip); _la.copy(_ax); lnNext(true); };
  const side = c.side; if (!side) { if (MODE === 'atlas') leaveAtlas(); if (c.sex) setPelvis(c.sex, '', 0, true); start(); go(); return; }
  for (const id of ['menu', 'learn', 'result']) show(id, false); enterVats(side); const w = () => { if (W.kind === 'vats' && VS.side === side && !$('tbusy').classList.contains('on')) go(); else setTimeout(w, 60); }; w();
}
function lnOff() { if (!LN.on) return; LN.on = false; S.ob = LN.ob0; LN.s = null; LN.sp = null; LN.dm = null; HK.lab = HK.labPt = HK.labTop = HK.labKeep = null; HK.names = true; HK.lock = null; HK.axm = false; showLabels = false; drawLabels(); setRing(0); $('xh').classList.remove('hint'); $('spot').style.display = 'none'; document.body.classList.remove('learn'); if (PEL.tri) setTri(false, true); setR4U(false); if (W.kind === 'abd') setHDClear(false); lookCancel(); syncBar(); }
HK.off = lnOff;
function lnQuit() { lnOff(); lnHome(); }
const markOf = (r) => (r.ok === 4 ? '－' : r.demo || r.ok === 3 ? '△' : r.ok === 2 ? '×' : r.hint || r.miss > 2 ? '○' : '◎');
function lnEnd() {
  const { c, part, R } = LN, A = R.filter(Boolean), sum = (k) => A.reduce((a, r) => a + r[k], 0), P = $('resultP'), act = A.filter((r) => /aim|pick|act|do/.test(r.ty)), ask = A.filter((r) => /ask|quiz/.test(r.ty)), t = sum('t'), path = act.reduce((a, r) => a + r.path, 0), con = sum('c'), self = act.filter((r) => /[◎○]/.test(markOf(r))).length, ok = ask.filter((r) => r.ok === 1).length, id = c.id;
  if (part === 'g') REC.d.g[id] = 1;
  let old = null; if (part === 'p') { old = REC.d.p[id]; const now = { t: +t.toFixed(1), path: +path.toFixed(1), c: con, self, n: act.length }, b = old && old.best, better = !b || now.self > b.self || (now.self === b.self && now.t < b.t); REC.d.p[id] = { n: (old ? old.n : 0) + 1, last: now, best: better ? now : b }; }
  if (part === 'q' || part === 'z') { const D = REC.d[part]; old = D[id]; D[id] = { n: (old ? old.n : 0) + 1, last: [ok, ask.length], best: old && old.best[0] / old.best[1] > ok / ask.length ? old.best : [ok, ask.length] }; }
  recSave(); const nx = lnAfter(c, part), pv = old && old.last, cmp = (f) => (pv ? `<small>前回 ${f(pv)}</small>` : '<small>初回</small>');
  P.innerHTML = `<div class="kick">${PARTN[part]}</div><h2>${c.n}</h2>` + (part === 'g' ? '<p class="lead">解説を最後まで見ました。続けて実践課題で、同じ視野を自分で出してみてください。</p>'
    : part === 'p' ? `<div class="res"><div class="st"><span>所要時間</span><b>${mmss(t)}</b>${cmp((v) => mmss(v.t))}</div><div class="st"><span>先端の移動距離</span><b>${path.toFixed(0)} cm</b>${cmp((v) => v.path.toFixed(0) + ' cm')}</div><div class="st"><span>レンズの接触</span><b>${con} 回</b>${cmp((v) => v.c + ' 回')}</div><div class="st"><span>自力でできた課題</span><b>${self}/${act.length}</b>${cmp((v) => v.self + '/' + v.n)}</div></div>`
      : `<div class="res"><div class="st"><span>正答</span><b>${ok}/${ask.length}</b>${part === 'w' ? '' : cmp((v) => v.join('/'))}</div><div class="st"><span>所要時間</span><b>${mmss(t)}</b></div></div>`)
    + (part === 'g' ? '' : `<table><tr><th>　</th><th>内容</th>${part === 'p' ? '<th class="m">時間</th><th class="m">移動</th>' : '<th>正解</th>'}</tr>${A.map((r) => `<tr><td>${markOf(r)}</td><td>${r.n}${/ask|quiz/.test(r.ty) && r.ok !== 1 && r.x ? `<p class="ex">${r.x}</p>` : ''}</td>${part === 'p' ? `<td class="m">${r.t.toFixed(0)} 秒</td><td class="m">${/aim|do/.test(r.ty) ? r.path.toFixed(0) + ' cm' : '—'}</td>` : `<td>${r.ans || ''}</td>`}</tr>`).join('')}</table><p class="foot">${part === 'p' ? '◎ ヒントなし　○ ヒントを使った、または 3 回以上選び直した　△ お手本・答えを見た　× 1 回目で選べなかった　－ とばした。所要時間・移動距離に合格の基準はありません。自分の前回と比べるために使ってください。' : '◎ 正解　△ 答えを見た　× 不正解　－ とばした。間違えた問題は学習一覧の「間違えた問題」から解き直せます。'}</p>`)
    + `<div class="btns">${nx ? `<button class="btn p" id="rsNext">次へ：${nx[2]}</button>` : ''}<button class="btn" id="rsAgain">もう一度</button><button class="btn" id="rsHome">学習一覧へ</button><button class="btn" id="rsFree">この視野を自由に観察する</button></div>`;
  const L = LN.S, obE = S.ob; lnOff(); document.body.classList.remove('running'); state = 'menu'; show('result', true); $('result').scrollTop = 0;
  if (nx) $('rsNext').onclick = () => lnBegin(nx[0], nx[1]); $('rsAgain').onclick = () => (part === 'z' ? lnField(c.F) : lnBegin(c, part, part === 'w' ? L : null)); $('rsHome').onclick = () => { show('result', false); lnHome(); };
  $('rsFree').onclick = () => { S.ob = obE; show('result', false); document.body.classList.add('running'); state = 'run'; syncBar(); };
}
const lnAfter = (c, part) => { const L = COURSES.flatMap((x) => ['g', 'p', 'q'].filter((p) => x[p]).map((p) => [x, p, `${x.n}（${PARTN[p]}）`])), i = L.findIndex((q) => q[0] === c && q[1] === part); return i >= 0 && L[i + 1] ? L[i + 1] : null; };
function lnField(F) { lnBegin({ id: F.id, n: F.n, side: F.side, sex: F.sex, F, from: F.from }, 'z', (F.q ? F.q.flatMap((n, j) => Array(n).fill(F.v[j])) : Array.from({ length: F.N ?? 8 }, (_, i) => F.v[Math.floor(i * F.v.length / (F.N ?? 8))])).map((v) => { return { ty: 'quiz', nm: false, ...(typeof v === 'string' ? { go: v } : v) }; })); }

/* ---- 学習一覧 ---- */
function lnHome() {
  document.body.classList.remove('running'); state = 'menu'; show('menu', false); show('result', false); show('learn', true); const D = REC.d, P = $('learnP'), wr = Object.keys(D.w).filter((id) => lnAsk(id)), tot = COURSES.reduce((a, c) => a + ['g', 'p', 'q'].filter((p) => c[p]).length, 0), fin = COURSES.reduce((a, c) => a + ['g', 'p', 'q'].filter((p) => c[p] && D[p][c.id]).length, 0);
  const btn = (c, p) => { const r = D[p][c.id], st = !r ? '' : p === 'g' ? '済' : p === 'p' ? `前回 ${mmss(r.last.t)}` : `前回 ${r.last.join('/')}`; return `<button data-c="${c.id}" data-p="${p}" class="${r ? 'dn' : ''}">${c.g ? (p === 'g' ? 'ガイド' : PARTN[p]) : '始める'}<small>${st || c[p].length + (p === 'q' ? ' 問' : ' 段階')}</small></button>`; };
  P.innerHTML = `<div class="lh"><div><div class="kick">学習モード</div><h2>見る目と、<wbr>スコープの動かし方を<wbr>練習する</h2></div><button class="btn" id="lnMenu">メニューへ</button></div><p class="lead">課題では、指定された構造を自分でスコープを動かして視野の中央に捉えたり、画面の中から選んだりします。済んだ項目 <b>${fin}/${tot}</b></p>`
    + LGROUP.map(([g, d, ids]) => `<div class="lg">${g}<small>${d}</small></div><div class="lcs">${ids.map((id) => CID[id]).filter(Boolean).map((c) => `<div class="lc"><div class="lt">${c.n}</div><div class="ld">${c.s}</div><div class="lb">${['g', 'p', 'q'].filter((p) => c[p]).map((p) => btn(c, p)).join('')}</div></div>`).join('')}</div>`).join('')
    + `<div class="lg">構造あてクイズ<small>視野に見えている構造から、その場で出題します</small></div><div class="lz">${FIELDS.map((F) => `<button data-f="${F.id}" class="${D.z[F.id] ? 'dn' : ''}">${F.n}<small>${D.z[F.id] ? '前回 ' + D.z[F.id].last.join('/') : (F.N ?? 8) + ' 問'}</small></button>`).join('')}</div>`
    + `<div class="lg">復習</div><div class="lz"><button id="lnWrong" ${wr.length ? '' : 'disabled'}>間違えた問題<small>${wr.length} 問</small></button><button id="lnClear">記録を消す<small>この端末の記録だけ</small></button></div>`
    + `<p class="foot">記録（済んだ項目・前回と最短の成績・間違えた問題）は、このブラウザーの中だけに保存します。ほかの端末とは共有されず、ブラウザーのデータを消すと失われます。${REC.ok ? '' : '<b>この環境では保存できないため、ページを閉じると記録は消えます。</b>'}</p><details class="src"><summary>解説と問題の出典</summary><ol>${REFS.map((r) => `<li>${r[1]}${r[2] ? ` <a href="https://doi.org/${r[2]}" target="_blank" rel="noopener">doi:${r[2]}</a>` : ''}</li>`).join('')}</ol><p>書誌事項と抄録は PubMed で確認しました。番号のない説明は標準的な解剖学・手術書の記載に基づきます。実際の手術の適応・手順は、施設の指導医の方針と診療ガイドラインに従ってください。</p></details>`;
  P.querySelectorAll('[data-c]').forEach((b) => { b.onclick = () => lnBegin(CID[b.dataset.c], b.dataset.p); }); P.querySelectorAll('[data-f]').forEach((b) => { b.onclick = () => lnField(FIELDS.find((F) => F.id === b.dataset.f)); });
  $('lnMenu').onclick = () => { show('learn', false); toMenu(); }; $('lnWrong').onclick = () => { const L = mixUp(wr.map(lnAsk)); if (L.length) lnBegin({ id: 'wrong', n: '復習' }, 'w', L); };
  $('lnClear').onclick = (e) => { const b = e.currentTarget; if (!b.dataset.s) { b.dataset.s = 1; b.firstChild.textContent = 'もう一度押すと消えます'; return; } REC.d = { g: {}, p: {}, q: {}, z: {}, w: {} }; recSave(); lnHome(); };
  $('learn').scrollTop = 0;
}
const lnAsk = (id) => { const m = /^(\w+)\.([gpq])(\d+)$/.exec(id), c = m && CID[m[1]], s = c && c[m[2]] && c[m[2]][m[3]]; return s && s.ty === 'ask' ? { ...s, id, ...(c.side ? { go: null } : {}) } : null; };
$('goLearn').onclick = () => { if (MODE === 'atlas') leaveAtlas(); lnHome(); };
$('lnX').onclick = lnQuit; $('lnMore').onclick = () => $('mission').classList.toggle('open'); LQ('.d').onscroll = lnFade; addEventListener('resize', lnTurn);
window.__ln = { LN, lnPlace, CID, S, LV, lnObjs, lnRay, W0: W, viewOf, axisOf, port0, setLungPos, applyState, REC, COURSES, FIELDS, VIEWS, HK, lnBegin, lnField, lnHome, lnQuit, lnNext, lnGo, lnAim, lnAnchors, whatIs, hitAt, bestPt, tPtsOf, isT, seesPt, lnClick, lnAnswer, lnKeyT, lnSpot, lnLL, lnDs, lnLabFix, lnLabRe, labSee, labIs, labList, labPlace, labelEls, labNames: (K) => (K ? labList().filter((L) => K.includes(L.k)).map((L) => L.ja) : []), W: () => W, LK, settled, descOf };
