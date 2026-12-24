// 大網の三角形のうち、ふだんの形と比べて裏返ったもの（黒い裂け目に見える）の数・面積・場所
const g=L.OM.mesh.geometry, I=g.index.array, H=L.OM.hang, m=I.length/3, ny=(P,t)=>{ const a=3*I[3*t],b=3*I[3*t+1],c=3*I[3*t+2]; const ux=P[b]-P[a],uz=P[b+2]-P[a+2],vx=P[c]-P[a],vz=P[c+2]-P[a+2]; return uz*vx-ux*vz; };
const rest=new Float32Array(m); for(let t=0;t<m;t++) rest[t]=ny(H,t);
const out=[]; for(const st of [{},{pose:1},{pose:2},{pose:3},{pose:4},{pose:5},{gb:1}]){ L.applyState(st); L.snapAbd(); await raf(); const P=g.attributes.position.array; let n=0,A=0,B=0; const w=[];
 for(let t=0;t<m;t++){ const q=ny(P,t); if(q*rest[t]<0&&Math.abs(rest[t])>0.004){ n++; A+=Math.abs(q)/2; w.push([Math.abs(q)/2,t]); } }
 w.sort((x,y)=>y[0]-x[0]); out.push(JSON.stringify(st)+` 裏返り ${n}/${m} 面積 ${A.toFixed(2)}cm2  大きい順 `+w.slice(0,5).map(([a,t])=>{ const i=3*I[3*t]; return `${a.toFixed(2)}@(${P[i].toFixed(1)},${P[i+1].toFixed(1)},${P[i+2].toFixed(1)})${rest[t]>0?'前葉':'後葉'}`; }).join(' ')); }
return out;
