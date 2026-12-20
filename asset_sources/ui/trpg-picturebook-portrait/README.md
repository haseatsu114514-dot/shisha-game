# TRPGの縦画面用絵本

既存の横版4ページと各シナリオの挿絵の説明を参照に、ImageGenで9冊36ページを描き直した。セピアの線と淡い水彩を引き継ぎ、人物や小物と周りの風景を一緒に見せる縦構図にした。絵には文字を入れていない。

各原画は左上、右上、左下、右下の順で1〜4ページ。四分割したWebPを `remake/img/ui/trpg/picturebook/` に置き、シナリオの `portraitImage` から参照する。`ordinary-cup` の順は `teahouse-room`、`nora-harbor`、`harbor-teahouse`、`oru-arrival`。

「荊姫は、まだ起きたくない」と「眠りの城の常連煙屋」は、縦用 `thorn-princess.png`（3列×2段）と横用 `thorn-princess-wide.png`（2列×3段）から切り出した。どちらも左上から行ごとに、荊姫の1〜4ページ、常連版の従者ローラン（3ページ目）、噴水（1ページ目）の順。常連版の2・4ページ目は荊姫と共通。旧 `regular-mail.png` は郵便猫の原画。
