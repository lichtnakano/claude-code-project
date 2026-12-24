module.exports = async (H) => {
  const o = await H.p.evaluate(() => { const L = {}; const list = [...document.querySelectorAll('body > [id], body > div')]; for (const e of list) { if (['SCRIPT','STYLE','CANVAS'].includes(e.tagName)) continue; const cs = [...e.classList]; e.classList.remove('hidden'); const d = e.style.display; const vis = getComputedStyle(e).display; if (vis === 'none') e.style.display = 'block'; const t = e.innerText; if (t && t.trim()) L[e.id || e.className] = t.trim(); e.style.display = d; e.className = cs.join(' '); } return L; });
  for (const k in o) console.log('==', k, '\n' + o[k].slice(0, 3500));
};
