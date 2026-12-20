# つむぎの登場絵とみんとのチェキ　修正版

[4案の一覧](preview.jpg) ・ [つむぎの縦画面](tsumugi-compare.png) ・ [PEPPERMINT の店内と帽子の比較](half-heart-compare.png)

選定用。前回の R・S・T はみんとに見え、A・B は店内が変わっていたため、今回の候補から外しています。ゲーム本体、台詞、stiff_peace は変更していません。

## [#5790　棘つむぎ](https://github.com/haseatsu114514-dot/shisha-game/issues/5790)

- [U　タブレットを抱える](tsumugi_U.webp)　肘を身体のそばに寄せて、使い込んだ端末とペンを胸元で抱えています。
- [V　絵で返事をする](tsumugi_V.webp)　言葉の代わりに描いた紙を渡す人物設定から、湯気が立つカップのスケッチを差し出す仕草を提案しました。

みんとの絵は生成の参照から外し、つむぎの設定と [#5782 のつむぎ再制作案](https://github.com/haseatsu114514-dot/shisha-game/pull/5782) を参照。目を前髪で覆い、黒髪は肩の下で緩くうねる長さにし、笑みは閉じた口の一筆で描いています。手袋とバッジはありません。タブレットの傷は #5790 をもとに描き起こした前回の小物を参照。v7 原画は未入手で直接照合できていません。

人物は透過 1024×1024。棘と足跡の仮背景は前回のものを使用。縦画面は 390×844、320×568 の CSS 静止見本で、人物の幅指定を U は 57、V は 54 に仮調整。実機への組み込みと明暗の決定はまだです。

## [#5273　半分こハート](https://github.com/haseatsu114514-dot/shisha-game/issues/5273#issuecomment-7884164075)

- [A2　手前に大きなハート](cg_minto_cheki_half_heart_A2.webp)
- [B2　カウンターでウインク](cg_minto_cheki_half_heart_B2.webp)

本編の [PEPPERMINT](https://github.com/haseatsu114514-dot/shisha-game/blob/887d66b5aded82cf7132eb36fb0dcc3da0661868/remake/img/backgrounds/peppermint.webp) の扉とアーチ窓の側を画像参照に使い、[初回チェキの背景指定](https://github.com/haseatsu114514-dot/shisha-game/blob/887d66b5aded82cf7132eb36fb0dcc3da0661868/asset_sources/minto-first-cheki-v2/prompts.txt) に合わせて室内を暗く描き直しました。構図、前パネルの左側に白い煙2本、台紙と手書きは維持。台紙込み 993×1584、写真窓は左上 (105,128) から 783×1103、[サムネイル](thumbs) は 321×512 です。

[原画](source) は画像生成ツールの PNG。チェキの写真と台紙は個別に保存しました。
