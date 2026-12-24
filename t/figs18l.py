"""報告書の図「学習モードの画面」：t/lsheet.cjs で撮った画面（ls_*.png）を並べる。引数なしで組み立て"""
import pathlib; ROOT=next(f'{d}/' for d in pathlib.Path(__file__).resolve().parents if (d/'all.sh').exists())      # このリポジトリの最上位（all.sh のある場所）
from PIL import Image
W=ROOT
src=open(W+'t/figs.py',encoding='utf-8').read(); exec(src[:src.index("K = ['ileo'")])
def phones(names,out,w=1200,h=794,bg=(236,236,242)):      # 縦長の画面 3 枚を 1 枚分の大きさに並べる
    im=Image.new('RGB',(2*w,2*h),bg); k=2*h/Image.open(W+names[0]).height; pw=round(Image.open(W+names[0]).width*k); g=(2*w-pw*len(names))//(len(names)+1)
    for i,n in enumerate(names): im.paste(Image.open(W+n).convert('RGB').resize((pw,2*h),Image.LANCZOS),(g+i*(pw+g),0))
    im.save(W+out)
phones(['ls_ph1.png','ls_ph2.png','ls_ph3.png'],'ls_phones.png')
sheet([[('ls_home.png','1　学習一覧'),('ls_guide.png','2　解説つきガイド（胆嚢摘出術：critical view of safety）')],[('ls_aim.png','3　実践課題（構造を中央の輪に捉える。ヒントを表示した状態）'),('ls_quiz.png','4　構造あてクイズ（印のついた構造の名前を選ぶ）')],[('ls_result.png','5　結果（前回の値と並べて示す）'),('ls_phones.png','6　スマートフォンの縦画面：ガイド、実践課題、クイズ')]],'LAP_VIEW_v18_学習モードの画面.png','LAP VIEW Version 18：学習モード',1000,662,None,'ソフトウェア描画（SwiftShader）で撮影。実際の GPU とスマートフォンでの見え方は確認していない。')
