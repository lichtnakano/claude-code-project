# LAP VIEW

腹腔鏡手術の解剖と手順を学ぶ 3D 教材である。ブラウザーで動き、描画には three.js 0.160 を使う。公開ページは https://claude.ai/artifact/5iG2NMaLvJG6tNPEw8HmMw にあり、現在の内容は Version 20 である。

このブランチ（`v21`）は Version 21 である。タイトル画面で術式を選び、手順を順に見る「ガイドモード」か、自由に観察する「フリーモード」を始める。3 つの Phase はすべて終わっており、公開ページの更新と `main` への統合は、報告への了承を得てから行う。

| Phase | 内容 | 状態 |
|---|---|---|
| 1 | 旧コードの削除、TypeScript の土台、形の書き出し、実写画像からのテクスチャ生成 | [報告](docs/reports/修正報告_旧機能の削除と実写テクスチャ_v21.md) |
| 2 | 形のつなぎ目の修正、材質と光の調整、V20・V21・実写の比較、描画時間とメモリの計測 | [報告](docs/reports/修正報告_質感の調整と描画の軽量化_v21.md) |
| 3 | タイトル画面、フリーモードとガイドモード（5 術式・40 手順）、手順の作図、文献との照合 | [報告](docs/reports/修正報告_2モードと手順ガイド_v21.md) |

設計は[実装計画](docs/plans/LAP_VIEW_v21_実装計画.md)に、過去の版の報告は [`docs/`](docs/README.md) にある。Version 20 までの画面・プログラム・形の生成工程は、コミット `d813ed6` から取り出せる。

## 組み立て

Node.js 22.12 以降を使う。

| コマンド | 内容 | 所要時間 |
|---|---|---|
| `npm ci` | 使うパッケージを入れる | 数秒 |
| `npm run pack` | 形の原本から、術式ごとの配信データ `packs/*.json` と構造の型を作る。最初に 1 回と、原本や間引きの条件を変えたときに実行する | 約 3 分 |
| `npm run pack -- --steps [術式…]` | 手順の作図（`pipeline/steps/`）だけをやり直す。間引きまでの結果は、前回のものを使う | 1 術式で数秒 |
| `npm run dev` | 開発用のページを開く | |
| `npm run check` | 型チェック、Lint、組み立て（`dist/`）、削除漏れ・容量・形のつなぎ目・面の乱れ・作図の位置・面のすき間の検査。Playwright 1.63 が要る | 約 2 分 15 秒 |
| `npm test` | 画面の動作の検査。全 40 手順を 4 種類の画面（1280×800、390×844、360×640、844×390）で通し、操作・復旧・メモリをパソコンとスマートフォンの条件で確かめる。`npm run check` のあとに実行する。Playwright 1.63 が要る | 約 5 分 |
| `npm run offline` | 通信せずに開ける 1 ファイルの HTML を、術式で 2 つに分けて `dist-single/` に作り、開いて確かめる | 約 30 秒 |
| `node tests/speed.cjs [--steps]` | 1 コマの描画時間を術式ごとに測る。`--steps` を付けると全手順を測る。ほかの処理を止めて実行する | 約 35 秒 |

## 構成

| 場所 | 内容 |
|---|---|
| `src/procedures/` | 術式ごとの手順のデータ（手順名、形の状態、規定視野、強調・半透明・名札の構造、根拠の文献）。型は `src/types.ts`、文献の一覧は `sources.ts` にある |
| `src/main.ts`、`src/ui/` | 画面。`title.ts`（タイトル）、`guide.ts`・`free.ts`（2 つのモードのバー）、`scope.ts`（3D の画面）、`labels.ts`・`arrange.ts`（名札と、その配置）、`route.ts`（URL との対応） |
| `src/scene/` | 3D 表示。`codec.ts`（形の復元）、`pack.ts`（術式 1 つ分の読み込みと解放）、`normals.ts`（変形した面の法線）、`textures.ts`、`material.ts`（材質と光）、`camera.ts`（視点の操作と移動）、`cavity.ts`（視点の動ける範囲）、`sight.ts`・`anchor.ts`・`probe.ts`（写っている構造の判定と、名札の指す点）、`engine.ts`（描画、露出、解像度の調整、描画が途切れたときの復元） |
| `geometry/abdomen.glb` | 形の原本。5 術式・19 状態で見える構造を、Version 20 の計算結果から書き出した |
| `geometry/viewpoints.json` | 間引きの細かさを決める視点。Version 20 の術式ガイドの視野から取った |
| `pipeline/geometry/` | 原本の書き出し（`bake.cjs`、`gather.mjs`）と、配信データの作成（`pack.mjs`：膜の重なりとつなぎ目の補正 `mend.mjs`、近くで粗く見える所の細分割 `refine.mjs`、間引き、展開図 `unwrap.mjs`、書き出し `assemble.mjs`、圧縮 `encode.mjs`。`raster.mjs` は、どの面が視野に写るかを調べる） |
| `pipeline/steps/` | 手順の作図。切開線、クリップ、結紮、切離した管と膜、剥離面、メッシュ、縫合、腟断端を、術式ごとに形へ書き加える |
| `pipeline/title/render.cjs`、`title/` | タイトル画面の画像と、それを描くプログラム |
| `pipeline/offline.mjs` | 1 ファイルの HTML の組み立て |
| `textures/` | 8 組織のテクスチャ（1024・512 px の WebP）、一覧 `index.json`、計測値 `quality.json`、出典 `ATTRIBUTION.json` |
| `pipeline/textures/` | 実写画像からテクスチャを作る Python プログラム |
| `pipeline/compare/` | V20（`before/`）・V21・実写を同じ縮尺で並べる比較図と、色調・反射・細部の計測 |
| `tests/` | 削除漏れ（`residue.mjs`）、容量（`budget.mjs`）、形のつなぎ目（`shape.mjs`）、面の裏返り・刺さり合い・輪郭の角（`surface.mjs`）、文献の値と比べた作図の位置（`anatomy.mjs`）、面のすき間（`holes.cjs`）、全手順の表示（`steps.spec.cjs`）、操作・復旧・メモリ（`app.spec.cjs`）、1 ファイルの HTML（`offline.cjs`）、描画時間（`speed.cjs`）の検査。`form.mjs` は、`shape.mjs`・`surface.mjs`・`anatomy.mjs` を術式ごとに分けて同時に進める。`tests/fps/` は、実機のフレームレートを測るページ |

座標の単位は cm で、x は患者の左、y は腹側、z は尾側を正とする。

## 手順を直す

手順名、規定視野、強調・半透明・名札は、`src/procedures/<術式>.ts` を書き換えれば変わる。存在しない構造や文献を書くと、型チェックで止まる。規定視野は、視点（`eye`）と注視点（`at`）を cm で書き、縦長の画面だけ別の視点にするときは `tall` に書く。

切開線、クリップ、切離した管などの作図は `pipeline/steps/<術式>.mjs` にある。直したあとは、次の順に進める。

```
npm run pack -- --steps <術式>
npm run check && npm test
GL=mesa LIBGL_ALWAYS_SOFTWARE=1 xvfb-run -a node pipeline/title/render.cjs [術式…]       # タイトル画面の画像。見え方が変わったときだけ
```

## 形の原本を作り直す

原本は、Version 20 の画面を動かして、その場で計算された頂点・法線・色を取り出したものである。形そのものを直すときは、コミット `d813ed6` を別のフォルダーに取り出して `./all.sh js` を実行し、次の順に進める。

```
V20_DIR=<取り出したフォルダー> node pipeline/geometry/bake.cjs <術式> <途中のデータを置くフォルダー>     # chole、appe、tapp、sigm、tlh の 5 回
node pipeline/geometry/gather.mjs <途中のデータを置くフォルダー> geometry/abdomen.glb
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

V20 の術式ガイドと同じ視点で V21 を描き、組織ごとに同じ大きさの区画を切り出して実写と並べる。視点と切り出す範囲は `pipeline/compare/views.json` で指定する。

```
GL=mesa LIBGL_ALWAYS_SOFTWARE=1 xvfb-run -a node pipeline/compare/shoot.cjs       # V21 の撮影。約 1 分
python pipeline/compare/measure.py --photos <写真のフォルダー>                   # 切り出しと計測
node pipeline/compare/sheet.cjs <組織の比較.jpg> <視野の比較.jpg>                # 比較図 2 枚
```

撮影では、ブラウザーに付属するソフトウェア描画（SwiftShader）の代わりに Mesa を使う（`xvfb` と Mesa の OpenGL が要る）。SwiftShader では、縁をなめらかにする処理で、物の輪郭に暗い点が出るためである。検査と描画時間の計測は SwiftShader で行う。

## 実機のフレームレートを測る

```
npx vite build -c tests/fps/vite.config.ts                                       # dist-fps/ に、計測用のページを組み立てる
```

5 術式を 10 秒ずつ動かし、元の解像度のままと、自動調整ありの 2 通りで、1 秒あたりのコマ数を表に出す。公開版には含めない。

## 出典と使用条件

- 形：Z-Anatomy（[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/deed.ja)、Gauthier Kervyn ら）。尿管、総腸骨〜外腸骨静脈、大腰筋は、その形を直したものである。
- 形：BodyParts3D, © The Database Center for Life Science licensed under CC Attribution-Share Alike 2.1 Japan（[CC BY-SA 2.1 JP](https://creativecommons.org/licenses/by-sa/2.1/jp/)）。腎臓は FMA7204・FMA7205 を座標合わせ・間引きして使った。
- 上の 2 つをもとにした形のデータ（`geometry/abdomen.glb` と `npm run pack` で作る配信データ）には、表示と継承の条件（CC BY-SA）が及ぶ。
- 質感：The Dresden Surgical Anatomy Dataset（DSAD）。Carstens M, Rinner FM, Bodenstedt S, et al. Sci Data. 2023;10(1):3. [doi:10.1038/s41597-022-01719-2](https://doi.org/10.1038/s41597-022-01719-2)。[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.ja)。写真を切り出し、反射・照明むら・陰を除いて貼り合わせ、固有色・法線・粗さ・遮蔽の画像に変換した。論文の本文には非営利の利用とする記載もあり、画像とともに保管されていた説明書の記載と食い違うので、有償で配布する前に原著者へ確認する。
- 骨盤の腹膜、女性の内性器と靱帯、腹膜を開いた視野とそこに出る血管・神経、頭側へめくった大網、小腸のループの位置は、骨・筋・大血管などの位置をもとにした作図である。作図の構造には、`src/generated/structures.ts` で `drawn` を付けた。
- 解剖と手順の内容は文献と照合しているが、外科医による監修は受けていない。
