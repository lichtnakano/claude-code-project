import json,sys
a,b=[json.load(open(f)) for f in sys.argv[1:3]]; T=float(sys.argv[3]) if len(sys.argv)>3 else 1e-3
for s in a:
    A,B=a[s],b[s]; bad=[]; n=0
    if len(A)!=len(B): print(s,'メッシュ数',len(A),len(B)); continue
    for x,y in zip(A,B):
        if x[1]!=y[1] or x[2]!=y[2]: bad.append((x[0],x[1],'名前か表示',x[2],y[1],y[2])); continue
        if x[3] is None or y[3] is None: continue
        n+=1; p,q=x[3],y[3]
        if p[0]!=q[0]: bad.append((x[0],x[1],'面数',p[0],q[0])); continue
        S=max(p[1],1e-6); d=[abs(p[1]-q[1])/S]+[abs(p[i]-q[i])/S for i in range(2,5)]+[abs(p[i]-q[i])/S for i in range(5,8)]+[abs(p[i]-q[i])/S/40 for i in range(8,11)]
        if max(d)>T: bad.append((x[0],x[1],'面積 %.1e 重心 %.1e cm 色 %.1e 法線 %.1e'%(d[0],max(d[1:4]),max(d[4:7]),max(d[7:]))))
    print(s,'比較',n,'差',len(bad),bad[:8])
