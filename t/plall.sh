# 全課題の自動学習を 2 並列で順に通す（裏で実行する。結果 log_all_*.txt）：PG=ページ ./plall.sh
cd "$(dirname "$0")"; rm -f log_all_*.txt
A=("b1:p,b2:p" "chole:g,chole:p" "appe:g,appe:p" "tapp:g,tapp:p" "sigm:g,sigm:p" "tlh:g,tlh:p" "vr:g,vr:p" "vl:g,vl:p" "b3:p,chole:q" "appe:q,tapp:q" "sigm:q,tlh:q" "vr:q,vl:q")
run() { for a in "$@"; do FRESH=1 VP=900x560 timeout 280 node r.cjs play.cjs "$a" > log_all_$(echo "$a" | tr ':,' '__').txt 2>&1; done; }
run "${A[0]}" "${A[2]}" "${A[4]}" "${A[6]}" "${A[8]}" "${A[10]}" & run "${A[1]}" "${A[3]}" "${A[5]}" "${A[7]}" "${A[9]}" "${A[11]}" & wait; echo done > log_all_done.txt
