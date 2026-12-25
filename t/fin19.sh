#!/bin/bash
# 術式ガイドの共通形式の試験をまとめて流す（4 本ずつ並列。結果は log_f*_*.txt。環境変数 Q=0〜2 で画質を固定）：./fin19.sh [組…]（1 名札と形式、2 重なりと公開版、3 完走とスマホの名札、4 確認項目と名札の点、5 中央の構造名との重なり・端末の向き・確認項目の操作）
cd "$(dirname "$0")"; export FRESH=1 PG=${PG:-fast.html}
R() { local n=$1; shift; ( timeout 280 env "$@" > log_f${Q}_$n.txt 2>&1; echo "終了 $?" >> log_f${Q}_$n.txt ) & }
P="TOUCH=1 DPR=2"; for g in ${@:-1 2 3 4 5}; do case $g in
1) R gl1 VP=1280x800 node r.cjs gl.cjs chole,tapp; R gl2 VP=1280x800 node r.cjs gl.cjs appe,sigm,tlh; R gl3 VP=1280x800 node r.cjs gl.cjs vr,vl; R fmt VP=900x560 node r.cjs fmt.cjs;;
2) R narr1 VP=1200x750 node r.cjs narr.cjs; R narr2 $P VP=390x844 node r.cjs narr.cjs; R narr3 $P VP=844x390 node r.cjs narr.cjs; R pub node pub.cjs;;
3) R play1 VP=900x560 node r.cjs play.cjs chole:g,chole:p,chole:q; R play2 VP=900x560 node r.cjs play.cjs tapp:g,tapp:p,tapp:q; R plab1 $P VP=390x844 node r.cjs plab.cjs chole,tapp 2; R plab2 $P VP=844x390 node r.cjs plab.cjs chole,tapp 2;;
4) R cvb1 VP=1280x800 node r.cjs cvback.cjs chole,tapp; R cvb2 $P VP=390x844 node r.cjs cvback.cjs chole,tapp; R cvb3 $P VP=844x390 node r.cjs cvback.cjs chole,tapp; wait
   for c in chole tapp; do R cv1$c $P VP=390x844 node r.cjs cvrow.cjs $c 4; R cv2$c $P VP=844x390 node r.cjs cvrow.cjs $c 4; done; wait
   R glat1 VP=1280x800 node r.cjs glat.cjs chole,tapp; R glat2 $P VP=390x844 node r.cjs glat.cjs chole,tapp; R glat3 $P VP=844x390 node r.cjs glat.cjs chole,tapp; wait
   R pr1 VP=1280x800 node r.cjs prand.cjs tapp 21 60 4; R pr2 VP=1200x750 node r.cjs prand.cjs tapp 22 60 4; R pr3 $P VP=844x390 node r.cjs prand.cjs tapp 23 60; R pr4 $P VP=390x844 node r.cjs prand.cjs chole 24 60;;
5) R cen1 VP=1280x800 node r.cjs cenlab.cjs chole,tapp; R cen2 VP=1200x750 node r.cjs cenlab.cjs chole,tapp; R cen3 $P VP=390x844 node r.cjs cenlab.cjs chole,tapp; R cen4 $P VP=844x390 node r.cjs cenlab.cjs chole,tapp; wait
   for c in chole tapp; do R rot1$c $P VP=390x844 node r.cjs rot.cjs $c; R rot2$c $P VP=360x740 node r.cjs rot.cjs $c; done; wait
   for c in chole tapp; do R cvu$c VP=1280x800 node r.cjs cvuse.cjs $c; done;;
esac; wait; done
