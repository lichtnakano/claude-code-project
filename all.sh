#!/bin/bash
# 形の生成 → AO → 埋め込み → 組み立て → 試験ページ
#   ./all.sh        形の生成（Blender・Python）から単一版 index.html まで
#   ./all.sh js     保存済みの形状データを使い、単一版 index.html だけを組み立てる
#   ./all.sh split  保存済みの形状データを使い、モード別ビルド dist/（index・lap・vats・atlas.html）を組み立てる
cd "$(dirname "$0")"; PY=${BPY:-python3}
if [ "$1" != "js" ] && [ "$1" != "split" ]; then
timeout 60 $PY calot.py > calot.log 2>&1 && timeout 60 $PY calot2.py prep > prep.log 2>&1 || { grep -h Error calot.log prep.log; tail -n 5 calot.log prep.log; exit 1; }
timeout 100 $PY calot2.py bake0 > bake0.log 2>&1 & timeout 100 $PY calot2.py bake1 > bake1.log 2>&1 & wait
for i in 0 1 2; do timeout 100 $PY aoall.py $i > aoall$i.log 2>&1 & done; wait; grep -h "Error" bake0.log bake1.log aoall?.log; grep -h "lomen\|cov" calot.log prep.log | tail -n 3; python3 pack.py | tail -n 1; fi
[ -f src/head.html ] || cp src/head.v17.html src/head.html
python3 p1.py && [ -f p2.py ] && python3 p2.py && python3 p3.py && python3 p4.py && python3 p5h.py && python3 p12h.py && python3 p5.py && python3 p6.py && python3 p7.py && python3 p8.py && python3 p9.py && python3 p10.py && python3 p11.py && python3 p12.py && node --check --input-type=module < src/main.js && if [ "$1" = "split" ]; then python3 src/build.py split && python3 t/mk_test.py split; else python3 src/build.py && python3 t/mk_test.py $PWD/index.html; fi
