"""頂点の色と名前（男女共通の土台＋部品ごとの色）"""
import numpy as np, pickle, os
from pelsdf import *
hx=lambda h:np.array([(h>>16)&255,(h>>8)&255,h&255],float)
lin=lambda c:np.where(c/255<=.04045,c/255/12.92,((c/255+.055)/1.055)**2.4); srgb=lambda l:255*np.where(l<=.0031308,l*12.92,1.055*np.maximum(l,1e-9)**(1/2.4)-.055)
def noise(P,wl,seed):
    r=np.random.default_rng(seed); g=r.standard_normal((64,64,64)); return map_coordinates(g,(np.asarray(P)/wl+31.3).T,order=1,mode='wrap')
def fbm(P,wl,seed): return (noise(P,wl,seed)+.5*noise(P,wl/2.1,seed+1)+.25*noise(P,wl/4.3,seed+2))/1.4
# 名前 → (日本語, 英語)
LAB={'wall':('腹壁（壁側腹膜）','Parietal peritoneum'),'ret':('後腹膜（壁側腹膜）','Posterior parietal peritoneum'),'psoas':('腹膜越しに腸腰筋（腸骨窩）','Iliopsoas (under peritoneum)'),'prom':('岬角（腹膜越し）','Sacral promontory (under peritoneum)'),
 'side':('骨盤側壁（腹膜）','Pelvic sidewall'),'pvf':('膀胱傍窩','Paravesical fossa'),'prf':('直腸傍窩','Pararectal fossa'),'blad':('膀胱（腹膜におおわれた頂部・後面）','Urinary bladder (under peritoneum)'),'tvf':('膀胱横ひだ','Transverse vesical fold'),
 'svf':('膀胱上窩','Supravesical fossa'),'mif':('内側鼠径窩（Hesselbach三角）','Medial inguinal fossa (Hesselbach triangle)'),'lif':('外側鼠径窩','Lateral inguinal fossa'),'median':('正中臍ひだ（尿膜管索）','Median umbilical fold'),
 'rect':('直腸','Rectum'),'rvp':('直腸膀胱窩','Rectovesical pouch'),'pod':('ダグラス窩（直腸子宮窩）','Pouch of Douglas (rectouterine pouch)'),'vup':('膀胱子宮窩','Vesicouterine pouch'),'uter':('子宮体部','Body of uterus'),'fund':('子宮底','Fundus of uterus'),'cerv':('子宮頸部・後壁（子宮円環 torus uterinus）','Cervix, posterior surface (torus uterinus)'),'bowel':('S状結腸間膜の根部','Root of sigmoid mesocolon')}
_s=lambda j,e:{'L':('左'+j,'Left '+e),'R':('右'+j,'Right '+e)}
for k,j,e in (('lat','の外側臍ひだ（下腹壁動静脈）','lateral umbilical fold (inferior epigastric vessels)'),('medial','の内側臍ひだ（臍動脈索）','medial umbilical fold (obliterated umbilical artery)'),('ure','の尿管（腹膜越し）','ureter (under peritoneum)'),('gon','の精巣動静脈（腹膜越し）','testicular vessels (under peritoneum)'),('vas','の精管（腹膜越し）','ductus deferens (under peritoneum)'),('ring','の内鼠径輪','deep inguinal ring'),
 ('eia','の外腸骨動脈（腹膜越し）','external iliac artery (under peritoneum)'),('eiv','の外腸骨静脈（腹膜越し）','external iliac vein (under peritoneum)'),('iia','の内腸骨動脈（腹膜越し）','internal iliac artery (under peritoneum)'),('sgf','の直腸膀胱ひだ（仙骨性器ひだ）','rectovesical (sacrogenital) fold'),
 ('tube','の卵管','uterine tube'),('ampu','の卵管膨大部','ampulla of uterine tube'),('ov','の卵巣','ovary'),('ovl','の卵巣固有靱帯','ovarian ligament'),('rl','の子宮円索（円靱帯）','round ligament of uterus'),('ip','の卵巣提索（骨盤漏斗靱帯）','suspensory ligament of ovary (infundibulopelvic lig.)'),('usl','の仙骨子宮靱帯','uterosacral ligament'),('bl','の子宮広間膜','broad ligament'),('ovf','の卵巣窩','ovarian fossa')):
    for s,v in _s(j,e).items(): LAB[k+s]=v
# 腹膜を開いた視野で出てくる層（tools/pelwin_*.py）
LAB|={'tfas':('横筋筋膜・腹横筋（腹膜前腔の前壁）','Transversalis fascia and transversus abdominis'),'rabd':('腹直筋の後面','Rectus abdominis, posterior surface'),'hesm':('Hesselbach三角の横筋筋膜（直接ヘルニアの出る所）','Hesselbach triangle, transversalis fascia'),'coop':('Cooper靱帯（恥骨櫛靱帯）','Cooper (pectineal) ligament'),'pubb':('恥骨上枝','Superior pubic ramus'),'iptr':('腸恥靱帯（iliopubic tract）','Iliopubic tract'),
 'psfa':('腸腰筋（腸骨筋膜におおわれる）','Iliopsoas (under iliac fascia)'),'obin':('内閉鎖筋','Obturator internus'),'drng':('内鼠径輪（深鼠径輪）','Deep inguinal ring'),'frng':('大腿輪','Femoral ring'),'retz':('膀胱前腔（Retzius腔）の脂肪','Fat of the retropubic (Retzius) space'),'pfat':('腹膜前脂肪','Preperitoneal fat'),'blad2':('膀胱（腹膜前腔の側）','Urinary bladder (extraperitoneal side)'),'flap':('めくった腹膜','Reflected peritoneum'),'cute':('腹膜の切開縁','Cut edge of peritoneum'),
 'card':('基靱帯','Cardinal (Mackenrodt) ligament'),'prsp':('直腸側腔','Pararectal space'),'pvsp':('膀胱側腔','Paravesical space'),'sfat':('骨盤側壁の脂肪','Fat of the pelvic sidewall'),'mleaf':('広間膜の後葉（内側葉）','Medial (posterior) leaf of broad ligament'),'levt':('肛門挙筋','Levator ani'),
 'psac':('仙骨前筋膜・前縦靱帯','Presacral fascia and anterior longitudinal ligament'),'disc':('第5腰椎・第1仙椎間の椎間板（岬角）','L5–S1 disc (sacral promontory)'),'afat':('腹膜後の疎性結合組織・脂肪','Retroperitoneal areolar tissue')}
KEYS=list(LAB)
# 部品の色と、効かせる強さ、にじむ幅
PC={'lat':(0xb8706c,.30,.35),'medial':(0xe6b878,.72,.3),'median':(0xd88e7a,.7,.12),'ure':(0xe9c9ad,.35,.2),'gon':(0x96667a,.5,.14),'vas':(0xf4e8d8,.7,.12),'ring':(0xb07468,.35,.35),'eia':(0xd68a74,.45,.3),'eiv':(0x84749a,.42,.33),'iia':(0xcf8a76,.3,.25),'sgf':(0xe6b8a2,.45,.25),'tvf':(0xe9c3ab,.35,.25),'rect':(0xcf9282,.75,.35),
 'uter':(0xc87874,.95,.35),'tube':(0xc9736e,.9,.14),'ampu':(0xc56a68,.9,.16),'ovl':(0xecc9b4,.8,.12),'rl':(0xe2a492,.8,.16),'ip':(0xcf9a8c,.55,.25),'usl':(0xe6bcaa,.7,.32),'bl':(0xcd857c,.55,.4),
 'coop':(0xeee6d8,.95,.2),'iptr':(0xe9d9c6,.8,.2),'drng':(0x34100c,.94,.13),'frng':(0xd9a258,.6,.25),'pfat':(0xe4b256,.9,.14),'flap':(0xc98a72,.9,.12),'card':(0xe2bc9c,.7,.25),'disc':(0xeae0cc,.7,.3),'mleaf':(0xd9a08a,.6,.2)}
RC=dict(np.load(B+'ret16.npz')); _u=RC['ret.C'].max(1)>1e-3; RC['ret.V'],RC['ret.C']=RC['ret.V'][_u],RC['ret.C'][_u]          # 後腹膜の格子には、使われていない点（色 0）がある
_rt=cKDTree(RC['ret.V']); _wt=cKDTree(RC['wall.V'])
def colour(V,N,sex,parts,fname=None):
    n=len(V); x,y,z=V.T; ax=np.abs(x); wy=wallY(x,z); dw=(wy-y)/np.sqrt(1+np.minimum(np.gradient(wy)*0,1)); ante=sm(1.6,.3,dw)*sm(-.3,.25,-N[:,1])          # 前腹壁
    c=np.tile(lin(hx(0xdca088)),(n,1)); mix=lambda h,w: c+(lin(hx(h))-c)*np.asarray(w)[:,None]
    n1,n2=fbm(V,3.2,3),fbm(V,1.3,9)
    fat=np.clip(.5+.42*n1,0,1); pel=sm(8.5,11,z)*sm(5.6,4.6,ax)
    c=mix(0xe3b074,.42*fat*(1-ante))                                                       # 腹膜の下の脂肪（黄み）
    il=sm(3.6,5.2,ax)*sm(3,6,z)*(1-ante)*sm(-.5,1.5,y); c=mix(0xb9695a,il*(.30+.12*n2))      # 腸腰筋の赤み
    lab=np.array(['side']*n,dtype=object); lab[(ax>4.7)&(y>.4)]='psoas'; lab[(z<7.2)&(ax<4.7)]='ret'; lab[(z>=7.0)&(z<10.6)&(ax<2.6)&(y>-2.6)]='prom'
    lab[(z>10.6)&(y<-2.6)]='prf'; lab[(z>14.8)&(y>=-.3)&(ax>2.2)]='pvf'
    # 前腹壁：腹横筋の走行にそう、ごく淡い縞（腹膜越しの筋束）
    d,_=dlig(x,z); st=np.sin((d*3.1+.7*n2+.35*n1)*2.2)*sm(3.4,5.0,ax)*sm(8,3,d)*sm(3,6,z)
    cw=np.tile(lin(hx(0xe0ada0)),(n,1)); w=sm(1.5,6,z)[:,None]; cw=cw*(1-w)+w*lin(hx(0xd79a88)); sv=sm(3.9,2.2,ax)*sm(9,14,z); cw=cw+(lin(hx(0xd8a26c))-cw)*(.45*sv*np.clip(.6+.5*n1,0,1))[:,None]; cw=cw*(1+.10*st+.05*n2)[:,None]
    c=c*(1-ante[:,None])+cw*ante[:,None]; L=ante>.5; lab[L]='wall'
    zf=np.interp(z,[1.6,4,8,11.5,14,15.7,17],[.55,1.1,2.05,2.95,3.55,3.9,4.0]); xl=np.interp(z,IEA[::-1,2],IEA[::-1,0]); lab[L&(ax<zf)&(z>9)]='svf'; lab[L&(ax>=zf)&(ax<xl+.1)&(d<4.6)&(z>8)]='mif'; lab[L&(ax>=xl+.1)&(d<2.6)&(z>9.5)]='lif'
    # 膀胱
    bl=((0,2.0,19.1),(3.1,2.9,1.75)) if sex=='f' else ((0,.55,18.75),(3.35,3.6,2.95)); db=ellip(V,*bl); w=sm(1.05,.1,db)*(1-ante); c=mix(0xe6bb9e,.8*w); lab[(w>.42)]='blad'
    if sex=='m': lab[(z>16.1)&(y<-2.6)&(ax<1.9)&(w<.6)]='rvp'
    # 部品
    best=np.full(n,9.); 
    for name,Q,R,wd in parts:
        o=Pts(Q,R); dd=o.d(V,far=1.4,k=5); k=name[:-1] if name[-1] in 'LR' else name; h,a,s=PC[k]; w=a*np.exp(-(np.maximum(dd,0)/s)**2); c=mix(h,w); m=(dd<wd)&(dd-wd<best); best[m]=(dd-wd)[m]; lab[m]=name
    if sex=='m': lab[(((z>16.5)&(N[:,2]<-.45))|((z>16.1)&(N[:,1]>.3)))&(y<-1.9)&(y>-4.7)&(ax<2.1)]='rvp'                                  # 直腸膀胱窩の底：膀胱の後面と直腸の前面の間の、頭側を向いた所
    for name,Q,R,wd in parts:
        if name[:-1]=='ring' and sex=='m': lab[np.linalg.norm(V-np.asarray(Q)[0],axis=1)<.5]=name
    if sex=='f': _g=dict(globals()); _g.update({'name_':fname or sex,'V':V,'N':N,'c':c,'lab':lab,'x':x,'y':y,'z':z,'ax':ax,'n1':n1,'n2':n2,'parts':parts}); exec(open(B+'pelfcol.py').read(),_g)
    if os.path.exists(B+f'win_{fname}.pkl'): _g=dict(globals()); _g.update({'name_':fname,'V':V,'N':N,'c':c,'lab':lab,'x':x,'y':y,'z':z,'ax':ax,'n1':n1,'n2':n2,'parts':parts}); exec(open(B+'pelwcol.py').read(),_g); c=_g['c']
    c=c*(1+.05*n2+.03*n1)[:,None]
    # 頭側の縁：となりの腹壁・後腹膜の色にあわせる
    w=sm(3.4,.8,z)[:,None]; near=lambda t,C: (lambda d,i: (d[:,0],(C[i]/(d[:,:,None]+.05)**2).sum(1)/(1/(d+.05)**2).sum(1)[:,None]))(*t.query(V,k=4))          # 近い4点の色
    dr,cr=near(_rt,RC['ret.C']); dq,cq=near(_wt,RC['wall.C']); u=(dr**3/(dr**3+dq**3+1e-9))[:,None]; c=c*(1-w)+(cr*(1-u)+cq*u)*w          # 腹壁と後腹膜のうち、近い方の色
    return np.clip(srgb(np.clip(c,0,1)),0,255),np.array([KEYS.index(k) for k in lab],'u1')
def kind(V,N,lab,ante):
    """頂点ごとの質感の重み： 0 腹膜の下の脂肪（黄色い小葉）　1 筋・腱膜の線維　2 毛細血管"""
    k=np.array([KEYS[q] for q in lab]); b=np.array([q[:-1] if q[-1] in 'LR' and q!='uter' else q for q in k]); T={}
    F0=dict(wall=.25,svf=.75,mif=.55,lif=.35,median=.25,medial=.95,lat=.35,blad=.35,tvf=.5,pvf=.6,prf=.9,rect=.35,rvp=.7,pod=.95,vup=.6,ret=.5,prom=.55,psoas=.45,side=.6,sgf=.7,eia=.15,eiv=.12,iia=.3,ure=.35,gon=.3,vas=.2,ring=.3,tfas=.3,rabd=.12,hesm=.3,coop=.05,pubb=.1,iptr=.1,psfa=.2,obin=.1,drng=.35,frng=.8,retz=1,pfat=1,blad2=.5,flap=.8,cute=.1,card=.6,prsp=1,pvsp=1,sfat=1,mleaf=.4,levt=.1,psac=.45,disc=.05,afat=.9,uter=0,fund=0,cerv=.08,tube=0,ampu=0,ov=0,ovl=0,rl=.12,ip=.5,usl=.3,bl=.4,ovf=.5)
    F1=dict(tfas=1,rabd=1,hesm=.7,coop=.8,iptr=.9,psfa=.9,obin=1,drng=.6,card=.7,levt=.9,psac=.7,disc=.8,pubb=.2,wall=1,mif=.75,lif=.9,svf=.15,lat=.5,psoas=.14,ring=.4,rl=.5,usl=.55,ovl=.6,median=.3,sgf=.35)
    F2=dict(tfas=.5,rabd=.3,hesm=.6,coop=.15,pubb=.3,iptr=.2,psfa=.35,obin=.2,retz=.6,pfat=.5,blad2=.8,flap=.7,card=.8,prsp=.6,pvsp=.6,sfat=.6,mleaf=.9,psac=.8,disc=.3,afat=.6,blad=.8,tvf=.7,svf=.6,uter=.45,fund=.45,cerv=.6,bl=1,tube=.9,ampu=1,pod=.8,rect=.5,side=.6,prf=.7,pvf=.7,ip=.7,medial=.35,median=.8,wall=.35,psoas=.4,prom=.7,ret=.5,usl=.5,rl=.5,ov=.12)
    K=np.stack([np.array([F.get(q,.4 if i!=1 else 0) for q in b]) for i,F in enumerate((F0,F1,F2))],1); x,y,z=V.T; K[:,1]*=np.where(b=='wall',sm(1.2,2.8,np.abs(x))*sm(2,5,z),1)
    return K
def smooth(K,F,n,it=4):
    e=np.vstack([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]); 
    for _ in range(it): S=K.copy(); w=np.ones(n); np.add.at(S,e[:,0],K[e[:,1]]); np.add.at(w,e[:,0],1); np.add.at(S,e[:,1],K[e[:,0]]); np.add.at(w,e[:,1],1); K=S/w[:,None]
    return K
if __name__=='__main__':
    import sys; import bpy; from pelmesh import fnormal; SEX=sys.argv[1]; D=np.load(B+f'pv_{SEX}_raw.npz'); parts=pickle.load(open(B+f'parts_{SEX}.pkl','rb')); F=np.load(B+f'fld_{SEX}.npz')['F']; V=D['V'].astype(float); N=fnormal(F,V,D['N'])
    C,Lb=colour(V,N,SEX,parts); K=smooth(kind(V,N,Lb,None),D['F'],len(V)); np.savez(B+f'pv_{SEX}.npz',V=V,F=D['F'],N=N,C=C,L=Lb,K=K); print(SEX,len(V),{KEYS[k]:int(v) for k,v in zip(*np.unique(Lb,return_counts=True))})
