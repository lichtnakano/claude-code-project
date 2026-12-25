#!/bin/bash
# 全課題の自動学習を 4 本ずつ並べて最後まで進める（裏で実行する。結果は log_all*_*.txt。環境変数 Q=0〜2 で画質を固定）： [Q=0] [PG=ページ] ./plall.sh
cd "$(dirname "$0")"; export FRESH=1 VP=900x560 L=log_all${Q}_; rm -f ${L}*.txt
one() { local f=$L$(echo "$1" | tr ':,' '__').txt; timeout 280 node r.cjs play.cjs "$1" > $f 2>&1; echo "終了 $?" >> $f; }; export -f one
printf '%s\n' chole:g,chole:p tapp:g,tapp:p appe:g,appe:p sigm:g,sigm:p tlh:g,tlh:p vr:g,vr:p vl:g,vl:p b1:p,b2:p b3:p,chole:q appe:q,tapp:q sigm:q,tlh:q vr:q,vl:q f1,f2,f3 f4,f5,f6 f7,f8,f9 | xargs -P 4 -I{} bash -c 'one "{}"'
for f in ${L}*.txt; do echo "$f $(grep -c '○$' $f) 項目を完了 $(grep -o 'errors [0-9]*' $f | tail -n 1) $(tail -n 1 $f)"; done
