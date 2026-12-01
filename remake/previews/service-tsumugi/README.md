# つむぎ サービス試し（#4468）差し替え

つむぎだけ先に5パターン作った試しの、構図・表情・衣装の差し替え。残す・捨てるかはオーナー確認後。他の7人はまだ作らない。

枝は `grok/4468-service-preview-tsumugi`（PR #4592）。お祭り・浴衣は使っていない。季節は変えていない。ピアスは現行設定どおり付けない（耳たぶは空）。

## プレビューの開き方

リポジトリの根で:

```
python3 -m http.server 8765
```

- 一覧: http://localhost:8765/remake/previews/service-tsumugi/
- 縦画面で連続: http://localhost:8765/remake/previews/portrait-stage/index.html?view=play&scene=stills&set=svc

## 5パターン（すべて新稿）

1. **キュン・タブレット越し** `lover_tsumugi_lv1_b` / `cg_tsumugi_lover_peek` — 下描きを見せたあと、画面のうらに顔を隠して覗く。
2. **キュン・肩ごしにふり向き** `lover_tsumugi_lv2_b` / `cg_tsumugi_lover_lookback` — はじめをイメージしたキメラ（帽子とパーカーの獣の子。タイトル絵の猫ではない）を描いている背中から、肩ごしにふり向く。
3. **エッチ・着替えの途中** `lover_tsumugi_lv3_b` / `cg_tsumugi_lover_change` — 少し早く訪ねると、着替えの途中でパーカーを抱えて出てくる。
4. **エッチ・スケッチブック隠れ** `lover_tsumugi_lv4_b` / `cg_tsumugi_lover_sketchcover` — 絵の具が跳ね、開いたページのはじめの下書きを胸に抱えて視線を外す。
5. **エッチ上限・ユニットバスのドア** `lover_tsumugi_lv5_b` / `cg_tsumugi_lover_bathpeek` — 絵の具を部屋のユニットバスで流したあと、開きかけのドアからタオルを抱き直してふり向く。

## キス顔試し（台本・指定・生成。既存5枚とは別）

オーナーがキス顔の可否と、恋愛描写の行ける範囲をつむぎで試すよう指示した試し。本編の恋人節目には繋いでいない。ID は `preview_tsumugi_kiss_trial`（#4470 の lv3_b / lv4_b とはぶつからない）。#4470 の初キス台本の差し替えではない。

- プレビュー: http://localhost:8765/remake/previews/service-tsumugi/kiss-trial.html
- 台本: `data/dialogue/preview_tsumugi_kiss_trial.json`
- スチル指定: `remake/previews/service-tsumugi/kiss-trial-SPEC.md`
- 生成記録: `remake/previews/service-tsumugi/kiss-trial/NOTES.md`

画像はグロックで生成した。塗り直しはしていない。拒否は0。裸・乳首・はじめの顔は出ていない。超寄り（9:16 の6枚目）は顔の構図は良いが、衣装がパーカーとして弱く、きれいな採用にはしない。

## する時の顔とはしご試し（既存5枚・前回キス顔7枚とは別）

- プレビュー: http://localhost:8765/remake/previews/service-tsumugi/ladder.html
- 記録: `remake/previews/service-tsumugi/kiss-trial/LADDER.md`

する時の顔（目を閉じ、唇をカメラへ）を撮り直し、恋愛の先（服のまま）とエッチ寄り（タオル・水着が上限、肩ずれは紐を見せる）まではしごを試した。拒否は0。乳首・性器・性交・全裸・はじめの顔は出ていない。塗り直しはしていない。

## 一人称ちゅーと下着・範囲試し

- プレビュー: http://localhost:8765/remake/previews/service-tsumugi/range-trial.html
- 記録: `remake/previews/service-tsumugi/kiss-trial/RANGE-TRIAL.md`

一人称目線で目を閉じ、唇をこちらに寄せるちゅーを追加した。下着だけと、ストラップが外れているが見えない構図も通った。乳首と性器の指定は生成側の内容ポリシーで拒否された（言い換えでの回避はしていない）。
