#!/bin/bash
# 総合試験を 4 本ずつ並べて流す： ./reg.sh 組（1〜9）。結果は log_reg*_*.txt（環境変数 Q=0〜2 で画質を固定）
cd "$(dirname "$0")"; export RELOAD=1
R() { local n=$1; shift; ( timeout 280 "$@" > log_reg${Q}_$n.txt 2>&1; echo "終了 $?" >> log_reg${Q}_$n.txt ) & }
case $1 in
1) R leakw node ev.cjs "$(cat leakw.js)"; R leak node ev.cjs "$(cat leak.js)"; R vleak env FRESH=1 VP=900x560 node r.cjs vleak.cjs; R sigk node sigk.cjs;;
2) R views node look.cjs views 0 30; R pi1 node pi.cjs 0 18; R pi2 node pi.cjs 18 18; R pi3 node pi.cjs 36 30;;
3) R items1 node look.cjs items 0 22; R items2 node look.cjs items 22 22; R items3 node look.cjs items 44 60; R omsi env FRESH=1 VP=300x200 node r.cjs omsi.cjs;;
4) R touch node ui.cjs touch; R land node land.cjs 844x390 667x375 390x844 360x740; R foot node foot.cjs;;
5) R tch1 node tch.cjs 390x844 vats; R tch2 node tch.cjs 844x390 vats; R tch3 node tch.cjs 390x844 abd; R tch4 node tch.cjs 844x390 abd;;
6) R keys node keys.cjs; R cancel node cancel.cjs; R flow env FRESH=1 VP=900x560 node r.cjs flow.cjs; R lens node lens.cjs 1200x794;;
7) R tho1 node tho.cjs atlas; R tho2 node tho.cjs vats; R plap env FRESH=1 VP=900x560 node r.cjs part.cjs lap; R patl env FRESH=1 VP=900x560 node r.cjs part.cjs atl;;
8) R fin1 node fin.cjs abd; R fin2 node fin.cjs vats; R vn env FRESH=1 VP=300x200 node r.cjs vn.cjs; R qn env FRESH=1 VP=900x560 node r.cjs qn.cjs;;
9) R desk node ui.cjs desk; R nmA env FRESH=1 VP=900x560 node r.cjs names.cjs abd; R nmV env FRESH=1 VP=900x560 node r.cjs names.cjs vats;;
esac; wait
