"""鼠径部の指標の位置を、解剖体の計測値（Gupta ほか 2022, doi:10.1002/ca.23886）と比べる。x 内側方向、y 尾側方向（cm）、原点は上前腸骨棘"""
import pathlib; ROOT=next(f'{d}/' for d in pathlib.Path(__file__).resolve().parents if (d/'all.sh').exists())      # このリポジトリの最上位（all.sh のある場所）
import numpy as np
W=ROOT; z=np.load(W+'zpel.npz',allow_pickle=True); t=np.load(W+'tube_m.npz',allow_pickle=True)
for s,zs,sg in(('R','r',-1),('L','l',1)):
    V=z[f'Hip bone.{zs}|V']; lat=V[:,0]*sg; k=lat>np.percentile(lat,70); A=V[k]; a=A[np.argmax(A[:,1])]            # 外側部でいちばん腹側の点＝上前腸骨棘
    ps=V[np.argsort(V[:,0]*sg)[:200]].mean(0)
    vas,tes,iea=(t[f'{k_}{s}|C'] for k_ in('vas','tesV','iea')); print(s,'ASIS',a.round(2),'恥骨結合',ps.round(2),'精管の端',vas[0].round(2),vas[-1].round(2),'精巣静脈の端',tes[0].round(2),tes[-1].round(2),'下腹壁の端',iea[0].round(2),iea[-1].round(2))
    d=np.linalg.norm(vas[:,None]-tes[None],axis=2); i,j=np.unravel_index(d.argmin(),d.shape); r=(vas[i]+tes[j])/2; f=lambda p:f'x {(a[0]-p[0])*sg:.2f}  y {p[2]-a[2]:.2f}  深さ {a[1]-p[1]:.2f}'
    print('  内鼠径輪',r.round(2),f(r),'（文献 x 6.2±0.94, y 4.9±0.56, 深さ 約3）')
    def go(C,i,n):                                                                                                 # 内鼠径輪から離れる向きへ n cm 進んだ点
        e=C if np.linalg.norm(C[0]-r)<np.linalg.norm(C[-1]-r) else C[::-1]; q=np.r_[0,np.cumsum(np.linalg.norm(np.diff(e,axis=0),axis=1))]; o=np.linalg.norm(e-r,axis=1).argmin(); return np.array([np.interp(q[o]+n,q,e[:,c]) for c in range(3)]),e[o]
    for n in(2,3,4):
        (p1,o1),(p2,o2)=go(vas,i,n),go(tes,j,n); u,v=p1-o1,p2-o2; print(f'  精管と精巣静脈のなす角（{n} cm）{np.degrees(np.arccos(u@v/np.linalg.norm(u)/np.linalg.norm(v))):.0f}°（文献 43.5±4.8°）')
    o=np.argsort(iea[:,2]); print('  下腹壁動脈の正中からの距離（ASIS の高さ）',round(float(np.interp(a[2],iea[o,2],iea[o,0]*sg)),2),'（文献 4.31±0.38）  管の z',iea[:,2].min().round(2),iea[:,2].max().round(2))
    for n in [k for k in z.keys() if 'xternal iliac artery' in k and k.endswith(f'.{zs}|V')]:
        E=z[n]; q=E[np.abs(E[:,2]-r[2])<.4]; q=q if len(q) else E[np.argsort(E[:,2])[-30:]]; c=q.mean(0); print('  外腸骨動脈（内鼠径輪の高さ）',c.round(2),f(c),'（文献 x 7.29±0.76, y 4.33±0.6）')
print('--- 臍のポートから内鼠径輪を見たときの見かけの角')
for s in 'RL':
    vas,tes=(t[f'{k_}{s}|C'] for k_ in('vas','tesV')); d=np.linalg.norm(vas[:,None]-tes[None],axis=2); i,j=np.unravel_index(d.argmin(),d.shape); r=(vas[i]+tes[j])/2; w=r-np.array([0,13.4,0]); w/=np.linalg.norm(w); o=[]
    for n in(2,3,4,5):
        P=[]
        for C in(vas,tes):
            e=C if np.linalg.norm(C[0]-r)<np.linalg.norm(C[-1]-r) else C[::-1]; q=np.r_[0,np.cumsum(np.linalg.norm(np.diff(e,axis=0),axis=1))]; p=np.array([np.interp(n,q,e[:,c]) for c in range(3)])-r; P.append(p-w*(p@w))
        o.append(round(float(np.degrees(np.arccos(P[0]@P[1]/np.linalg.norm(P[0])/np.linalg.norm(P[1]))))))
    print(s,dict(zip((2,3,4,5),o)))
