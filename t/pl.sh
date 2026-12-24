# 自動学習の試験を並べて実行する：./pl.sh "科目:部,…" "…" "…" [mode]（引数1つにつき1プロセス。結果の要点だけを出す）
cd "$(dirname "$0")"; M=${MODE:-}; for a in "$@"; do (FRESH=1 VP=${VP:-900x560} timeout 115 node r.cjs play.cjs "$a" $M > log_pl_${M}$(echo "$a" | tr ':,' '__').txt 2>&1) & done; wait
for a in "$@"; do F=log_pl_${M}$(echo "$a" | tr ':,' '__').txt; grep -E "段階|問|errors|FAIL|×|err" $F | cut -c1-${W:-150}; done
