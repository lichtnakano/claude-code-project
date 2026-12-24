"""報告用の図（Version 17）：V16 と V17 の比較、代表的な視野の一覧"""
import pathlib; ROOT=next(f'{d}/' for d in pathlib.Path(__file__).resolve().parents if (d/'all.sh').exists())      # このリポジトリの最上位（all.sh のある場所）
import re
src = open(ROOT+'t/figs.py', encoding='utf-8').read(); exec(src[:src.index("K = ['ileo'")])
sheet([[(f'fgV{v}_{i}.png', '') for i in range(3)] for v in (16, 17)], 'LAP_VIEW_v17_比較_v16とv17.png', 'LAP VIEW：Version 16 と Version 17 の骨盤（同じポート・向き・深さ・体位、男性）', 720, 472, (['V16', 'V17'], ['骨盤の全景', '右の鼠径部', '直腸膀胱窩']), 'ソフトウェア描画（SwiftShader）で撮影。実際の GPU での見え方は確認していない。')
N = [(12, '骨盤（女性）'), (13, 'ダグラス窩と仙骨子宮靱帯（子宮を挙上）'), (14, '膀胱子宮窩（子宮を後方へ圧排）'), (15, '骨盤側壁（右の広間膜を開く）'), (16, '岬角の展開（後腹膜を開く）'), (10, '骨盤（男性）'), (17, '直腸膀胱窩'), (18, '鼠径部の三角（腹膜越し）'), (19, '鼠径部の腹膜前腔（TAPP）'), (2, 'Calot三角（剥離前）'), (3, 'Calot三角（剥離後）'), (9, '虫垂間膜の展開')]
sheet([[(f'fgL_{N[3 * j + i][0]}.png', f'{3 * j + i + 1}　{N[3 * j + i][1]}') for i in range(3)] for j in range(4)], 'LAP_VIEW_v17_代表的な視野.png', 'LAP VIEW Version 17：骨盤の視野と、手術で重要な展開（名前の表示あり）', 760, 503, None, 'ソフトウェア描画（SwiftShader）で撮影。骨盤の腹膜とひだ、女性の内性器と靱帯、腹膜を開いた視野の血管・神経は、位置関係から描いた作図である。')
