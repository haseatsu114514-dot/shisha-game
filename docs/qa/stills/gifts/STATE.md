# 選別済みの贈り物と手の動き8件

[保持する要素](plan.md) に沿って、顔、髪型、衣装のデザインと画風を維持した。手や物を動かして見えるようになった部分は元の服と背景につないだ。未選別の S136、S138、S144 の対象は変更していない。比較は左が選別時、右が今回の修正。

|選別ID|場面と結果|比較|
|---|---|---|
|S011|ムカイがラテのカップを左手で持ち上げた。右端の受け皿を空けた。猫の模様と残る5杯はそのまま。|[全体](comparisons/art-S011.webp)・[拡大](comparisons/detail-S011.webp)・[会話](comparisons/game-S011.webp)|
|S037|私服の栞と歩くはじめの片腕を曲げ、白い包みと翼がのぞく吸い口を持たせた。|[全体](comparisons/art-S037.webp)・[拡大](comparisons/detail-S037.webp)・[会話](comparisons/game-S037.webp)|
|S041|あげはの前の菓子袋を、赤白のクマが並ぶ吸い口とケースに変更した。ケースが会話欄の上に見える。|[全体](comparisons/art-S041.webp)・[拡大](comparisons/detail-S041.webp)・[会話](comparisons/game-S041.webp)・[幅320](comparisons/small-S041.webp)|
|S043|ひよりが乾杯するグラスを、泡の中の眠る桃をかたどった吸い口と箱を二人で支える手元に変更した。|[全体](comparisons/art-S043.webp)・[拡大](comparisons/detail-S043.webp)・[会話](comparisons/game-S043.webp)|
|S044|ましろが手首を支える位置を維持し、星付きの紺色のポットと木箱に変更した。|[全体](comparisons/art-S044.webp)・[拡大](comparisons/detail-S044.webp)・[会話](comparisons/game-S044.webp)|
|S045|ヌールとの指切りを残し、スマホを開いた布包みと夕日の砂丘を模した吸い口に変更した。台詞の上に飾りが見える。|[全体](comparisons/art-S045.webp)・[拡大](comparisons/detail-S045.webp)・[会話](comparisons/game-S045.webp)・[幅320](comparisons/small-S045.webp)|
|S047|太陽が右手のピッチャーから、黒い袖のはじめが持つグラスへ水を注ぐ。膝の上の手を残し、水の流れと袖のつながりを確認した。|[全体](comparisons/art-S047.webp)・[拡大](comparisons/detail-S047.webp)・[会話](comparisons/game-S047.webp)|
|S088|ましろが入口で紙袋を両腕に抱えている状態にした。来店直後の両分岐で受け取り側の手がないことを確認した。|[全体](comparisons/art-S088.webp)・[拡大](comparisons/detail-S088.webp)・[会話](comparisons/game-S088.webp)|

## 確認範囲

- 原画と等しい解像度で保存した全8枚で、対象範囲外の最大画素差は0。S047は手の入れ替え後に前景の袖をつなぎ、グラスの横の手首と衣服が重なる部分を調整し、3回目で通過。他の7枚の生成は各1回。S037の袖やS043のグラスの縁は同じ候補から切り出す範囲を再調整した。
- Chromiumで本編の会話エンジンを使って縦390×844の該当箇所を再生した。全章の通しプレイは未実施。
- S041とS045の初回仮当てでは吸い口が会話欄に隠れた。両場面の縦スチルだけ表示時の縮尺を調整し、390×844と320×568で飾りが読めることを確認した。S047も[幅320](comparisons/small-S047.webp)で再確認した。CSSの生成物検査は通過した。
- S088は[もう一方の分岐](comparisons/other-S088.webp) も確認。S089 [#6235](https://github.com/haseatsu114514-dot/shisha-game/pull/6235) の表示調整との併用でも、[縦390×844](comparisons/visit.webp) と [縦320×568](comparisons/visit320.webp) の両分岐で紙袋を胸に抱えた状態を確認した。

上表の選別IDは [PR #6254](https://github.com/haseatsu114514-dot/shisha-game/pull/6254) に対応する。
