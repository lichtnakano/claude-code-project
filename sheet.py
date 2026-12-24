import pathlib; ROOT=next(f'{d}/' for d in pathlib.Path(__file__).resolve().parents if (d/'all.sh').exists())      # このリポジトリの最上位（all.sh のある場所）
import sys,os
from PIL import Image
B=ROOT+'shots/'; out,cols,w=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]); N=[n for n in sys.argv[4:] if os.path.exists(B+n+'.png')]
I=[Image.open(B+n+'.png').convert('RGB') for n in N]; h=round(I[0].height*w/I[0].width); R=-(-len(I)//cols); W=Image.new('RGB',(cols*(w+5),R*(h+5)))
for k,i in enumerate(I): W.paste(i.resize((w,h),Image.LANCZOS),((w+5)*(k%cols),(h+5)*(k//cols)))
W.save(B+out+'.png'); print(W.size,len(N))
