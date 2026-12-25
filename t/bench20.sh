#!/bin/bash
# Version 19 と Version 20 の性能を比べる： ./bench20.sh（約 15 分）。ほかの処理と同時に走らせない。結果は log_b20_*.txt、図に使う値は bench20.json
# Version 19 のページ srv18/v19full.html・v19fast.html は、その版の作業フォルダーで ./all.sh js を実行してできた full.html・fast.html を写しておく（Version 19 は読み込み時にすべてを組み立てるので、full.html が公開版と同じ動きをする）
cd "$(dirname "$0")"; rm -f log_b20_*.txt
O() { local n=$1; shift; "$@" > log_b20_$n.txt 2>&1; echo "$n 終了 $? $(date +%T)"; }
O gpuc19 env timeout 900 node gpuc.cjs v19full.html
O gpuc0 env Q=0 timeout 600 node gpuc.cjs full.html
O gpuc1 env Q=1 timeout 600 node gpuc.cjs full.html
O gpuc2 env Q=2 timeout 900 node gpuc.cjs full.html
O boot20 env Q=0 RUN=1 timeout 600 node boot.cjs hub.html 5
O boot19 env RUN=1 timeout 900 node boot.cjs v19full.html 3
O boot20s env Q=1 RUN=1 timeout 600 node boot.cjs hub.html 3
O boot20c env Q=0 RUN=1 timeout 600 node boot.cjs hub.html 3 4
O boot19c env RUN=1 timeout 1500 node boot.cjs v19full.html 1 4
for i in 1 2 3 4 5 6 7 8 9 10; do O perf20_$i env NODRAW=1 Q=0 timeout 200 node perf.cjs V20=fast.html; O perf19_$i env NODRAW=1 timeout 200 node perf.cjs V19=v19fast.html; done
O duo env Q=0 timeout 400 node duo.cjs fast.html v19fast.html 10 2
O prof20 env Q=0 timeout 200 node prof.cjs hub.html
O prof19 env timeout 200 node prof.cjs v19full.html
python3 - <<'P'
import json, re
g = {}
for k, f in (('a9', 'gpuc19'), ('a0', 'gpuc0'), ('a1', 'gpuc1'), ('a2', 'gpuc2')):
    m = re.search(r'5 場面の平均 (\d+) ms', open(f'log_b20_{f}.txt', encoding='utf-8').read()); g[k] = int(m.group(1)) if m else None
json.dump({'gpuc': g}, open('bench20.json', 'w')); print(g)
P
echo 終わり
