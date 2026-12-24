"""胆嚢を挙上したときの変形の場（t=1）。アプリの JS と同じ式にする"""
import numpy as np
from geo import wallTop, wallBot
def sm(a,b,x): t=np.clip((np.asarray(x,float)-a)/(b-a),0,1); return t*t*(3-2*t)
CY,CZ=4.2,-13.4; SN,CS=np.sin(np.deg2rad(44)),np.cos(np.deg2rad(44))      # 肝門の高さを軸に、肝の下縁を頭側・腹側へ起こす
def w_liver(V):
    x,y,z=V.T; return sm(5.5,-1.5,x)*(0.15+0.85*sm(-13.5,-8.0,x))*sm(-1.5,4.5,y)*sm(-21.5,-13.0,z)
def pos(v,k=1.0): return 0.5*(v+np.sqrt(v*v+k*k))-0.5*k*np.exp(-np.abs(v)/k)*0   # なめらかな max(v,0)
def clampWall(V,m=0.3,soft=1.2):
    o=V.copy(); top=wallTop(V[:,0],np.clip(V[:,2],-23.5,30))-m; d=top-o[:,1]; k=d<soft; o[k,1]=top[k]-soft*np.exp((d[k]-soft)/soft); return o
def lift(V,w):
    dy,dz=V[:,1]-CY,V[:,2]-CZ; o=V.copy()
    o[:,2]+=w*(-dy*SN-dz*(1-CS))                                         # 前にある点ほど頭側へ（前面は横隔膜の下へ滑り込み、縮む）
    o[:,1]+=w*(pos(dz)-pos(np.zeros(1)))*SN                              # 尾側にある点ほど腹側へ
    return o
def liver(V): return clampWall(lift(V,w_liver(V)))
GA=np.array([-3.05,3.9,-11.9]); GB=np.array([-5.2,7.7,-8.0]); TR=np.array([-1.35,0.2,1.25])
def gbs(V): d=GB-GA; return np.clip((V-GA)@d/(d@d),-.3,1.2)
def gb(V): w=1-sm(0.15,0.85,gbs(V)); return clampWall(lift(V,w_liver(V)))+w[:,None]*TR
# 腸・胃前庭部・十二指腸球部・大網：頭高位と牽引で尾側・背側へ下がる
def bowel(V):
    x,y,z=V.T; w=sm(4.5,-1.5,x)*sm(9,-3,z)*sm(0.5,4.0,y); return V+w[:,None]*np.array([0.5,-1.1,1.6])
def omen(V,d):
    x,y,z=V.T; wx=sm(4.5,-1.5,x); o=V.copy(); o[:,0]+=.5*wx*sm(16,2,d); o[:,1]+=-1.7*wx*sm(7,1,d); o[:,2]+=3.8*wx*sm(17,2,d); return o
def si(V):                                                  # 右上腹部の小腸ループは尾側・左へ
    x,y,z=V.T; w=sm(5,-2,x)*sm(9,-1,z); return V+w[:,None]*np.array([1.2,-0.8,3.6])
