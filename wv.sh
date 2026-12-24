#!/bin/bash
# 展開した視野を1つ作り直す： ./wv.sh 性別 変化 頂点数 中心 R0
cd "$(dirname "$0")"; PY=${BPY:-python3}
$PY pelbuild.py $1 $2 2>&1 | grep -v Warn | tail -n 1 && $PY pelpatch.py $1 $2 $3 $4 $5 2>&1 | grep -v "Warn\|切り出し" | tail -n 4 | cut -c1-${6:-700}
