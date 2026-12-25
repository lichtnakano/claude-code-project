"""報告用の図（Version 20）：引数 lite・high1・high2・tlh・std・v19・ent で撮影、sheet で組み立て。視野の撮影は t/cmpv.cjs、ガイドの撮影は t/gshot.cjs、入口の撮影は t/ment.cjs。
   Version 19 の画面は、その版の index.html から mk_test.py で作った srv18/v19cap.html・v19full.html を使う"""
import pathlib; ROOT=next(f'{d}/' for d in pathlib.Path(__file__).resolve().parents if (d/'all.sh').exists())      # このリポジトリの最上位（all.sh のある場所）
import json,math,os,subprocess,sys
PI=math.pi; F=dict(pose=1,om=1,si=1)
V={'calot':('lap',{'gb':2},[-0.29,0.427,9.5,0]),'ure':('lap',{**F,'sex':'f','win':'s'},[-2.893,0.52,9.6,0]),'tapp':('lap',{**F,'sex':'m','win':'t'},[-2.852,0.764,10,PI]),'tri':('lap',{**F,'sex':'m','tri':1},[-2.795,0.835,7.6,PI]),
   'sigm':('lap',{'pose':3,'om':1,'si':1,'sex':'m','win':'i'},[1.75,1.44,3.4,2.95]),'appx':('lap',{'ap':1},[-2.648,0.515,10.5,0]),'vr':('r',1,[0.3,0.621,2.8,0]),'vl':('l',3,[-0.07,0.432,9.4,0])}
def item(n):
    k,st,v=V[n]; v=dict(port=0,yaw=v[0],pitch=v[1],depth=v[2],phi=v[3]); return dict(n=n,kind='lap',st=st,v=v,lab=1,clear=int(n=='calot')) if k=='lap' else dict(n=n,kind='vats',s=k,l=st,v=v,lab=1)
def run(js):      # (ページ, 画質, 接頭辞, 視野)
    ps=[]
    for pg,q,pre,ns in js:
        e={**os.environ,'FRESH':'1','VP':'1000x660','DPR':'1','Q':q} if q else {**os.environ,'FRESH':'1','VP':'1000x660','DPR':'1'}
        c=['node','r.cjs','gshot.cjs',*ns[1:],pre] if ns[0]=='guide' else ['node','cmpv.cjs',pg,'shots/'+pre,json.dumps([item(n) for n in ns])]; e['PG']=pg
        ps.append(subprocess.Popen(c,cwd=ROOT+'t',env=e,stdout=open(ROOT+f't/log_fig20_{pre}_{ns[0]+(ns[1] if ns[0]=='guide' else '')}.txt','w'),stderr=subprocess.STDOUT))
    for p in ps: p.wait()
C='cap.html'; O='v19cap.html'
CAP={'lite':[(C,'0','a0',['calot','ure','tapp']),(C,'0','a0',['tri','sigm','appx']),(C,'0','a0',['vr','vl']),(C,'0','a0',['guide','chole','3'])],
     'high1':[(C,'2','a2',['calot']),(C,'2','a2',['ure']),(C,'2','a2',['tapp']),(C,'2','a2',['vl'])],'high2':[(C,'2','a2',['tri']),(C,'2','a2',['sigm']),(C,'2','a2',['appx','vr']),(C,'2','a2',['guide','chole','3'])],
     'tlh':[(C,'0','a0',['guide','tlh','6']),(C,'2','a2',['guide','tlh','6'])],
     'std':[(C,'1','a1',['calot']),(C,'1','a1',['ure']),(C,'1','a1',['tapp']),(C,'1','a1',['vl'])],'v19':[(O,'','a9',['calot']),(O,'','a9',['ure']),(O,'','a9',['tapp']),(O,'','a9',['vl'])]}
if sys.argv[1] in CAP: run(CAP[sys.argv[1]])
if sys.argv[1]=='ent':
    for pg,vp,o in (('v19full.html','1280x860','e19'),('hub.html','1280x860','e20')): subprocess.run(['node','ment.cjs',pg,vp,ROOT+f'shots/{o}.png'],cwd=ROOT+'t',check=True)
if sys.argv[1]=='sheet':
    from PIL import Image,ImageDraw,ImageFont
    FT='/usr/share/fonts/opentype/ipafont-gothic/ipagp.ttf'; f=lambda s:ImageFont.truetype(FT,s); K=(25,25,40); G=(110,110,130); os.makedirs(ROOT+'out',exist_ok=True); BG=(250,250,252)
    im=lambda n,w,h:Image.open(ROOT+f'shots/{n}.png').convert('RGB').resize((w,h),Image.LANCZOS); FN='ソフトウェア描画（SwiftShader）、画素密度 1 で撮影。実際の GPU やスマートフォンでの見え方は確認していない。'
    def save(S,H,out): S.crop((0,0,S.width,H)).save(ROOT+'out/'+out,optimize=True); print(out,S.width,H,round(os.path.getsize(ROOT+'out/'+out)/1e6,2),'MB')
    P,T=14,34
    # 1 枚目：軽量と高精細を左右に並べる
    W,H=680,449; R=[('chole3','胆嚢摘出術のガイド：Rouvière溝と S4 の基部を結ぶ安全境界（作図）と、その背側の赤い帯'),('calot','Calot三角（剥離後）：胆嚢動脈、胆嚢管、総肝管、固有肝動脈、門脈'),('tapp','鼠径部の腹膜前腔（TAPP）：下腹壁動静脈、精管、精巣動静脈、外腸骨動静脈、陰部大腿神経、corona mortis'),('tri','鼠径部の三角の重ね表示（腹膜越し）'),('tlh6','子宮全摘術のガイド（骨盤側壁）：尿管と子宮動脈の交差、臍動脈、内腸骨動脈、基靱帯'),('sigm','S状結腸間膜の内側アプローチ：下腸間膜動脈、左尿管、左精巣動静脈、上下腹神経叢'),('appx','虫垂間膜の展開：虫垂動脈'),('vr','胸腔鏡 右：葉間裂、横隔神経、迷走神経、交感神経幹'),('vl','胸腔鏡 左：横隔神経、迷走神経、左反回神経、大動脈弓')]
    S=Image.new('RGB',(W*2+P*3,len(R)*(H+T+P)+170),BG); d=ImageDraw.Draw(S); d.text((P,14),'LAP VIEW Version 20：軽量（初期設定）と高精細の比較',font=f(28),fill=K)
    for i,t in enumerate(('軽量（初期設定）','高精細（Version 19 と同じ描き方）')): d.text((P+i*(W+P),58),t,font=f(24),fill=K)
    y=98
    for n,t in R:
        for i,q in enumerate(('a0','a2')): S.paste(im(f'{q}_{n}',W,H),(P+i*(W+P),y))
        d.text((P+2,y+H+6),t,font=f(20),fill=(40,40,60)); y+=H+T+P
    d.text((P,y),FN,font=f(16),fill=G); save(S,y+30,'LAP_VIEW_v20_代表的な視野.png')
    # 2 枚目：Version 19 と Version 20（入口と、4 つの視野）
    w,h=560,370; X=w*4+P*5; ew=(X-P*3)//2; eh=round(ew*860/1280); ms=json.load(open(ROOT+'t/bench20.json'))['gpuc']; S=Image.new('RGB',(X,eh+4*(h+T+P)+300),BG); d=ImageDraw.Draw(S); d.text((P,14),'LAP VIEW：Version 19 と Version 20 の比較',font=f(28),fill=K); y=58
    for i,(n,t) in enumerate((('e19','Version 19 の入口'),('e20','Version 20 の入口（4 つのモード。形は選んだときに組み立てる）'))): S.paste(im(n,ew,eh),(P+i*(ew+P),y)); d.text((P+i*(ew+P)+2,y+eh+6),t,font=f(20),fill=(40,40,60))
    y+=eh+T+P+8
    for i,(q,t) in enumerate((('a9','Version 19'),('a2','Version 20 高精細'),('a1','Version 20 標準'),('a0','Version 20 軽量（初期設定）'))): d.text((P+i*(w+P),y),t,font=f(22),fill=K); d.text((P+i*(w+P),y+28),f'1 枚の描画 {ms[q]:,} ms',font=f(18),fill=G)
    y+=58
    for n,t in (('calot','Calot三角（剥離後）'),('tapp','鼠径部の腹膜前腔（TAPP）'),('ure','骨盤側壁（尿管と子宮動脈）'),('vl','胸腔鏡 左')):
        for i,q in enumerate(('a9','a2','a1','a0')): S.paste(im(f'{q}_{n}',w,h),(P+i*(w+P),y))
        d.text((P+2,y+h+6),t,font=f(20),fill=(40,40,60)); y+=h+T+P
    d.text((P,y),FN+'描画時間は 900×600、同じ解像度での 5 場面の平均。',font=f(16),fill=G); save(S,y+30,'LAP_VIEW_v20_比較_v19とv20.png')
