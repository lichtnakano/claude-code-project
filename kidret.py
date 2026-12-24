"""腎臓の差し替えで変わった後腹膜の高さを、骨盤側の面との継ぎ目（z≧0.2 cm）だけ従来の高さへ揃える差分を作る。
  入力 kid/ret18.json（補正なしの実行時の値）、ret16.npz（骨盤の面を作ったときの高さ）
  出力 src/lx_ret.json（retfix: [格子番号, 0.001 cm 単位の差, …]）と ret18.npz（補正後の高さ：内側アプローチの面を作るのに使う）"""
import pathlib; ROOT=next(f'{d}/' for d in pathlib.Path(__file__).resolve().parents if (d/'all.sh').exists())      # このリポジトリの最上位（all.sh のある場所）
import json,numpy as np
B=ROOT; a=json.load(open(B+'kid/ret18.json')); R=np.load(B+'ret16.npz'); V=R['ret.V'].copy(); z=V[:,2]; Y16=V[:,1]; Y18=np.array(a['Y']); ok=np.array(a['ok'])>0
t=np.clip((z+1.6)/1.8,0,1); w=t*t*(3-2*t)*(z<=1.85); d=np.where(ok,w*(Y16-Y18),0); q=np.round(d*1000).astype(int); g=np.where(np.abs(q)>=3)[0]
json.dump({'retfix':np.stack([g,q[g]],1).ravel().tolist()},open(B+'src/lx_ret.json','w'),separators=(',',':'))
Y=np.where(z<=1.85,Y18+q/1000,Y16); V[:,1]=Y; C=np.where((z<=.6)[:,None],np.array(a['C']).reshape(-1,3),R['ret.C']); C[~ok]=R['ret.C'][~ok]
np.savez(B+'ret18.npz',**{'ret.V':V,'ret.C':C,'ret.F':R['ret.F']}); print('補正する点',len(g),'最大 %.2f cm'%np.abs(d).max(),'文字数',len(open(B+'src/lx_ret.json').read()))
