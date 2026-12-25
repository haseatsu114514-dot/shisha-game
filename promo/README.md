# 水煙前線 -EN:CODE- 公式サイト

公開先: [公式サイト](https://haseatsu114514-dot.github.io/shisha-game/promo/)。
同じGitHub Pagesの [ゲーム本体](https://haseatsu114514-dot.github.io/shisha-game/remake/) へ、
「遊ぶ」から進む。静的サイトで、本文・絵・スクリプトは `promo/` の中だけで完結する。
GitHub Actionsが `main` の更新に合わせて公開する。ルートのリダイレクトやゲーム本体は変更しない。

## 確認する

```bash
python3 -m http.server 8124 --bind 127.0.0.1  # リポジトリのルート
# http://127.0.0.1:8124/promo/
node promo/tools/check.mjs
python3 promo/tools/build_images.py --check
PLAYWRIGHT_PATH=/path/to/playwright node promo/tools/check-browser.cjs
```

ブラウザテストは初画面の「遊ぶ」、冒頭の二択、章リンク、人物と遊びかたの切替、
地図の昼夜と店の切替、画像の実寸比率・拡大表示、スマホメニュー、キーボード、
動きを減らす設定、JavaScriptなしでの閲覧、横幅を確認する。
URLを指定するには `PROMO_URL`、証拠画像の保存先は `PROMO_PROOF`。
ゲーム本体を含まない手元チェックでは `../remake/` の行き先だけ確かめ、
公開後は実際のゲーム開始ページのHTTP応答も確認する。

## 直す場所

- `index.html`: 文章・人物と店舗の情報・画像のキャプション・SEO/OGP。
  `og:url` と canonical は現在の公開URLを使う。共有用画像は `ogp.jpg`（1200×630）。
  試し読みは `data/dialogue/ch1_main.json` の `ch1_opening` を抜粋したもの。
  `opening_decision` の二択と、選んだ直後の `accept`・`hesitate` の冒頭だけを掲載。
  どちらを開いても本編を起動せず、セーブしない。
- `css/site.css`: モバイルとPCの構成。橙須の夜景から店内、章扉、人物へとつなぐ。
  舞台紹介は地図の昼夜に合わせて周囲の色も変える。
- `js/site.js`: 背景絵の手動選択・任意の自動切替、人物、遊びかた、地図、拡大表示。
  キービジュアルは手動選択が初期状態。動きを減らす設定では自動切替を出さない。
  JavaScriptなしでも試し読みの二択を開ける。「遊びかた」は4場面すべて縦に並び、画像リンクから元画像を開ける。
- `img/`: 採用素材を公式サイト用に軽くしたもの。自動同期分の出典は `img/sources.json`。
- `img/gameplay/`: 第1〜2章を中心とする縦の実ゲーム画面。表示用WebPと全体表示用WebP。
  `tools/gameplay-sources.json` に採用した画像の番号、撮影した章・場面、公開リビジョン、原寸PNGと掲載WebPのチェックサムを記録。
  ゲーム内のUIを後から合成した画像、未採用の試遊、社外から提供された未許諾画像は載せない。
- `articles/`: noteやXに貼る紹介記事の原稿と画像。公式サイトには出ない（公開手順はこのフォルダをコピーしない）。

`<body data-play="soon">` に変更すると、JavaScriptが「遊ぶ」のリンクを外して
「近日公開」と表示する。公開中の既定は `open`。作品データ、ファンアート案内、公式タグは本文にある。

## 絵の同期

```bash
git lfs pull --include="$(python3 promo/tools/build_images.py --sources | paste -sd, -)"
python3 promo/tools/build_images.py
```

`hero / story / cast / world / gallery` を指定して一部だけ再生成できる。
生成した絵のサイズと、人物の登場カットインに合わせた置き方は `index.html` に反映される。
公開手順は既に、ゲームの採用表（キービジュアル・立ち絵・章題・店舗・CG）からこれを生成している。
必要な原画を取得しない場合には、既に生成してあるサイト専用の絵を維持する。
人物画像は Node.js で本編と同じ立ち絵・カットインの採用処理を呼ぶ。
手描き版が設定されている人だけ手描き版を使い、縦専用のカットインがある人にはスマホで縦版を出す。

- 1枚目の橙須のイラストは、公式サイト向けに採用済みの `kv-b-01`（#3232）。
  縦専用の絵と横長の絵を画面幅で出し分け、他のキービジュアルは選んだときに読み込む。
- 公式サイトの画面写真はゲーム側の更新では自動更新しない。置き換えるなら、実際の公開版で
  第1〜2章のプレイを開いて撮り、読み込み途中・デバッグ表示・締めくくり・公開範囲外を避ける。
  全画面を切らず幅320（一覧用）／幅700以下（拡大用、原画の拡大なし）でWebPにして、出典を更新する。
  画像を差し替えたら `python3 promo/tools/build_images.py` でHTMLの寸法と画像URLの版も更新する。
  古い画像がブラウザに残らないよう、URLの版は実際に公開するファイルの内容から計算する。
- OGPとアイコンを作り直す時だけ、Pillowとnumpyを使って `python3 promo/tools/build_parts.py` を実行する。
  OGPには `asset_sources/promo-site-20261111/keyvisual/kv-b-01.png` の原画が必要。
- Zen Old MinchoとNoto Sans JPは同梱フォント（SIL OFL 1.1）から切り出している。
  フォントの確認は `python3 promo/tools/build_fonts.py --check`、再生成は同スクリプトの通常実行。
  `fonts/OFL-*.txt` は各フォントのライセンス。その他の画像とロゴは既存の本作素材。
