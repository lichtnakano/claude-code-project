"""S状結腸間膜の内側アプローチ（2）面を切り出し、間引き、色・名前・陰をつける → pw_mi.npz、tube_mi.npz、hide_mi.json"""
import pathlib; ROOT=next(f'{d}/' for d in pathlib.Path(__file__).resolve().parents if (d/'all.sh').exists())      # このリポジトリの最上位（all.sh のある場所）
import sys,time,json,pickle,numpy as np
import bpy
B=ROOT; sys.path.insert(0,B)
import pelsdf as S
D=np.load(B+'med_fld.npz'); S.H=.12; S.LO=np.array([-4.8,-3.6,-6.2]); S.N=np.array(D['F'].shape); S.AX=[(S.LO[i]+S.H*np.arange(S.N[i])).astype('f4') for i in range(3)]
from pelsdf import *
import pelmesh; from pelmesh import iso,reduce,comps,compact,fnormal
from pelcol import kind,smooth,KEYS,fbm,lin,srgb,hx
from pelao import ao,tree
import geo
from scipy.ndimage import label
NV=int(sys.argv[1]) if len(sys.argv)>1 else 15000; t0=time.time(); F0,F,F1,W,G,deep=[D[k] for k in('F0','F','F1','W','G','deep')]
ch=(np.abs(F-F0)>.02)&(np.minimum(np.abs(F0),np.abs(F))<.45); lb,k=label(ch); sz=np.bincount(lb.ravel()); ch&=sz[lb]>60; DD=(distance_transform_edt(~ch)*H).astype('f4')
V,T=iso(F); inb=lambda P,m=.13:((P>LO+m)&(P<LO+H*(N-1)-m)).all(1); d=samp(DD,V); T=T[((d[T]<1.0)&inb(V)[T]).all(1)]; V,T,_=compact(V,T); l=comps(T,len(V)); c=np.bincount(l[T[:,0]]); T=T[c[l[T[:,0]]]>400]; V,T,_=compact(V,T); print('切り出し',len(V),V.min(0).round(1),V.max(0).round(1),'%.1fs'%(time.time()-t0))
C0,R0=np.array([3.2,3.,2.]),7.
P,Q,Nn=reduce(V,T,NV,C0,R0); src=open(B+'pelpatch.py').read(); a=src.index('def unfold'); b=src.index('P=unfold(P,Q)'); exec(src[a:b]); P=unfold(P,Q); Nn=fnormal(F,P,Nn)
E_=np.linalg.norm(P[Q]-P[np.roll(Q,1,1)],axis=2).max(1); print('間引き後',len(P),len(Q),'辺 中央 %.2f 95%% %.2f 最大 %.2f'%(np.median(E_),np.quantile(E_,.95),E_.max()))
np.savez(B+'med_mesh.npz',V=P,F=Q,N=Nn,DDv=samp(DD,P)); 
# 外す三角形：骨盤の面（pv_m）と、後腹膜の格子
M=np.load(B+'pv_m.npz'); rm=(samp(DD,M['V'])<.22)&inb(M['V'],0); R=np.load(B+'ret18.npz'); rv=R['ret.V']; rr=(samp(DD,rv)<.22)&inb(rv,0); np.savez(B+'med_rm.npz',rm=rm,rr=rr,DDm=samp(DD,M['V'])); print('外す点 骨盤',rm.sum(),'後腹膜',rr.sum(),'%.1fs'%(time.time()-t0))

# ================= 色と名前 =================
LM={'rpf':('後腹膜下筋膜（腎筋膜前葉の続き）','Retroperitoneal (anterior renal) fascia'),'mrf':('結腸間膜の背側面（剥離した面）','Dorsal surface of the mesocolon (dissected)'),'msl':('S状結腸間膜（内側の腹膜）','Sigmoid mesocolon, medial leaf'),
 'aob':('腹部大動脈（分岐部。筋膜の下）','Abdominal aorta (under fascia)'),'cal':('左の総腸骨動脈（筋膜の下）','Left common iliac artery (under fascia)'),'cvl':('左の総腸骨静脈（筋膜の下）','Left common iliac vein (under fascia)'),'eal':('左の外腸骨動脈（筋膜の下）','Left external iliac artery (under fascia)'),'pml':('左の大腰筋（筋膜の下）','Left psoas major (under fascia)'),'crc':('剥離の外側端（疎性結合組織）','Lateral limit of the dissection (areolar tissue)'),'prm':('岬角（下腹神経前筋膜の下）','Sacral promontory (under prehypogastric fascia)')}
KM=KEYS+[k for k in LM if k not in KEYS]; pv=pickle.load(open(B+'med_ves.pkl','rb')); K6=D['K']; from scipy.interpolate import PchipInterpolator as PC1; CC=[PC1(K6[:,0],K6[:,i]) for i in range(1,7)]
def cls(P):
    g=samp(G,P); f0=samp(F0,P); w=samp(W,P); fd=samp(deep,P); x,y,z=P.T; xr,yr,xb,yb,xc,yc=[c(np.clip(z,-4.2,11.5)) for c in CC]
    # 間膜のくさび：断面で、尾根から結腸への線より下（背側）が天井、上が内側の腹膜
    ux,uy=xc-xr,yc-yr; L=np.hypot(ux,uy)+1e-6; s=((x-xr)*uy-(y-yr)*ux)/L         # 正：線の背側・外側
    return g,f0,w,fd,s,xr,yr,xb,yb,xc,yc
def colour(P,Nn):
    g,f0,w,fd,s,xr,yr,xb,yb,xc,yc=cls(P); x,y,z=P.T; n1,n2,n3=fbm(P,3.0,3),fbm(P,1.2,9),fbm(P,.5,21); n=len(P)
    # もとの面の色：後腹膜（z<0.9）と骨盤の面から、近い点の色
    RV,RC=R['ret.V'],R['ret.C']; u=RC.max(1)>1e-3; t1=cKDTree(RV[u]); t2=cKDTree(M['V']); near=lambda t,C:(lambda d,i:(C[i]/(d[:,:,None]+.05)**2).sum(1)/(1/(d+.05)**2).sum(1)[:,None])(*t.query(P,k=4)); lb=lin(M['C'].astype(float)); wz=sm(.75,1.35,z)[:,None]; base=near(t1,RC[u])*(1-wz)+near(t2,lb)*wz
    lab=np.array(['ret']*n,dtype=object); _,i=t2.query(P); mz=(z>1.1)&(np.abs(f0)<.06); lab[mz]=np.array(KEYS,dtype=object)[M['L'][i[mz]]]; c=base.copy(); mix=lambda c,h,w:c+(lin(hx(h))-c)*np.clip(w,0,1)[:,None]
    # 床：筋膜の下の脂肪・筋・血管が透ける
    fl=(np.abs(fd)<.16)&(f0<-.06)&(np.abs(fd)<=np.abs(w)+.02); cf=np.tile(lin(hx(0xdcae86)),(n,1)); cf=mix(cf,0xe6bd78,.30+.42*n1); cf=mix(cf,0xc07a64,.55*sm(3.6,4.6,x)*sm(-1.5,-.2,z)*(.7+.3*n2)); nm=np.array(['rpf']*n,dtype=object); nm[(x>3.7)&(z>-1.5)]='pml'
    dv={k:pts_d(v,P) for k,v in pv['ves'].items()}
    for k,h,a,t in(('ivc',0x7f7ba0,.5,'rpf'),('civL',0x7480b4,.86,'cvl'),('eivL',0x7480b4,.6,'rpf'),('aor',0xd27a66,.74,'aob'),('ciaR',0xd27a66,.6,'rpf'),('ciaL',0xd27a66,.82,'cal'),('eiaL',0xd27a66,.66,'eal')): q=dv[k]; cf=mix(cf,h,a*np.exp(-(np.maximum(q-.06,0)/.15)**2)); nm[(q<.16)&(k!='ciaR')&(k!='ivc')&(k!='eivL')]=t
    nm[(z>6.6)&(z<8.6)&(x<2.0)&(nm=='rpf')]='prm'; cf=mix(cf,0xf2dfcb,.16+.20*np.clip(n3+.2,0,1)); cf*=(1+.05*n2)[:,None]             # 筋膜の白み
    # 間膜：天井は脂肪と細かい血管、内側は腹膜におおわれた脂肪
    wd=(np.abs(w)<.2)&(f0>-.10); wd|=(np.abs(w)<np.abs(fd))&(np.abs(w)<np.abs(f0)); roof=s>0.02; cr=np.tile(lin(hx(0xe3b063)),(n,1)); cr=mix(cr,0xd98f62,.28+.30*n2); cr=mix(cr,0xf0dcc0,.18+.25*np.clip(n3,0,1)); dq=samp(D['dv'],P); th=sm(.3,1.1,dq)*sm(-1.2,.6,z); cl=np.tile(lin(hx(0xe7ad5a)),(n,1)); cl=mix(cl,0xdc9f86,.18+.62*th+.12*n1); q=sm(-.12,.14,s)[:,None]; cw=cl*(1-q)+cr*q
    wf=(fl*1.)[:,None]; ww=(wd*1.)[:,None]; Kc=np.where(ww>0,cw,np.where(wf>0,cf,base)); lab[fl]=nm[fl]; lab[wd]='msl'; lab[wd&roof]='mrf'
    crotch=np.exp(-((np.abs(w)+np.abs(fd))/.55)**2)*(f0<.35)*(g>.15); Kc=mix(Kc,0xf3e6d6,.62*crotch); lab[(crotch>.45)]='crc'
    # 切開縁：断面の白み。内側の切開線と、尾根の腹側
    e1=np.exp(-((g+.02)/.10)**2)*(f0>-.42)*(f0<.12)*(z<9.6)*(x<1.2); e2=np.exp(-(np.maximum(np.hypot(x-xr-.02,y-yr-.47)-.06,0)/.09)**2)*sm(-1.2,-.9,z)*sm(8.8,8.5,z); ed=np.maximum(e1,e2); Kc=mix(Kc,0xf3ddca,.78*ed); lab[ed>.5]='cute'
    return Kc,lab,fl,wd
def pts_d(q,P): c=curve(np.asarray(q)[:,:3],step=.1); return Pts(c,np.interp(np.linspace(0,1,len(c)),np.linspace(0,1,len(q)),np.asarray(q)[:,3])).d(P,far=1.6,k=6)
C,lab,fl,wd=colour(P,Nn); C=np.stack([smooth(C[:,[i]],Q,len(P),1)[:,0] for i in range(3)],1); C=np.clip(srgb(np.clip(C,0,1)),0,255); L=np.array([KM.index(k) for k in lab],'u1')
u,k=np.unique(L,return_counts=True); print({KM[i]:int(j) for i,j in zip(u,k)})
lk=np.array([{'rpf':'side','pml':'psfa','mrf':'afat','msl':'ret','aob':'eiaL','cal':'eiaL','cvl':'eivL','eal':'eiaL','crc':'afat','prm':'psac'}.get(q,q) for q in lab]); Kd=kind(P,Nn,np.array([KEYS.index(q) for q in lk]),None); th_=sm(.3,1.1,samp(D['dv'],P))*sm(-1.2,.6,P[:,2]); Kd[wd,0]=np.where(lab[wd]=='msl',1-.6*th_[wd],1.); Kd[wd,1]=.05; Kd[fl,1]=.10; Kd[fl,0]=np.maximum(Kd[fl,0],.55); Kd=smooth(Kd,Q,len(P))
# ---- 吊り上げたS状結腸の中心線（app の SIG と同じ表。陰と、付け根の確認に使う） ----
SGP=[[9.3,1.5,5.9],[9.25,2.5,6.25],[9.15,3.6,6.3],[9.0,4.7,6.05],[8.8,5.8,5.6],[8.5,6.9,5.05],[8.15,7.9,4.5],[7.75,8.75,4.1],[7.3,9.35,4.1],[6.95,9.6,4.75],[6.8,9.55,5.6],[6.7,9.4,6.5],[6.45,9.05,7.4],[6.05,8.45,8.2],[5.55,7.65,8.9],[5.05,6.75,9.5],[4.55,5.75,10.0],[4.1,4.7,10.4],[3.7,3.65,10.75],[3.35,2.6,11.0],[3.1,1.5,11.2],[2.95,.45,11.35],[2.75,-.6,11.55],[2.45,-1.55,11.8],[2.1,-2.4,12.15],[1.55,-3.2,12.75],[.7,-4,13.7]]
import pelwtube as TW; sg=curve(np.array(SGP),step=.4); print('S状結腸の長さ %.1f'%np.linalg.norm(np.diff(sg,axis=0),axis=1).sum()); sV,sF=TW.mesh(sg,np.full(len(sg),1.38),12)
json.dump(SGP,open(B+'med_sig.json','w'))
keepM=M['F'][~rm[M['F']].any(1)]; keepR=R['ret.F'][~rr[R['ret.F']].any(1)&(R['ret.V'][R['ret.F']][:,:,2].min(1)<.9)]
ex=[(P,Q),(M['V'],keepM),(R['ret.V'],keepR),(sV,sF),(geo.P('colD'),geo.I('colD'))]
exec(open(B+'med_tube.py').read())                                        # 管 → tube_mi.npz。陰にも効かせる
tr=tree(ex+tm_); a=ao(P,Nn,tr); a=1-(1-a)*sm(-.02,.25,np.maximum(samp(DD,P)*0+.3,0)); dm=samp(DD,M['V']); near_=inb(M['V'],0); j=np.where(~rm&near_&(dm<2.6))[0]; aj=ao(M['V'][j],M['N'][j],tr); w_=sm(1.2,2.6,dm[j]); aj=aj*(1-w_)+M['ao'][j]*w_; tz=np.clip((M['V'][j,2]-.9)/3.4,0,1); aj=1-(1-aj)*tz*tz*(3-2*tz); ok=np.abs(aj-M['ao'][j])>.03; j,aj=j[ok],aj[ok]
fz=np.where(np.abs(samp(F0,P))<.05,sm(.0,1.2,samp(DD,P)),0); a=a*(1-fz)+np.where(P[:,2]<.9,1.,a)*fz                   # もとの後腹膜（陰を焼き込んでいない）との境で、明るさの段を作らない
ve=np.load(B+'ves_m.npz'); vk=(samp(DD,ve['P'])>.24)|~inb(ve['P'],0)
np.savez(B+'pw_mi.npz',V=P,F=Q,N=Nn,C=C,L=L,K=Kd,ao=a,rm=rm,rr=rr,vk=vk,ji=j,ja=aj); json.dump([[k,*LM[k]] for k in KM[len(KEYS):]],open(B+'med_lab.json','w'),ensure_ascii=False); print('陰 中央 %.2f'%np.median(a),'直す点',len(j),'%.1fs'%(time.time()-t0))
