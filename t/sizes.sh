#!/bin/bash
# スマホの 13 通りの画面サイズで、術式ガイドの段階を不規則な順に開き、欠けた名札を数える（4 本ずつ並列。結果は log_f_sz_*.txt）：./sizes.sh [サイズ…]
cd "$(dirname "$0")"; export FRESH=1 TOUCH=1 DPR=2 PG=${PG:-fast.html}; S=${@:-375x553 360x640 360x740 390x664 390x844 412x785 430x932 667x331 740x360 750x342 844x390 915x332 932x430}; n=0
for v in $S; do for c in chole tapp; do n=$((n+1)); (VP=$v timeout 110 node r.cjs prand.cjs $c $((100+n)) 60 > log_f_sz_${v}_$c.txt 2>&1) & [ $((n%4)) = 0 ] && wait; done; done; wait
for f in log_f_sz_*.txt; do echo "$f $(sed 's/^[0-9.]*s //' $f | grep -E '開いた|errors' | paste -sd' ')"; done
