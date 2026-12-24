s=1; H8=lambda P,dx:[(x+dx,y,z) for x,y,z in P]
rest('ureR',URE[URE[:,2]>.5],[.15,.18,.19,.17],.5,-1)
yb=lambda x,z: float(L.tb.ray_cast(Vector((x,7.,z)),Vector((0,-1.,0)))[0][1])                     # もとの腹膜の高さ
# 大血管：右総腸骨動脈、左総腸骨静脈（岬角のすぐ頭側・左を斜めに横切る）、正中仙骨動静脈
put('xciR',[(-.2,3.2,3.4),(-.9,2.8,4.4),(-1.7,2.2,5.3),(-2.5,1.6,6.2),(-3.1,1.2,7.2)],[.5,.5,.46,.44],.5,s); put('xcvL',[(-.9,1.9,4.6),(-.2,1.8,5.2),(.7,1.6,5.8),(1.5,yb(1.5,6.3)-.8,6.3),(2.3,yb(2.3,6.8)-.95,6.8),(3.0,yb(3.0,7.3)-1.0,7.3)],[.6,.62,.6,.55],.35,s,snap=[(0,1),(.42,1),(.6,0),(1,0)])
put('xms',[(.22,1.5,4.95),(.05,1.8,5.6),(-.1,1.3,6.6),(-.2,.9,7.6),(-.15,.5,8.8),(-.25,-.2,10.0),(-.3,-1.4,11.2),(-.35,-2.4,12.1)],[.075,.07,.06],1.5,s,wig=.05); put('xmv',[(.05,1.55,5.05),(-.15,1.7,5.7),(-.35,1.3,6.6),(-.45,.9,7.6),(-.4,.5,8.8),(-.45,-.2,10.0),(-.55,-1.4,11.2),(-.6,-2.4,12.1)],[.11,.1,.09],1.35,s,wig=.05)
put('xlsR',[(-.41,.45,8.85),(-.66,.15,9.2),(-1.05,-.2,9.65),(-1.5,-.7,10.2),(-1.9,-1.2,10.8)],[.075,.08,.09],1.3,s,wig=.05,ends=(0,1))
# 上下腹神経叢 → 左右の下腹神経
SP=[[(-.35,2.8,3.9),(-.55,2.0,5.2),(-.75,1.5,6.4),(-.85,1.0,7.4)],[(.15,2.6,4.3),(-.05,1.9,5.4),(-.45,1.4,6.5),(-.8,1.0,7.4)],[(.95,2.75,3.8),(.65,2.4,4.6),(.38,1.8,5.6),(.1,1.3,6.7),(-.05,.9,7.6)],[(.25,2.7,3.9),(.1,2.3,4.7),(.05,1.8,5.7),(.1,1.35,6.6)],[(-.6,1.7,5.9),(-.25,1.5,6.3),(.1,1.35,6.7)],[(-.8,1.3,6.9),(-.45,1.1,7.2),(-.05,.95,7.5)]]
for i,q in enumerate(SP): put('xsh%d'%i,q,[.05,.055,.05] if i>2 else [.06,.07,.075],2.6 if i<3 else 2.2,s,wig=.04,ends=(1,0))
put('xhnR',[(-.85,1.0,7.35),(-1.15,.6,8.5),(-1.55,.0,9.7),(-1.95,-1.0,10.9),(-2.3,-2.0,12.0),(-2.7,-2.9,13.2)],[.075,.085,.08],[2.6,1.8,1.7,1.7],s,wig=.05,ends=(0,1)); put('xhnL',[(-.05,.95,7.55),(.05,.6,8.5),(.1,-.1,9.7),(.0,-1.2,10.9),(-.1,-2.2,11.9)],[.075,.08,.08],[2.6,1.8,1.7,1.7],s,wig=.04,ends=(0,1))

# 神経叢・正中仙骨動静脈は総腸骨静脈・動脈の前を越える：管どうしが重なる所を、前（腔の側）へ押し出す
def lift(keys,over,gap=.02):
    T={q[0]:q for q in L.out}
    for k in keys:
        _,C,r=T[k]; add=np.zeros(len(C)); nn=np.array([L.tr.find_nearest(Vector(p))[1] for p in C],float); nn=gaussian_filter(nn,(4,0),mode='nearest'); nn/=np.linalg.norm(nn,axis=1)[:,None]
        for o in over:
            _,D,R=T[o]
            for i,p in enumerate(C):
                for h in np.arange(0,1.5,.03):
                    q=p+nn[i]*h; j=np.linalg.norm(D-q,axis=1).argmin(); 
                    if np.linalg.norm(D[j]-q)>=R[j]+r[i]*.55+gap: break
                add[i]=max(add[i],h)
        w=np.maximum.reduce([np.r_[np.full(max(0,d),0.),add[:len(add)-d]] if d>=0 else np.r_[add[-d:],np.full(-d,0.)] for d in(-1,0,1)]); w=gaussian_filter(w,1.6,mode='nearest'); C+=nn*np.maximum(w,add*.96)[:,None]
lift(['xsh0','xsh1','xsh2','xsh3'],['xcvL','xciR']); lift(['xhnR'],['xciR']); L.over(['xsh0','xsh1','xsh2','xsh3','xsh4','xsh5','xhnR','xhnL','xms','xmv','xlsR']); lift(['xsh0','xsh1','xsh2','xsh3','xsh4','xsh5','xhnL'],['xms','xmv'],.03);
K_=[q[0] for q in L.out if q[0][:3] in('xsh','xhn','xms','xmv','xls')]
for _ in range(3): L.relax(K_,13.,40); L.over(K_,.95,2)          # 岬角の縁を越える所の折れ目を丸める
L.relax(K_,13.,25)
L.under(K_,.30,-.02); L.under(['xciR'],.10,-.28)
for q in range(len(L.out)):                                 # 左総腸骨静脈は、左の切開縁の下で切る（その先は腹膜の下で見えない）
    if L.out[q][0]=='xcvL': _,C_,r_=L.out[q]; k_=np.flatnonzero((samp(G,C_)>-.3)|(np.arange(len(C_))<len(C_)//2)); L.out[q]=('xcvL',C_[:k_.max()+1],r_[:k_.max()+1])
# 神経叢の下端と下腹神経の上端をつなぐ
_T={q[0]:q for q in L.out}
for a_,b_ in(('xsh0','xhnR'),('xsh1','xhnR'),('xsh2','xhnL')): _T[a_][1][-1]=_T[b_][1][0]; _T[a_][1][-2]=(_T[a_][1][-3]+_T[b_][1][0])/2
# 神経叢をつなぐ細い枝：両端をとなりの神経の上へ寄せる
def tie(k,a,b):
    C=_T[k][1]; u=np.linspace(0,1,len(C))
    for e,ks,w in((0,a,(1-u)**1.4),(-1,b,u**1.4)): D=np.vstack([_T[q][1] for q in ks]); C+=(D[np.linalg.norm(D-C[e],axis=1).argmin()]-C[e])*w[:,None]
tie('xsh4',['xsh0','xsh1'],['xsh2','xsh3']); tie('xsh5',['xhnR','xsh1','xsh0'],['xhnL','xsh2'])
