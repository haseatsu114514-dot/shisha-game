# #5278　巻頭詩とタイトルコールの改訂版

**第2章のタイトルコールはB案で確定。** 今回の選定用セットは [revision/webp/](revision/webp/) の10点。B案をそのまま収録し、残り9点を描き直した。旧候補は比較用に残した。[PR #5284](https://github.com/haseatsu114514-dot/shisha-game/pull/5284) の `30a2b98fe7` が土台。本編の画像、台詞、表示処理、PRは変更していない。

## 縦画面で見る

[検品用HTML](revision/preview/index.html) はリポジトリ内で開き、画面をタップすると第1章の巻頭詩から章題、次の章の順で進む。各章の詩は全文表示。下の一覧は左から第1〜5章。

| 縦画面 | 巻頭詩と横長の漫画 | タイトルコール |
| --- | --- | --- |
| 390×844 | [5章の詩](revision/preview/poems-390.jpg) | [5章の章題](revision/preview/titles-390.jpg) |
| 320×568 | [5章の詩](revision/preview/poems-320.jpg) | [5章の章題](revision/preview/titles-320.jpg) |

**第1章の採用時に注意。** [旧絵用のぼかしあり（左）と通常枠（右）](revision/preview/ch1-mask.jpg) を比較すると、左はなるの目と、はじめの踏み出す足が暗く沈む。見本は右の通常枠。採用時は `remake/js/looks/vertical/cover.js` の `TITLE_LIGHT` から第1章を外すと、この見え方になる。

## 各章の変更と検品

| 章 | タイトルコール | 巻頭詩の漫画・読み上げ文案 |
| --- | --- | --- |
| 1　煙がつなぐ街 | [みんとの表情](revision/webp/ch1-title-square.webp) はA案の構図を土台に、顎を少し引いて頬に赤みと小さな八重歯を加えた。前髪の影を片目から頬まで落とし、笑みの奥に陰を残した。 | [灯りのともる店内でみんとが肩越しにほほ笑み、開いた扉からなるが顔をのぞかせる](revision/webp/poem_ch1.webp) |
| 2　才能の壁 | [決定済みB案](revision/webp/ch2-title-square.webp) は [元のB案](alternatives/ch2-title-square.webp) とバイト単位で一致。漫画では両者を同じ大きさにして、視線を逆方向に分けた。引いて描き直し、ノートとクマの髪飾りを枠内に収めた。 | [一枚の壁を背に、ノートに目を落とすはじめと、夕空を見上げるあげは](revision/webp/poem_ch2.webp) |
| 3　嘘つきたちの夜 | [雨の窓辺の三人](revision/webp/ch3-title-square.webp) では、はじめの左向きの帽子に正面の印は見えず、つばも黒無地。[訂正](https://github.com/haseatsu114514-dot/shisha-game/issues/5278#issuecomment-7653488550) に従い、綾取は歯を見せず口を閉じ、目元に斜めの影を落とした。漫画では伏せた目を隠し、白いフード、からし色の肩、赤茶の身頃を大きく見せた。 | [綾取の赤茶のパーカーと白いフードの向こうで、ましろが空席の隣に座っている](revision/webp/poem_ch3.webp) |
| 4　継承の煙 | [ドバイの世界大会](revision/webp/ch4-title-square.webp) では、師弟の視線をそろえ、赤い太陽と観客席を背負わせた。海を越える静かな遠景から、はじめが大舞台へ踏み出す瞬間に切り替わる。 | [暗い海を越え、朝日に照らされたドバイの街へ向かう飛行機](revision/webp/poem_ch4.webp) |
| 5　機械仕掛けの神 | [SHISHA-9000の正面顔](revision/webp/ch5-title-square.webp) は本編の左右対称の歯車と顔の大写しを維持。現行立ち絵の白い装甲、向かって左の水色と右の紫の目を反映。漫画も本編の過去と現在を砂でつなぐ構図を活かした。 | [昔のカウンターで手のひらからこぼれる砂を見る若い博士と、今の研究室でロボットの指を組み立てる博士](revision/webp/poem_ch5.webp) |

## 確認結果と範囲

- 原画と配信用画像を目視。人物は `assets/sprites/character_variants/new/` と照合。髪のツヤは毛束の中に収まり、頭上の輪や章名の焼き込みはない。第1・4章の拳、第5章の砂を受ける手と作業する手を拡大した。握り込みや重なりで見えない指は本数の判定を保留。手首と袖、工具と機械の指に目立つ混線は見られない。
- [#5277](https://github.com/haseatsu114514-dot/shisha-game/pull/5277) の表示処理を一時領域で適用。Node上の模擬DOMで `playChapterPoem` と `createCoverScene` を実行し、絵の参照先を候補に切り替えた。全5章で行送り、全文表示後の入力による終了、各章題の正方形画像と和題・英題の生成を確認。待ち時間と音声は模擬。章題は章ごとに呼び出した。
- 上のHTMLはこのDOMと縦画面用CSSから作った検品用の抜粋。一覧は同じ表示内容をCSSの寸法とゲームの明朝体に合わせてCairoで静止画に組んだ。両サイズで全10画面を目視し、コマと詩の重なり、ロゴ・章題の欠けは見られない。320×568では第2・4章の英題下の余白が約9pxと小さい。背景のぼかし、文字間隔などは近似。
- **ブラウザーと実機での確認は未実施。** サンドボックスがプレビューサーバーの通信とChromiumの起動を制限し、権限申請も通らなかった。WebKitは共有ライブラリ不足。上の一覧はブラウザーのスクリーンショットではない。通常起動時の演出、連続遷移、実タップと端末の安全領域は未確認。
- `node remake/test/chapter_poems.mjs` は元の作業場所と候補を配置した一時領域の両方で成功（5章25行）。`python3 tools/poem_panel_cut.py check` は候補5点すべて成功。正方形は1024×1024。横長は第2・3章が1220×284、他は1220×304、最大186 KiB。全画像のLFS属性を確認。

[原画7枚](revision/originals/) と [参照順・生成指示・切り出し座標](revision/prompts.json) を保存。第2章の正方形原画は既存の [square-2b.png](originals/square-2b.png)。漫画の第2章は `panels-23.png` の上段を使用し、`panels-24.png` は下段の第4章のみ使用した。

本編に採用する場合は、正方形を `remake/img/ui/chapters/`、横長を `remake/img/ui/poems/` の同名ファイルへ反映し、`data/dialogue/chapter_poems.json` の `metadata.panel_alt` を上表の説明に合わせる。commit・push・PR操作はミューズ本体の担当。
