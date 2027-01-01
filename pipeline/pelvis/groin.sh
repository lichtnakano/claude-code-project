#!/bin/bash
# 右の鼠径部の、腹膜を除いた壁と、その上の血管・神経・精管を作り直し、形の原本 geometry/abdomen.glb へ収める。
# 準備：V20 の作業ツリーで ./allpel.sh を 1 度実行し、骨盤の場（fld_m.npz など）を作っておく（git worktree add ../v20 d813ed6）。Python には bpy、numpy、scipy、scikit-image が要る
# 使い方：pipeline/pelvis/groin.sh ../v20 python3
# ・groin/v20.patch は、V20 の骨盤の生成（pelbuild.py、pelwcol.py）に、鼠径部の壁の作り分け（変種 g）を足す差分
# ・groin/pelwin_g.py が壁の層、groin/pelwtube_g.py が管の走行、groin/groin.py が面と色、groin/export.py が書き出しを受け持つ
set -e
here=$(cd "$(dirname "$0")" && pwd); tree=$(cd "$1" && pwd); py=${2:-python3}
cp "$here"/groin/*.py "$tree"/; cd "$tree"; if patch -p1 --dry-run -s -f < "$here/groin/v20.patch" > /dev/null; then patch -p1 -s < "$here/groin/v20.patch"; fi
"$py" pelbuild.py m g; "$py" groin.py 13000; "$py" export.py; node "$here/insert.mjs" "$tree/groin.json"
