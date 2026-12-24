# LAP VIEW

腹腔鏡・胸腔鏡の視野の立体解剖とスコープ操作を学ぶ、医学生向けの 3D 教材である。ブラウザーで動く単一の HTML（three.js 0.160）で、公開ページは https://claude.ai/artifact/5iG2NMaLvJG6tNPEw8HmMw にある。

このリポジトリには、Version 19 の制作ソース、形のデータ、試験と、Version 10 以降の修正報告（[`docs/`](docs/README.md)）を収めた。組み立てた `index.html` は含めていないので、次の手順で作る。

## 組み立て

`./all.sh js` を実行すると、約 7 秒で `index.html` ができる。必要なのは Python 3（標準ライブラリーだけでよい）と Node.js で、Blender は要らない。プログラム、学習内容、画面の部品を変えたときは、この手順だけで足りる。

Version 19 の `index.html` は公開ページと同じ内容になる（SHA-256 `2cda3297b591b30621fba3af5c7ae38075e7e231d00a20879cb93ef27179fe72`、Node.js 22.23 で確認）。Version 18 のソースはコミット `fe760c7` にあり、形のデータは Version 18 と 19 で同じである。形状データの圧縮に Node.js の zlib を使うため、別の版の Node.js では値が変わることがある。

## 形の作り直し

1. Python 3.13 の仮想環境に `bpy`（Blender 5.3）、`numpy`、`scipy`、`scikit-image` を入れ、その Python の場所を環境変数 `BPY` に渡す（例：`BPY=~/bvenv/bin/python ./all.sh`）。`import bpy` は `mathutils` より先に書く。
2. 腹部の臓器から作り直すときは `./all.sh`、骨盤は `./allpel.sh`、内側アプローチは下の表の手順による。まとめと組み立てを行う `pack.py`、`pelpack.py`、`medpack.py`、`sipack.py` は、`numpy` と `scipy` のある通常の Python で動く。
3. Z-Anatomy の配布ファイルから始めるとき（`zpel.py`）だけは、`.blend` を `zsrc/blend/Startup.blend` に置く。ふだんは、アプリの座標へ移し終えた `zpel.npz` を使う。

## 工程（腹部の臓器）

| 順 | ファイル | 内容 |
|---|---|---|
| 1 | `calot.py`、`calot2.py` | 肝門部と Calot 三角の構造、胆嚢を挙上したときの形、陰影 |
| 2 | `appx.py` | 虫垂、虫垂間膜、虫垂動脈 |
| 3 | `aoall.py` | そのほかの臓器の陰影 |
| 4 | `pack.py`（`meshfix.py`） | 形と陰影を `src/lx_add.json` にまとめる。肝臓は、折り返した細い三角形を `meshfix.py` で開いてから書き出す（確認は `livchk.py`） |

## 工程（腎臓の差し替え、Version 18）

| 順 | ファイル | 内容 |
|---|---|---|
| 1 | `kidreg.py` | BodyParts3D の腎臓を本モデルの座標へ合わせる。肝臓・脾臓・胆嚢・副腎の表面を相似変換の ICP で重ね、その変換を腎臓に使う |
| 2 | `kidfit.py` | となりの臓器へのめり込みがなくなる位置まで、平行移動・回転・拡大をごく小さく加える |
| 3 | `kidpack.py` | 隣接臓器の圧痕をつけて間引き、`src/lx.json` の `kidL`・`kidR` を置き換える |
| 4 | `kidure.py` | 右の腎盂を新しい腎門へ合わせる |
| 5 | `ureter.py` | 尿管が大腰筋の前面を下り、腸骨動静脈の前を越えて外腸骨静脈の内側へ入るように、尿管と総腸骨〜外腸骨静脈の横断面を高さごとに移す。移す量は最小二乗で求める。大腰筋は、外腸骨動脈の通る溝を付けて面を作り直す。もとの形は `kid/ure0.json` にあり、何度実行しても同じ結果になる。確認は `t/urein.py`（尿管がほかの臓器へ入り込んだ点）と `t/uresec.py`（横断面の図） |
| 6 | `aoall.py 0`・`1`・`2`、`pack.py` | 陰影をつけ直してまとめる |
| 7 | `t/retd.cjs`、`kidret.py` | 後腹膜の高さを、骨盤の面との継ぎ目だけ従来の高さへ揃える差分 `src/lx_ret.json` を作る。先に `src/lx_ret.json` を消して `./all.sh js` を実行し、`retd.cjs ret18` で高さを書き出す |

後腹膜の高さは腹部の臓器から計算しているので、工程 1〜6 のどれかをやり直したときは 7 も実行し、続けて下の内側アプローチの面も作り直す。

入力の STL（FMA7204・7205 腎臓、7196 脾臓、7197 肝臓、7202 胆嚢、15629・15630 副腎）は BodyParts3D の配布データで、`bp3d/` に入れた。

## 工程（骨盤、Version 17 と同じ）

| 順 | ファイル | 内容 |
|---|---|---|
| 1 | `zpel.py`、`pelbody.py` | Z-Anatomy の骨・筋・血管をアプリの座標へ移し（`zpel.npz`）、骨と筋からの距離を格子の上に作る（`body.npz`） |
| 2 | `pelbase.py` | 後腹壁、腸骨窩、仙骨前面の高さの地図（`pelbase.npz`） |
| 3 | `pelbuild.py`（`pelsdf.py`、`pelm.py`、`pelf.py`） | 腹膜の面を符号つき距離の場（0.15 cm の格子）として組み立てる。男女別 |
| 4 | `pelmesh.py` | 等値面を取り出し、Blender で間引く |
| 5 | `pelcol.py`（`pelfcol.py`、`pelwcol.py`） | 頂点の色と、構造を区別する標識 |
| 6 | `peldef.py` | 子宮を挙上した形 |
| 7 | `pelao.py` | 陰影（環境遮蔽） |
| 8 | `pelves.py` | 腹膜の表在血管 |
| 9 | `peltube.py`、`fimb.py`、`pelapp.py` | 腹膜の下を走る管（尿管、精管、精巣動静脈、下腹壁動静脈）、卵管采、腹膜垂 |
| 10 | `pelpatch.py`（`pelwin*.py`、`pelwtube*.py`） | 腹膜を開いた視野（骨盤側壁、鼠径部、岬角）と、子宮を後方へ倒した形 |
| 11 | `pelover.py` | 鼠径部の三角 |
| 12 | `pelpack.py` | 形を `src/lx_pel.json` にまとめる |
| 13 | `sigpath.py`（`sigapply.sh`） | S状結腸の中心線。曲がりの半径が管の半径を下回らず、後腹膜やほかの臓器とぶつからない走行を最小二乗で求め、`sig.js` へ書き込む。入力の `sigdump.json` は `t/sigdump.cjs` で作る |

## 工程（S状結腸間膜の内側アプローチ、Version 18）

| 順 | ファイル | 内容 |
|---|---|---|
| 1 | `med_field.py` | 腹膜の切開、後腹膜下筋膜の床、腹側へ持ち上げた結腸間膜を、後腹膜と骨盤にまたがる細かい格子の場として作る（`med_fld.npz`） |
| 2 | `med_patch.py 17000`（`med_tube.py`） | 面を取り出して間引き、色・名前・陰影をつける。下腸間膜動静脈、尿管、性腺動静脈、上下腹神経叢などの管も作る（`pw_mi.npz`、`tube_mi.npz`、`hide_mi.json`） |
| 3 | `medpack.py` | `src/lx_med.json` にまとめる。骨盤の面から外す三角形は、剥離した面の尾側の縁（z=11.44）より頭側に収まるものだけにする。縁をまたぐ三角形まで外すと、縁との間にすき間があく |

## 工程（大網・結腸・小腸の位置、Version 18）

| 順 | ファイル | 内容 |
|---|---|---|
| 1 | `omcom.py`、`omsim.py` | 頭側へめくった大網。横行結腸の大網ひもを折り目にして、前掛けの部分を Blender のクロスで胃・肝の上へ落とす（`om/sim.npz`） |
| 2 | `omfit.py` | 布の形へ、もとの大網の表裏 2 葉（9,002 点）を写す（`om/fit.npz`、`src/lx_om.json`）。確認は `omchk.py`、`omview.py` |
| 3 | `colcl.py` | 結腸の中心線と半径（`src/lx_col.json`）。小腸が結腸の中へ入らないようにする当たり判定に使う |
| 4 | `t/sisolve.cjs` → `sipack.py` | 体位・大網・小腸よけの組み合わせごとに、結腸・大網・肝・胃・ほかのループ・スコープの通り道を避けた小腸の位置を解き、`src/lx_sit.json` にまとめる |

小腸を解くコマンドは `cd t; AT=0.002 FRESH=1 VP=300x200 node r.cjs sisolve.cjs 111,211,311,411,011,511 1300` で、そのほかの組み合わせは `AT=0.02`、反復 900 回とする。キーは「体位・大網・小腸よけ」の順の 3 桁である。

## プログラムの組み立て

`src/main.js` と `src/head.html` は自動で作られるので、直接は編集しない。`p1.py`〜`p11.py` が Version 14 のプログラム（`src/main.v14fix.js`）を順に書き換える。

| ファイル | 内容 |
|---|---|
| `p1.py`〜`p4.py` | Version 15〜17 の内容。`pel.js`（骨盤の表示と切り替え）、`pelui.js`（名前・標本点・強調）、`sig.js`（S状結腸と間膜）、`lab.js`（名前と引出線）、`look.js`（視野の一覧と「見る」）などを組み込む |
| `p5h.py` | `src/head.v17.html` に学習モード・ダイヤル・案内文を加えて `src/head.html` を作る |
| `p5.py` | `aid.js`（斜視鏡のダイヤル、手元と先端の矢印、操作の向き）、`lessons.js`（学習内容と文献）、`learn.js`（学習の進行・判定・記録）を組み込む |
| `p6.py` | 内側アプローチの視野 |
| `p7.py`（`pelpart.js`） | 骨盤の面の部分ごとの表示・非表示、後腹膜を外したときの深部。切り口は、部分の標識を面の上でならした値（`aH`）が 0.5 になる線で、画素ごとに切る |
| `p8.py` | 圧縮した形状データの読み込み、当たり判定の遅延初期化、静止時の描画の間引き、方向の名札 |
| `p9.py` | 胸腔鏡：心膜・大血管の外側に張った縦隔胸膜、胸膜の下を走る神経の索、胸膜の下縁と胸膜頂の修正、右の脊柱のわきで胸膜の下縁を横隔膜の面まで延ばす処理（`vClose`） |
| `p10.py`（`atlab.js`） | 名前と「見る」の修正：透かした肝十二指腸間膜の中の脈管、胆嚢板、結腸ひもの名前、胸膜頂と第12肋骨より尾側の名前、「見る」で目的の構造を画面の中央に置く計算。3D アトラスの名前は `atlab.js` で、見えている面の点を指す引出線つきに作り直した |
| `p11.py` | 術式ガイドの共通形式で使う表示（Version 19）。Rouvière溝と S4 の基部を結ぶ安全境界と、その背側の赤い帯、ガイドで指定した段階だけに出す名札（S4 の基部、腹膜越しの Hesselbach三角と大腿輪、大腿神経）、押した確認項目の名札を先に置く処理、名札の置き方の固定 |
| `src/build.py` | 形状データ（`src/lx*.json`）を `pack/lx_all.json` にまとめ、`pack/pack.mjs` で圧縮し、`src/head.html`・`src/main.js` とあわせて `index.html` を組み立てる |

## 術式ガイドの共通形式（Version 19）

胆嚢摘出術（`chole`）と TAPP（`tapp`）は、同じ構成のガイドで作ってある。ほかの術式を加えるときも、`lessons.js` の `COURSES` に次の形で書けば、`learn.js` が同じ画面を作る。

| 項目 | 内容 |
|---|---|
| `tpl: 1` | 共通形式の科目に付ける印。カードの見出しに段階の役割（体位と視野、目印、危険領域、critical view、変異と出血、深部と対応）が出る。スマートフォンでは、題とボタンを残して本文だけが縦に動く |
| `g` | ガイドの 6 段階。1 段階目は `act`（体位と視野を 3 択から選ぶ）、2〜6 段階目は `see`（見て読む） |
| `d`、`w`、`c`、`lab` | 操作内容、「なぜ」、「注意」、引出線の名札。`see` の段階には 4 つとも書く。文献は `<sup>番号</sup>` で `REFS` を指す |
| `cv` | 4 段階目の確認項目。`{ n: 文, k: [名札のキー] }` を並べる。押すと印が付き、`k` の構造と名札が光る。`k` は、その段階の `lab` にあるものから選ぶ |
| `r4u: 1` | 安全境界の線と赤い帯を出す（胆嚢摘出術の 3 段階目） |
| `tg` | お手本の視野を解くときの目標。`k` は構造のキー、`ja` は構造の名前、`cm` はレンズからの距離の範囲 |

実践課題（`p`）と確認問題（`q`）も 6 つずつにそろえた。項目の欠落、段階の数と種類、文献番号は `t/fmt.cjs` で調べる。

## お手本の視野

`cd t; FRESH=1 VP=900x560 node r.cjs solve.cjs 科目 [段階]` の結果が `lv/科目.json` に入り、`./mlv.sh 科目 …` で `lv.json` へまとめて組み立て直す。環境変数 `PORT=0` で臍部のポートに限り、目標の `nr` は「その名札から 2.5 cm 以内」の条件を表す。ガイドの段階では、`lab` の点がすべて見える視野を優先する。

共通形式の科目は、スマートフォンの視野も別に解く。カードが画面の 4〜5 割を占め、PC の視野のままでは名札の点がカードの陰に入るためである。`TOUCH=1 DPR=2 FRESH=1 VP=390x844`（縦）と `VP=844x390`（横）で同じ `solve.cjs` を実行すると、PC の視野の近くから候補を選び、縦 7 通り・横 6 通りの画面サイズと、段階へ入る 6 つの方向のすべてで名札を置いてみて、欠ける数の合計がいちばん少ない視野を採る。結果は、キーの末尾に `P`（縦）、`L`（横）を付けて同じファイルへ加える。`learn.js` の `lnView` が画面の向きで使い分け、`lnTurn` が、途中で向きが変わったときに移す。

## 形状データの圧縮

`pack/pack.mjs` は可逆圧縮である。三角形を隣どうしでつながる順に並べ替え、頂点の座標・色・法線を隣の三角形からの予測との差で表し、deflate で圧縮して base64 にする。`pack/verify.mjs` は、展開した値がもとのデータとすべて一致することを確かめる（`node pack/verify.mjs pack/lx_all.json src/tx.json pack/data.txt`）。展開側は `src/unpack.js` である。

## データ

| 場所 | 内容 |
|---|---|
| `src/lx.json`、`src/tx.json`、`src/lx_add.json`、`src/lx_col.json`、`src/lx_om.json`、`src/lx_ret.json`、`src/lx_sit.json` | 組み立てに使う形。腹部の臓器、胸部、大網、結腸の中心線、後腹膜の補正、小腸の位置 |
| `src/lx_pel.json`、`src/lx_med.json` | 組み立てに使う形。骨盤と、S状結腸間膜の内側アプローチ |
| `pw_mi.npz`、`tube_mi.npz`、`med_*`、`hide_mi.json`、`om/` | 作り直しに使う途中のデータ。内側アプローチと大網 |
| `kid/`、`bp3d/`、`aoall2.npz`、`si18/` | 同。腎臓と尿管、小腸 |
| `zpel.npz`、`pelbase.npz`、`ret16.npz`、`cl17.npz`、`epi.npz`、`pvw.npz`、`fimb_f.npz` | 同。骨盤（Version 17 から変更なし） |
| `dump.npz`、`calot_*.npz`、`appx.npz`、`aoall0.npz`、`aoall1.npz` | 同。腹部の臓器（Version 17 から変更なし）。`dump.npz` からは、旧腎臓モデルの形を除いた |

`body.npz`、`fld_*.npz`、`med_fld.npz`、`pv_*.npz`、`ret18.npz`、`om/dump.json` など、スクリプトで作れるものは含めていない（`.gitignore` に挙げた）。`om/dump.json` は `t/omdump.cjs`、`ret18.npz` は `kidret.py`、`med_fld.npz` は `med_field.py` で作る。

## 試験

`t/` に入れた。先に `npm install --prefix srv18 three@0.160.0 three-mesh-bvh@0.7.6` で three.js を手元に置き、`./all.sh js` を実行しておく。ほかに Playwright と Chromium が要る。`t/mk_test.py` が three.js を手元のファイルから読む試験用ページ（`srv18/fast.html` は標本化なしで描画を止められるもの、`full.html` は公開ページと同じ描画、`cap.html` は公開ページと同じ描画で図の撮影に使うもの）を作り、`t/pw.cjs` が Playwright の通信に割り込んでそのファイルを返す（サーバーは不要）。`FRESH=1 VP=幅x高さ node r.cjs 手順.cjs 引数` の形で実行する。

| 種類 | ファイル |
|---|---|
| 学習モード | `play.cjs`（課題を実際のドラッグ・スクロールで最後まで進める。`pl.sh`、`plall.sh`、科目の順を入れ替えて続ける `plchain.sh`）、`obq.cjs`（斜視の角度が科目の間で引き継がれないか）、`flow.cjs`（中断・再開・戻る）、`res.cjs`（結果の画面と記録）、`l4.cjs`・`nt.cjs`（各段階の画面）、`gl.cjs`（ガイドで示す名前が画面に出ているか）、`plab.cjs`（その名前が画面の内側で、カードに隠れずに読めるか）、`prand.cjs`（段階を不規則な順に開いたときに名前が欠けないか。`sizes.sh` はスマートフォンの 13 通りの画面で流す）、`cenlab.cjs`（名前の点が、画面中央の構造名の下に隠れないか）、`rot.cjs`（端末の向きを変えたときに名前が欠けないか）、`cvrow.cjs`・`cvback.cjs`・`cvuse.cjs`（確認項目の行を押したときの表示、視野を動かしたあとの戻り、押す前後の操作）、`glat.cjs`（その名前の点の真下に、示した構造があるか）、`fmt.cjs`（術式ガイドの共通形式の検査）、`gshot.cjs`（ガイドの段階の撮影）、`r4ut.cjs`（安全境界の線を張る計算の時間）、`qn.cjs`（構造あての問題と選択肢）、`qz.cjs`（出題されうる構造の総当たり）、`qamb.cjs`（印の近くにある似た名前が選択肢に混ざらないか）、`qdrop.cjs`（1 回の問題数）、`qspot.cjs`（印の位置の画像）、`lsheet.cjs`（学習モードの画面の撮影） |
| 面の抜け | `leak.js`・`leakw.js`（腹腔と展開した視野）、`leaki.js`（内側アプローチの視野。`leaki2.js` は抜けた所の面の縁を示す）、`vleak.cjs`（胸腔。`vleakp.cjs` は抜けた光線の位置、`vhole.cjs` は抜けた範囲の形、`vedge.cjs` は胸膜の下縁と横隔膜の位置関係を示す） |
| 視野と名前 | `look.cjs`・`pi.cjs`（「代表的な視野」と「見る」）、`names.cjs`（あらゆる向きの構造の名前を集め、欠けた名前を探す）、`labat.cjs`（引出線の点の真下にある構造が名前と一致するか）、`labfk.cjs`（視野を止めている間に名前が点滅しないか）、`glw.cjs`・`glw2.cjs`（ガイドの名前が出ない理由）、`labfl.cjs`、`labt.js`、`vlab.cjs`、`lab17.cjs`・`lab17b.cjs`（Version 17 の名前の誤りの確認）、`atlab.cjs`（アトラスの名前を 9 方向で調べる。Version 17 には `atlab17.cjs`、画面の撮影は `atlab2.cjs`）、`lens.cjs`、`hit.js`、`aim.js`、`und.cjs`（縦隔胸膜越しの構造の左右）、`phr.cjs`、`plsec.cjs`・`secpic.py`（胸膜・心膜・横隔膜の断面） |
| 形の変化 | `urein.py`・`uresec.py`（尿管と隣の臓器の重なり、横断面）、`fpr.cjs`・`fprcmp.py`（全メッシュの指紋を 2 つの版で比べる）、`sigk.cjs`・`sigf.cjs`（S状結腸の曲がりと裏返り）、`omsi.cjs`・`sichk2.cjs`（大網・結腸・小腸の重なり）、`part.cjs`（骨盤の部分表示）、`hidu.cjs`（部分表示の切り口で、消した側の面に光線が当たらないか）、`ubind.cjs`（子宮の挙上を始めるときの準備計算） |
| 視野を探す道具 | `solve.cjs`（学習の目標の視野）、`vwi.cjs`・`pv.cjs`（内側アプローチ）、`vv.cjs`（胸腔鏡）、`stf.cjs`・`stg.cjs`（体位や展開の組み合わせごと）、`grid.cjs`（格子状の各点の名前） |
| 版の比較 | `cmpv.cjs`（2 つの版を同じ条件で撮る）、`lsame.cjs`（学習データのうち、変えていないはずの部分が前の版と同じか）、`hdr.cjs`（光のにじみに入る明るさ）、`shot.cjs`、`figs*.py`（報告書の図） |
| 画面と操作 | `ui.cjs`、`narr.cjs`（学習の全段階で、カード・小窓・ダイヤルの重なりとはみ出しを調べる）、`narrow.cjs`、`tch.cjs`、`land.cjs`、`foot.cjs`、`keys.cjs`、`cancel.cjs`、`lock.cjs`、`pub.cjs`（公開する HTML そのものを開き、例外と、学習モードの課題を始めるまでを確かめる） |
| 性能 | `boot.cjs`（起動時間とメモリー、CPU の減速つき）、`perf.cjs`（動いている間の計算時間）、`prof*.cjs`（関数・行ごとの時間）、`rest.cjs`（静止時の描画）、`labtm.cjs`（名前の配置にかかる時間）、`bvhchk.cjs`（当たり判定の構造と総当たりの比較）、`gpuc.cjs`（ソフトウェア描画で 1 枚を描く時間）、`perfmed.py`（`perf.cjs` の記録の中央値）、`font.cjs`・`font2.cjs`（Web フォントの応答が遅いときの起動） |

まとめて流すときは、`reg.sh 組`（1〜9。1 組は最大 4 本並列）、`regall.sh`（全組）、`plall.sh`（学習モードの全項目）、`fin19.sh`（術式ガイドの共通形式の試験）を使う。保存用の ZIP は `pkg19.sh` で `drv/` に作る（形のデータの ZIP は `SHAPE=1` を付けたときだけ作る）。環境変数 `PRIV` に、含めてはならない文字列（名前やメールアドレス）を正規表現で渡すと、それを含むファイルがあるときに止まる。

形の検査には `anthro.py`・`vang.py`（鼠径部の位置と角度を解剖体の計測値と比べる）、`expo2.py`（窓の外で腔へ出ている血管を探す）、`poke2.py`（血管の上へ突き出した面を探す）も使う。

## 出典と使用条件

- Z-Anatomy（[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/deed.ja)、Gauthier Kervyn ら）。尿管、総腸骨〜外腸骨静脈、大腰筋は、その形を直したものである。
- BodyParts3D, © The Database Center for Life Science licensed under CC Attribution-Share Alike 2.1 Japan（[CC BY-SA 2.1 JP](https://creativecommons.org/licenses/by-sa/2.1/jp/)）。`bp3d/` の STL は配布データのままで、腎臓は FMA7204・FMA7205 を座標合わせ・間引きして使った。
- 上の 2 つをもとにした形のデータ（`src/lx*.json`、`src/tx.json`、`*.npz` など）には、表示と継承の条件（CC BY-SA）が及ぶ。
- Version 17 まで使っていた非営利限定の腎臓モデル（Lissie Cowley 作、CC BY-NC 4.0）の形は、このリポジトリに含めていない。
- 骨盤の腹膜、女性の内性器と靱帯、腹膜を開いた視野とそこに出る血管・神経、頭側へめくった大網、小腸のループの位置、胸腔鏡の縦隔胸膜と神経の盛り上がりは、骨・筋・大血管などの位置をもとにした作図である。胆嚢摘出術のガイドに示す S4 の基部、Rouvière溝とそれを結ぶ安全境界の線と赤い帯、TAPP のガイドに示す腹膜越しの大腿輪の位置も作図である。
- 学習モードの本文に付けた文献は `lessons.js` の `REFS` にまとめた。解説と問題は文献と照合したが、外科医による監修は受けていない。
