# 縦画面スクショ（変更前 / 変更後）の撮り方

水煙前線 -EN:CODE- の縦画面（`?look=vertical`）の主な画面を自動で撮るための道具です。
リファクタの前に `before/` を撮り、終わったら同じ道具で `after/` を撮って、見た目が変わっていないかを機械で見比べます。

> 2026-12-12 に origin/main `2f72a269` で実走し、**全51場面の撮影に成功**しました。その記録が `baseline/`（results.md / results.json）です。
> PNG 本体（108枚・約77MB）はリポジトリに入れていません。乱数はシード固定（20261211）なので、同じコミットで撮り直せば再現できます。

## 中身

```
tools/vertical-shots/
├─ README.md                 … この説明
├─ shoot_vertical.mjs        … 撮影スクリプト（出力フォルダを引数で渡す）
├─ compare_shots.mjs         … before と after を 1 枚ずつ見比べる
├─ package.json              … 必要なもの（playwright 1.62.1 / pixelmatch / pngjs）
└─ baseline/                 … 基準撮影の記録（2026-12-12、origin/main 2f72a269、全51場面成功）
```

撮影の出力（`before/` `after/` `diff/`）と `node_modules/` はこのフォルダの `.gitignore` で除外しています。

## 1. 用意するもの

- Node.js 18 以上、Python 3、git、git-lfs
- Windows の場合は **Git Bash** で下のコマンドを打ってください（`bash tools/ci/lfs_images.sh` を使うため）。Python は `python3` の代わりに `py` です。

## 2. ゲームのファイルを用意する（全体の clone はしない）

AGENTS.md のとおり、全体の clone（約 4.8GB）はしません。画像の大半（約 1.4GB）は Git LFS なので、撮影に要る分だけ取り出します。

### A. すでに手元に shisha-game があるとき（おすすめ）

今の作業を崩さないように、別フォルダ（worktree）に main を出して撮ります。

```bash
cd <手元の shisha-game>
git fetch origin main
GIT_LFS_SKIP_SMUDGE=1 git worktree add ../shisha-shots-before origin/main
cd ../shisha-shots-before
bash tools/ci/lfs_images.sh fetch
```

### B. 手元に無いとき（最小の取り出し）

```bash
GIT_LFS_SKIP_SMUDGE=1 git clone --filter=blob:none --sparse https://github.com/haseatsu114514-dot/shisha-game.git shisha-shots-before
cd shisha-shots-before
GIT_LFS_SKIP_SMUDGE=1 git sparse-checkout set --no-cone '/*' '!/*/' '/remake/' '/data/' '/tools/' \
  '/assets/audio/' '/assets/backgrounds/' '/assets/cgs/' '/assets/fonts/' '/assets/sprites/' '/assets/ui/'
bash tools/ci/lfs_images.sh fetch
```

目安は、取り出し約 0.9GB ＋ LFS の画像約 1.4GB です。

確かめ方：`bash tools/ci/lfs_images.sh check` がエラーなしで終われば、画像はそろっています。

## 3. ゲームをローカルで開く

ゲームのフォルダ（`shisha-shots-before`）で、別のターミナルを開いたままにします。

```bash
python3 remake/tools/serve_preview.py --port 8123 --test-no-cloud-save
```

ブラウザで http://127.0.0.1:8123/remake/?look=vertical を開いてタイトルが出れば OK です。

## 4. 撮影道具を入れる（初回だけ）

```bash
cd tools/vertical-shots
npm install
npx playwright install chromium
```

## 5. 変更前（before）を撮る

サーバーを動かしたまま：

```bash
cd tools/vertical-shots
node shoot_vertical.mjs ./before
```

`before/` に PNG と `results.md` / `results.json` ができます。
最後に「撮れた／撮れなかった」の表が出ます。撮れなかった場面があると終了コードが 1 になります。

よく使うオプション：

| オプション | 中身 |
|---|---|
| `--only 09-map,16-growth-board` | 指定した場面だけ撮り直す |
| `--no-short` | 320×568（小さい画面）の撮影を省く |
| `--base http://127.0.0.1:9000/remake/` | サーバーの場所を変える（`BASE_URL` 環境変数でも可） |
| `--headed` | ブラウザの画面を見せながら撮る（動きを確かめたいとき） |
| `--no-seed` | 乱数の固定を外す（ふつうは使わない） |
| `--fixed-time` | 時計をそろえて炭焼き・蒸らし・穴あけ結果・店番・大会の幕間と投票を撮る。ほかの場面は通常の時刻で進む |

### 横画面の描画を止めた版の検証（#5186）

通常起動は縦専用です。過去の URL に `?verticalOnly=0` が含まれていても横の部品は作りません。
旧画面を検査する専用サーバー（`--test-source-stage`）は従来の描画が既定です。その場合は `?verticalOnly=1` で移植後を確認できます。

移植前のコードをポート 8123、移植後のコードをポート 8124 で起動します。撮影スクリプトは両方とも同じ版を使います。
別途制作中のミニゲーム（41〜46）を除き、シーシャ作りと店番を含めて撮る例です。20 は持ち物の装備欄とハガル選びです。

```bash
scenes=01,02,03,04,05,06,07,08,09,10,11,12,13,14,15,16,20,21,22,23,24,25,26,27,28,29,30,31,40,50,51,52
node shoot_vertical.mjs ./before/game --fixed-time --only "$scenes" --base 'http://127.0.0.1:8123/remake/'
node shoot_vertical.mjs ./after/game --fixed-time --only "$scenes" --base 'http://127.0.0.1:8124/remake/'
node compare_shots.mjs ./before/game ./after/game --out ./diff/game --exact
```

撮影の成功数を両方の `results.json` で確認します。比較の `--exact` はアンチエイリアスと透明度も含めて RGBA を比較します。
1 画素でも違う場合、片方にしかない画像がある場合、または比較対象が空の場合は終了コード 1 を返します。
動きのある場面では、同じ版同士の再撮影でも差が出ることがあります。

## 6. 変更後（after）を撮って見比べる

1. 変更したブランチを別フォルダに出して、手順 2 と同じく `bash tools/ci/lfs_images.sh fetch` をします。
   ```bash
   cd <手元の shisha-game>
   GIT_LFS_SKIP_SMUDGE=1 git worktree add ../shisha-shots-after <変更したブランチ>
   cd ../shisha-shots-after && bash tools/ci/lfs_images.sh fetch
   ```
2. before のサーバーを止め、after のフォルダで手順 3 のサーバーを立ち上げます。
3. 撮って比べます。
   ```bash
   cd tools/vertical-shots
   node shoot_vertical.mjs ./after
   node compare_shots.mjs ./before ./after
   ```

`diff/compare.md` に 1 枚ずつ「同じ／ほぼ同じ（0.1% 未満）／要確認（○% 違う）」が並び、違いのある所は `*_diff.png`（違う画素が赤）で見られます。
`--threshold 0.2` のように、色の差をどこまで同じとみなすかも変えられます。

> リファクタでファイルの場所や関数名が変わると、撮影スクリプトの場面の開き方が合わなくなることがあります。
> その場面は `results.md` に「撮れなかった」と出ます。道具側の手順を現在の仕様に合わせて直してください（2026-12-12 の基準撮影でも、心得の盤・機材選び・穴あけ結果など4件を仕様変更に合わせて直しました）。

## 7. 撮る場面

- 画面の大きさ：基本は **390×844**（iPhone 相当・2 倍の解像度・タッチ）。「320」に○がある場面は **320×568** でも撮ります（ファイル名の末尾が `@320x568`）。
- ファイル名：`<場面id>_<番号>_<中身>.png`。例：`09-map_01_map-day.png`
- どの場面も、新しい空のブラウザ（セーブなし）から開きます。場面どうしは影響しません。
- 乱数は毎回同じ値に固定（シード 20261211）。日付・時刻の表示は日本時間です。
- 開き方は、リポジトリの検査（`remake/test/browser/look_vertical.mjs`、`portrait_live_scenes.mjs`、`look_chapter_seeds.mjs`）と同じ手順をなぞっています。
- 開くときに、盤の説明・地図を歩く人・店番の開店演出などの「毎回出る演出」は検査と同じく止めています（`localStorage` の `suien_board_tutorial` / `suien_roamers` / `suien_floor` / `suien_step_intro`）。シーシャ作りの初回説明は撮りたいので出したままです。

### タイトル・会話・選択肢

| 場面id | 320 | 撮る画面（ファイル名の中身） | 開き方 |
|---|---|---|---|
| 01-title | ○ | タイトル（セーブなし） `title-fresh` | `?look=vertical` を開くだけ |
| 02-title-save | | セーブありのタイトル `title-with-save` → 「はじめから」の確認 `title-new-confirm` | 新しいゲームを作って保存 → 開き直し → はじめから |
| 03-title-config | ○ | タイトルの設定 `title-config` | タイトルで設定を押す |
| 04-title-gallery | | ギャラリー `title-gallery` | タイトルでギャラリーを押す |
| 05-chapter-title | | 第1章の章題コール `chapter1-title-call` | 第1章の章題の演出を直接呼ぶ |
| 06-talk-and-cutin | ○ | 会話の1ページ目 `talk-first-page` → なるの登場カットイン `cutin-naru` → カットインのあと `talk-after-cutin` → LOG `talk-log` | 会話 `ch1_naru_first` を再生 |
| 07-talk-two | | 1人で話す `talk-one-speaker` → 相手を残したまま、はじめが話す `talk-hajime-with-partner` | ミント→はじめ の短い会話をその場で再生 |
| 08-choice | ○ | 選択肢が出た所 `choice-first` → カーソルを下へ `choice-cursor-down` | 第1章 DAY5 の地図 → ミント（PEPPERMINT）を選ぶ → 会話を進めて返事の札まで |

### 地図・LIME・MENU・心得の盤

| 場面id | 320 | 撮る画面 | 開き方 |
|---|---|---|---|
| 09-map | ○ | 昼の地図 `map-day` → 全体 `map-overview` → 一覧 `map-list` → 行き先（ミント） `map-destination-minto` → 行けない所（アダム） `map-cannot-go` → セーブの小窓 `map-save-sheet` | 第1章 DAY5 昼の地図。一覧は一番下のピンで下を押す |
| 10-map-night | | 夜の地図 `map-night` | 第1章 DAY5 夜の地図 |
| 11-map-tutorial | | 地図のはじめての案内 `map-tutorial-1` | 案内を出す設定で地図を開く |
| 12-tonari-menu | ○ | tonari での行動選び `tonari-actions` | 地図で tonari を選ぶ |
| 13-map-ch2 | | 第2章の朝の小窓 `ch2-morning-dialog` → 第2章の地図 `ch2-map` | 第2章のセーブを作って開く |
| 14-lime | ○ | LIME の一覧 `lime-list` → トーク `lime-talk` | 未読1件・既読1件を入れて地図の LIME を押す |
| 15-menu | ○ | MENU を開いた所 `menu-open` → 各タブ `menu-status` / `menu-people` / `menu-items` / `menu-system` / `menu-awards` → 常連図鑑 `menu-guest-book` | 地図で MENU を押してタブを順に |
| 16-growth-board | ○ | 心得の盤を開いた所 `board-open` → 1マス灯した所 `board-lit` → 感覚盤の札 `board-tab-sense` → 才能盤の札 `board-tab-body` | 観音堂で盤を開く（白い火種3つを持たせる） |

### シーシャ作り

各工程は「初回の説明 `<工程>-guide`」と「説明を閉じた直後の操作画面 `<工程>-play`」の2枚です（説明が出ない工程は play だけ）。
工程は、その工程の関数を直接呼んで開きます（デバッグ盤の「シーシャ作り」から1工程ずつ開くのと同じ）。

| 場面id | 320 | 工程 |
|---|---|---|
| 20-craft-setup | | 機材選び `setup-*` |
| 21-craft-water | | 水入れ `water-*` |
| 22-craft-mix | ○ | 配合 `mix-*` |
| 23-craft-pack | | 詰め方 `pack-*` |
| 24-craft-holes | | 穴あけ `holes-*` |
| 25-craft-heat | | 炭焼き `heat-*` |
| 26-craft-timer | | 蒸らし時間（タイマー） `timer-*` |
| 27-craft-dodge | | 蒸らし（雑念よけ） `dodge-*` |
| 28-craft-pull | ○ | 吸い出し `pull-*`（ミント3・ダブルアップル9） |
| 29-craft-care | | 調整（熱管理） `care-*` |
| 30-craft-result-holes | | 穴あけの結果の札 `result-holes`（デバッグの「自動で成功」と同じ） |
| 31-craft-result-pull | | 吸い出しの結果の札と右上のランク `result-pull-rank`（自動で成功） |

### 店番・ミニゲーム・大会

| 場面id | 320 | 撮る画面 | 開き方 |
|---|---|---|---|
| 40-floor | ○ | 開店前 `floor-before-open` → お客5人 `floor-five-guests` → 卓を選んだ所 `floor-table-selected` | tonari の店番を直接開く（開店演出あり） |
| 41-axe | | 斧投げの最初の選択 `axe-choice` | 斧投げを直接開く（デバッグ盤のミニゲームと同じ） |
| 42-camel | | ラクダレースの説明 `camel-tutorial` | 同上 |
| 43-desert | | DESERT RIDE のスタート `desert-start` | 同上 |
| 44-dj | | DJ のタイトル `dj-title` と説明 `dj-tutorial` | 同上 |
| 45-tetsuko | | てつこといっしょの案内 `tetsuko-guide` | 同上 |
| 46-trpg | | TRPGバーの部屋 `trpg-room` | 同上 |
| 50-tournament-interval | | 大会の合間のアイキャッチ `tournament-eyecatch` → 中継の会話 `tournament-live-talk` | `window.__remake.dev.show("interval")` |
| 51-tournament-vote | ○ | 中間投票 `tournament-ballot` | `window.__remake.dev.show("vote-1")` |
| 52-tournament-result | | 優勝の大見出し `tournament-champion` → 順位表 `tournament-standings` | `window.__remake.dev.show("champion")` |

### 手で開くとき（確かめたいとき）

- `http://127.0.0.1:8123/remake/?look=vertical&debug=1` で開くと左下に **DBG** が出ます。
  - ミニゲーム：DBG → ミニゲームから1つ選ぶ
  - シーシャ作り：DBG → 工程を選ぶ。「自動で成功」にすると結果の札まで進みます
  - 章・日付を飛ばす：DBG → ジャンプ先の章を選ぶ
- 大会の画面は、開発者ツールのコンソールで `__remake.dev.show("interval")`、`__remake.dev.show("vote-1")`、`__remake.dev.show("champion")`。
