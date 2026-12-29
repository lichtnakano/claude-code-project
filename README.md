# LAP VIEW

腹腔鏡手術の解剖と手順を学ぶ 3D 教材である。ブラウザーで動き、描画には three.js 0.160 を使う。公開ページは https://claude.ai/artifact/5iG2NMaLvJG6tNPEw8HmMw にあり、現在の内容は Version 20 である。

このブランチ（`v21`）では Version 21 を作っている。3 つの Phase に分け、公開ページの更新と `main` への統合は Phase 3 のあとに行う。

| Phase | 内容 | 状態 |
|---|---|---|
| 1 | 旧コードの削除、TypeScript の土台、形の書き出し、実写画像からのテクスチャ生成 | [報告](docs/reports/修正報告_旧機能の削除と実写テクスチャ_v21.md) |
| 2 | 材質の調整、V20・V21・実写の比較、描画時間とメモリの計測 | 未着手 |
| 3 | タイトル画面、フリーモードとガイドモード（5 術式・40 手順） | 未着手 |

設計は[実装計画](docs/plans/LAP_VIEW_v21_実装計画.md)に、過去の版の報告は [`docs/`](docs/README.md) にある。Version 20 までの画面・プログラム・形の生成工程は、コミット `d813ed6` から取り出せる。

## 組み立て

Node.js 22.12 以降を使う。

| コマンド | 内容 | 所要時間 |
|---|---|---|
| `npm ci` | 使うパッケージを入れる | 数秒 |
| `npm run pack` | 形の原本から、術式ごとの配信データ `public/packs/*.json` と構造の型を作る。最初に 1 回と、原本や間引きの条件を変えたときに実行する | 約 1 分 |
| `npm run dev` | 開発用のページを開く | |
| `npm run check` | 型チェック、Lint、組み立て（`dist/`）、削除漏れと容量の検査 | 約 10 秒 |
| `npm test` | 画面の動作の検査（PC 1280×800、スマートフォン 390×844）。`npm run check` のあとに実行する。Playwright 1.63 が要る | 約 1 分 |

## 構成

| 場所 | 内容 |
|---|---|
| `src/main.ts`、`src/ui/`、`src/procedures/` | 画面と術式の一覧 |
| `src/scene/` | 3D 表示。`codec.ts`（形の復元）、`pack.ts`（術式 1 つ分の読み込みと解放）、`textures.ts`、`material.ts`（材質）、`camera.ts`（視点の操作）、`engine.ts`（描画と露出） |
| `geometry/abdomen.glb` | 形の原本。5 術式・19 状態で見える構造を、Version 20 の計算結果から書き出した |
| `geometry/viewpoints.json` | 間引きの細かさを決める視点。Version 20 の術式ガイドの視野から取った |
| `pipeline/geometry/` | 原本の書き出し（`bake.cjs`、`gather.mjs`）と、配信データの作成（`pack.mjs`） |
| `textures/` | 7 組織のテクスチャ（1024・512 px の WebP）、一覧 `index.json`、計測値 `quality.json`、出典 `ATTRIBUTION.json` |
| `pipeline/textures/` | 実写画像からテクスチャを作る Python プログラム |
| `tests/` | 削除漏れ、容量、画面の動作の検査 |

座標の単位は cm で、x は患者の左、y は腹側、z は尾側を正とする。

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
python pipeline/textures/sheet.py --photos <写真のフォルダー> --textures textures --out docs/figures/LAP_VIEW_v21_テクスチャと実写の比較.jpg
```

使う写真と範囲、1 cm あたりの画素数、組織ごとの明るさと凹凸の強さは `pipeline/textures/sources.json` で指定する。

## 出典と使用条件

- 形：Z-Anatomy（[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/deed.ja)、Gauthier Kervyn ら）。尿管、総腸骨〜外腸骨静脈、大腰筋は、その形を直したものである。
- 形：BodyParts3D, © The Database Center for Life Science licensed under CC Attribution-Share Alike 2.1 Japan（[CC BY-SA 2.1 JP](https://creativecommons.org/licenses/by-sa/2.1/jp/)）。腎臓は FMA7204・FMA7205 を座標合わせ・間引きして使った。
- 上の 2 つをもとにした形のデータ（`geometry/abdomen.glb` と `npm run pack` で作る配信データ）には、表示と継承の条件（CC BY-SA）が及ぶ。
- 質感：The Dresden Surgical Anatomy Dataset（DSAD）。Carstens M, Rinner FM, Bodenstedt S, et al. Sci Data. 2023;10(1):3. [doi:10.1038/s41597-022-01719-2](https://doi.org/10.1038/s41597-022-01719-2)。[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.ja)。写真を切り出し、反射・照明むら・陰を除いて貼り合わせ、固有色・法線・粗さ・遮蔽の画像に変換した。論文の本文には非営利の利用とする記載もあり、画像とともに保管されていた説明書の記載と食い違うので、有償で配布する前に原著者へ確認する。
- 骨盤の腹膜、女性の内性器と靱帯、腹膜を開いた視野とそこに出る血管・神経、頭側へめくった大網、小腸のループの位置は、骨・筋・大血管などの位置をもとにした作図である。作図の構造には、`src/generated/structures.ts` で `drawn` を付けた。
- 解剖と手順の内容は文献と照合しているが、外科医による監修は受けていない。
