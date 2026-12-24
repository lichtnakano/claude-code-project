"""LAP VIEW V15：挙上前の形への対応づけ、Rouvière 溝、胆嚢床、小網、AO。使い方: python calot2.py prep | bake0 | bake1"""
import pathlib; ROOT=next(f'{d}/' for d in pathlib.Path(__file__).resolve().parents if (d/'all.sh').exists())      # このリポジトリの最上位（all.sh のある場所）
import bpy, bmesh, sys, json, time, numpy as np
sys.path.insert(0,ROOT)
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from scipy.spatial import cKDTree
import field as F0
B=ROOT; A=lambda *p: np.array(p,float)
Z=np.load(B+'dump.npz'); mode=sys.argv[-1]
RS=[(-3.35,3.25),(-3.9,3.0),(-4.6,2.75),(-5.3,2.45),(-5.95,2.1)]                 # Rouvière 溝（x, y）：肝門の右端から右葉の下面を右・背側へ
def mesh_obj(k,V,F):
    me=bpy.data.meshes.new(k); me.from_pydata(np.asarray(V).tolist(),[],np.asarray(F).tolist()); me.update(); o=bpy.data.objects.new(k,me); bpy.context.scene.collection.objects.link(o); return o
def arrays(o): return np.array([v.co[:] for v in o.data.vertices]),np.array([p.vertices[:] for p in o.data.polygons])
def normals(V,F):
    n=np.zeros_like(V); f=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]])
    for i in range(3): np.add.at(n,F[:,i],f)
    return n/np.maximum(np.linalg.norm(n,axis=1),1e-9)[:,None]
bpy.ops.wm.read_factory_settings(use_empty=True)
if mode=='prep':
    out={}
    # ---- 肝：Rouvière 溝を刻む ----
    V,F=Z['liver.V'].astype(float),Z['liver.F']; t=BVHTree.FromPolygons(V.tolist(),F.tolist()); P=[]
    for x,y in RS: h=t.ray_cast(Vector((x,y,4)),Vector((0,0,-1))); P.append(np.array(h[0]))
    P=np.array(P); print('sulcus',P.round(2).tolist()); u=np.linspace(0,len(P)-1,60); C=np.stack([np.interp(u,np.arange(len(P)),P[:,i]) for i in range(3)],1)
    C=np.array([np.array(t.find_nearest(Vector(c))[0]) for c in C]); T=cKDTree(C)
    o=mesh_obj('liver',V,F); bm=bmesh.new(); bm.from_mesh(o.data)
    for it,rad in ((0,.75),(1,.42)):
        ed=[e for e in bm.edges if T.query(((e.verts[0].co+e.verts[1].co)/2)[:])[0]<rad]; bmesh.ops.subdivide_edges(bm,edges=ed,cuts=1,use_grid_fill=True); bmesh.ops.triangulate(bm,faces=[f for f in bm.faces if len(f.verts)>3])
    bm.normal_update(); bm.to_mesh(o.data); bm.free(); V,F=arrays(o); N=normals(V,F)
    d,i=T.query(V); s=i/59; fr=N@A(0,0,1); amp=np.sin(np.pi*np.clip(s*.92+.04,0,1))**.6*(.42+.1*np.sin(s*9)); on=(d<1.0)&(fr>-.1)
    dep=np.where(on,amp*np.exp(-(d/.17)**2)-.10*amp*np.exp(-((d-.42)/.17)**2),0); V=V-N*dep[:,None]; print('liver',len(V),len(F),'max depth',dep.max().round(2))
    out['liver.V']=V; out['liver.F']=F; out['sulcus']=C
    L=F0.liver(V); g0=Z['gb.V'].astype(float); gF=Z['gb.F']; g1=F0.gb(g0)
    # ---- 胆嚢床（胆嚢板）：頸部〜体部の下半を剥がした所 ----
    gs=F0.gbs(g0); S=np.linspace(.0,.56,16); LT=cKDTree(L); ax=[]
    tl=BVHTree.FromPolygons(L.tolist(),F.tolist())
    for q in S: c=g1[np.abs(gs-q)<.06].mean(0); p=tl.find_nearest(Vector(c+A(.25,0,-.5)))[0]; ax.append(np.array(p))
    ax=np.array(ax); q=np.linspace(0,len(ax)-1,60); ax=np.stack([np.interp(q,np.arange(len(ax)),ax[:,i]) for i in range(3)],1); d,i=cKDTree(ax).query(L); wd=.55+.35*(i/59)
    N1=normals(L,F); pl=(1-F0.sm(wd*.75,wd*1.2,d))*(N1@A(0,.3,1)>-.2); pl*=1-F0.sm(.9,1.0,i/59)*.6; out['plate']=pl; print('plate verts',(pl>.05).sum())
    # ---- 動きの対応：挙上後の座標 → 挙上前の座標（近くの臓器の動きを距離で重みづけ） ----
    C1=np.load(B+'calot_p1.npz'); org=[]
    for k,f,V0 in (('gb',F0.gb,g0),('liver',F0.liver,V),('stom',F0.bowel,Z['stom.V'].astype(float)),('duod',F0.bowel,Z['duod.V'].astype(float))): v1=f(V0); org.append((k,cKDTree(v1),V0-v1))
    fix=[]
    for k in ('pv','bd','chd','pha'): fix.append(C1[k+'.V'][::4])
    fx=cKDTree(np.vstack(fix))
    def back(Q,use=('gb','liver','stom','duod'),fixw=1.0,pw=1.6,eps=.03):
        num=np.zeros_like(Q); den=np.zeros(len(Q))
        for k,tr,ds in org:
            if k not in use: continue
            d,i=tr.query(Q,k=6); w=1/(d**2+1e-3); dd=(ds[i]*w[...,None]).sum(1)/w.sum(1)[:,None]; w=1/(d[:,0]**2+eps)**pw; num+=dd*w[:,None]; den+=w
        d,_=fx.query(Q); w=fixw/(np.maximum(0,d-.12)**2+eps)**pw; den+=w; return num/den[:,None]
    for k in ('cov','hdl','cysd','cysa','cnode'):
        q=C1[k+'.V']; ds=back(q); 
        if k not in('cov','hdl'):                                                         # 細い管：なめらかな変位にする
            for _ in range(12):
                F_=C1[k+'.F']; s_=np.zeros_like(ds); c_=np.zeros(len(ds))
                for a,b in ((0,1),(1,2),(2,0)): np.add.at(s_,F_[:,a],ds[F_[:,b]]); np.add.at(c_,F_[:,a],1)
                ds=.5*ds+.5*s_/np.maximum(c_,1)[:,None]
        out[k+'.V0']=q+ds; print(k,'shift max',np.linalg.norm(ds,axis=1).max().round(2))
    # ---- 肝胃間膜：新しい肝十二指腸間膜の左縁で切る。動きは肝と胃にあわせる ----
    lv,lf=Z['lomen.V'].astype(float),None
    import geo; lf=geo.I('lomen'); lv=geo.P('lomen'); XC=-.62                      # 右縁は x=XC の線できれいに切り、肝十二指腸間膜の中へ引き込む（自由縁が宙に浮かないように）
    vs=lv.tolist(); fs=[]; mid={}
    def cutp(a,b):
        k=(min(a,b),max(a,b))
        if k not in mid: t=(XC-lv[a][0])/(lv[b][0]-lv[a][0]); mid[k]=len(vs); vs.append((lv[a]+(lv[b]-lv[a])*t).tolist())
        return mid[k]
    for f in lf:
        g=lv[f][:,0]>=XC
        if g.all(): fs.append(tuple(f)); continue
        if not g.any(): continue
        q=[]
        for a,b in ((0,1),(1,2),(2,0)):
            if g[a]: q.append(int(f[a]))
            if g[a]!=g[b]: q.append(cutp(int(f[a]),int(f[b])))
        fs+=[(q[0],q[m],q[m+1]) for m in range(1,len(q)-1)]
    lv=np.array(vs); keep=np.array(fs); par=np.arange(len(lv))
    def root(a):
        while par[a]!=a: par[a]=par[par[a]]; a=par[a]
        return a
    for f in keep: a,b,c=map(root,f); par[b]=a; par[root(c)]=a
    r=np.array([root(f[0]) for f in keep]); keep=keep[r==np.bincount(r).argmax()]; u=np.unique(keep); mm=np.full(len(lv),-1); mm[u]=np.arange(len(u)); lv=lv[u]; keep=mm[keep]
    w=F0.sm(1.3,XC+.1,lv[:,0])[:,None]; tg=np.stack([np.full(len(lv),-.6),np.full(len(lv),3.95),np.clip(lv[:,2]*.9-1.1,-13.5,-9.7)],1); lv=lv*(1-w)+tg*w; print('lomen tris',len(lf),'->',len(keep),'verts',len(lv))
    org0=org; org=[]
    for k,f,V0 in (('liver',F0.liver,V),('stom',F0.bowel,Z['stom.V'].astype(float))): org.append((k,cKDTree(V0),f(V0)-V0))
    # 挙上後の形：肝・胃との付着部の動きを、膜の内側へなめらかに渡す（距離で混ぜると2枚の葉が別々に動き、折り重なって黒い筋になっていた）
    import scipy.sparse as sp
    from scipy.sparse.linalg import spsolve
    n_=len(lv); ed=np.unique(np.sort(np.vstack([keep[:,[0,1]],keep[:,[1,2]],keep[:,[2,0]]]),1),axis=0); W_=sp.coo_matrix((np.ones(len(ed)),(ed[:,0],ed[:,1])),shape=(n_,n_)); W_=(W_+W_.T).tocsr(); La=sp.diags(np.asarray(W_.sum(1)).ravel())-W_
    ks=[]; rh=np.zeros((n_,3))
    for k,tr,dd in org: d,i=tr.query(lv); w=3*np.exp(-(d/.4)**2); ks.append(w); rh+=w[:,None]*dd[i]
    M_=(La@La+sp.diags(ks[0]+ks[1]+3.0*(lv[:,0]<-.45)+1e-6)).tocsc(); ds=np.stack([spsolve(M_,rh[:,q]) for q in range(3)],1)
    out['lomen.V']=lv; out['lomen.F']=keep; out['lomen.V1']=lv+ds; print('lomen lift max',np.linalg.norm(ds,axis=1).max().round(2))
    # ---- 脂肪の色：胆嚢の近くは漿膜の色、肝の近くは被膜の色へ ----
    c1=C1['cov.V']; dg=cKDTree(g1).query(c1)[0]; dl=cKDTree(L).query(c1)[0]; base=A(0xdd,0xb0,0x62); hdc=A(0xe4,0xc4,0x86); gbc=A(0xb8,0xa8,0x7e); lvc=A(0x9a,0x62,0x5e)
    wx=F0.sm(-2.9,-1.9,c1[:,0])[:,None]; col=base*(1-wx)+hdc*wx; w=(1-F0.sm(.02,.42,dg))[:,None]*.85; col=col*(1-w)+gbc*w; w=(1-F0.sm(.0,.22,dl))[:,None]*.6; col=col*(1-w)+lvc*w; 
    def tint(P_,col):                                                         # 腹膜越しに、胆管は緑がかり、肝動脈は赤みを帯びて透ける
        for k,cc,r,a in (('bd',(0x9c,0xa0,0x62),.31,.5),('chd',(0x9c,0xa0,0x62),.31,.45),('pha',(0xb8,0x5c,0x44),.17,.34),('cha',(0xb8,0x5c,0x44),.2,.3)):
            d=cKDTree(C1[k+'.V']).query(P_)[0]; w=(a*np.exp(-(d/.26)**2))[:,None]; col=col*(1-w)+A(*cc)*w
        return col
    out['cov.C']=tint(c1,col); hv=C1['hdl.V']; out['hdl.C']=tint(hv,np.repeat(hdc[None],len(hv),0))
    np.savez(B+'calot_prep.npz',**out)
else:
    import geo
    Q=np.load(B+'calot_prep.npz'); C1=np.load(B+'calot_p1.npz'); t1=mode=='bake1'; T0=time.time()
    OCC=['stom','spleen','panc','duod','colA','colT','colD','colS','app','kidL','kidR','adrL','adrR','psL','psR']
    sc=bpy.context.scene; sc.render.engine='CYCLES'; sc.cycles.device='CPU'; sc.cycles.samples=48; sc.world=bpy.data.worlds.new('w'); sc.world.light_settings.distance=3.0
    mat=bpy.data.materials.new('m'); mat.use_nodes=True; ob={}
    def add(k,V,F,occ=True): o=mesh_obj(k,V,F); o.data.materials.append(mat); o.hide_render=not occ; ob[k]=o
    f=lambda k,V: (F0.liver(V) if k=='liver' else F0.gb(V) if k=='gb' else F0.bowel(V) if k in('stom','duod','colT','colA') else V) if t1 else V
    add('liver',f('liver',Q['liver.V']),Q['liver.F']); add('gb',f('gb',geo.P('gb')),geo.I('gb'))
    for k in OCC: add(k,f(k,geo.P(k)),geo.I(k))
    cu=bpy.data.curves.new('si','CURVE'); cu.dimensions='3D'; cu.bevel_depth=1.3; cu.bevel_resolution=3; sp=cu.splines.new('POLY'); si=np.array(geo.D['si'],float); si=F0.si(si) if t1 else si; sp.points.add(len(si)-1)
    for q,pt in zip(sp.points,si): q.co=(*pt,1)
    o=bpy.data.objects.new('si',cu); sc.collection.objects.link(o); o.data.materials.append(mat)
    if t1:
        for k in ('hdl','cysd','cysa','cnode'): add(k,C1[k+'.V'],C1[k+'.F'])
        add('cov',C1['cov.V'],C1['cov.F'],False); todo=[('liver',48),('gb',48),('stom',32),('duod',32),('colT',32),('hdl',48),('cysd',48),('cysa',48),('cnode',48),('cov',48)]
    else: todo=[('liver',48)]
    out={}
    for k,smp in todo:
        if k=='cov':
            for q in ('hdl','cysd','cysa','cnode'): ob[q].hide_render=True
            ob['cov'].hide_render=False
        sc.cycles.samples=smp; o=ob[k]; me=o.data; ca=me.color_attributes.new('ao','FLOAT_COLOR','POINT'); me.color_attributes.active_color=ca
        for q in bpy.context.selected_objects: q.select_set(False)
        bpy.context.view_layer.objects.active=o; o.select_set(True); bpy.ops.object.bake(type='AO',target='VERTEX_COLORS',margin=0)
        C=np.empty(len(me.vertices)*4,np.float32); ca.data.foreach_get('color',C); out[k]=.25+.75*np.clip(C[0::4],0,1); print(mode,k,len(out[k]),'mean',out[k].mean().round(2),round(time.time()-T0,1),flush=True)
    np.savez(B+f'calot_{mode}.npz',**out)
