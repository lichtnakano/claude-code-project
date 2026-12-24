cd "$(dirname "$0")"; for i in 1 2 3; do node perf.cjs V17=v17.html > log_pg17_$i.txt 2>&1; node perf.cjs V18=v18z.html > log_pg18_$i.txt 2>&1; done; echo done > log_pg_done.txt
