# AXE RUSH ／ 斧投げ

[Issue #5190](https://github.com/haseatsu114514-dot/shisha-game/issues/5190) で試作した縦画面です。本編とこの試遊ページは [同じゲーム本体](../../js/axe-rush/main.js) を使います。

## 本編で遊ぶ

- タイトルの「EXTRA」→「斧投げ」→「あそぶ」で AXE RUSH のタイトルを開きます。左上の「戻る」で一覧へ戻ります。
- 斧投げバーでは選んだ種目、部門、装備のまま開始します。一人で遊ぶときは目標を表示し、ひよりのイベントではひよりが応援します。マキのレッスンやプレイ後の精算、イベント進行は従来の呼び出し元が管理します。
- 「構える」→横→縦の順にタップし、的か下のボタンを上にスワイプして離します。PC はスペースキーでも操作できます。「構え直す」は投数を使いません。
- 短くゆっくり投げると、的の手前に落ちて0点です。素早く弾くか、「離して投げる」が出るまで長く引けば届きます。対応スマホでは斧が手を離れたときと着地したときに振動します。一時停止から振動を切り替えられます。
- キルショットを狙う場合は構える前に青を選びます。宣言した青の中心は8点、外側は7点、それ以外は0点です。[ルールと部門の仕様](../../../docs/spec/axe_throw.md) も参照してください。

## 単体で試す

リポジトリ直下で `python3 remake/tools/serve_preview.py --port 8123` を実行し、[試遊画面](http://127.0.0.1:8123/remake/previews/axe-night/) を開きます。Git LFS の自動取得を止めている場合は先に立ち絵と顔を取得します。

```sh
git lfs pull -I 'remake/img/sprites/character_variants/new/hiyori/chr_hiyori_axe_*.webp,remake/img/sprites/character_variants/new/samechan/*.webp,remake/img/sprites/character_variants/new/adam/*.webp,remake/img/ui/face_icons/new/face_maki.webp'
```

単体では装備や応援役を選べます。ひよりとの対戦に勝つとアダムが解放されます。ベストと解放状況は単体用の `axe-night:`、EXTRA 用の `axe-extra:` に分け、ストーリーのセーブには書き込みません。

## 実装と検証

- HTML、CSS、ES Modules、Canvas 2D、Web Audio を使用。本編の縦画面と同じ幅39単位、高さ上限92単位です。的の描画は再利用し、動く層は最大2倍解像度に制限します。入力待ちや中断時は連続描画を止めます。
- [進行処理](../../js/axe-rush/session.js) は本編の得点判定、対戦、装備、チャレンジを使います。着弾時だけ投を確定します。本編では既存の BGM を使い、単体版では合成した曲をループします。
- ひより、サメちゃん、アダム、マキの絵と台詞は既存素材です。吹き出しと結果の一言は本編 VN の `autoWrap` で文節や句読点を見て改行します。日本語モデルの [BudouX ライセンス](../../js/vn/LICENSE-BudouX.txt) を同梱しています。
- はじめのタイトル絵は既存の立ち絵に基づく試作の絵を参照し、朱、墨、網点のポスター調に画像生成で作り直しました。室内と木・鉄の質感も生成画像を使用。ロゴ、命中の文字、得点とコンボの札は SVG です。
- `node --test remake/test/axe*.mjs remake/previews/axe-night/*.test.mjs` で判定・立体投影・改行を検査します。サーバー起動後に `node remake/test/browser/axe_rush.mjs` で本編の縦画面、タッチ中断、3投の得点確定までを検査します。

## 画面例

[5点とブルの連続成功（GIF）](../../../docs/qa/issue-5190/high-scores.gif) ・ [効果音付き動画（MP4）](../../../docs/qa/issue-5190/high-scores.mp4) ・ [5点の星](../../../docs/qa/issue-5190/five.webp) ・ [6点のブルと2コンボ](../../../docs/qa/issue-5190/bull.webp)

本編の縦390×844で、練習の1投目と2投目を収録しました。動画の音はゲームと同じ Web Audio の効果音を該当フレームに合わせています。BGM は省いています。

Chromium 縦390×844での [タイトル](../../axe-rush/menu.webp)・[一人で練習](../../../docs/qa/issue-5190/solo.webp)・[振り下ろし](../../axe-rush/aim.webp)・[キルショットと3コンボ](../../axe-rush/hit2.webp)・[結果](../../../docs/qa/issue-5190/results.webp)・[10投の後半](../../../docs/qa/issue-5190/halfleague.webp) と、縦320×568での [対戦](../../../docs/qa/issue-5190/versus.webp) です。[3投目の録画](../../../docs/qa/issue-5190/impact.gif) は動きが見やすいように実時間の約8割の速さで再生します。
