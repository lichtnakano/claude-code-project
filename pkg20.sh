#!/bin/bash
# 保存用の ZIP を drv/ に作る（単一版 index・モード別ビルド・制作ソース。形状データは SHAPE=1 のときだけ。Version 19・20 の形は Version 18 と同じ）。先に ./all.sh js と ./all.sh split を実行しておく
set -e; cd "$(dirname "$0")"; mkdir -p drv; rm -f drv/*.zip; P=LAP_VIEW_v20
zip -9 -q -j drv/${P}_index.zip index.html
(cd dist && zip -9 -q ../drv/${P}_モード別ビルド.zip index.html lap.html vats.html atlas.html)
SRC="all.sh allpel.sh mk.sh wv.sh pk.sh sigapply.sh mlv.sh aoall.py appx.py calot.py calot2.py field.py geo.py ends.py hil.py cl.py cl17.py fimb.py p1.py p2.py p3.py p4.py p5.py p5h.py p6.py p7.py p8.py p9.py p10.py p11.py p12.py p12h.py pack.py meshfix.py livchk.py pelao.py pelapp.py pelbase.py pelbody.py pelbuild.py pelcol.py peldef.py pelf.py pelfcol.py pelm.py pelmesh.py pelover.py pelpack.py pelpatch.py pelsdf.py peltube.py pelves.py pelwcol.py pelwin.py pelwin_p.py pelwin_s.py pelwin_t.py pelwtube.py pelwtube_p.py pelwtube_s.py pelwtube_t.py zpel.py zpeljoin.py sigpath.py sigdump.json sigpath.json anthro.py vang.py expo2.py poke2.py spk.py med_field.py med_patch.py med_tube.py medpack.py omcom.py omsim.py omfit.py omchk.py omview.py colcl.py sipack.py kidreg.py kidfit.py kidpack.py kidure.py ureter.py kidret.py gapchk.py sheet.py pkg20.sh aid.js atlab.js learn.js lessons.js pelpart.js dirs.js gb.js lab.js look.js oc.js pel.js pelui.js sig.js taenia.js peltb.json lv.json README.md src/build.py src/head.html src/head.v17.html src/tail.html src/unpack.js src/boot7.js src/launch.html src/main.v14fix.js pack/pack.mjs pack/t7.mjs pack/verify.mjs"
T=$(ls t/*.js t/*.cjs t/*.mjs t/*.py t/*.sh | grep -v "\.prev\.\|hsv\.cjs\|sis_tmp\|dbgpick"); L=$(ls lv/*.json | grep -v "\.prev\.")
for f in $SRC; do [ -f "$f" ] || { echo "ない: $f"; exit 1; }; done
[ -n "$PRIV" ] || { echo "PRIV に、含めてはならない文字列（名前・メールアドレスなど）を正規表現で渡す"; exit 1; }
grep -l -i "$PRIV" $SRC $T $L src/*.json && { echo 個人情報あり; exit 1; } || true
zip -9 -q drv/${P}_制作ソース.zip $SRC $T $L
if [ -n "$SHAPE" ]; then
zip -9 -q drv/${P}_制作ソース_形状データ1.zip src/lx.json src/tx.json src/lx_add.json src/lx_col.json src/lx_om.json src/lx_ret.json src/lx_sit.json
zip -9 -q drv/${P}_制作ソース_形状データ2.zip src/lx_pel.json src/lx_med.json
zip -9 -q drv/${P}_制作ソース_形状データ3.zip pw_mi.npz tube_mi.npz med_mesh.npz med_rm.npz med_ves.pkl med_tb.json med_lab.json med_sig.json med_si.json hide_mi.json om/sim.npz om/fit.npz om/cloth.npz
K="kid/reg.npz kid/fit.npz kid/new.npz kid/ure0.json kid/ret18.json aoall2.npz"; zip -9 -q drv/${P}_制作ソース_形状データ4.zip $K si18/*.json; zip -9 -q drv/${P}_制作ソース_形状データ4.zip bp3d/*.stl
fi
ls -la drv/*.zip | awk '{printf "%.2f MB  %s\n",$5/1e6,$9}'
