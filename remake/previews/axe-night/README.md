# AXE RUSH ／ 斧投げ

[Issue #5190](https://github.com/haseatsu114514-dot/shisha-game/issues/5190) の独立試遊版。本編の入口、進行、報酬、セーブには接続していません。

リポジトリ直下で `python3 remake/tools/serve_preview.py --port 8123` を実行し、[試遊画面](http://127.0.0.1:8123/remake/previews/axe-night/) を開きます。Git LFS の自動取得を止めている環境では、先に下記で既存の立ち絵と顔を取得してください。

```sh
git lfs pull -I 'remake/img/sprites/character_variants/new/hiyori/chr_hiyori_axe_*.webp,remake/img/sprites/character_variants/new/samechan/*.webp,remake/img/sprites/character_variants/new/adam/*.webp,remake/img/ui/face_icons/new/face_maki.webp'
```

## 遊び方

- マキの1投レッスン、3投練習、10投チャレンジ、交互対戦を選べます。練習はレク。10投と対戦はレク・アマ・プロから選択。ひよりに勝つとアダムと対戦できます。斧は試遊用に全種類を選べます。
- 青を狙う場合は構える前に的の青をタップするか「キルショット」で宣言。宣言した青の内側8点、外側7点、それ以外0点です。
- 「構える」→横→縦の順にタップ。白い線を狙いに合わせます。最後はボタンを押し続け、回転が緑の帯に入ったところで離してください。上フリックでも投げられます。PC は Space または Enter で決定と長押し、F で集中、Esc で一時停止。
- 疲れや力みで揺れが強くなります。1投に1度の「集中」で1.2秒だけ揺れを抑えられます。詳しい得点と閉鎖のルールは一時停止の「遊び方」にあります。

## 構成

- HTML、CSS、ES Modules、Canvas 2D、Web Audio。実行時の追加ライブラリやビルドは不要。縦の外枠は本編の `look-vertical.css` と同じ幅39単位・高さ上限92単位。的と操作パネルを縦に組み、横長画面の切り出しや回転は行いません。
- `session.js` は本編の `axe-model`、`axe-match`、`axe-challenges`、`axe-equipment` を使用。判定は着弾時だけ確定します。結果は `Session.result()` で取得でき、同一オリジンの iframe 内ではタイトルへ戻るときに親へ `{ type: "axe-night-result", result }` を1回送ります。中断は `result.cancelled` を確認してください。本編への採用時はモードや装備を呼び出し元で指定し、試遊用の自由選択と記録を切り離してください。
- `main.js` で解放とベストを `axe-night:` 接頭辞の localStorage に分離。対戦とレッスンの台詞は `data/dialogue/`、応援の台詞と表情は `axe-companions.js` を参照。立ち絵は既存の new 版。
- タイトルは主人公のはじめが投げた瞬間。既存の `chr_hajime_serious.webp` を参照して生成したイラストを使用。室内の背景、木と鉄の質感も試作用に画像生成し WebP に変換。ロゴとモードの絵柄は SVG。プレイ中の応援や対戦の立ち絵には白い縁取りを加えていません。
- `hatchet.js` は立体形状を Canvas 2D に投影。飛行中は重心、命中後は判定済みの着弾点を軸に回転します。刺さらなかった時だけ落下します。装備変更時に形状と配色を作り、描画時に再利用。投影や振動によって点数は変わりません。
- 的は木目と得点面を再利用し、動く層は最大2倍解像度に制限。入力待ちと中断時には描画ループを停止。BGM はオリジナルの8小節を一度合成してループします。
- 試作のテストはリポジトリ直下で `node --test remake/previews/axe-night/*.test.mjs`。画面例は [タイトル](qa/menu.webp)・[集中](qa/charge.webp)・[キルショット](qa/hit2.webp)・[後半](qa/halfleague.webp)（縦390×844）と [アダム対戦](qa/adam.webp)（縦320×568）。いずれも Chromium、DPR 2。[左上の青に当たるまでの動き](qa/impact.gif) は同じく縦390×844、DPR 1 で収録し、回転を見やすくするため少しゆっくり再生しています。
