"""大網の作り直しの共通部品：右縁で背側へ垂直に下がっている所を、縁の外へ開いた平面座標（u,z）にする"""
import numpy as np
from scipy.ndimage import gaussian_filter1d
def unfolder(H,N):
    zs=np.arange(-8,17,.5); s=(np.abs(H[:,0]+8.9)<.45)&(N[:,1]>0); y=np.array([H[s&(np.abs(H[:,2]-z)<.6)][:,1].mean() if (s&(np.abs(H[:,2]-z)<.6)).any() else np.nan for z in zs]); ok=~np.isnan(y); y=gaussian_filter1d(np.interp(zs,zs[ok],y[ok]),1.5)
    def f(P): x,yy,z=P[...,0],P[...,1],P[...,2]; dy=np.minimum(0,yy-np.interp(z,zs,y)+.35); return np.stack([np.where(x<-8.9,-8.9-np.hypot(np.minimum(0,x+8.9),dy),x),z],-1)
    return f
