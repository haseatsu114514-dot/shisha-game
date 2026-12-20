# 水煙前線　日常・育成編

[候補を選ぶ・修正メモを残す（#5861）](https://github.com/haseatsu114514-dot/shisha-game/issues/5861) ｜ [シーシャ作り編（#5819）](https://github.com/haseatsu114514-dot/shisha-game/issues/5819)

**表紙は未決定、Xへの投稿は保留。** 12案から１枚を選び、本編６枚と合わせて４投稿に分ける案です。Aは表示例です。記号は次の修正でも維持します。

[比較用ZIPをダウンロード](preview.zip?raw=true) ｜ [投稿本文](posts.txt) ｜ [表紙の代替テキスト](covers/alt.txt) ｜ [本編の代替テキスト（表紙はAの例）](alt.txt)

ZIPを展開し、`compare.html` をブラウザで開くと、画像の拡大と２枚の比較ができます。`thread.html` では投稿本文に合わせて表紙を切り替えられます。どちらもオフラインで使えます。選んだ候補は [#5861](https://github.com/haseatsu114514-dot/shisha-game/issues/5861) に記録します。

## 表紙

[全12案を拡大](covers.jpg) ｜ [新作８案](new.jpg) ｜ [E〜H](E-H.jpg) ｜ [I〜L](I-L.jpg)

![表紙の比較。上段がAからD、中段がEからH、下段がIからL](covers.jpg)

| 原寸PNG | 見出し | 構図 | slides.js のID |
| --- | --- | --- | --- |
| [A](covers/A.png) | シーシャ屋の日常 | 店内での一服、接客、炭焼き、夜の街 | `add(1, …)` |
| [B](covers/B.png) | 大会まで、何する？ | 試作と大会ステージ | `add(11, …)` |
| [C](covers/C.png) | 今日は、誰に会う？ | みんと、あげは、なる | `add(12, …)` |
| [D](covers/D.png) | シーシャ屋の昼と夜 | 店番と夜の街 | `add(13, …)` |
| [E](covers/E.png) | 君なら、何を混ぜる？ | ましろとシーシャ作り | `add(14, …)` |
| [F](covers/F.png) | １日２コマ。どこ行く？ | 昼と夜の街、みんととひより | `add(15, …)` |
| [G](covers/G.png) | 大会前夜、ふたりきり。 | みんとと大会前夜の選択肢 | `add(16, …)` |
| [H](covers/H.png) | 寄り道が、止まらない。 | てつことミニゲーム | `add(17, …)` |
| [I](covers/I.png) | あの煙に、勝てるか。 | ステージに浮かぶ龍と大会準備 | `add(18, …)` |
| [J](covers/J.png) | シーシャ屋で、恋をした。 | あげはとのデートとプリ | `add(19, …)` |
| [K](covers/K.png) | 今日は客？　偵察？ | アダムの２台となるの店 | `add(20, …)` |
| [L](covers/L.png) | 今夜、どうする？ | ひよりと夜にできること | `add(21, …)` |

## 投稿順と画像の組み合わせ

![４投稿に使う７枚。１枚目はAを置いた例](preview.jpg)

| 投稿 | 画像 | 伝えること |
| --- | --- | --- |
| １ | 表紙 A〜L のうち１枚 | 昼と夜の２コマ。今日はどこで何をする？ |
| ２ | [s2](out/s2.png) ＋ [s3](out/s3.png) | 店番、仕入れ、プリ、B級映画館。初戦に向けて12gの配合を考える |
| ３ | [s4](out/s4.png) ＋ [s5](out/s5.png) | ライバルの店を視察して技を覚える。てつこ、斧投げ、DJ、ろくろ、ラクダレース、サンドボード |
| ４ | [s6](out/s6.png) ＋ [s7](out/s7.png) | ひよりと温泉、みんとと大会前夜のデート。[２枚を並べて見る](love.jpg) |

## 選んだ１案をまとめる

Git LFS でこのフォルダを取得した後、Node.js で実行します。Fを選ぶ例です。表紙を変えるときは最後の記号を変えます。

```sh
git lfs pull --include="asset_sources/sns-daily-growth/**"
cd asset_sources/sns-daily-growth
node select.cjs F
```

`export/F/` に投稿用の `s1.png` から `s7.png`、`posts.txt`、`alt.txt` を作成します。表紙とその代替テキストは連動します。出力先は案ごとに独立し、再実行時は同じ記号の出力を更新します。元の候補はすべて残ります。SNSへの送信機能はありません。

## 次の修正

- **本文と本編の代替テキスト**は [copy.json](copy.json) を編集します。先頭の代替テキストは選んだ表紙から読み込むため `null` です。
- **表紙の絵・見出し・配置**は [slides.js](slides.js) の該当IDで直します。見出しや絵を変えたら [covers.json](covers.json) の `title` と `alt` も合わせます。表紙を選んだ後、１投稿目の書き出しと絵が合うか確認します。
- **本編の絵と見出し**は `add(2, …)` から `add(7, …)` が対象です。文字組みは [slides.html](slides.html)。[shots](shots/) は縦画面で撮影したPNG、[img](img/) はゲーム内のスチル・素材と既存のプレイ画像です。`shot` と `panel` の切り出し座標は幅390換算、配置は1080×1350基準です。

再描画には Node.js 24、Playwright、Chromium、sharp、zip を使用しました。日本語のフォントは [fonts](fonts/) に同梱しています。以下はこのフォルダ内での操作です。

```sh
npm install --no-package-lock
npx playwright install chromium

# Fと本編５枚目の構図を直した場合
node render.cjs F s5
npm run pack

# 全画像を作り直す場合
npm run build
```

Chromiumの場所は環境変数 `CHROMIUM` で指定できます。文面だけを直す場合は `npm run pack` で一覧、本文、代替テキスト、比較用ZIPを更新できます。各画像は原寸とスマホ相当の表示で確認します。

## 素材と場面のメモ

- 採用した絵とプレイ画像は [e8d7fb2dc](https://github.com/haseatsu114514-dot/shisha-game/tree/e8d7fb2dc1d8b1149273ef16aed85c41d2f8c5d8) 時点が基準。縦画面は390×844で撮影。マップや対戦は [promo/img/gameplay](../../promo/img/gameplay/)、制作工程は [シーシャ作り編の画面](../sns-craft-flow-20261219/shots/) も使用。表紙にタイトルアートや旧デザインのつむぎは使っていません。
- 行動枠の表記は昼・夜。店番のシフトは両方を使います。家での試作は台の入手後、通常日の就寝前です。進行に応じて遊べる寄り道や映画の上映作品は変わります。
- 「湯処 柚の庭」は露天風呂のあるスーパー銭湯です。浴場とひよりのイベントは別場面。Gもベランダのみんとの絵に大会前夜の選択肢を組み合わせています。恋人ごとのイベントはそれぞれ発生条件があります。
- ひよりとみんとの台詞・選択肢は `lover_hiyori_lv4_b`、`ch1_minto_side_seat`、`tournament_date_minto` の画面から。JのプリやLのB級映画館はプレイ画面の切り抜きです。
