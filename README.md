# LAP VIEW

腹腔鏡手術の解剖と手順を学ぶ 3D 教材である。ブラウザーで動き、描画には three.js 0.160 を使う。公開ページは https://claude.ai/artifact/5iG2NMaLvJG6tNPEw8HmMw にあり、現在の内容は Version 20 である。

このブランチ（`v22`）は Version 22 である。タイトル画面で術式を選び、手順を順に見る「ガイドモード」か、自由に観察する「フリーモード」を始める。術式は、胆嚢摘出術、虫垂切除術、鼠径ヘルニア修復術（TAPP）、子宮全摘術の 4 つで、合わせて 32 手順ある。

カメラは、臍部のポートを支点とする 30°斜視鏡として動く。鉗子は、術式ごとの標準的なポートに置いたトロッカーの中心を必ず通り、腹壁の外から組織へ届く。ガイドモードで手順を進めると、視野、鉗子、組織が、前の場面から次の場面へ続けて動く。

| 段階 | 内容 | 状態 |
|---|---|---|
| 1 | 低品質だった術式と神経の削除、鉗子 10 種とトロッカーの形・材質、支点の拘束、斜視鏡のカメラ、32 手順の規定視野と器具の配置 | 完了 |
| 2 | 手順の間の連続した動き（時間軸と、胆嚢摘出術・虫垂切除術の 14 遷移） | 完了 |
| 3 | TAPP のヘルニア門の陥凹、外側大腿皮神経の露出、7 遷移 | 完了 |
| 4 | 子宮全摘術の骨盤の作り直しと 7 遷移、総合検査、報告 | 作業中 |

公開ページの更新と `main` への統合は、報告への了承を得てから行う。設計は[実装計画](docs/plans/LAP_VIEW_v22_実装計画.md)に、過去の版の報告は [`docs/`](docs/README.md) にある。Version 21 はブランチ `v21` にあり、Version 20 までの画面・プログラム・形の生成工程は、コミット `d813ed6` から取り出せる。

## 組み立て

Node.js 22.12 以降を使う。

| コマンド | 内容 | 所要時間 |
|---|---|---|
| `npm ci` | 使うパッケージを入れる | 数秒 |
| `npm run pack` | 形の原本から、術式ごとの配信データ `packs/*.json` と構造の型を作る。最初に 1 回と、原本や間引きの条件を変えたときに実行する | 約 3 分 |
| `npm run pack -- --steps [術式…]` | 手順の作図（`pipeline/steps/`）だけをやり直す。間引きまでの結果は、前回のものを使う | 1 術式で数秒。TAPP は約 50 秒 |
| `npm run dev` | 開発用のページを開く | |
| `npm run check` | 型チェック、Lint、組み立て（`dist/`）、削除漏れ・容量・形のつなぎ目・面の乱れ・作図の位置・面のすき間の検査。Playwright 1.63 が要る | 約 5 分 |
| `npm test` | 画面の動作の検査。全 32 手順を 4 種類の画面（1280×800、390×844、360×640、844×390）で通し、操作・復旧・メモリをパソコンとスマートフォンの条件で確かめる。器具の支点と、鏡筒の可動域は、描画に使う値から直接調べる。`npm run check` のあとに実行する。Playwright 1.63 が要る | 約 11 分 |
| `npm run offline` | 通信せずに開ける 1 ファイルの HTML を、術式で 2 つに分けて `dist-single/` に作り、開いて確かめる | 約 30 秒 |
| `node tests/speed.cjs [--steps\|--moves]` | 1 コマの描画時間を術式ごとに測る。`--steps` を付けると全手順を、`--moves` を付けると手順の間の動きを測る。ほかの処理を止めて実行する | 約 35 秒 |

## 構成

| 場所 | 内容 |
|---|---|
| `src/procedures/` | 術式ごとの手順のデータ（ポート、手順名、形の状態、規定視野、器具の位置と開き、強調・半透明・名札の構造、根拠の文献、手順の間の動き）。型は `src/types.ts`、文献の一覧は `sources.ts` にある |
| `src/main.ts`、`src/ui/` | 画面。`title.ts`（タイトル）、`guide.ts`・`free.ts`（2 つのモードのバー）、`monitor.ts`（3D の画面）、`dial.ts`（光学軸の回転つまみ）、`labels.ts`・`arrange.ts`（名札と、その配置）、`route.ts`（URL との対応） |
| `src/scene/` | 3D 表示。`codec.ts`（形の復元）、`pack.ts`（術式 1 つ分の読み込みと解放）、`normals.ts`（変形した面の法線）、`textures.ts`、`material.ts`（組織の材質と光）、`scope.ts`（臍部を支点とする斜視鏡と、その操作）、`cavity.ts`（鏡筒の動ける範囲）、`clock.ts`（手順の間を進む時間軸）、`flow.ts`（時間軸の位置での、組織の形と器具の動き）、`rig.ts`（器具をトロッカーの軸に合わせる計算）、`forge.ts`（鉗子とトロッカーの形）、`metal.ts`（鉗子とトロッカーの材質）、`sight.ts`・`anchor.ts`・`probe.ts`（写っている構造の判定と、名札の指す点）、`engine.ts`（描画、露出、解像度の調整、描画が途切れたときの復元） |
| `geometry/abdomen.glb` | 形の原本。4 術式で見える構造を、Version 20 の計算結果から書き出した |
| `geometry/viewpoints.json` | 間引きの細かさを決める視点。Version 20 の術式ガイドの視野から取った |
| `pipeline/geometry/` | 原本の書き出し（`bake.cjs`、`gather.mjs`）と、配信データの作成（`pack.mjs`：膜の重なりとつなぎ目の補正 `mend.mjs`、近くで粗く見える所の細分割 `refine.mjs`、間引き、展開図 `unwrap.mjs`、書き出し `assemble.mjs`、圧縮 `encode.mjs`。`raster.mjs` は、どの面が視野に写るかを調べる） |
| `pipeline/steps/` | 手順の作図。切開線、クリップ、結紮、切離した管と膜、剥離面、メッシュ、縫合、腟断端を、術式ごとに形へ書き加え、腹壁にトロッカーの孔をあける（`port.mjs`）。手順と手順の間で組織を動かすための形も、ここで作る（`move.mjs`、腸は `gut.mjs`、メッシュは `cloth.mjs`）。TAPP の腹膜は、ヘルニア門のくぼみ（`orifice.mjs`）と切開した腹膜の弁（`flap.mjs`）を、伸びにくい膜の計算（`cloak.mjs`）で動かす |
| `pipeline/pelvis/` | 骨盤の壁の作り直し。`groin.sh` が、鼠径部の壁の層（Hesselbach三角、内鼠径輪、大腿輪、腸恥靱帯、Cooper靱帯など）と、その上の血管・神経・精管を作り、`insert.mjs` が形の原本へ収める |
| `pipeline/title/render.cjs`、`title/` | タイトル画面の画像と、それを描くプログラム |
| `pipeline/offline.mjs` | 1 ファイルの HTML の組み立て |
| `textures/` | 8 組織のテクスチャ（1024・512 px の WebP）、一覧 `index.json`、計測値 `quality.json`、出典 `ATTRIBUTION.json` |
| `pipeline/textures/` | 実写画像からテクスチャを作る Python プログラム |
| `pipeline/compare/` | V20（`before/`）・V22・実写を同じ縮尺で並べる比較図と、色調・反射・細部の計測 |
| `tests/` | 削除漏れ（`residue.mjs`）、容量（`budget.mjs`）、形のつなぎ目（`shape.mjs`）、面の裏返り・刺さり合い・輪郭の角（`surface.mjs`）、文献の値と比べた作図の位置（`anatomy.mjs`）、面のすき間（`holes.cjs`）、全手順の表示（`steps.spec.cjs`）、操作・復旧・メモリ（`app.spec.cjs`）、器具の支点（`rig.spec.cjs`）、鏡筒の可動域（`scope.spec.cjs`）、手順の間の連続性と時間（`motion.spec.cjs`）、TAPP のヘルニア門の陥凹と外側大腿皮神経の見え方（`tapp.spec.cjs`）、1 ファイルの HTML（`offline.cjs`）、描画時間（`speed.cjs`）の検査。`form.mjs` は、`shape.mjs`・`surface.mjs`・`anatomy.mjs` を術式ごとに分けて同時に進める。`tests/lab/` は、好きな手順の位置と視野を描く、検査と作図のページ、`tests/fps/` は、実機のフレームレートを測るページ |

座標の単位は cm で、x は患者の左、y は腹側、z は尾側を正とする。

## 手順を直す

手順名、規定視野、強調・半透明・名札は、`src/procedures/<術式>.ts` を書き換えれば変わる。存在しない構造や文献を書くと、型チェックで止まる。

規定視野（`pose`）は、鏡筒の左右の向き `yaw`（頭側が 0°、患者の左が正）、水平から背側への傾き `pitch`、挿入の深さ `depth`（cm）、光学軸の回転 `spin`（0°で背側、180°で腹側を見る）で書き、縦長の画面だけ別の視野にするときは `tall` に書く。

器具（`tools`）は、ポート `port`、種類 `tool`、つまむ構造 `on` か先端の位置 `at`（cm）、ジョーの開き `open`（度）、軸のまわりの回転 `roll`（度）で書く。シャフトの向きと長さは、ポートの位置と先端の位置から決まるので、データには書かない。

切開線、クリップ、切離した管などの作図は `pipeline/steps/<術式>.mjs` にある。直したあとは、次の順に進める。

```
npm run pack -- --steps <術式>
npm run check && npm test
GL=mesa LIBGL_ALWAYS_SOFTWARE=1 xvfb-run -a node pipeline/title/render.cjs [術式…]       # タイトル画面の画像。見え方が変わったときだけ
```

## 形の原本を作り直す

原本は、Version 20 の画面を動かして、その場で計算された頂点・法線・色を取り出したものである。形そのものを直すときは、コミット `d813ed6` を別のフォルダーに取り出して `./all.sh js` を実行し、次の順に進める。

```
V20_DIR=<取り出したフォルダー> node pipeline/geometry/bake.cjs <術式> <途中のデータを置くフォルダー>     # chole、appe、tapp、tlh の 4 回
node pipeline/geometry/gather.mjs <途中のデータを置くフォルダー> geometry/abdomen.glb
pipeline/pelvis/groin.sh <取り出したフォルダー> <Python>                          # 鼠径部の壁。前もって ./allpel.sh を 1 度実行しておく。Python には bpy、numpy、scipy、scikit-image が要る
npm run pack
```

## テクスチャを作り直す

写真は再配布していない。DSAD（下記）から、`textures/ATTRIBUTION.json` に挙げた番号の画像を取得し、`dsad__p<症例>_<番号>.jpg` の名前で 1 つのフォルダーに置く。

```
pip install -r pipeline/textures/requirements.txt
python pipeline/textures/build.py --photos <写真のフォルダー> --out textures     # 約 50 秒
python pipeline/textures/check.py textures                                       # 寸法、容量、継ぎ目、反射の残り、出典の検査。写真は要らない
python pipeline/textures/sheet.py --photos <写真のフォルダー> --textures textures --out docs/figures/LAP_VIEW_v21_Phase2_テクスチャと実写の比較.jpg
```

使う写真と範囲、1 cm あたりの画素数、組織ごとの明るさと凹凸の強さは `pipeline/textures/sources.json` で指定する。

## 実写と比べる

V20 の術式ガイドと同じ視点で V22 を描き、組織ごとに同じ大きさの区画を切り出して実写と並べる。視点と切り出す範囲は `pipeline/compare/views.json` で指定する。

```
GL=mesa LIBGL_ALWAYS_SOFTWARE=1 xvfb-run -a node pipeline/compare/shoot.cjs       # V22 の撮影。約 1 分
python pipeline/compare/measure.py --photos <写真のフォルダー>                   # 切り出しと計測
node pipeline/compare/sheet.cjs <組織の比較.jpg> <視野の比較.jpg>                # 比較図 2 枚
```

撮影では、ブラウザーに付属するソフトウェア描画（SwiftShader）の代わりに Mesa を使う（`xvfb` と Mesa の OpenGL が要る）。SwiftShader では、縁をなめらかにする処理で、物の輪郭に暗い点が出るためである。検査と描画時間の計測は SwiftShader で行う。

## 実機のフレームレートを測る

```
npx vite build -c tests/fps/vite.config.ts                                       # dist-fps/ に、計測用のページを組み立てる
```

4 術式を 10 秒ずつ動かし、元の解像度のままと、自動調整ありの 2 通りで、1 秒あたりのコマ数を表に出す。公開版には含めない。

## 出典と使用条件

- 形：Z-Anatomy（[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/deed.ja)、Gauthier Kervyn ら）。尿管、総腸骨〜外腸骨静脈、大腰筋は、その形を直したものである。
- 形：BodyParts3D, © The Database Center for Life Science licensed under CC Attribution-Share Alike 2.1 Japan（[CC BY-SA 2.1 JP](https://creativecommons.org/licenses/by-sa/2.1/jp/)）。腎臓は FMA7204・FMA7205 を座標合わせ・間引きして使った。
- 上の 2 つをもとにした形のデータ（`geometry/abdomen.glb` と `npm run pack` で作る配信データ）には、表示と継承の条件（CC BY-SA）が及ぶ。
- 質感：The Dresden Surgical Anatomy Dataset（DSAD）。Carstens M, Rinner FM, Bodenstedt S, et al. Sci Data. 2023;10(1):3. [doi:10.1038/s41597-022-01719-2](https://doi.org/10.1038/s41597-022-01719-2)。[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.ja)。写真を切り出し、反射・照明むら・陰を除いて貼り合わせ、固有色・法線・粗さ・遮蔽の画像に変換した。論文の本文には非営利の利用とする記載もあり、画像とともに保管されていた説明書の記載と食い違うので、有償で配布する前に原著者へ確認する。
- 骨盤の腹膜、女性の内性器と靱帯、腹膜を開いた視野とそこに出る血管・神経、頭側へめくった大網、小腸のループの位置は、骨・筋・大血管などの位置をもとにした作図である。鉗子とトロッカーは、市販品の寸法に合わせた作図である。作図の構造には、`src/generated/structures.ts` で `drawn` を付けた。
- 解剖と手順の内容は文献と照合しているが、外科医による監修は受けていない。
