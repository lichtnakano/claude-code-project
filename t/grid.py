import pathlib; ROOT=next(f'{d}/' for d in pathlib.Path(__file__).resolve().parents if (d/'all.sh').exists())      # このリポジトリの最上位（all.sh のある場所）
import sys
from PIL import Image
n=sys.argv[1]; ks=sys.argv[2].split(','); B=ROOT; ims=[Image.open(f'{B}{n}_{k}.png').convert('RGB') for k in ks]; w,h=ims[0].size; c=int(sys.argv[3]) if len(sys.argv)>3 else 2; r=(len(ims)+c-1)//c
o=Image.new('RGB',(w*c+6*(c-1),h*r+6*(r-1)))
for i,m in enumerate(ims): o.paste(m,((i%c)*(w+6),(i//c)*(h+6)))
o.save(f'{B}{n}.png')
