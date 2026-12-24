// 大網の上で、まわりより手前に出ている別の構造や、裏向きの面が最初に当たる点を画面ごとに数える
const S=L.S, out=[]; const r=new T.Raycaster(); 
for(const [n,gb,pose,port,yaw,pitch,depth,phi] of [['d',0,4,1,-0.369,0.114,4,-0.8],['e',0,2,0,0.6,0.9,2.5,0],['g',1,5,0,-0.2,0.75,3,0],['h',0,0,0,0,0.42,3,0]]){
  L.setGB(gb,true); L.setOmentum(false,true); L.setRetract(false,true); L.setPose(pose,true); L.snapAbd(); if(S.port!==port) L.setPort(port,true); Object.assign(S,{yaw,ty:yaw,pitch,tp:pitch,depth,td:depth,phi,tphi:phi}); await raf(); await raf(); L.scene.updateMatrixWorld(true);
  const ms=L.pickables.filter(m=>!m.userData.off&&m.geometry.boundsTree), W=112,H=70, id=[]; const cnt={};
  for(let j=0;j<H;j++) for(let i=0;i<W;i++){ r.setFromCamera(new T.Vector2((i+.5)/W*2-1,1-(j+.5)/H*2),L.camera); r.firstHitOnly=true; const h=r.intersectObjects(ms,false)[0]; id.push(h?[h.object.userData.key||'?',h.face.normal.dot(r.ray.direction)<0?1:0,h.distance]:['',1,0]); }
  const bad=[]; for(let j=2;j<H-2;j++) for(let i=2;i<W-2;i++){ const c=id[j*W+i]; let om=0; for(const [a,b] of [[-2,0],[2,0],[0,-2],[0,2],[-2,-2],[2,2],[-2,2],[2,-2]]) if(id[(j+b)*W+i+a][0]==='omen') om++; if(om>=5&&(c[0]!=='omen'||!c[1])){ const k=c[0]+(c[1]?'':'裏'); cnt[k]=(cnt[k]||0)+1; if(bad.length<6) bad.push(`${k}(${Math.round((i+.5)/W*560)},${Math.round((j+.5)/H*350)})`);} }
  out.push(`${n}: ${JSON.stringify(cnt)} ${bad.join(' ')}`);
}
return out;
