// 裂け目のまわりの三角形：挙上前後の形、幾何学的な向き、頂点の法線、色
const face=[1379,1380,1387,1377,1375,1404,1025,1368,1390]; const g=L.OM.mesh.geometry, I=g.index.array, out=[]; const V=(P,i)=>new T.Vector3(P[3*i],P[3*i+1],P[3*i+2]);
const info=(t)=>{ const P=g.attributes.position.array,N=g.attributes.normal.array,C=g.attributes.color?g.attributes.color.array:null, a=I[3*t],b=I[3*t+1],c=I[3*t+2]; const n=V(P,b).sub(V(P,a)).cross(V(P,c).sub(V(P,a))); const A=n.length()/2; n.normalize(); return `#${t} [${a},${b},${c}] 面積${A.toFixed(3)} 面ny${n.y.toFixed(2)} 頂点ny${[a,b,c].map(i=>N[3*i+1].toFixed(2))} 色${C?[a,b,c].map(i=>C[3*i].toFixed(2)):''} x${[a,b,c].map(i=>P[3*i].toFixed(2))} y${[a,b,c].map(i=>P[3*i+1].toFixed(2))} z${[a,b,c].map(i=>P[3*i+2].toFixed(2))}`; };
L.applyState({}); L.snapAbd(); await raf(); out.push('--- ふだん'); for(const t of face) out.push(info(t));
L.applyState({gb:1}); L.snapAbd(); await raf(); out.push('--- 挙上'); for(const t of face) out.push(info(t)); return out;
