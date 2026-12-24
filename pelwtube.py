"""展開した視野に出てくる血管・神経・精管などの管。pelpatch.py から呼ぶ： run(名前, 面の三角形の組) → tube_<名前>.npz と、陰の計算に使う管の三角形"""
import numpy as np, pickle, json
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from pelsdf import *
# 名前 → [日本語, 英語, 色, 質感（0 腹膜の下 1 血管 2 神経・靱帯・管）]
TB={'xia':['の外腸骨動脈','external iliac artery',0xc86f5c,1],'xiv':['の外腸骨静脈','external iliac vein',0x6b7499,3],'xea':['の下腹壁動脈','inferior epigastric artery',0xc4604e,1],'xev':['の下腹壁静脈','inferior epigastric vein',0x70789a,3],'xta':['の精巣動脈','testicular artery',0xc05c4c,1],'xtv':['の精巣静脈（蔓状静脈叢の続き）','testicular vein',0x8484a8,3],
 'xvd':['の精管','ductus deferens',0xf0dcc0,2],'xcm':['の corona mortis（死冠：下腹壁動脈と閉鎖動脈の吻合枝）','anastomosis between the inferior epigastric and obturator arteries',0xbe5244,1],'xgg':['の陰部大腿神経 陰部枝','genital branch of genitofemoral nerve',0xf2e4b4,2],'xgf':['の陰部大腿神経 大腿枝','femoral branch of genitofemoral nerve',0xf2e4b4,2],'xln':['の外側大腿皮神経','lateral femoral cutaneous nerve',0xf2e4b4,2],'xfn':['の大腿神経（腸骨筋膜の下）','femoral nerve (under iliac fascia)',0xe0b89a,2],
 'xob':['の閉鎖神経','obturator nerve',0xf4e8c2,2],'xoa':['の閉鎖動脈','obturator artery',0xc0584a,1],'xov':['の閉鎖静脈','obturator vein',0x70789a,3],'xur':['の尿管','ureter',0xedc7a6,2],'xut':['の子宮動脈','uterine artery',0xc65a48,1],'xuv':['の子宮静脈','uterine vein',0x70789a,3],'xii':['の内腸骨動脈','internal iliac artery',0xc4685a,1],'xin':['の内腸骨静脈','internal iliac vein',0x6b7499,3],'xum':['の臍動脈（閉塞部へ続く）','umbilical artery',0xcf7c6a,1],'xsv':['の上膀胱動脈','superior vesical artery',0xc4604e,1],'xci':['の総腸骨動脈','common iliac artery',0xc86f5c,1],'xcv':['の総腸骨静脈','common iliac vein',0x6b7499,3],
 'xhn':['の下腹神経','hypogastric nerve',0xf2e4b4,2],'xms':['正中仙骨動脈','Median sacral artery',0xc05a4a,1],'xmv':['正中仙骨静脈','Median sacral vein',0x70789a,3],'xls':['の外側仙骨静脈','lateral sacral vein',0x70789a,3],'xoo':['の卵巣動静脈（骨盤漏斗靱帯の中）','ovarian vessels (in the infundibulopelvic ligament)',0xc0645a,1]}
TB|={'xsh%d'%i:['上下腹神経叢','Superior hypogastric plexus',0xf2e4b4,2] for i in range(8)}
W=B; NUM=[0]
class Lay:
    def __init__(s,surf,base,G): s.tr=BVHTree.FromPolygons(surf[0].tolist(),surf[1].tolist()); s.tb=BVHTree.FromPolygons(base[0].tolist(),base[1].tolist()); s.G=G; s.out=[]; s.nm=[]
    def put(s,key,path,r,prot,sd=1,off=0.,tw=0.,snap=None,base=False,ends=(1,1),col=None,wig=0.):   # snap：面へ寄せる強さ（[u, 重み] の折れ線。0 なら書いた位置のまま宙を通る）
        q=curve(np.asarray(path,float)*[sd,1,1],step=.1) if not base else np.asarray(path,float); u=np.linspace(0,1,len(q)); T=np.gradient(q,axis=0); T/=np.linalg.norm(T,axis=1)[:,None]; tr=s.tb if base else s.tr
        def pr(a): 
            P=[];M=[]
            for v in a: c,n,_,_=tr.find_nearest(Vector(v)); P.append(c); M.append(n)
            return np.array(P,float),np.array(M,float)
        P,M=pr(q); M=gaussian_filter(M,(4,0),mode='nearest'); M/=np.linalg.norm(M,axis=1)[:,None]; bn=np.cross(T,M); l=np.r_[0,np.cumsum(np.linalg.norm(np.diff(q,axis=0),axis=1))]; w=off+tw*np.sin(l*2.1+NUM[0])+wig*np.sin(l*3.3+NUM[0]*1.7); NUM[0]+=1
        if np.any(w): P,_=pr(P+bn*np.reshape(w,(-1,1)))
        r_=np.interp(u,np.linspace(0,1,len(np.atleast_1d(r))),np.atleast_1d(r)); h=(np.interp(u,np.linspace(0,1,len(np.atleast_1d(prot))),np.atleast_1d(prot))-1)*r_; e0=sm(0,.05,u) if ends[0] else 1.; e1=sm(1,.95,u) if ends[1] else 1.; en=e0*e1; h=h*en-(1-en)*1.3*r_; C=P+M*h[:,None]
        if snap is not None: k=np.interp(u,*np.array(snap,float).T)[:,None]; C=C*k+(q+bn*np.reshape(w,(-1,1)))*(1-k)
        C=gaussian_filter(C,(3.2,0),mode='nearest'); m=np.linalg.norm(np.diff(C,axis=0),axis=1).sum(); k=max(6,int(m/.22)); v=np.linspace(0,1,k); C=np.stack([np.interp(v,u,C[:,i]) for i in range(3)],1); s.out.append((key,C,np.interp(v,u,r_))); return C
    def over(s,keys,m=1.05,it=5):                               # 面のふくらみ（脂肪・椎間板の縁）に埋もれた所を、面の上へ出す
        for q in range(len(s.out)):
            k,C,r=s.out[q]
            if k not in keys: continue
            for _ in range(it):
                H=[s.tr.find_nearest(Vector(p)) for p in C]; c=np.array([h[0] for h in H],float); n=np.array([h[1] for h in H],float); h=((C-c)*n).sum(1); d=np.maximum(0,m*r-h); 
                if d.max()<.01: break
                d=np.maximum.reduce([np.r_[d[1:],0]*.7,d,np.r_[0,d[:-1]]*.7]); n=gaussian_filter(n,(1.2,0),mode='nearest'); n/=np.linalg.norm(n,axis=1)[:,None]; C=C+n*d[:,None]
            s.out[q]=(k,C,r)
    def under(s,keys=None,a=.10,b=-.28,gap=.05):                 # 窓の外へ出た管を、残っている腹膜の下へもぐらせる
        for q in range(len(s.out)):
            k,C,r=s.out[q]
            if keys and k not in keys: continue
            for _ in range(3):
                g=samp(s.G,C); w=sm(a,b,g); H=[s.tb.find_nearest(Vector(p)) for p in C]; c=np.array([h[0] for h in H],float); n=np.array([h[1] for h in H],float); n=gaussian_filter(n,(2,0),mode='nearest'); n/=np.linalg.norm(n,axis=1)[:,None]
                h=((C-c)*n).sum(1); t=-(r+gap); d=np.minimum(0,(t-h)*w); d=np.minimum(gaussian_filter(d,1.2,mode='nearest'),d*(w>.98)); C=C+n*d[:,None]; s.out[q]=(k,C,r)
            for _ in range(2):                                                       # 切開縁の丸みの上に残らないように、いまの面からも沈める
                g=samp(s.G,C); w=sm(0,-.12,g); H=[s.tr.find_nearest(Vector(p)) for p in C]; c=np.array([h[0] for h in H],float); n=np.array([h[1] for h in H],float); h=((C-c)*n).sum(1); d=np.minimum(0,(-(r+.03)-h)*w); d=np.minimum(gaussian_filter(d,1.,mode='nearest'),d*(w>.98)); C=C+n*d[:,None]; s.out[q]=(k,C,r)
    def relax(s,keys=None,lim=26.,it=60):                      # 折れ曲がりの角だけを、となりの点へ寄せて丸める（端は動かさない）
        for q in range(len(s.out)):
            k,C,r=s.out[q]; C=C.copy()
            if keys and k not in keys: continue
            for _ in range(it):
                d=np.diff(C,axis=0); d/=np.maximum(np.linalg.norm(d,axis=1),1e-6)[:,None]; a=np.degrees(np.arccos(np.clip((d[1:]*d[:-1]).sum(1),-1,1))); b=np.r_[False,a>lim,False]
                if not b.any(): break
                b|=np.r_[b[1:],False]|np.r_[False,b[:-1]]; b[[0,-1]]=False; M=.5*C; M[1:-1]+=.25*(C[:-2]+C[2:]); C[b]=M[b]
            s.out[q]=(k,C,r)
    def rest(s,key,path,r,prot,sd,off=0.,tw=0.,g0=-.05):            # もとの管のうち、窓の外に残る部分（腹膜の下）
        q=curve(np.asarray(path,float)*[sd,1,1],step=.12); P=np.array([s.tb.find_nearest(Vector(a))[0] for a in q]); g=samp(s.G,P)<g0; e=np.flatnonzero(np.diff(np.r_[0,g.astype(int),0])); 
        if len(e)==0: s.nm.append(key); return
        a,b=max(zip(e[0::2],e[1::2]),key=lambda t:t[1]-t[0]); 
        if b-a<8: s.nm.append(key); return
        u0,u1=a/len(q),b/len(q); rr=np.interp(np.linspace(u0,u1,5),np.linspace(0,1,len(np.atleast_1d(r))),np.atleast_1d(r)); s.put(key,q[a:b],rr,prot,1,off,tw,base=True)
def mesh(C,r,k=8):
    T=np.gradient(C,axis=0); T/=np.linalg.norm(T,axis=1)[:,None]; a=np.cross(T,[.3,.9,.2]); a/=np.linalg.norm(a,axis=1)[:,None]; b=np.cross(T,a); ph=np.arange(k)/k*2*np.pi; V=(C[:,None]+(a[:,None]*np.cos(ph)[None,:,None]+b[:,None]*np.sin(ph)[None,:,None])*np.reshape(r,(-1,1,1))).reshape(-1,3); n=len(C); F=[]
    for i in range(n-1):
        for j in range(k): p,q=i*k+j,i*k+(j+1)%k; F+=[(p,q,p+k),(q,q+k,p+k)]
    return V,np.array(F)
def run(name,surf,base):
    from pelsdf import IEA,GON,VAS,URE
    G=pickle.load(open(B+f'win_{name}.pkl','rb'))['G'].astype('f4'); L=Lay(surf,base,G); g=dict(globals()); g.update(L=L,put=L.put,rest=L.rest,EX=pickle.load(open(B+f'extra_{name}.pkl','rb')),G=G); exec(open(B+f'pelwtube_{name[1]}.py').read(),g)
    L.relax(); o=L.out; np.savez(B+f'tube_{name}.npz',keys=np.array([q[0] for q in o]),**{q[0]+'|C':q[1] for q in o},**{q[0]+'|r':q[2] for q in o}); json.dump(L.nm+g.get('HIDE',[]),open(B+f'hide_{name}.json','w'))
    try: t=json.load(open(B+'peltb.json'))
    except Exception: t=[]
    used={q[0][:-1] if q[0][-1] in 'LR' and q[0][:-1] in TB else q[0] for q in o}; have={q[0]:q for q in t}; have.update({k:[k,*TB[k]] for k in used if k in TB}); json.dump([have[k] for k in have if k in TB],open(B+'peltb.json','w'),ensure_ascii=False)
    print('管',len(o),[q[0] for q in o],'隠す',L.nm); return [mesh(q[1],q[2]) for q in o]
