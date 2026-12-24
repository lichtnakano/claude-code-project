"""骨盤の形を、ページに埋め込む形式（src/lx_pel.json）にまとめる"""
import pathlib; ROOT=next(f'{d}/' for d in pathlib.Path(__file__).resolve().parents if (d/'all.sh').exists())      # このリポジトリの最上位（all.sh のある場所）
import json,base64,numpy as np,os,sys
B=ROOT; sys.path.insert(0,B)
from pelcol import KEYS,LAB
enc=lambda a: base64.b64encode(np.ascontiguousarray(a).tobytes()).decode()
pos=lambda V: enc(np.round(np.asarray(V)*100).astype('<i2')); u8=lambda a: enc(np.clip(np.round(np.asarray(a)*255),0,255).astype('u1'))
def order(V,F):                                             # 頂点と三角形を空間順に並べ替え、差分にして gzip が効くようにする（サイズ削減）
    q=np.floor((V-V.min(0))/(np.ptp(V,axis=0).max()+1e-6)*1023).astype(np.int64); k=np.zeros(len(V),np.int64)
    for b in range(10):
        for a in range(3): k|=((q[:,a]>>b)&1)<<(3*b+a)
    o=np.argsort(k); r=np.empty(len(V),int); r[o]=np.arange(len(V)); F=r[F]; m=F.argmin(1); F=np.stack([F[np.arange(len(F)),(m+i)%3] for i in range(3)],1); return o,F[np.lexsort((F[:,2],F[:,1],F[:,0]))]
def mesh(f,k0='V'):
    D=np.load(B+f); V,F=D['V'],D['F']; o,F=order(V,F); assert len(V)<65536
    d={'p':pos(V[o]),'i':enc(F.astype('<u2')),'ao':u8(.22+.78*D['ao'][o]),'c':enc(np.clip(np.round(D['C'][o]),0,255).astype('u1'))}
    d['n']=enc(np.clip(np.round(D['N'][o]*127),-127,127).astype('i1'))
    if 'K' in D: d['k']=u8(D['K'][o])
    if 'L' in D: d['l']=enc(D['L'][o].astype('u1'))
    for k in '12':                                          # 子宮を動かした形：動く（または陰が変わる）頂点だけの、差と法線と陰
        if 'V'+k not in D: continue
        m=(np.linalg.norm(D['V'+k]-V,axis=1)>.012)|(np.abs(D['ao'+k]-D['ao'])>.02); j=np.where(m[o])[0]; v=o[j]
        d['m'+k]={'i':enc(j.astype('<u2')),'d':enc(np.round((D['V'+k][v]-V[v])*1000).clip(-32000,32000).astype('<i2')),'n':enc(np.clip(np.round(D['N'+k][v]*127),-127,127).astype('i1')),'ao':u8(.22+.78*D['ao'+k][v])}; print('  形',k,'頂点',len(j))
    return d
out={'pel':{'lab':[[k,*LAB[k]] for k in KEYS]}}; import pickle,glob
bits=lambda m: enc(np.packbits(np.asarray(m,bool),bitorder='little'))
def ribbons(f): Z=np.load(f); return {'vp':pos(Z['P']),'vn':enc(np.round(Z['N']*127).astype('i1')),'vr':enc(np.clip(np.round(Z['R']*2000),1,255).astype('u1')),'vs':enc(Z['S'].astype('<u2')),'vk':enc(Z['K'].astype('u1'))}
def tubes(f): Z=np.load(f); return [[str(k),pos(Z[f'{k}|C']),[int(round(v*1000)) for v in Z[f'{k}|r'][::6]]] for k in Z['keys']]
def rig(a,b):                                               # 卵管の端（位置と向き）a → b の剛体の動き（行列、列優先）
    f=lambda t:(t[-1],(t[-1]-t[-9])/np.linalg.norm(t[-1]-t[-9])); (e0,d0),(e1,d1)=f(a),f(b); v=np.cross(d0,d1); c=d0@d1; K=np.array([[0,-v[2],v[1]],[v[2],0,-v[0]],[-v[1],v[0],0]]); R=np.eye(3)+K+K@K/(1+c); M=np.eye(4); M[:3,:3]=R; M[:3,3]=e1-R@e0; return [round(float(x),5) for x in M.T.ravel()]
for q in 'mf':
    D=np.load(B+f'pv_{q}.npz'); out['pv'+q.upper()]=mesh(f'pv_{q}.npz'); out['ve'+q.upper()]=ribbons(B+f'ves_{q}.npz'); out['pel']['tube_'+q]=tubes(B+f'tube_{q}.npz'); o,Fo=order(D['V'],D['F'])
    for f in sorted(glob.glob(B+f'pw_{q}?.npz')):           # 視野を展開した形
        n=f[-6:-4]; Z=np.load(f); out['pw_'+n]=mesh(f'pw_{n}.npz'); io=np.empty(len(o),int); io[o]=np.arange(len(o)); X={'rm':bits(Z['rm'][o][Fo].any(1)),'vk':bits(Z['vk']),'ji':enc(io[Z['ji']].astype('<u2')),'ja':u8(.22+.78*Z['ja'])}
        if os.path.exists(B+f'ves_{n}.npz'): out['ve_'+n]=ribbons(B+f'ves_{n}.npz')
        if os.path.exists(B+f'tube_{n}.npz'): out['pel']['tube_'+n]=tubes(B+f'tube_{n}.npz')
        if os.path.exists(B+f'hide_{n}.json'): X['hide']=json.load(open(B+f'hide_{n}.json'))
        if q=='f':
            E0,E1=(pickle.load(open(B+f'extra_{k}.pkl','rb')) for k in(q,n))
            if any(np.abs(E0['tube'+S][-1]-E1['tube'+S][-1]).max()>.02 for S in 'LR'): X['fim']=[rig(E0['tube'+S],E1['tube'+S]) for S in 'LR']
        out['pel']['x_'+n]=X; print('  視野',n,'頂点',len(Z['V']),'KB',sum(len(v) for v in out['pw_'+n].values())//1024)
if os.path.exists(B+'peltb.json'): out['pel']['tb']=json.load(open(B+'peltb.json'))      # 展開した視野の管の名前・色
Z=np.load(B+'fimb_f.npz')
for S in 'LR': out['fim'+S]={'p':pos(Z[S+'V']),'i':enc(Z[S+'F'].astype('<u2')),'ao':u8(Z[S+'ao']),'c':enc(np.clip(np.round(Z[S+'C']),0,255).astype('u1'))}
for f in sorted(glob.glob(B+'over_*.npz')):                   # 鼠径部の三角の重ね表示：頂点、三角形、縁からの距離（1/100 cm、内側が正）
    Z=np.load(f); out['pel']['ov_'+os.path.basename(f)[5:-4]]={str(k):[pos(Z[k+'|V']),enc(Z[k+'|F'].astype('<u2')),enc(np.clip(np.round(Z[k+'|S']*100),-127,127).astype('i1'))] for k in Z['keys']}
if os.path.exists(B+'epi.npz'):                             # 腹膜垂のひな形（位置は 1/1000 cm）
    Z=np.load(B+'epi.npz')
    for k in range(6): o,F=order(Z[f'{k}V'],Z[f'{k}F']); out[f'epi{k}']={'e':enc(np.round(Z[f'{k}V'][o]*1000).astype('<i2')),'j':enc(F.astype('<u2')),'n':enc(np.clip(np.round(Z[f'{k}N'][o]*127),-127,127).astype('i1')),'c':enc(np.clip(np.round(Z[f'{k}C'][o]),0,255).astype('u1')),'ao':u8(.12+.88*Z[f'{k}ao'][o])}
json.dump(out,open(B+'src/lx_pel.json','w'),separators=(',',':'),ensure_ascii=False)
import gzip; s=open(B+'src/lx_pel.json','rb').read(); print('lx_pel KB',len(s)//1024,'gz',len(gzip.compress(s))//1024,{k:(len(v.get('p',''))//8,len(v.get('i',''))//8) for k,v in out.items() if 'p' in v})
