# ガラガラくじ（作り直し）と章題の演出（2026-10-16・CI128・CI129）

オーナー「ガラガラくじはもう少しリアルにオシャレにしたい」「章題が出るシーン今あるけど例えば第一章なら人物が徐々に増えていくとかなんかアニメーション的要素を入れたい　これはモーショングラフィックスでなくてもいいけど」。動画は前半が実際の速さ、後半が0.5倍速。

## ガラガラくじ（CI128・`remake/js/motions/garagara.js`）

商店街の福引きの回転抽選器（六角の胴）に寄せて作り直した。朱と黒の漆塗りに真鍮の金具。胴は回るたびに厚みと光の当たり方が変わる。木の握りのハンドル、土台、布張りの樋、漆の受け皿。暗い店先にスポットライト。

ハンドルを一度引いてためてから約1.6回転（中の玉がガラガラ鳴り、止まり際はゆっくり）→ 穴を少し下へ向けて玉がカチッと出る → 樋を転がって受け皿に落ち、だんだん低く弾んで止まる（画面がゆっくり寄る）→ S賞は金の光の筋・輪・金箔、A賞は少し金箔、B・C賞は控えめな光 → 暗くなるのと重なって賞のカード。約4.4秒。玉の色は S金・A赤・B青・C白。

| 動画 | 内容 |
|---|---|
| [garagara-S_free.mp4](https://github.com/haseatsu114514-dot/shisha-game/blob/f26aabc1bd22c3b57b6307c118ac0ff9d2ff4a1a/asset_sources/transitions/garagara-chapter-20261016/garagara-S_free.mp4) | S賞・漆と真鍮 |
| [garagara-A_free.mp4](https://github.com/haseatsu114514-dot/shisha-game/blob/f26aabc1bd22c3b57b6307c118ac0ff9d2ff4a1a/asset_sources/transitions/garagara-chapter-20261016/garagara-A_free.mp4) | A賞・漆と真鍮 |
| [garagara-B_mono.mp4](https://github.com/haseatsu114514-dot/shisha-game/blob/f26aabc1bd22c3b57b6307c118ac0ff9d2ff4a1a/asset_sources/transitions/garagara-chapter-20261016/garagara-B_mono.mp4) | B賞・紫1色 |
| [garagara-C_mono.mp4](https://github.com/haseatsu114514-dot/shisha-game/blob/f26aabc1bd22c3b57b6307c118ac0ff9d2ff4a1a/asset_sources/transitions/garagara-chapter-20261016/garagara-C_mono.mp4) | C賞・紫1色 |

## 章題（CI129・`remake/js/motions/chapter-title.js`）

| 動画 | 内容 |
|---|---|
| [chapter-1.mp4](https://github.com/haseatsu114514-dot/shisha-game/blob/f26aabc1bd22c3b57b6307c118ac0ff9d2ff4a1a/asset_sources/transitions/garagara-chapter-20261016/chapter-1.mp4) | 白い画面にはじめが一人で歩いて現れ、すみ・つむぎ・アダム・なる・みんとが一人ずつ、先に立ちのぼる薄い煙の中から歩み出て列に加わる。題字は上から順に浮かび、「煙がつなぐ街」は一文字ずつ。全員そろうと採用画像と同じ並びで約2秒止まる。人物と題字は採用画像から切り出した透過レイヤー（`assets/ui/chapters/ch1_layers/`） |
| [chapter-2.mp4](https://github.com/haseatsu114514-dot/shisha-game/blob/f26aabc1bd22c3b57b6307c118ac0ff9d2ff4a1a/asset_sources/transitions/garagara-chapter-20261016/chapter-2.mp4)・[chapter-4.mp4](https://github.com/haseatsu114514-dot/shisha-game/blob/f26aabc1bd22c3b57b6307c118ac0ff9d2ff4a1a/asset_sources/transitions/garagara-chapter-20261016/chapter-4.mp4)・[chapter-5.mp4](https://github.com/haseatsu114514-dot/shisha-game/blob/f26aabc1bd22c3b57b6307c118ac0ff9d2ff4a1a/asset_sources/transitions/garagara-chapter-20261016/chapter-5.mp4) | 一枚絵は切らずに、ぼやけた状態から人物、題字の順にピントが合い、少し寄った画面がゆっくり戻る。最後に題字の上を光が一筋走る |

絵のない第三章は文字が一行ずつ浮かぶ。動きを減らす設定・画像の読み込み失敗では従来の静止表示。

試し方: `__remake.dev.motion("garagara-S")`（`-A`・`-B`・`-C`）、`__remake.dev.motion("chapter-1")`（`-2`・`-4`・`-5`）。確認: 全動画をゲーム内で再生してブラウザエラー0、`remake/test/playthrough.mjs` PASS。
