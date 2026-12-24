"""頭側へめくった大網の形（2）：布の形（om/sim.npz）へ、もとの大網の2葉（9,002 点）を写す。厚み・折り目の丸み・陰 → om/fit.npz、src/lx_om.json"""
import pathlib; ROOT=next(f'{d}/' for d in pathlib.Path(__file__).resolve().parents if (d/'all.sh').exists())      # このリポジトリの最上位（all.sh のある場所）
import sys,time; sys.path.insert(0,ROOT); import numpy as np, json, base64
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from scipy.spatial import Delaunay, cKDTree
from omcom import unfolder
from scipy.sparse import coo_matrix, diags
from scipy.interpolate import RegularGridInterpolator as RGI, PchipInterpolator
B=ROOT; t0=time.time(); d=json.load(open(B+'om/dump.json')); H=np.array(d['hang']).reshape(-1,3); F=np.array(d['idx']).reshape(-1,3); Z=np.load(B+'om/sim.npz'); V,Q,D,S=Z['V'],Z['Q'],Z['D'],Z['S']
sm=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((np.asarray(x,float)-a)/(b-a),0,1)); X2=lambda a,b:a[:,0]*b[:,1]-a[:,1]*b[:,0]
ZH=PchipInterpolator(Z['XE'],Z['ZH']); YH=PchipInterpolator(Z['XE'],Z['YH']); ZA=lambda x:np.interp(x,Z['ka'],Z['va']); TO=RGI((Z['X'],Z['Z']),Z['E'],bounds_error=False,fill_value=None); WT=RGI((Z['WX'],Z['WZ']),Z['WT'],bounds_error=False,fill_value=None)
def vnorm(V,F): f=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]); n=np.zeros_like(V); [np.add.at(n,F[:,q],f) for q in range(3)]; return n/(np.linalg.norm(n,axis=1)[:,None]+1e-12)
def adj(F,n): e=np.vstack([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]); A=coo_matrix((np.ones(2*len(e)),(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]])),shape=(n,n)).tocsr(); A.data[:]=1; return diags(1/np.maximum(1,np.asarray(A.sum(1)).ravel()))@A
n=len(H); N0=vnorm(H,F); s=H[:,2]-ZH(H[:,0]); tau=np.clip(.5-N0[:,1]/.5,0,1)                                      # 0：前葉（返すと臓器側）、1：後葉（返すと術者側）
WC=adj(D,len(V)); V=V+.35*(WC@V-V)*(S>.5)[:,None]; NC=vnorm(V,D); NC=NC if NC[:,1].mean()>0 else -NC
for _ in range(8): NC=NC*.4+(WC@NC)*.6; NC/=np.linalg.norm(NC,axis=1)[:,None]
# ---- もとの点 → 布の三角形（輪郭から少しはみ出す縁の点は、最も近い三角形から外挿する） ----
tri=Q[D]; ctr=tri.mean(1); T=cKDTree(ctr); P2=unfolder(H,N0)(H); bi=np.full(n,-1); bw=np.zeros((n,3)); best=np.full(n,1e9); _,cand=T.query(P2,k=24)
for c in range(24):
    t=Q[D[cand[:,c]]]; q=X2(t[:,1]-t[:,0],t[:,2]-t[:,0]); l1=X2(P2-t[:,0],t[:,2]-t[:,0])/q; l2=X2(t[:,1]-t[:,0],P2-t[:,0])/q; w=np.stack([1-l1-l2,l1,l2],1); o=np.maximum(0,-w).sum(1); m=o<best; best[m]=o[m]; bi[m]=cand[m,c]; bw[m]=w[m]
tv=D[bi]; wn=np.clip(bw,0,1); wn/=wn.sum(1)[:,None]; C=(V[tv]*wn[:,:,None]).sum(1); c2=(Q[tv]*wn[:,:,None]).sum(1); dl=P2-c2; ln=np.linalg.norm(dl,axis=1); out=ln>1e-6                                  # 輪郭の外の点は、縁から外向きに、もとの距離だけ延ばす
E1=Q[tv[:,1]]-Q[tv[:,0]]; Eb=Q[tv[:,2]]-Q[tv[:,0]]; q=X2(E1,Eb); a1=X2(dl,Eb)/q; a2=X2(E1,dl)/q; J=(V[tv[:,1]]-V[tv[:,0]])*a1[:,None]+(V[tv[:,2]]-V[tv[:,0]])*a2[:,None]; J/=np.linalg.norm(J,axis=1)[:,None]+1e-9; C[out]+=(J*np.minimum(ln,.5)[:,None])[out]
NN=(NC[tv]*wn[:,:,None]).sum(1); NN/=np.linalg.norm(NN,axis=1)[:,None]
e=np.sort(np.vstack([D[:,[0,1]],D[:,[1,2]],D[:,[2,0]]]),1); u,c=np.unique(e,axis=0,return_counts=True); rim=u[c==1]; rv=np.unique(rim); rv=rv[S[rv]>.5]; de=cKDTree(Q[rv]).query(P2)[0]; TH=.14+.22*sm(0,1.1,de)
P=C+NN*(TH*tau)[:,None]
# ---- 折り目：後葉（外側）は、結腸の表面からなめらかに立ち上がる丸い縁にする ----
yh=YH(H[:,0]); zh=ZH(H[:,0]); pr=PchipInterpolator([-.8,-.35,0,.18,.38,.7,1.05,1.4],np.array([[-.35,-.42],[.0,-.42],[.17,-.30],[.27,-.05],[.31,.25],[.22,.62],[.02,.92],[-.2,1.15]])); q=pr(np.clip(s,-.8,1.4)); O=np.stack([C[:,0],yh+q[:,1],zh+q[:,0]],1); be=sm(.45,1.4,s)*tau+(1-tau); hi=s>=0; P[hi]=(O*(1-be)[:,None]+P*be[:,None])[hi]
# ---- 折り返さずに残る部分：垂れた状態のまま。折り目へ向けて、2葉をいっしょに（同じ量だけ）結腸の表面へ下ろす ----
HK=RGI((Z['X'],Z['Z']),Z['hk'],bounds_error=False,fill_value=None); h=sm(-1.6,0,s); low=~hi; P[low]=np.stack([H[:,0],H[:,1]+h*np.clip(yh+.04-HK(H[:,[0,2]]),-1.6,.6),H[:,2]],1)[low]
g_=sm(-1.3,-.55,s)*tau*low; P=P*(1-g_)[:,None]+np.stack([H[:,0],yh+q[:,1],zh+np.where(s<-.8,s+.45,q[:,0])],1)*g_[:,None]                                    # 後葉の根もとは結腸の中へ沈め、表面とは急な角度で交わらせる（平行に近いと、境目が細かいぎざぎざになった）
W=adj(F,n); band=np.abs(s)<.75
# ---- 垂れた状態で縁が背側へ垂直に下がっていた所は、平面へ投影すると幅がなくなる。辺の長さが戻るまで、まわりごと押し広げる ----
E_=np.unique(np.sort(np.vstack([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]),1),axis=0); L0=np.linalg.norm(H[E_[:,0]]-H[E_[:,1]],axis=1); sq=np.zeros(n,bool); l=np.linalg.norm(P[E_[:,0]]-P[E_[:,1]],axis=1); k_=(l<.2*L0)&(np.minimum(s[E_[:,0]],s[E_[:,1]])>.8); sq[E_[k_].ravel()]=1; A_=adj(F,n)
for _ in range(2): sq|=(A_@sq.astype(float))>.3
sq&=s>.8; act=sq[E_].any(1); Ea,La=E_[act],L0[act]*.5; print('押し広げる点',sq.sum())
for it in range(160):
    v=P[Ea[:,1]]-P[Ea[:,0]]; l=np.linalg.norm(v,axis=1)+1e-9; c=np.where(l<La,(La-l)/l*.5,np.where(l>La*1.9,(La*1.9-l)/l*.5,0))[:,None]*v; mv=np.zeros_like(P); ct=np.zeros(n); np.add.at(mv,Ea[:,1],c); np.add.at(mv,Ea[:,0],-c); np.add.at(ct,Ea.ravel(),1); mv/=np.maximum(1,ct*.45)[:,None]; P[sq]+=mv[sq]
    if it%8==7: P[sq]+=.25*(A_@P-P)[sq]; y=TO(P[:,[0,2]])+.06; m=sq&(P[:,1]<y); P[m,1]=y[m]
for it in range(30):                                                                                                      # 臓器へのめり込み、つぶれ・裏返りをほどく
    a=(s>=0); q=P[:,[0,2]]; y=TO(q)+.05+.04*tau; m=a&(P[:,1]<y)&(q[:,1]>-19.5)&~((s<1.1)&(tau>.35)); P[m,1]=y[m]; fn=np.cross(P[F[:,1]]-P[F[:,0]],P[F[:,2]]-P[F[:,0]]); ar=np.linalg.norm(fn,axis=1); vn=vnorm(P,F); bad=((fn*vn[F].sum(1)).sum(1)<.35*ar)|(ar<.004); bad&=(s[F].min(1)>-1.6)
    if not bad.any(): break
    b=np.unique(F[bad]); P[b]+=.5*(W@P-P)[b]
P[:,1]=np.minimum(P[:,1],WT(P[:,[0,2]])-.45)
fn=np.cross(P[F[:,1]]-P[F[:,0]],P[F[:,2]]-P[F[:,0]]); L=np.linalg.norm(P[F]-P[np.roll(F,1,1)],axis=2); print('裏返り・つぶれ',int(bad.sum()),'反復',it,'辺 中央 %.2f 99%% %.2f 最大 %.2f'%(np.median(L),np.quantile(L,.99),L.max()),'範囲',P.min(0).round(1),P.max(0).round(1))
# ---- 2葉の交差：後葉から臓器側へ向かう光線が、すぐ下で前葉に当たるか ----
tr=BVHTree.FromPolygons(P.tolist(),F.tolist()); ov=tr.overlap(tr); fs=[set(map(int,t)) for t in F]; x=[(i,j) for i,j in ov if i<j and not fs[i]&fs[j]]; print('自分自身と交わる三角形の組',len(x),'場所',np.array([P[F[i]].mean(0) for i,_ in x[:400]]).mean(0).round(1) if x else '')
# ---- 陰 ----
src=open(B+'aoall.py',encoding='utf-8').read(); g={}; exec('import numpy as np\nfrom mathutils import Vector\n'+src[src.index('def normals('):src.index('PERI = [')],g)
Vs,Fs,k0=[P],[F],n
for k in('stom','colT','colA','colD','liver','gb','duod','spleen','ret'): v=np.array(d['o'][k]['p']).reshape(-1,3); f_=np.array(d['o'][k]['i']).reshape(-1,3); Vs.append(v); Fs.append(f_+k0); k0+=len(v)
a=g['ao'](P,F,BVHTree.FromPolygons(np.vstack(Vs).tolist(),np.vstack(Fs).tolist()),n=48); rt=(tau>.4)&(s<.55)&(s>-1.4); ok=(tau>.6)&(s>.55)&(s<1.2); T3=cKDTree(H[ok][:,[0]]); dd,ii=T3.query(H[rt][:,[0]],k=8); a[rt]=np.maximum(a[rt],a[ok][ii].mean(1)*.86); a=.5*a+.5*(W@a);          # 結腸に沈めた点の暗さを、見える縁へにじませない
print('陰 中央 %.2f 10%% %.2f'%(np.median(a),np.quantile(a,.1)),'%.1fs'%(time.time()-t0))
np.savez(B+'om/fit.npz',V=P,D=F,ao=a,s=s,tau=tau); enc=lambda a: base64.b64encode(np.ascontiguousarray(a).tobytes()).decode()
json.dump({'omf':{'q':enc(np.round(P*100).astype('<i2')),'ao':enc(np.clip(np.round((.25+.75*a)*255),0,255).astype('u1'))}},open(B+'src/lx_om.json','w'),separators=(',',':')); print('KB',len(open(B+'src/lx_om.json').read())//1024)
