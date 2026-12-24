// 小腸の黒い欠け：画面の点から光線を出し、当たる面の種類・表裏・距離・頂点色を並べる
const S=L.S; L.setGB(0,true); L.setPose(2,true); L.setOmentum(true,true); L.snapAbd(); L.setPort(0,true);
Object.assign(S,{yaw:-1.953,ty:-1.953,pitch:0.709,tp:0.709,depth:6,td:6,phi:-0.8,tphi:-0.8}); for(let i=0;i<4;i++){L.AGC.mt=0;await raf();}
const r=new T.Raycaster(); r.firstHitOnly=false; const out=[];
for(const [px,py] of [[250,285],[245,284],[255,287],[240,286],[262,283],[230,290],[250,275],[250,295]]){ r.setFromCamera(new T.Vector2(px/560*2-1,1-py/350*2),L.camera);
 const h=r.intersectObjects(L.pickables.filter(m=>!m.userData.off&&m.geometry.boundsTree),false).slice(0,5);
 out.push(`(${px},${py}) `+h.map(q=>{const c=q.object.geometry.attributes.color, n=q.face.normal.dot(r.ray.direction); return `${q.object.userData.key||q.object.userData.ja}${n<0?'+':'-'}${n.toFixed(2)} ${q.distance.toFixed(2)} 色${c?[c.getX(q.face.a),c.getY(q.face.a),c.getZ(q.face.a)].map(v=>v.toFixed(2)):''}`}).join(' | ')); }
return out;
