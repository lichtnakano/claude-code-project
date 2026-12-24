"""報告用の図：V14 と V15 の比較、代表的な視野の一覧"""
import pathlib; ROOT=next(f'{d}/' for d in pathlib.Path(__file__).resolve().parents if (d/'all.sh').exists())      # このリポジトリの最上位（all.sh のある場所）
from PIL import Image, ImageDraw, ImageFont
W=ROOT; FT='/usr/share/fonts/opentype/ipafont-gothic/ipagp.ttf'
def sheet(rows, out, title, cw, ch, heads=None, foot=''):
    pad, cap, top = 14, 34, 62 + (34 if heads else 0); n = max(len(r) for r in rows); lw = 74 if heads else 0
    im = Image.new('RGB', (lw + pad + n * (cw + pad), top + len(rows) * (ch + cap + pad) + 34), (250, 250, 252)); d = ImageDraw.Draw(im); f = lambda s: ImageFont.truetype(FT, s)
    d.text((pad, 16), title, font=f(28), fill=(25, 25, 40))
    if heads:
        for i, h in enumerate(heads[1]): d.text((lw + pad + i * (cw + pad), 64), h, font=f(21), fill=(40, 40, 60))
    for j, r in enumerate(rows):
        y = top + j * (ch + (cap if not heads else 0) + pad)
        if heads: d.text((pad, y + ch / 2 - 12), heads[0][j], font=f(24), fill=(40, 40, 60))
        for i, (p, t) in enumerate(r):
            x = lw + pad + i * (cw + pad); im.paste(Image.open(W + p).convert('RGB').resize((cw, ch), Image.LANCZOS), (x, y))
            if t: d.text((x + 2, y + ch + 6), t, font=f(20), fill=(40, 40, 60))
    H = top + len(rows) * (ch + (cap if not heads else 0) + pad) + 30; d.text((pad, H - 28), foot, font=f(16), fill=(110, 110, 130)); im.crop((0, 0, im.width, H)).save(W + 'out/' + out, optimize=True); print(out, im.width, H)
K = ['ileo', 'appx', 'small', 'pose1']
sheet([[(f'cmp_{v}_{k}.png', '') for k in K] for v in ('v14', 'v15')], 'LAP_VIEW_v16_比較_v14とv16.png', 'LAP VIEW：Version 14 と Version 16 の比較（同じポート・向き・深さ・体位）', 640, 400, (['V14', 'V16'], ['上行結腸と回盲部', '虫垂', '小腸（大網をめくった状態）', '頭低位の大網']), 'ソフトウェア描画（SwiftShader）で撮影。実際の GPU での見え方は確認していない。')
N = ['最初の視野', '肝臓と胆嚢', 'Calot三角（剥離前）', 'Calot三角（剥離後）', '胃', '横行結腸（大網をめくった状態）', '小腸', '上行結腸と回盲部', '虫垂', '虫垂間膜の展開', '骨盤', '右の鼠径部']; P = [f'p{1 + i // 4}_{i}.png' for i in range(12)]
sheet([[(P[3 * j + i], f'{3 * j + i + 1}　{N[3 * j + i]}') for i in range(3)] for j in range(4)], 'LAP_VIEW_v16_代表的な視野12.png', 'LAP VIEW Version 16：「構造の一覧・視野」から選べる代表的な視野', 700, 436, None, 'ソフトウェア描画（SwiftShader）、アンチエイリアスなしの試験用ページで撮影。')
