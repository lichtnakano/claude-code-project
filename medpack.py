"""内側アプローチの形を、ページに埋め込む形式（src/lx_med.json）にまとめる"""
import pathlib; ROOT=next(f'{d}/' for d in pathlib.Path(__file__).resolve().parents if (d/'all.sh').exists())      # このリポジトリの最上位（all.sh のある場所）
import json,base64,numpy as np,os,re
B=ROOT; src=open(B+'pelpack.py').read()
from pelcol import KEYS
a=src.index('enc=lambda'); b=src.index('out={'); exec(src[a:b])
bits=lambda m: enc(np.packbits(np.asarray(m,bool),bitorder='little')); D=np.load(B+'pv_m.npz'); o,Fo=order(D['V'],D['F']); Z=np.load(B+'pw_mi.npz'); io=np.empty(len(o),int); io[o]=np.arange(len(o)); T=np.load(B+'tube_mi.npz')
out={'pw_mi':mesh('pw_mi.npz'),'med':{'x':{'rm':bits(Z['rm'][o][Fo].any(1)&(D['V'][o][Fo][:,:,2].max(1)<11.42)),'vk':bits(Z['vk']),'ji':enc(io[Z['ji']].astype('<u2')),'ja':u8(.22+.78*Z['ja']),'hide':json.load(open(B+'hide_mi.json'))},
 'tube':[[str(k),pos(T[f'{k}|C']),[int(round(v*1000)) for v in T[f'{k}|r'][::6]]] for k in T['keys']],'tb':json.load(open(B+'med_tb.json')),'lab':json.load(open(B+'med_lab.json')),'rr':bits(Z['rr']),'sig':json.load(open(B+'med_sig.json'))}}
# rm：パッチの尾側の縁（z=11.44〜11.55）より先まで届く三角形は外さない。外すと、縁との間に最大 0.17 cm のすき間があいて奥が抜けて見える
K=np.load(B+'med_fld.npz')['K']; from scipy.interpolate import PchipInterpolator as P1; out['med']['tip']=[round(float(P1(K[:,0],K[:,i])(3.6))+d,2) for i,d in((1,.02),(2,.42))]+[3.6]
if os.path.exists(B+'med_si.json'): out['med']['si']=json.load(open(B+'med_si.json'))
json.dump(out,open(B+'src/lx_med.json','w'),separators=(',',':'),ensure_ascii=False); print('lx_med KB',os.path.getsize(B+'src/lx_med.json')//1024,{k:len(json.dumps(v))//1024 for k,v in out['med'].items()})
