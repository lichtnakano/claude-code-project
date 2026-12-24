if (window.__sex) L.setPelvis(window.__sex, '', 0, true); await raf();
const CASES=[[0,0,0,0],[0,1,0,0],[0,2,0,0],[0,3,0,0],[0,4,0,0],[0,5,0,0],[1,0,0,0],[2,0,0,0],[1,4,0,0],[1,5,0,0]];
// 前（腹側）から見て、大網より手前に突き出ている構造を数える（体位×挙上）
const keys=['mcol','colT','colA','colD','stom','duod','si','mes','mapp','tFree','tMeso','tOm','rgev','lgev','lomen'];
const r=new T.Raycaster(); r.firstHitOnly=false; const out=[]; const cases=CASES;
for(const [gb,pose,om,si] of cases){
  L.setGB(gb,true); L.setOmentum(!!om,true); L.setRetract(!!si,true); L.setPose(pose,true); L.snapAbd(); L.scene.updateMatrixWorld(true);
  const omen=L.OM.mesh, ms=L.pickables.filter(m=>!m.userData.off&&m.geometry.boundsTree&&m!==omen&&!/wall|ret|falci|teres|grasp|liver|gb|cov|hdl/.test(m.userData.key||''));
  omen.geometry.computeBoundingBox(); const b=omen.geometry.boundingBox; const cnt={}, ex={}; let n=0;
  for(let x=b.min.x;x<=b.max.x;x+=0.3) for(let z=b.min.z;z<=b.max.z;z+=0.3){
    r.set(new T.Vector3(x,30,z),new T.Vector3(0,-1,0)); const h=r.intersectObject(omen,false); if(!h.length) continue; n++; const y0=h[0].point.y;
    let best=null; for(const m of ms){ r.firstHitOnly=true; const q=r.intersectObject(m,false)[0]; r.firstHitOnly=false; if(q&&q.point.y>y0+0.01&&(!best||q.point.y>best.y)) best={k:m.userData.key,y:q.point.y}; }
    if(best){ cnt[best.k]=(cnt[best.k]||0)+1; const d=best.y-y0; if(!ex[best.k]||d>ex[best.k][0]) ex[best.k]=[+d.toFixed(2),+x.toFixed(1),+y0.toFixed(1),+z.toFixed(1)]; } }
  out.push(`gb${gb} pose${pose} om${om?1:0} si${si?1:0}: 覆う${n} `+Object.keys(cnt).map(k=>`${k}:${cnt[k]} 最大${ex[k][0]}cm @(${ex[k].slice(1)})`).join('  '));
}
return out;
