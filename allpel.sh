#!/bin/bash
# 骨盤の土台（男女）→ 展開した視野5つ → 三角 → 組み立て
cd "$(dirname "$0")"; ./mk.sh mf > w0.log 2>&1; grep -h "Error\|Traceback" w0.log logm.txt logf.txt
(./wv.sh f p 9000 -.5,.6,8 5 200 > w1.log 2>&1; ./wv.sh m p 9000 -.5,.6,8 5 200 > w2.log 2>&1) & (./wv.sh f s 17000 -3.6,0,13 6 200 > w3.log 2>&1) & (./wv.sh m t 15000 -5,3.5,15 5 200 > w4.log 2>&1; ./wv.sh f r 11000 0,0,14.5 6 200 > w5.log 2>&1) & wait
for i in 1 2 3 4 5; do tail -n 1 w$i.log | cut -c1-110; done; ${BPY:-python3} pelover.py 2>/dev/null | cut -c1-200; ./pk.sh | tail -n 1
