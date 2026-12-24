"""報告用の図（Version 19）：引数 cap1〜cap4 で撮影、sheet で組み立て。撮影は t/gshot.cjs。Version 18 の画面は、その版の index.html から mk_test.py で作った srv18/v18cap.html を使う"""
import pathlib; ROOT=next(f'{d}/' for d in pathlib.Path(__file__).resolve().parents if (d/'all.sh').exists())      # このリポジトリの最上位（all.sh のある場所）
import os,subprocess,sys
def run(js):      # (ページ, 画面, 科目, 段階, 接頭辞, 押す行)
    ps=[]
    for i,(pg,vp,c,st,pre,row) in enumerate(js):
        e={**os.environ,'FRESH':'1','VP':vp,'PG':pg,**({'TOUCH':'1','DPR':'2'} if vp.startswith('390') else {'HD':'1'})}
        ps.append(subprocess.Popen(['node','r.cjs','gshot.cjs',c,st,pre,*([row] if row else [])],cwd=ROOT+'t',env=e,stdout=open(ROOT+f't/log_fig19_{pre}_{c}{st.replace(",","")}.txt','w'),stderr=subprocess.STDOUT))
    for p in ps: p.wait()
N,O,PC,PH='cap.html','v18cap.html','1280x800','390x844'
CAP={'cap1':[(N,PC,'chole','1,2,3','n19',''),(N,PC,'chole','5,6','n19',''),(N,PC,'tapp','1,2,3','n19','')],
     'cap2':[(N,PC,'tapp','5,6','n19',''),(N,PC,'chole','4','n19','2'),(N,PC,'tapp','4','n19','2')],
     'cap3':[(O,PC,'chole','3,4','o18',''),(O,PC,'tapp','1,4','o18',''),(O,PH,'chole','6','p18','')],
     'cap4':[(O,PH,'tapp','1','p18',''),(N,PH,'chole','6','p19',''),(N,PH,'tapp','2','p19','')]}
if sys.argv[1] in CAP: run(CAP[sys.argv[1]])
if sys.argv[1]=='sheet':
    from PIL import Image,ImageDraw,ImageFont
    FT='/usr/share/fonts/opentype/ipafont-gothic/ipagp.ttf'
    f=lambda s:ImageFont.truetype(FT,s); K=(25,25,40); G=(110,110,130); os.makedirs(ROOT+'out',exist_ok=True)
    im=lambda n,w,h:Image.open(ROOT+f'shots/{n}.png').convert('RGB').resize((w,h),Image.LANCZOS); FN='ソフトウェア描画（SwiftShader）で撮影。実際の GPU やスマートフォンでの見え方は確認していない。'
    def save(S,H,out): S.crop((0,0,S.width,H)).save(ROOT+'out/'+out,optimize=True); print(out,S.width,H,round(os.path.getsize(ROOT+'out/'+out)/1e6,2),'MB')
    W,H,P,C=840,525,14,34
    # 1 枚目：2 科目の 6 段階を、左右に並べる
    R=['体位と視野','目印','危険領域','critical view','変異と出血','深部と対応']; S=Image.new('RGB',(W*2+P*3,6*(H+C+P)+170),(250,250,252)); d=ImageDraw.Draw(S)
    d.text((P,14),'LAP VIEW Version 19：共通形式にそろえた術式ガイドの 6 段階',font=f(28),fill=K)
    for i,t in enumerate(('胆嚢摘出術','鼠径ヘルニア修復術（TAPP）')): d.text((P+i*(W+P),58),t,font=f(24),fill=K)
    y=98
    for j in range(6):
        for i,c in enumerate(('chole','tapp')): S.paste(im(f'n19_{c}{j+1}',W,H),(P+i*(W+P),y)); d.text((P+i*(W+P)+2,y+H+5),f'{j+1}　{R[j]}'+('（2 行目の確認項目を押したところ）' if j==3 else '（正しい選択肢を選んだところ）' if j==0 else ''),font=f(20),fill=(40,40,60))
        y+=H+C+P
    d.text((P,y),FN,font=f(16),fill=G); save(S,y+30,'LAP_VIEW_v19_代表的な視野.png')
    # 2 枚目：前の版との比較（PC 4 組、スマートフォン 2 組）
    q=[('chole3','胆嚢摘出術 3 段階目：剥離の安全境界と、避ける側の赤い帯を加えた'),('chole4','胆嚢摘出術 4 段階目：CVS の条件を 1 つずつ押して、あたる構造を確かめる'),('tapp1','TAPP 1 段階目：見て読む段階から、体位と視線を選ぶ段階に改めた'),('tapp4','TAPP 4 段階目：CV-MPO の項目を押して、あたる構造を確かめる')]
    pw=(W*2+P*3-P*5)//4; ph=round(pw*844/390); S=Image.new('RGB',(W*2+P*3,4*(H+C+P)+ph+260),(250,250,252)); d=ImageDraw.Draw(S)
    d.text((P,14),'LAP VIEW：Version 18 と Version 19 の比較',font=f(28),fill=K)
    for i,t in enumerate(('Version 18','Version 19')): d.text((P+i*(W+P),58),t,font=f(24),fill=K)
    y=98
    for n,t in q:
        S.paste(im('o18_'+n,W,H),(P,y)); S.paste(im('n19_'+n,W,H),(P*2+W,y)); d.text((P+2,y+H+5),t,font=f(20),fill=(40,40,60)); y+=H+C+P
    for i,(n,t) in enumerate((('p18_chole6','Version 18　胆嚢摘出術 6'),('p19_chole6','Version 19　胆嚢摘出術 6'),('p18_tapp1','Version 18　TAPP 1'),('p19_tapp2','Version 19　TAPP 2'))): S.paste(im(n,pw,ph),(P+i*(pw+P),y)); d.text((P+i*(pw+P)+2,y+ph+5),t,font=f(20),fill=(40,40,60))
    y+=ph+C; d.text((P+2,y+2),'スマートフォン（390×844）：名札がすべて出る視野に改めた（Version 18 では、胆嚢動脈、門脈、正中臍ひだの名札が出ていない）',font=f(20),fill=(40,40,60)); y+=C+4; d.text((P,y),FN,font=f(16),fill=G); save(S,y+30,'LAP_VIEW_v19_比較_v18とv19.png')
