# 『水煙前線』エキストラ募集の投稿画像

表紙は選定中。投稿用は各1080×1350px。番号と案名は比較用の一覧にのみ表示します。

[スマホ用の2列一覧](out/mobile.png) ｜ [4列一覧](out/wide.png) ｜ [投稿文・各画像の代替テキスト](post.txt)

![12案の比較](out/index.png)

## 候補と修正の伝え方

同じ番号をファイル名と [slides.js](slides.js) のコメントに使っています。変更を依頼するときは、元の案と変更箇所をセットにすると、気に入った部分を残せます。

> 例　01の上段を残す。下段は05の店番を大きく使う。文字の色は01のまま。

|表紙のPNG|構図|
|---|---|
|[01 大会と店番](out/01-tournament.png)|両側にシーシャを楽しむ女性、中央に葉を詰める大会の2人。下段に吸い出し、店番と炭焼き。|
|[02 ましろとひより](out/02-duet.png)|ホースを差し出すましろと、窓辺で白い煙を吐くひより。下段に水入れ、吸い出しと炭焼き。|
|[03 屋外ラウンジ](out/03-festa.png)|屋外の席でお客さんが白い煙の輪を作る。手前にはシーシャのホースを持つ主人公。|
|[04 りおの夜](out/04-night.png)|夜の店でりおがシーシャを楽しむ。左に縦書きの見出し、下に炭焼き、葉詰めと吸い出し。|
|[05 店番の5卓](out/05-shop.png)|シーシャの準備や吸い出しの場面の下に、5卓の注文が見える店番のゲーム画面。|
|[06 カウンター越し](out/06-counter.png)|水入れ、吸い出し、炭焼きの下に斜めの見出し。カウンター越しにましろがホースを差し出す。|
|[07 さめちゃん](out/07-shark.png)|サメのぬいぐるみと一緒にシーシャを楽しむさめちゃん。下の丸い窓に葉詰め、吸い出しと炭焼き。|
|[08 シーシャを囲んで](out/08-lounge.png)|店のソファで3人がシーシャを囲む。下に完成したシーシャ、吸い出しと炭焼き。|
|[09 閉店後のふたり](out/09-afterhours.png)|ガラスのボトルを磨く女性の手前に、シーシャのホースを持つ主人公。|
|[10 大会と吸い出し](out/10-showtime.png)|大会で葉を詰める2人と窓辺のひより。斜めの見出しの下に炭焼き、吸い出しとましろ。|
|[11 夕暮れから夜へ](out/11-panorama.png)|夕日の差す店内、店番の注文と吸い出し、夜の屋外ラウンジを縦に並べた構成。|
|[12 スナップ写真](out/12-album.png)|ましろがホースを差し出す場面に、吸い出しと完成したシーシャの写真風の枠を重ねた構成。|

4枚組は選んだ表紙に [2 店番での登場例](out/cards/02-scene.png) → [3 応募画像の条件](out/cards/03-art.png) → [4 増枠と応募方法](out/cards/04-news.png) を続けます。[単独投稿版](out/cards/single.png) もあります。

## 次の修正時に残したいこと

- 募集の見出しは「シーシャのゲームに出たい人、募集！」。太い文字と強い明暗差を保つ。人物のアップが続かないよう、シーシャの作業、吸い出し、店内全体が分かるカットを組み合わせる。
- 人物の煙は自然な白〜灰色にする。黒い服のアダム、旧デザインの集合絵と立ち絵は使わない。大会素材は左側の2人だけが入る範囲を維持する。
- 03と09は原画や背景に立ち絵を重ねた告知用の構成。03と11は第4章の屋外ラウンジを含む。採用時は[登場人物の公開順](../../docs/marketing/sns_operation.md)を確認する。
- 2枚目は通常客の例。受付時点の数字は18名応募、20名から30名に増枠。投稿前に [cards.js](cards.js) の4枚目と単独版、[投稿文](post.txt)の人数と応募フォームURLを更新する。投稿は未実施。
- 参考 [#5819](https://github.com/haseatsu114514-dot/shisha-game/issues/5819)。画像はゲーム内の原画・立ち絵・背景・ゲーム画面を使用。書体は Dela Gothic One、Noto Sans JP。ライセンスは fonts に収録。

## 編集と書き出し

Git LFS で画像を取得してから、[表紙](slides.html) または [応募案内](cards.html) をブラウザで開いて確認します。リポジトリ直下から実行します。

```sh
git lfs pull --include="asset_sources/sns-extra-recruitment-20261221/**"
cd asset_sources/sns-extra-recruitment-20261221
npm install --no-save --package-lock=false --prefix . playwright
npx playwright install chromium
node render.cjs
node sheet.cjs
```

- **1案だけ変更**　[slides.js](slides.js) の該当番号を編集し、例えば `node render.cjs 01` で書き出します。続けて `node sheet.cjs` で3種類の一覧を更新します。複数指定も可能です。
- **画像や位置**　`panel` は順に「素材名、枠の左・上・幅・高さ、画像の幅・左・上、切り抜き形状、フェード」。画像の左・上は枠を基準にしたpx値です。素材と略称は [common.js](common.js) の `names` で対応づけています。1案だけ変える場合は該当する `panel` の第1引数を変えます。
- **見出しと色**　[common.js](common.js) の `main`、`call`、`head` と [style.css](style.css)。03・07の分割見出しは [slides.js](slides.js) にあります。案名は [sheet.cjs](sheet.cjs) の `titles` と本一覧を合わせて更新します。
- **2〜4枚目と単独版**　[cards.js](cards.js) と [cards.css](cards.css) を編集し、`node render.cjs cards` で更新します。
- **保存先**　表紙は `out/`、説明画像は `out/cards/`。既存ファイルを残して試すには `OUT=/tmp/extra-test node render.cjs 01` のように指定します。Chromium のパスは環境変数 `CHROMIUM` で指定できます。
