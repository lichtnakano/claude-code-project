"""腹膜の下を走る管： python peltube.py m|f → tube_<性別>.npz（中心線・半径）。間引いた後の面のいちばん近い点へ寄せ、わずかに盛り上がる高さに置く"""
import sys,json,numpy as np
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from pelsdf import *
SEX=sys.argv[1]; D=np.load(B+f'pv_{SEX}.npz'); tr=BVHTree.FromPolygons(D['V'].tolist(),D['F'].tolist()); out=[]
def near(P):
    H=[tr.find_nearest(Vector(a)) for a in P]; return np.array([h[0] for h in H],float),np.array([h[1] for h in H],float)
def along(P,it=5,sg=2.6):                                   # なめらかにしては面へ寄せ直す（寄せる先がとなりの面へ飛んで、管が折れ曲がるのを防ぐ）
    for _ in range(it): P=near(gaussian_filter(P,(sg,0),mode='nearest'))[0]
    return P
def relax(C,lim=9.,it=80):                                  # 折れ曲がりの角だけを丸める（点の間隔は約 0.1 cm。端は動かさない）
    C=C.copy()
    for _ in range(it):
        d=np.diff(C,axis=0); d/=np.maximum(np.linalg.norm(d,axis=1),1e-6)[:,None]; a=np.degrees(np.arccos(np.clip((d[1:]*d[:-1]).sum(1),-1,1))); b=np.r_[False,a>lim,False]
        if not b.any(): break
        b|=np.r_[b[1:],False]|np.r_[False,b[:-1]]; b[[0,-1]]=False; M=.5*C; M[1:-1]+=.25*(C[:-2]+C[2:]); C[b]=M[b]
    return C
def lay(key,path,r,prot,s=1,off=0.,tw=0.,dip=None):          # dip：この範囲（z0→z1 で沈み、z2→z3 で戻る）は腹膜の下へ隠す
    q=curve(np.asarray(path,float)*[s,1,1],step=.12); u=np.linspace(0,1,len(q)); T=np.gradient(q,axis=0); T/=np.linalg.norm(T,axis=1)[:,None]; P=along(near(q)[0]); N=near(P)[1]
    N=gaussian_filter(N,(4,0),mode='nearest'); N/=np.linalg.norm(N,axis=1)[:,None]; bn=np.cross(T,N); w=off+tw*np.sin(u*len(q)*.12*2.1)
    if np.any(w): P=along(P+bn*np.reshape(w,(-1,1)),2,1.6)   # 並んで走る血管は、横へずらしてもう一度面へ寄せる
    r_=np.interp(u,np.linspace(0,1,len(np.atleast_1d(r))),np.atleast_1d(r)); h=(prot-1)*r_; en=sm(0,.05,u)*sm(1,.95,u); h=h*en-(1-en)*1.3*r_
    if dip: c_=sm(dip[0],dip[1],P[:,2])*sm(dip[3],dip[2],P[:,2]); h=h*(1-c_)-1.25*r_*c_
    C=gaussian_filter(P+N*h[:,None],(1.6,0),mode='nearest')
    for q in range(5):                                      # 角を丸めては、凸の稜（腸骨血管の隆起など）で沈んだ所・谷で浮いた所を、決めた高さへ戻す
        if q<4: C=relax(C,12.,20)
        c,n=near(C); g=((C-c)*n).sum(1); d=gaussian_filter((h-g)*(np.abs(h-g)<.6),.8,mode='nearest'); n=gaussian_filter(n,(2,0),mode='nearest'); n/=np.linalg.norm(n,axis=1)[:,None]; C=C+n*d[:,None]
    C=relax(C,24.,30)
    m=np.linalg.norm(np.diff(C,axis=0),axis=1).sum(); k=max(6,int(m/.22)); v=np.linspace(0,1,k); l=np.r_[0,np.cumsum(np.linalg.norm(np.diff(C,axis=0),axis=1))]; l/=l[-1]
    out.append((key,np.stack([np.interp(v,l,C[:,i]) for i in range(3)],1),np.interp(v,l,r_)))
for s in(1,-1):
    S='L' if s>0 else 'R'
    lay('ure'+S,URE[URE[:,2]>.5],[.15,.18,.19,.17],.5,s,dip=(4.5,5.2,6.9,7.5) if s>0 else None)          # 左尿管は、S状結腸間膜の根部（左総腸骨動脈の分かれ目）で間膜の後ろへ入る
    lay('iea'+S,IEA[2:-1],[.12,.11,.08],.26,s,.09); lay('iev'+S,IEA[2:-1],[.11,.1,.07],.2,s,-.12)
    if SEX=='m': lay('vas'+S,VAS,[.13,.135,.14,.15],.62,s); lay('tesA'+S,GON[GON[:,2]>.5],[.07,.08,.08],.34,s,.1,.05); lay('tesV'+S,GON[GON[:,2]>.5],[.12,.13,.11],.26,s,-.1,.06)
np.savez(B+f'tube_{SEX}.npz',keys=np.array([o[0] for o in out]),**{o[0]+'|C':o[1] for o in out},**{o[0]+'|r':o[2] for o in out}); print(SEX,'管',len(out),'点',sum(len(o[1]) for o in out))
