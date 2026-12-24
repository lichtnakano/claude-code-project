"""報告用の図（Version 18）：引数 cap で撮影、sheet で組み立て。撮影は t/cmpv.cjs（代表的な視野・V17 との比較）、画面は t/l4.cjs・t/res.cjs・t/nt.cjs"""
import pathlib; ROOT=next(f'{d}/' for d in pathlib.Path(__file__).resolve().parents if (d/'all.sh').exists())      # このリポジトリの最上位（all.sh のある場所）
import json,subprocess,sys,os
W=ROOT
PS={'pose':3,'om':1,'si':1,'sex':'m','win':'i'}; V=lambda *a:dict(zip(('port','yaw','pitch','depth','phi'),a))
PG=os.environ.get('PG18','v18zfull.html'); KID={'n':'kid','kind':'atl','st':{},'only':['a_kid','a_adr','a_aorta','a_ivc','a_ure','a_ps','a_iliacA','a_iliacV','a_tes','a_blad'],'pos':[0,49,3],'tgt':[0,0,3]}
A=[{'n':'med1','kind':'lap','st':PS,'v':V(0,1.75,1.44,3.4,2.95),'lab':1},{'n':'med2','kind':'lap','st':PS,'v':V(0,2.2,1.45,6,2.7),'lab':1},{'n':'bare','kind':'lap','st':{'pose':2,'om':1,'si':1},'bare':1,'v':V(0,-2.75,.62,8.5,0),'lab':1}]
B=[{'n':'cal','kind':'lap','st':{'gb':2},'v':V(0,-.29,.427,9.5,0),'lab':1},{'n':'hdl','kind':'lap','st':{'gb':2},'v':V(0,-.16,.47,7.5,0),'lab':1,'clear':1},{'n':'app','kind':'lap','st':{'ap':1},'v':V(0,-2.648,.515,10.5,0),'lab':1}]
C=[{'n':'r2','kind':'vats','s':'r','l':2,'v':V(0,.043,.556,6,0),'lab':1},{'n':'r3','kind':'vats','s':'r','l':3,'v':V(0,-.285,.728,7.5,.7),'lab':1},{'n':'r1','kind':'vats','s':'r','l':1,'v':V(0,-.59,.799,9,0),'lab':1}]
D=[{'n':'l3','kind':'vats','s':'l','l':3,'v':V(0,.075,.526,11.5,0),'lab':1},{'n':'l2','kind':'vats','s':'l','l':2,'v':V(0,-.27,.548,9,.7),'lab':1},{**KID,'lab':1}]
X=[{'n':'om','kind':'lap','st':{'om':1},'v':V(0,-.194,.557,2,0)},{'n':'ure','kind':'lap','st':{'pose':2,'om':1,'si':1},'v':V(0,-2.75,.62,8.5,0)},{'n':'l3','kind':'vats','s':'l','l':3,'v':V(0,.075,.526,11.5,0)},{'n':'l2','kind':'vats','s':'l','l':2,'v':V(0,-.27,.548,9,.7)}]
def run(js): 
    ps=[subprocess.Popen(['node','t/cmpv.cjs',pg,pre,json.dumps(q,ensure_ascii=False)],cwd=W,env={**os.environ,'VP':'1200x794','DPR':'1.5'},stdout=open(W+f't/log_fig_{pre}_{i}.txt','w'),stderr=subprocess.STDOUT) for i,(pg,pre,q) in enumerate(js)]
    for p in ps: p.wait()
if sys.argv[1]=='cap1': run([(PG,'f18',A),(PG,'f18',B)])
if sys.argv[1]=='cap2': run([(PG,'f18',C),(PG,'f18',D)])
if sys.argv[1]=='cap3': run([('v17full.html','c17',X[:2]),(PG,'c18',X[:2])])
if sys.argv[1]=='cap4': run([('v17full.html','c17',X[2:]+[KID]),(PG,'c18',X[2:]+[KID])])
if sys.argv[1]=='sheet':
    src=open(W+'t/figs.py',encoding='utf-8').read(); exec(src[:src.index("K = ['ileo'")]); FN='ソフトウェア描画（SwiftShader）で撮影。実際の GPU での見え方は確認していない。'
    N=[('med1','S状結腸間膜の内側アプローチ'),('med2','上下腹神経叢と左の尿管（同じ展開）'),('bare','右の骨盤縁：腸骨動静脈の前を越える尿管（後腹膜を外した状態）'),('cal','Calot三角（剥離後）'),('hdl','肝十二指腸間膜の中（間膜を透かした状態）'),('app','虫垂間膜の展開'),('r2','右：上大静脈と横隔神経（肺を背側へ）'),('r3','右：奇静脈弓と上縦隔（肺を尾側へ）'),('r1','右：食道と交感神経幹（肺を腹側へ）'),('l3','左：大動脈弓と反回神経（肺を尾側へ）'),('l2','左：心膜と横隔神経（肺を背側へ）'),('kid','腹腔アトラス：差し替えた腎臓と、走行を直した尿管')]
    sheet([[(f'f18_{N[3*j+i][0]}.png',f'{3*j+i+1}　{N[3*j+i][1]}') for i in range(3)] for j in range(4)],'LAP_VIEW_v18_代表的な視野.png','LAP VIEW Version 18：新しく作った視野と、作り直した視野（名前の表示あり）',760,503,None,FN+'内側アプローチの膜・神経・血管の枝、縦隔胸膜と神経の盛り上がりは、位置関係から描いた作図である。')
    sheet([[(f'c{v}_{k}.png','') for k in('om','ure','l3','l2','kid')] for v in(17,18)],'LAP_VIEW_v18_比較_v17とv18.png','LAP VIEW：Version 17 と Version 18 の比較（同じポート・向き・深さ・体位）',600,397,(['V17','V18'],['頭側へめくった大網','右の骨盤縁（頭低位・左下）','左の縦隔（肺を尾側へ）','左の心膜（肺を背側へ）','腎臓・尿管・腸骨動静脈（腹腔アトラス）']),FN)
