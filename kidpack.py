"""腎臓（BodyParts3D, CC BY-SA 2.1 JP）を本モデルへ入れる： 隣接臓器の圧痕 → 間引き（各 2,500 点）→ src/lx.json の kidL・kidR を置き換える"""
import pathlib; ROOT=next(f'{d}/' for d in pathlib.Path(__file__).resolve().parents if (d/'all.sh').exists())      # このリポジトリの最上位（all.sh のある場所）
import sys; sys.argv=['x']; sys.path.insert(0,ROOT)
import numpy as np, json, base64
import bpy
from kidfit import field, app, B
from scipy.sparse import coo_matrix, diags
Z=np.load(B+'kid/fit.npz'); NB={'kidL':['spleen','colD','psL','adrL','stom','panc'],'kidR':['liver','colA','colT','duod','psR','adrR']}; new={}
enc=lambda a: base64.b64encode(np.ascontiguousarray(a).tobytes()).decode()
def decimate(V,F,nv):
    me=bpy.data.meshes.new('k'); me.from_pydata(V.tolist(),[],F.tolist()); me.validate(); ob=bpy.data.objects.new('k',me); bpy.context.collection.objects.link(ob); bpy.context.view_layer.objects.active=ob
    m=ob.modifiers.new('d','DECIMATE'); m.ratio=min(1,nv/len(me.vertices)); m.use_collapse_triangulate=True; bpy.ops.object.modifier_apply(modifier='d'); me=ob.data; me.calc_loop_triangles()
    P=np.empty(len(me.vertices)*3); me.vertices.foreach_get('co',P); T=np.empty(len(me.loop_triangles)*3,np.int32); me.loop_triangles.foreach_get('vertices',T); return P.reshape(-1,3),T.reshape(-1,3)
for k in('kidL','kidR'):
    V,F=Z[k+'.V'].copy(),Z[k+'.F'].astype(int); n=len(V); e=np.vstack([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]); A=coo_matrix((np.ones(2*len(e)),(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]])),shape=(n,n)).tocsr(); A.data[:]=1; W=diags(1/np.asarray(A.sum(1)).ravel())@A
    for _ in range(6): V=V+.5*(W@V-V); V=V-.53*(W@V-V)*1.0                                  # 階段状の細かい凹凸だけをならす（体積は保つ）
    T=[(m,field(m,V.min(0)-1,V.max(0)+1,.2)) for m in NB[k]]; D=np.zeros_like(V); h=.05
    for it in range(14):
        P=V+D; d=np.zeros_like(V)
        for m,g in T:
            s=g(P); q=s<.04
            if q.any(): G=np.stack([(g(P[q]+np.eye(3)[a]*h)-g(P[q]-np.eye(3)[a]*h))/(2*h) for a in range(3)],1); G/=np.linalg.norm(G,axis=1)[:,None]+1e-6; d[q]+=G*(.04-s[q])[:,None]
        D=D+d
        if it<12:
            for _ in range(3): D=D*.4+(W@D)*.6
    P=V+D; print(k,'圧痕の深さ 最大 %.2f cm'%np.linalg.norm(D,axis=1).max(),'残る重なり',[(m,round(float(-np.minimum(0,g(P)).min()),2)) for m,g in T])
    P,F=decimate(P,F,2500); vol=np.einsum('ij,ij->i',P[F[:,0]],np.cross(P[F[:,1]],P[F[:,2]])).sum()/6; F=F if vol>0 else F[:,::-1]
    ed=np.sort(np.vstack([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]),axis=1); u,c=np.unique(ed,axis=0,return_counts=True); L=np.linalg.svd(P-P.mean(0),full_matrices=False)[2]
    print('  間引き後',len(P),len(F),'体積 %.0f cm3'%abs(vol),'開いた辺',int((c!=2).sum()),'長さ×幅×厚さ',np.ptp((P-P.mean(0))@L.T,axis=0).round(1),'範囲',P.min(0).round(1),P.max(0).round(1)); new[k]=(P,F)
np.savez(B+'kid/new.npz',**{k+s:v for k,(P,F) in new.items() for s,v in(('.V',P),('.F',F))})
for f,sep in((B+'src/lx.json',(',',':')),):
    d=json.load(open(f))
    for k,(P,F) in new.items(): d[k]={'p':enc(np.round(P*100).astype('<i2')),'i':enc(F.astype('<u2')),'ao':enc(np.full(len(P),220,'u1'))}
    json.dump(d,open(f,'w'),separators=sep) if sep else json.dump(d,open(f,'w'))
