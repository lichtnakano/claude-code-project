#!/bin/bash
# 学習の全項目を、科目の順を入れ替えて続けて行う（前の科目の状態が次の科目に残らないことを確かめる）：PG=ページ ./plchain.sh → log_ch_*.txt
cd "$(dirname "$0")"; rm -f log_ch_*.txt; i=0
for a in "b1:p,vl:p,b3:p,tapp:g,tapp:p" "vr:g,b1:p,vr:p,chole:g,chole:p" "b1:p,b2:p,appe:g,appe:p,vl:g" "sigm:g,sigm:p,tlh:g,tlh:p,chole:q,appe:q,tapp:q,sigm:q,tlh:q,vr:q,vl:q"; do i=$((i+1)); FRESH=1 VP=900x560 timeout 280 node r.cjs play.cjs "$a" $MODE > log_ch_$i.txt 2>&1 & done; wait; echo done > log_ch_done.txt
