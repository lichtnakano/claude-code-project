// すべての臓器について、面の向きと頂点の法線が食い違う三角形（黒い欠けになる）の数と面積を、状態ごとに数える
const out=[], a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),n=new T.Vector3(),q=new T.Vector3();
for(const st of [{},{pose:3},{pose:2,om:1,si:1},{gb:1},{ap:1}]){ L.applyState(st); L.snapAbd(); await raf(); const row=[];
 for(const m of L.pickables){ const g=m.geometry; if(!g||!g.attributes.position||!g.attributes.normal||!g.index||m.userData.off||m.userData.so) continue; const P=g.attributes.position,N=g.attributes.normal,I=g.index.array; let k=0,A=0; const w=[];
  for(let t=0;t<I.length;t+=3){ a.fromBufferAttribute(P,I[t]);b.fromBufferAttribute(P,I[t+1]);c.fromBufferAttribute(P,I[t+2]); b.sub(a);c.sub(a);n.crossVectors(b,c); const L2=n.length(); if(L2<2e-4) continue; let d=0; for(let j=0;j<3;j++){ q.fromBufferAttribute(N,I[t+j]); d+=q.dot(n); } if(d<0){k++;A+=L2/2; w.push([L2/2,a.clone()]);} }
  if(k&&A>0.02){ w.sort((x,y)=>y[0]-x[0]); row.push(`${m.userData.key||m.userData.ja}(${m.material.side===2?'両面':'片面'}) ${k}面 ${A.toFixed(2)}cm2 @${w[0][1].toArray().map(v=>v.toFixed(1))}`); } }
 out.push(JSON.stringify(st)+'： '+row.join(' ／ ')); } return out;
