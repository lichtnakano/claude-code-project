# 起動時間を、2 つの版で交互に測る（揺らぎの影響をそろえる）
cd "$(dirname "$0")"; rm -f log_boot_*.txt
for i in 1 2 3 4 5; do for v in v17full v18zfull; do node boot.cjs $v.html 1 1 >> log_boot_${v}_1.txt 2>&1; node boot.cjs $v.html 1 4 >> log_boot_${v}_4.txt 2>&1; done; done; echo done > log_boot_done.txt
