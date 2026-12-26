# 採用された小物9件

[作業前の保持範囲](plan.md) に沿い、該当の原画を局所修正した。比較は左が選別時、右が修正案。地図の拡大は上が選別時。未選別のS126・S127・S130・S139は対象に含めていない。顔、手指、服、背景や器具はそのままにした。

|選別ID|比較内容|原画・拡大・会話の前後|
|---|---|---|
|S002|二つあったハートのペンダントを私服の四つ葉一つに揃えた。銀の吸い口と手のハンドルは元のまま。|[全体](comparisons/art-S002.webp)・[首元](comparisons/detail-S002.webp)・[会話](comparisons/game-S002.webp)|
|S003|古い瓶の紙ラベルに欧文の仮の銘「NIVEL」を入れた。傷と指を維持。|[全体](comparisons/art-S003.webp)・[ラベル](comparisons/detail-S003.webp)・[会話](comparisons/game-S003.webp)|
|S010|透明な袋の底に白いクマのグミを3粒追加。袋中央の印と両手の位置を保持。|[全体](comparisons/art-S010.webp)・[袋](comparisons/detail-S010.webp)・[会話](comparisons/game-S010.webp)|
|S013|旅行者に向けた端末の白い画面内に通訳用のマイクと二つの対話欄を追加。|[全体](comparisons/art-S013.webp)・[端末](comparisons/detail-S013.webp)・[選択肢](comparisons/game-S013.webp)|
|S015|消しゴムが指す×印の経路を残し、印の下側を回る二本目を引いた。|[全体](comparisons/art-S015.webp)・[地図](comparisons/detail-S015.webp)・[会話](comparisons/game-S015.webp)|
|S048|机に転がったペンを指先の横に追加。|[全体](comparisons/art-S048.webp)・[机](comparisons/detail-S048.webp)・[会話](comparisons/game-S048.webp)|
|S063|あげはの手の端末は維持し、砂の上の端末だけを夕焼けが反射する暗い画面にした。会話では画面上端のみが見え、白浮きが消えた。|[全体](comparisons/art-S063.webp)・[画面](comparisons/detail-S063.webp)・[会話](comparisons/game-S063.webp)|
|S095|手前の弁当の横にもう一膳を追加。ひよりの手と箸、机のメモは維持。|[全体](comparisons/art-S095.webp)・[食卓](comparisons/detail-S095.webp)・[会話](comparisons/game-S095.webp)|
|S096|指輪のメモを数字の筆跡に整えた。サイズは台本に指定がないので、数字の一部は指で隠した。|[全体](comparisons/art-S096.webp)・[メモ](comparisons/detail-S096.webp)・[会話](comparisons/game-S096.webp)|

## 検証

- 9枚をChromiumの縦390×844で台本の該当箇所から再生。拡大だけでなく、通常の会話枠と選択肢を重ねて比較した。全章を通したプレイは実施していない。
- 初回仮当てでS048のペンとS095の箸が台詞に隠れ、S096は数字の線が薄かった。2回目の候補からペンは指の左、箸は弁当の右とメモの上へ移し、筆跡は濃くした。3場面を再生し直し、全て台詞の上に残ることを確認した。
- 候補の生成は上記3件が各2回、他6件が各1回。対象部分を切り出す際に首元の余分な鎖、端末の上端、地図の線と数字の周りに残った境界を再調整した。原画と同じ解像度で保存後、全9枚の対象範囲外の画素差が0だった。

上表の選別IDは [PR #6248](https://github.com/haseatsu114514-dot/shisha-game/pull/6248) に対応する。
