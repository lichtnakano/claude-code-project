const STS=[{},{om:1},{pose:1,om:1,si:1},{pose:2,om:1,si:1},{pose:2,om:1},{pose:3,om:1},{pose:3,om:1,si:1},{pose:4},{pose:5},{gb:1},{gb:2},{ap:1}];
const out={}; const t0=performance.now();
for(const st of STS){ L.applyState(st); L.snapAbd(); L.scene.updateMatrixWorld(true); const nm=JSON.stringify(st); for(const it of L.ITEMS){ const f=L.findView(it.meshes.filter(m=>!m.userData.off),it); (out[it.ja]=out[it.ja]||[]).push(f.best?f.best.sc.toFixed(1):'-'); } }
return STS.map(s=>JSON.stringify(s)).join(' ')+'\n'+Object.entries(out).map(([k,v])=>k.padEnd(14,'　')+v.map(x=>x.padStart(6)).join('')).join('\n')+'\n'+((performance.now()-t0)/1000).toFixed(1)+'s';
