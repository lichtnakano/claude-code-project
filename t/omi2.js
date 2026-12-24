// 付着線の近くで裏返る三角形の、静止時と体位変換後の座標
const g=L.OM.mesh.geometry,I=g.index.array,H=L.OM.hang,m=I.length/3,ny=(P,t)=>{const a=3*I[3*t],b=3*I[3*t+1],c=3*I[3*t+2];return (P[b+2]-P[a+2])*(P[c]-P[a])-(P[b]-P[a])*(P[c+2]-P[a+2]);};
const out=[]; out.push('za '+[1.5,2,2.25,2.5,2.75,3,3.5,4].map((x)=>x+':'+L.OM.za(x).toFixed(2)).join(' '));
L.applyState({pose:3}); L.snapAbd(); await raf(); const P=g.attributes.position.array,f=(A,i)=>[A[i],A[i+1],A[i+2]].map((v)=>v.toFixed(2)).join(',');
for(let t=0;t<m;t++){const r=ny(H,t),q=ny(P,t);if(q*r<0&&Math.abs(r)>0.004){const i=3*I[3*t];if(P[i]>1.6&&P[i]<3.8&&P[i+2]<-6.4&&P[i+2]>-8.6) out.push((r>0?'前 ':'後 ')+[0,1,2].map((k)=>{const j=I[3*t+k];return j+' ['+f(H,3*j)+'] d'+L.OM.d[j].toFixed(2)+' w'+L.OM.wt[j].toFixed(2)+' → '+f(P,3*j);}).join(' | '));}}
return out.join('\n');
