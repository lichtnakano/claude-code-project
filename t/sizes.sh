#!/bin/bash
# スマホの 13 通りの画面サイズで、術式ガイドの段階を不規則な順に開き、欠けた名札を数える（待ち時間が大半なので 8 本ずつ並列。結果は log_f_sz_*.txt）：./sizes.sh [サイズ…]
cd "$(dirname "$0")"; export FRESH=1 TOUCH=1 DPR=2 PG=${PG:-fast.html}; S=${@:-375x553 360x640 360x740 390x664 390x844 412x785 430x932 667x331 740x360 750x342 844x390 915x332 932x430}; n=0
one() { VP=$1 timeout 130 node r.cjs prand.cjs $2 $3 60 > log_f${Q}_sz_$1_$2.txt 2>&1; }; export -f one
for v in $S; do for c in chole tapp; do n=$((n+1)); echo "$v $c $((100+n))"; done; done | xargs -P 8 -L 1 bash -c 'one "$0" "$1" "$2"'
for f in log_f${Q}_sz_*.txt; do echo "$f $(sed 's/^[0-9.]*s //' $f | grep -E '開いた|errors' | paste -sd' ')"; done
