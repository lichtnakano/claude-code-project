"""小腸の位置の表（t/sisolve.cjs → si18/*.json）を1つにまとめる → src/lx_sit.json {sit:{keys:[…], p:Int16(状態×点×3, 1/100 cm、前の点との差分)}}"""
import pathlib; ROOT=next(f'{d}/' for d in pathlib.Path(__file__).resolve().parents if (d/'all.sh').exists())      # このリポジトリの最上位（all.sh のある場所）
import json,glob,base64,os,numpy as np
B=ROOT; DROP={'000','400','500'}      # 大網を下ろしたまま小腸もよけない水平位・頭高位は、もとの計算で大網にも結腸にもよく収まる
K=sorted(k for k in (os.path.basename(f)[:3] for f in glob.glob(B+'si18/*.json')) if k not in DROP); A=np.stack([np.array(json.load(open(B+'si18/%s.json'%k)),np.int32).reshape(-1,3) for k in K])
D=np.diff(A,axis=1,prepend=0); assert np.abs(D).max()<32767 and (np.cumsum(D,1)==A).all(); json.dump({'sit':{'keys':K,'p':base64.b64encode(D.astype('<i2').tobytes()).decode()}},open(B+'src/lx_sit.json','w'),separators=(',',':')); print('状態',len(K),'点',A.shape[1],'最大の変位 %.1f cm'%(np.linalg.norm(A,axis=2).max()/100),'KB',os.path.getsize(B+'src/lx_sit.json')//1024)
