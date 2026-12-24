const out={}; for(const m of [...L.pickables, L.S&&L.wall].filter(Boolean)){ const k=m.userData.key; if(k==='ret'||k==='wall'){ const g=m.geometry; out[k]={p:Array.from(g.attributes.position.array,v=>+v.toFixed(3)),c:Array.from(g.attributes.color.array,v=>+v.toFixed(3)),i:Array.from(g.index.array)}; } }
out.keys=Object.keys(L); return JSON.stringify(out);
