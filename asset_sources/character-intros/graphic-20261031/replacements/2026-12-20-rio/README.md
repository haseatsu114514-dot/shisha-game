# 円頓寺 凛想　夜のアーケード

名古屋の円頓寺商店街をイメージした架空の商店街。ブルーベリーと三日月を残し、魔女の帽子を吊り看板にした。実家の小話に合わせて、右手の紺ののれんに白い筆文字で「握」と入れた。実家のおにぎりは丸むすび。背景原画は画像生成を使用。

| 元の画面 | 背景差し替え案 |
| --- | --- |
| <img src="vertical_before.png" width="270" alt="旧背景"> | <img src="vertical.png" width="270" alt="右上に魔女帽の看板、奥に店の灯り"> |

- [背景A](bg_rio.png) は本ブランチで使う吊り看板の案。[背景B](bg_rio_alt.png) は月に大きな帽子を重ねた比較用の案。
- Aを1672×941のWebPにして [本編の背景](../../../../../remake/img/ui/character_intros/graphic/bg_rio.webp) と [紹介画像の背景](../../../../x-character-intros/source/backgrounds/07_rio.webp) に使用。再変換には ImageMagick を使用した。
- 縦画面では凛想だけ背景の表示位置を少し右上にずらし、髪の右側に「握」が見えるようにした。人物画は元のまま。首飾りや服装の差と二つ名の変更は [#5866](https://github.com/haseatsu114514-dot/shisha-game/issues/5866) で次回検討。
- 確認は cc9fccb821 にのれんの変更を重ねた Chromium 390×844・320×568 の本編で実施。初回のカットインが表示され、途中のタップでは飛ばず、自動終了して既読になることを確認。

```sh
magick bg_rio.png -resize '1672x941^' -gravity center -extent 1672x941 -strip -quality 86 -define webp:method=6 bg_rio.webp
```
