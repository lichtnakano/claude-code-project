# 内側アプローチの視野に出てくる血管・神経・尿管（med_patch.py から exec する）
TB=TW.TB; TB|={'xmi':['下腸間膜動脈（IMA）','Inferior mesenteric artery',0xc9705e,1],'xsr':['上直腸動脈','Superior rectal artery',0xc9705e,1],'xlc':['左結腸動脈（腹膜越し）','Left colic artery (under peritoneum)',0xcf8668,0],'xsm':['辺縁動脈（腹膜越し）','Marginal artery (under peritoneum)',0xcf8668,0],'xiw':['下腸間膜静脈（IMV）','Inferior mesenteric vein',0x6b7499,3],'xgv':['左の精巣静脈（筋膜の下）','Left testicular vein',0x7f7fa6,3],'xga':['左の精巣動脈（筋膜の下）','Left testicular artery',0xc56e5c,1],'xus':['左の尿管','Left ureter',0xe6b698,2],
 'xps':['腰内臓神経（大動脈の前面を下る枝）','Lumbar splanchnic nerves',0xf2e4b4,2],'xh8':['左の下腹神経','Left hypogastric nerve',0xf2e4b4,2],'xh9':['右の下腹神経','Right hypogastric nerve',0xf2e4b4,2]}
TB|={'xsa%d'%i:['S状結腸動脈（腹膜越し）','Sigmoid arteries (under peritoneum)',0xcf8668,0] for i in range(4)}; TB|={'xpp%d'%i:['上下腹神経叢','Superior hypogastric plexus',0xf2e4b4,2] for i in range(8)}; TB|={'xps%d'%i:TB['xps'] for i in range(4)}; TB|={'xar%d'%i:['剥離層の疎性結合組織','Areolar tissue of the dissection plane',0xf1e2d0,2] for i in range(40)}
Lm=TW.Lay((P,Q),(np.vstack([M['V'],R['ret.V']+0.]),np.vstack([M['F'],R['ret.F'][(R['ret.V'][R['ret.F']][:,:,2].min(1)<.9)]+len(M['V'])])),G); put=Lm.put
rid=lambda zs,dx=0.,dy=0.:[(float(CC[0](z))+dx,float(CC[1](z))+dy,z) for z in zs]
# 下腸間膜動脈：大動脈の前面から出て、持ち上げた間膜の縁に入る。根部の約2 cm はまわりの組織を外した形
ima=[(.80,3.25,-2.2),(.98,3.75,-2.0),(1.32,4.12,-1.62),(1.78,4.42,-1.15)]+rid([-.4,.5,1.4],-.06,-.12); put('xmi',ima,[.235,.215,.205,.2],[1,.9,.85],1,snap=[(0,0),(.5,0),(.68,.9),(1,1)],ends=(0,0))
sra=[ima[-1]]+rid([2.2,3.4,4.8,6.2,7.4,8.4,9.2],-.05,-.10); put('xsr',sra,[.2,.19,.175,.165],.85,1,ends=(0,1))
put('xiw',[(4.6,4.7,6.3),(4.95,4.75,5.0),(4.95,4.7,3.5),(4.75,4.55,2.0),(4.4,4.2,.6),(4.0,3.6,-.7),(3.65,2.8,-1.8),(3.35,2.1,-2.7)],[.14,.17,.18,.18],.72,1,wig=.04)
for k_,r_ in(('xsa0',.10),('xsa1',.105),('xsa2',.10),('xsa3',.09),('xlc',.11),('xsm',.075)): put(k_,D['V_'+k_],[r_,r_*.95,r_*.8],.46,1,wig=.03,ends=(1,1) if k_=='xsm' else (0,1))
# 尿管と精巣動静脈：後腹膜下筋膜のすぐ下
put('xus',URL_:=[(3.05,.45,-2.3),(2.98,.8,-1.2),(2.95,1.05,0),(2.88,1.4,1),(2.85,1.7,2),(2.85,1.88,3),(2.9,1.9,4),(2.95,1.78,5),(3.02,1.5,6),(3.12,1.0,7),(3.2,.4,7.9)],[.19,.2,.21,.2],1.0,1,wig=.035)
put('xgv',[(2.75,2.8,-2.5),(3.05,2.7,-2.1),(3.65,2.35,-1),(4.02,2.12,0),(4.3,1.93,1),(4.53,1.75,2),(4.65,1.6,3),(4.77,1.5,4),(4.9,1.4,5),(5.08,1.2,6),(5.25,1.0,7)],[.14,.135,.13],.85,1,wig=.04)
put('xga',[(2.5,2.7,-2.3),(3.1,2.4,-1.3),(3.65,2.05,-.2),(3.95,1.85,.9),(4.2,1.65,2),(4.35,1.5,3),(4.45,1.4,4),(4.6,1.3,5),(4.8,1.1,6)],[.07,.065],1.2,1,wig=.09)
# 大動脈前面の神経 → 上下腹神経叢（岬角より頭側で分かれる）→ 左右の下腹神経
put('xps0',[(1.52,3.1,-2.7),(1.6,3.15,-1.6),(1.55,3.2,-.4),(1.35,3.2,.8),(1.05,2.95,2.0),(.85,2.7,3.0)],[.06,.075,.08],1.9,1,wig=.05,ends=(1,0)); put('xps1',[(.30,3.8,-1.5),(.30,3.95,-.4),(.38,3.95,.8),(.42,3.4,1.9),(.42,2.85,2.9)],[.06,.075,.08],1.9,1,wig=.05,ends=(1,0)); put('xps2',[(1.0,3.7,-1.2),(1.0,3.85,-.2),(.95,3.7,.9),(.8,3.2,1.9),(.65,2.8,2.9)],[.05,.055,.06],2.1,1,wig=.06,ends=(1,0))
SPm=[[(.85,2.7,3.0),(.95,2.5,3.8),(.9,2.2,4.7),(.72,1.75,5.7),(.52,1.4,6.5)],[(.42,2.85,2.9),(.25,2.5,3.8),(.25,2.1,4.7),(.38,1.7,5.7),(.50,1.4,6.45)],[(.65,2.8,2.9),(.6,2.5,3.8),(.55,2.1,4.8),(.5,1.7,5.7),(.51,1.4,6.45)],[(.9,2.55,3.6),(.6,2.3,4.2),(.3,2.1,4.7)],[(.27,2.4,3.9),(.55,2.15,4.6),(.85,2.05,5.0)],[(.8,1.95,5.2),(.6,1.8,5.5),(.42,1.65,5.8)]]
for i,q in enumerate(SPm): put('xpp%d'%i,q,[.075,.08,.09] if i<3 else [.045,.05,.045],2.0,1,wig=.03,ends=(0,0))
put('xh8',[(.51,1.4,6.4),(.72,1.15,7.1),(1.02,.8,7.8),(1.4,.2,8.6),(1.8,-.6,9.3),(2.1,-1.5,10.0)],[.11,.105,.1],[2.0,1.8,1.6],1,wig=.04,ends=(0,1)); put('xh9',[(.5,1.4,6.4),(.28,1.2,7.0),(-.05,1.0,7.6),(-.4,.75,8.3),(-.75,.3,9.1)],[.1,.1],[2.0,1.5,.6],1,wig=.04,ends=(0,1))
nk=[q[0] for q in Lm.out if q[0][:3] in('xps','xpp') or q[0] in('xh8','xh9')]; Lm.over(nk,1.0,4)
for _ in range(2): Lm.relax(nk,14.,30)
_T={q[0]:q for q in Lm.out}
for a_,b_ in(('xps0','xpp0'),('xps1','xpp1'),('xps2','xpp2')): _T[a_][1][-1]=_T[b_][1][0]
for a_ in('xpp0','xpp1','xpp2'): _T[a_][1][-1]=_T['xh8'][1][0]
_T['xh9'][1][0]=_T['xh8'][1][0]
def tie(k,a,b):
    C=_T[k][1]; u=np.linspace(0,1,len(C))
    for e,ks,w in((0,a,(1-u)**1.4),(-1,b,u**1.4)): E=np.vstack([_T[q][1] for q in ks]); C+=(E[np.linalg.norm(E-C[e],axis=1).argmin()]-C[e])*w[:,None]
tie('xpp3',['xpp0'],['xpp1']); tie('xpp4',['xpp1'],['xpp0']); tie('xpp5',['xpp0'],['xpp1'])
# 下腸間膜動脈〜上直腸動脈：尾根の背内側に沿わせ、直径の約6割を間膜に埋める（最も近い面へ寄せると、脂肪の起伏で表と裏を行き来して折れ曲がる）
def ridge(C,r,z0,bury=.25,e=np.array([-.62,-.78,0.])):
    z=C[:,2]; a=sm(z0,z0+.9,z); q=np.c_[[float(CC[0](v)) for v in z],[float(CC[1](v)) for v in z],z]; t_=np.linspace(-.35,.75,45); S=np.stack([samp(F,q+e*t) for t in t_],1); T=np.array([t_[np.argmax(S[i]>bury*r[i])] if (S[i]>bury*r[i]).any() else .3 for i in range(len(q))]); T=gaussian_filter(T,3.,mode='nearest')
    Q=gaussian_filter(q+e*T[:,None],(2.2,0),mode='nearest'); return C*(1-a[:,None])+Q*a[:,None]
_a,_b=_T['xmi'],_T['xsr']; _c=np.vstack([_a[1],_b[1][1:]]); _r=np.r_[_a[2],_b[2][1:]]; _z=np.linspace(_b[1][0][2],9.15,len(_b[1])); _c[len(_a[1])-1:,2]=_z; _c=ridge(_c,_r,-1.0); _c=gaussian_filter(_c,(1.2,0),mode='nearest'); _e=sm(8.3,9.1,_c[:,2]); _c[:,1]-=.42*_e; _T['xmi'][1][:]=_c[:len(_a[1])]; _T['xsr'][1][:]=_c[len(_a[1])-1:]
# 剥離層の疎性結合組織：天井と床の間に張る細い線維
from mathutils import Vector
rg=np.random.default_rng(8); k_=0
for z in np.linspace(-1.5,7.6,34):
    z+=rg.uniform(-.15,.15); xb,yb=float(CC[2](z)),float(CC[3](z)); o=None
    for back in np.arange(.2,2.2,.1):                      # 天井と床の角から内側へ、すき間が決めた高さになる所を探す
        q=Vector((xb-back,yb+.35+back*.45,z)); u_=Lm.tr.ray_cast(q,Vector((.25,1,0)).normalized(),3)[0]; d_=Lm.tr.ray_cast(q,Vector((0,-1,0)),3)[0]
        if u_ is not None and d_ is not None and (u_-d_).length>rg.uniform(.28,.75) and samp(F,np.array([q]))[0]>.05: o=q; break
    if o is None: continue
    dz=rg.uniform(-.25,.25); a_=Lm.tr.ray_cast(o,Vector((rg.uniform(.1,.5),1,dz)).normalized(),3)[0]; b_=Lm.tr.ray_cast(o,Vector((rg.uniform(-.2,.1),-1,-dz)).normalized(),3)[0]
    if a_ is None or b_ is None: continue
    a_,b_=np.array(a_),np.array(b_); m=(a_+b_)/2+np.array([rg.uniform(.03,.12),0,rg.uniform(-.06,.06)]); q=curve(np.array([a_+(a_-m)*.12,m,b_+(b_-m)*.12]),step=.1); u=np.linspace(-1,1,len(q)); Lm.out.append(('xar%d'%k_,q,.011+.034*np.abs(u)**2.5)); k_+=1
Lm.relax([q[0] for q in Lm.out if q[0][:3]!='xar'],24.,40)
Lm.under(['xus','xgv','xga','xiw'],-.12,-.32)
# 管の端：切り口が見えないように、端の約1.2cm をなだらかに組織の中へ沈める
def sink(k,e,L=1.2,d=2.6):
    q=[i for i,t in enumerate(Lm.out) if t[0]==k][0]; k_,C,r=Lm.out[q]; C=C.copy(); l=np.r_[0,np.cumsum(np.linalg.norm(np.diff(C,axis=0),axis=1))]; l=l if e==0 else l[-1]-l; w=sm(L,0,l); H=[Lm.tr.find_nearest(Vector(p)) for p in C]; c=np.array([h[0] for h in H],float); n=np.array([h[1] for h in H],float); n=gaussian_filter(n,(2,0),mode='nearest'); n/=np.linalg.norm(n,axis=1)[:,None]; h=((C-c)*n).sum(1); C=C+n*(np.minimum(0,-d*r-h)*w)[:,None]; Lm.out[q]=(k_,C,r)
for k,e in(('xiw',0),('xiw',1),('xgv',1),('xga',1),('xga',0),('xus',1),('xps0',0),('xps1',0),('xps2',0),('xh8',1),('xh9',1),('xsr',1)): sink(k,e)
o_=Lm.out; np.savez(B+'tube_mi.npz',keys=np.array([q[0] for q in o_]),**{q[0]+'|C':q[1] for q in o_},**{q[0]+'|r':q[2] for q in o_}); json.dump(['gonL','ureL','tesAL','tesVL'],open(B+'hide_mi.json','w')); json.dump([[k,*TB[k]] for k in dict.fromkeys(q[0] for q in o_)],open(B+'med_tb.json','w'),ensure_ascii=False); tm_=[TW.mesh(q[1],q[2]) for q in o_ if q[0][:3]!='xar']; print('管',len(o_),[q[0] for q in o_])
