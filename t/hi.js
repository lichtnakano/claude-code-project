// 体位ごとの、小腸・大網の高さ（腹壁までの余裕）と、大網が最も高い所の直下にある構造
const out=[]; const rc=new T.Raycaster(); rc.firstHitOnly=true;
for(const st of [{},{pose:1},{pose:2},{pose:3},{pose:4},{pose:5},{gb:1}]){ L.applyState(st); L.snapAbd(); await raf(); L.scene.updateMatrixWorld(true); const f=(m)=>{ const P=m.geometry.attributes.position.array; let b=0; for(let i=1;i<P.length/3;i++) if(P[3*i+1]>P[3*b+1]) b=i; return [P[3*b],P[3*b+1],P[3*b+2]].map(v=>+v.toFixed(1)); };
 const o=f(L.OM.mesh), s=f(L.SI.mesh); rc.set(new T.Vector3(o[0],o[1]-0.3,o[2]),new T.Vector3(0,-1,0)); const h=rc.intersectObjects(L.pickables.filter(m=>!m.userData.off&&m!==L.OM.mesh&&m.geometry.boundsTree),false).slice(0,1).map(q=>q.object.userData.key+' '+(o[1]-0.3-q.distance).toFixed(1)); out.push(JSON.stringify(st)+` 大網の頂上 ${o}（腹壁まで ${(L.wallTop(o[0],o[2])-o[1]).toFixed(1)}）その下：${h}　小腸の頂上 ${s}（腹壁まで ${(L.wallTop(s[0],s[2])-s[1]).toFixed(1)}）`); }
return out;
