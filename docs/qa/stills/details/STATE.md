# 録画、手元、店内と星空の採用10件

[作業前に記録した保持範囲](plan.md) を基に、現行の縦原画の一部にだけ修正を適用した。全体と拡大、ゲーム画面はいずれも左が選別時、右が修正後。背景を変更したのは S046 と S087 の指定部分のみ。顔、衣装と髪型を維持した。

|選別ID|場面と確認内容|比較|
|---|---|---|
|S001|冒頭の録画の左上を、後で寄った時と同じ「GRAND SMOKE – MATCH」に統一した。画面の角度を維持した。|[全体](comparisons/art-S001.webp)・[拡大](comparisons/detail-S001.webp)・[本編](comparisons/game-S001.webp)|
|S005|神崎の身分証確認で小指側を袖の陰に入れた。返すカードの端と受け取る側の指が見える。|[全体](comparisons/art-S005.webp)・[拡大](comparisons/detail-S005.webp)・[本編](comparisons/game-S005.webp)|
|S006|スミが消火する場面で焦げと煙の根元を濡れ布の端の下に収めた。手、皿と炭は維持した。|[全体](comparisons/art-S006.webp)・[拡大](comparisons/detail-S006.webp)・[本編](comparisons/game-S006.webp)|
|S046|EDENでリンゴを分けるアダムの背後から投げ斧の的を除いた。店内背景に合わせて緑の腰壁とモザイクランプを描き、元の奥行きに合わせて輪郭を和らげた。|[全体](comparisons/art-S046.webp)・[拡大](comparisons/detail-S046.webp)・[本編](comparisons/game-S046.webp)|
|S057|あげはの前のフォークに一口分の耳を載せた。皿のクマに片耳の切り口を入れた。皿は会話枠の下に隠れるため原画でも確認した。未選別のS140の机はそのまま。|[全体](comparisons/art-S057.webp)・[拡大](comparisons/detail-S057.webp)・[本編](comparisons/game-S057.webp)|
|S058|ましろの三つ編みに触れる手の指先を丸め、爪を描き直した。髪束の方向を維持した。|[全体](comparisons/art-S058.webp)・[拡大](comparisons/detail-S058.webp)・[本編](comparisons/game-S058.webp)|
|S062|みんとの下げた手を素手にした。画面下のため原画で手全体を確認し、会話中に見える手前の手袋と指の重なりを残した。|[全体](comparisons/art-S062.webp)・[拡大](comparisons/detail-S062.webp)・[本編](comparisons/game-S062.webp)|
|S064|ヌールが砂に描いた線を二本に絞り、一方の端同士をつないだ。指先と影は維持した。|[全体](comparisons/art-S064.webp)・[拡大](comparisons/detail-S064.webp)・[本編](comparisons/game-S064.webp)|
|S081|風呂上がりのりおの眼鏡をレンズの内側だけ曇らせた。上から見える視線を保った。|[全体](comparisons/art-S081.webp)・[拡大](comparisons/detail-S081.webp)・[本編](comparisons/game-S081.webp)|
|S087|ヌールが指す天の川の細かい星を減らし、大きな色のまとまりで帯を表現した。指先、人物、車、砂丘は維持した。|[全体](comparisons/art-S087.webp)・[拡大](comparisons/detail-S087.webp)・[本編](comparisons/game-S087.webp)|

## 検証

- 各箇所の生成候補は1回。切り口、指先、布の端、壁の境界は同じ候補から適用範囲を調整した。解像度は全て元と同じ。保存したWebPを展開して指定範囲外の最大画素差が全て0であることを確認した。
- Chromiumの縦390×844で、冒頭の録画、会話9場面の該当箇所をゲームの再生処理で表示した。全章を通したプレイは未実施。
- S064のつなぎ目は従来の会話表示では隠れる。S065の表示調整 [#6235](https://github.com/haseatsu114514-dot/shisha-game/pull/6235) を仮に重ね、[390×844と320×568の両方](comparisons/stacked.webp) でつながりまで見えることを確認した。このPRに表示コードの変更は含まない。

上表の選別IDは [PR #6250](https://github.com/haseatsu114514-dot/shisha-game/pull/6250) に対応する。
