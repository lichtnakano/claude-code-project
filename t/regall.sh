#!/bin/bash
# 総合試験 1〜9 組を順に流す（裏で実行する）。結果は log_reg_*.txt
cd "$(dirname "$0")"; L=log_regall$Q.txt; rm -f log_reg${Q}_*.txt $L; for g in ${@:-1 2 3 4 5 6 7 8 9}; do s=$(date +%s); ./reg.sh $g; echo "組$g $(( $(date +%s) - s ))秒" >> $L; done; echo 終わり >> $L
