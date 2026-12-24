#!/bin/bash
# 骨盤の面を作り直す： ./mk.sh m|f|mf
cd "$(dirname "$0")"; PY=${BPY:-python3}
one(){ n=$([ $1 = m ] && echo 20000 7 || echo 28000 6); $PY pelbuild.py $1 && $PY pelmesh.py $1 $n && $PY pelcol.py $1 && { [ $1 = m ] || $PY peldef.py; } && $PY pelao.py pv_$1.npz && $PY pelves.py $1 && $PY peltube.py $1 && { [ $1 = m ] || $PY fimb.py f; }; }
for s in $(echo $1 | grep -o .); do one $s > log$s.txt 2>&1 & done; wait; for s in $(echo $1 | grep -o .); do grep -h "Error\|Traceback\|間引き\|AO" log$s.txt; done; python3 pelpack.py && ./all.sh js | tail -n 1
