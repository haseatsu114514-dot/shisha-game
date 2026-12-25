# 縦画面用ドット背景の試作（OpenAI 生成・#4484）

> 紙芝居25場面への移行前の `screen2` 12枚、描き直した映画3場面の初稿、不採用の背景とその変換画像は[整理前の版](https://github.com/haseatsu114514-dot/shisha-game/tree/f26aabc1bd22c3b57b6307c118ac0ff9d2ff4a1a/asset_sources/dot-bg-openai-20261201)を参照。生成記録にある番号は再利用しない。

2026-12-01。Issue #4484 の続き（オーナー「背景作成は OpenAI モデルにやらせるからイシューへ」）。

2026-12-02 にオーナーが2回目（元の16:9を参考に描き直し）の方向に決め、直しを入れた3か所をゲームに採用した（下の「3回目」）。残りの背景は、この決まりで別の作業として作る。

## 7回目: 縦画面の店番の店内画（2026-12-02・#4639・VPN36）

本編の縦画面の店番を、縦画面の試作と同じ画面にした（#4639）。上の店内は、ドットのトナリと同じ描き手の正方形の絵。
- 原画: `originals/floor_tonari_day_02.png`（試作の店内画 `remake/previews/portrait-stage/img/floor-tonari-day.webp` を配置の参考、6回目のトナリ `originals/redraw7_tonari_day_02.png` を画風の参考に渡した。`prompts/floor_tonari_day.txt`）。夜は `originals/night_tonari_floor_01.png`
- 配置: 奥の壁に同じソファ3組（20%・50%・80%）、手前左に左の壁際のソファ、手前右にカウンターと椅子。試作の席の表（`floor-scene.js` の `VENUE_VIEW`）の5つの位置にそのまま合う
- ゲーム用: `floor_art.py` で 1024×1024・4pxのマス・128色（縦画面の上の画面に約43rem で出すので、背景の2pxのマスと同じくらいの粒に見える）→ `remake/img/ui/tonari-floor/vertical-room-tonari-{day,night}.webp`
- 前と今回の縦画面: [`compare/floor_vertical_main.png`](compare/floor_vertical_main.png)（撮影は `vfloor_shot.mjs`）
- 文字を印に替えた前後（#4646 A2・A4・A5。用件の無い卓の札は印だけ・開店前の予報は1行・下画面の見出しは1語）: [`compare/floor_4646_icons.jpg`](compare/floor_4646_icons.jpg)（撮影は `floor_audit.mjs`）

## 6回目: トナリの雰囲気を戻す（2026-12-02・BGU19）

オーナー「トナリはなんか雰囲気なくなっちゃった　ソファの向きが変だったり　ドットにしたにしてもぺたっとした塗りになっちゃったり」。

- 原因: 4〜5回目で、店番の5卓に合わせてカメラを引いて高くし、同じソファを奥の壁に一列に並べた（待合室のような並び・床と壁の空白・日差しと陰影が弱い）。下絵からの描き直しを重ねて塗りも平らになった。
- 直し方: 雰囲気のあった3回目の原画 `originals/redraw2_tonari_day_01.png` を渡し、構図・光・描き込みはそのままに、ソファだけを4組とも同じ2人掛けにさせた（`prompts/redraw7_tonari_day.txt`。3案のうち `originals/redraw7_tonari_day_02.png` を採用）。夜は `originals/night_tonari_v7_01.png`。
- 前（5回目）との比較: [`compare/tonari_atmosphere.png`](compare/tonari_atmosphere.png)

## 5回目: トナリの手前のソファ・路地裏シネマの紙芝居（2026-12-02・BGU17〜BGU18）

- **トナリ**: 4回目の昼の原画を渡し、手前左のソファだけを左の壁に付けて右向きにさせた（`prompts/redraw6_tonari_day.txt`）。比較: [`compare/tonari_sofa_floor.png`](compare/tonari_sofa_floor.png)（6回目で作り直し）
- **紙芝居の場面**: 25枚（[`compare/film_slides.png`](compare/film_slides.png)）。共通の画風 `prompts/_style_film.txt`、作品ごとの設定 `prompts/_film_<作品>.txt`、場面ごとの指示 `prompts/film_<場面ID>.txt`。作品ごとに基準の1枚（サメ=`shark_fly`・宇宙=`space_land`・怪獣=`monster_appear`・探偵=`det_interrogation`）を先に作り、残りはその絵を参考に渡した（`_style_film_ref.txt`）。台本と食い違った3枚は描き直した（`originals/film_*_r2_01.png`）。ゲーム用は `cinema_screens.py`（456×234・2pxのマス・64色）
- **どこで何を出すか**: 台本 `data/dialogue/cinema.json` の `{ "type": "screen", "scene": "<場面ID>" }` の行。本編の縦画面で初回のサメ映画を通した様子: [`compare/screening_first_shark.png`](compare/screening_first_shark.png)。撮影は `cinema_shot.mjs`

## 4回目: トナリを店番の5卓に合わせる・縦の切り抜き位置・映画館を座席からの視点に（2026-12-02・BGU14〜BGU16）

オーナー「ソファの大きさバラバラなの気になる」「接客ゲームは各ソファとカウンターで合計5個UIを配置できるかな」「縦画面で背景として使うとき、その画像のどこを縦として切り抜くのがいいかも考えて設定して」「映画館は…席は一人称視点にしたい　均等に椅子があり」。

| ゲームのファイル（`remake/img/`） | 原画 | 作り方 |
|---|---|---|
| `backgrounds/dot/bg_tonari_inside_day.webp` | `originals/redraw5_tonari_day_01.png` | 同じ型・同じ大きさのソファ4組（奥に3組・手前左に1組）とカウンターの配置で描かせ（`prompts/redraw4_tonari_day.txt`）、奥の3組を縦画面の店番の札の列（左・中央・右）へ移した下絵 `originals/_layout_mock_tonari.png` を一枚の絵に描き直させた（`prompts/redraw5_tonari_day.txt`） |
| `backgrounds/dot/bg_tonari_inside_night.webp` | `originals/night_tonari_v5_01.png` | 上の昼の原画から同じ構図の夜（`prompts/night_tonari.txt`） |
| `backgrounds/dot/bg_rojiura_cinema{,_space,_monster,_detective}.webp` | `originals/redraw4_cinema_01.png` | 真ん中の席から見る一人称の視点・左右に均等な席・5列×10席ほど（`prompts/redraw4_cinema.txt`）。スクリーンの内側を空にした（`cinema_screens.py`。スクリーンは 412,112 から 456×234） |
| `cinema/screens/*.webp` | 3回目と同じ12枚 | 新しいスクリーンの大きさ（456×234）に切り直した |

縦画面の切り抜き位置は `remake/js/core/dot-art.js` の `DOT_VERTICAL_FOCUS`（MELTY PUFF は 36%。ほかは中央）。

見てほしい画像: 店番の5卓 [`compare/floor_five_tables.png`](compare/floor_five_tables.png) ／ 縦画面の会話 [`compare/round4_vertical.png`](compare/round4_vertical.png)

## 3回目: 直しを入れてゲームに採用（2026-12-02・要望台帳 BGU10〜BGU13）

オーナー「パターンビーの描き直したやついいね」。直し: MELTY PUFF はソファ・カウンター・今どきのプリクラが見える配置に、外は商店街ではなく柚ヶ谷の大通りに／トナリは棚の裏にソファがあるのが変／映画館は正面のアングルで、スクリーンを切り抜いて映画の場面を流す／どの店もシーシャ台・タッパーは描かない。

| ゲームのファイル（`remake/img/`） | 原画 | 作り方 |
|---|---|---|
| `backgrounds/dot/bg_tonari_inside_day.webp` | `originals/redraw2_tonari_day_01.png` | 元の16:9の絵と2回目の描き直しを参考に渡し、右の棚を壁に付けて直した（`prompts/redraw2_tonari_day.txt`・共通 `_style_redraw2.txt`） |
| `backgrounds/dot/bg_tonari_inside_night.webp` | `originals/night_tonari_01.png` | 上の昼の原画を渡して、同じ構図の夜に（`prompts/night_tonari.txt`） |
| `backgrounds/dot/bg_ageha_shop.webp` | `originals/redraw3_ageha_shop_01.png` | 2回の描き直しでもソファが左端に寄ったので、ソファの部分を中央寄りへ切り貼りした下絵 `originals/_layout_mock_ageha.png` を作り、それを一枚の絵として描き直させた（`prompts/redraw3_ageha_shop.txt`）。外は柚ヶ谷の大通り |
| `backgrounds/dot/bg_rojiura_cinema{,_space,_monster,_detective}.webp`（4つとも同じ絵） | `originals/redraw_cinema_centered_01.png` | 正面のアングルの客席のスクリーンの内側を、何も映っていない暗い色で塗った（`cinema_screens.py`。`full/cinema_room_unlit.png`） |
| `cinema/screens/<作品>_<1〜3>.webp`（446×234・12枚） | `originals/screen2_<作品>_<n>_01.png` | 作品（サメ・宇宙・怪獣・探偵）ごとに3場面を生成（`prompts/screen2_*.txt`・共通 `_style_screen2.txt`）。スクリーンの縦横比で切り、2pxのマス・64色に（`cinema_screens.py`） |

映画の流し方はゲームのコード（`remake/js/core/scene-art.js` の `CINEMA_SCREEN`・`CINEMA_FILMS`）: スクリーンの四角へ場面を重ね、約7秒ごとにゆっくり切り替える。客席の絵は4つとも同じで、作品は背景の名前で決まる。

## 2回目: 元の16:9の背景を参考に描き直し（`gpt-image-2.6-sunburst`・この方向に決定）

オーナー指示（2026-12-01・要望台帳 BGU09）: 「オープンAIの2.6サンバーストでやるなら　現行のやつはなんかおかしいので少し前まで使ってた16:9をドットにしたような感じでグロックでやってたような　少し前に使ってた背景を参考にしつつ、新たに描き直すみたいな　あとシーシャ台やフレーバーやタッパーは書かずにあくまでも店内に雰囲気」。

- 「少し前まで使ってた16:9をドットにしたような感じ」＝ 11/29 まで本編で使っていたドット版（#4447 の最初の版・コミット `55cb991f`。元の16:9の絵の全面をドットにした絵で、3pxのマス・96色・左右の鏡写しなし）。
- そこで、元の16:9の背景（`remake/img/backgrounds/<名前>.webp`）を**参考画像として生成に渡し**、同じ場所・間取り・家具・光・配色のまま、**新しいドット絵として描き直させた**（なぞり・変換・減色ではない）。指示は `prompts/_style_redraw.txt`（共通）と `prompts/redraw_*.txt`（場所ごと）。
- 形は **16:9 の全面**（1280×720。左右の鏡写しはしない）。縦画面では中央が見える（本編の切り出しのまま）。マスはパターンB（2px・128色）。
- **描かない物**: シーシャ台（ボウル・ホース・ガラスのベースも）、フレーバーの缶・瓶、タッパー、瓶やグラスを並べた棚、植物。空いた所は家具・棚・壁を自然に続けさせた。

| 場所 | 案 | 原画 | ゲームの形 |
|---|---|---|---|
| トナリ 昼 | 描き直し | `originals/redraw_tonari_day_01.png` | `game/redraw_tonari_day_01.webp` |
| MELTY PUFF | A 元の絵どおり | `originals/redraw_ageha_shop_01.png` | `game/redraw_ageha_shop_01.webp` |
| MELTY PUFF | B 店内にプリクラを足す（#4447 で決めた「店内にプリクラ」を残す版） | `originals/redraw_ageha_shop_purikura_01.png` | `game/redraw_ageha_shop_purikura_01.webp` |
| 路地裏シネマ | A 元の絵どおりの構図（＋スクリーンだけ宇宙・怪獣・探偵） | `originals/redraw_cinema_01.png` | `game/redraw_cinema_01*.webp` |
| 路地裏シネマ | B スクリーンを左右の中央にした構図（同じく差し替えつき） | `originals/redraw_cinema_centered_01.png` | `game/redraw_cinema_centered_01*.webp` |

見てほしい比較図（本編の縦画面で、背景の通信だけを差し替えて撮影。左が現行の採用済み）:

- トナリ 昼: [`compare/redraw_tonari_day.png`](compare/redraw_tonari_day.png)
- MELTY PUFF: [`compare/redraw_ageha_shop.png`](compare/redraw_ageha_shop.png)
- 路地裏シネマ: [`compare/redraw_cinema.png`](compare/redraw_cinema.png)・スクリーン差し替え [`compare/redraw_cinema_screens.png`](compare/redraw_cinema_screens.png)
- 16:9 の全体（横画面・PC で見える範囲）: [`compare/redraw_full.png`](compare/redraw_full.png)
- （参考・同じPR）縦画面の1人の立ち絵を中央に（VPN34）・十字キーと決定ボタンを内側へ（VPN35）の前後: [`compare/centering_before_after.png`](compare/centering_before_after.png)（上が前・下が後。赤線が画面の中央）

気づいている点:

- MELTY PUFF の A は、カウンターにピンクのバラの花瓶が残った（元の絵にある物）。B では消えている。
- 路地裏シネマは、元の絵どおりの構図（A）だとスクリーンが中央より右にあり、縦画面では右側が切れる。そこで、カメラだけ横へずらしてスクリーンを左右の中央にした B も作った（指示は `prompts/redraw_cinema_centered.txt`。ポスター・照明・客席・サーフボードは元の絵どおり）。縦画面で上映中の絵が全部見えるのは B。
- 生成の条件: `gpt-image-2.6-sunburst`・品質 `high`・2048×1152、`images/edits` に参考画像1枚。変換は 640×360 マスへ LANCZOS で縮め、128色（ディザなし）、2倍の最近傍（`process.py --full`）。

## 1回目: 縦構図で新規に描き起こし（`gpt-image-2`・比較用に残す）

### 守った決定（#4484 のコメントから）

| 決定 | この試作での扱い |
|---|---|
| パターンB「ハード」（セル 2px・約128色・輪郭はっきり） | 270×360 マスで描き、128色（ディザなし）に揃えて 2 倍の最近傍で 540×720 の帯にした |
| 新規描き起こし。既存画の変換・編集・減色はしない | 生成には既存の絵を一切渡していない（文章の指示だけ）。既存絵は場所の要素を確かめるために見ただけ |
| 縦画面前提。構図は変えてよい | 最初から縦 2:3 で描かせ、縦 3:4 を切り出した。ゲームの縦画面で見える範囲（帯の上 6 割ほど・中央は立ち絵）で確かめた |
| シーシャ屋の内装を描くことに徹する。シーシャ台を主役にしない・植物や瓶で飾らない | 植物・瓶の棚なし。シーシャ台は奥の卓に小さく置くだけ（あげはの店の案A・Bは卓の上に1台） |
| トナリ: トルコランプと緑のソファ | 形・柄・色・吊り長さがばらばらのモザイクランプ、緑のソファ、左の窓の昼の光、右端にカウンター |
| MELTY PUFF: 都会の商店街の店。入り込み式のプリクラ（カーテン・操作パネル・プリント取り出し）、ピンクと豹柄、シーシャ、レジ。私室に見えない | 入口のプリクラのブース（カーテンと外側の落書き台・取り出し口）、豹柄ソファ、レジのカウンター、アーケード商店街が見えるガラス戸。葉の容器は見せない（閉じた収納） |
| 路地裏シネマ: B級の、こじんまりより少し大きい館。スクリーンは映写幕（額縁の絵にしない）。腰壁は低く。アングルは変えずスクリーンだけ差し替え | 黒い縁取りの映写幕・両脇の赤い幕・膝の高さの低い舞台、8列ほどの客席、傷んだ壁、絵文字だけの非常口灯。宇宙・怪獣・探偵は**客席の画素を変えずに**スクリーンの内側だけ貼り替え（外側の変化 0 画素を検査） |

### 1回目の比較図（実際の縦画面で撮影）

本編の縦画面（`?look=vertical`・390×844）で、会話（立ち絵あり）と地の文（立ち絵なし）を出し、背景の通信だけを試作に差し替えて撮った。左が現行の採用済み。

- トナリ 昼: [`compare/tonari_day.png`](compare/tonari_day.png) … 案A `tonari_day_v3_01`・案B `tonari_day_v3_02`
- MELTY PUFF: [`compare/ageha_shop.png`](compare/ageha_shop.png) … 案A `ageha_shop_v2_01`・案B `ageha_shop_v2_02`・案C `ageha_shop_02`
- 路地裏シネマ: [`compare/cinema.png`](compare/cinema.png) … 案A `cinema_01`・案B `cinema_02`
- スクリーン差し替え（宇宙・怪獣・探偵）: [`compare/cinema_screens.png`](compare/cinema_screens.png)

#### 1回目の見立て

- **トナリは案A**。形も色も揃わないランプが左右と上に寄り、奥のアーチの席で中央が空きすぎない。案Bはランプが大きく、手前の卓のシーシャ台がやや目立つ。
- **MELTY PUFF は案A**。プリクラのブース＋落書き台、レジ、商店街のガラス戸、豹柄ソファが一画面に入り、店として読める。案Cは手前のシーシャ台が大きい。
- **路地裏シネマは案A**。スクリーンが近くて大きく、縦画面でも上映中の絵が読める。案Bは席の列が多く見え、少し広い館に見える。

#### 1回目で気づいた点

- 縦画面では立ち絵の頭がスクリーンの中央にかかる（現行と同じ）。地の文の場面ではスクリーン全体が見える。
- 現行の絵は、立ち絵ありと地の文だけで見える範囲が横にずれる（比較図の左列）。これは表示側の問題で #4558 の対象。試作の絵ではずれが出ていない。
- 新しい絵は現行より色が落ち着いている（現行の強い橙のにじみが無い）。もっと暖かく・明るくしたい場合は、生成の指示か減色前の色調で寄せられる。

## ファイル

| 場所 | 中身 |
|---|---|
| `originals/` | 生成した原画（無加工の PNG）。`log.jsonl` にファイル名・SHA-256・モデル・サイズ・品質・使った指示のファイルを記録 |
| `prompts/` | 指示文。`_style.txt` が背景共通（縦構図・パターンB・禁止事項）、`_style_screen.txt` がスクリーンの中身の共通。場所ごとの本文は `tonari_day.txt`・`ageha_shop.txt`・`cinema.txt`・`screen_*.txt` |
| `band/` | 1回目の縦の帯（540×720・2px セル・128色。スクリーン差し替えは 128色＋スクリーン内 32色） |
| `full/` | 2回目の16:9の全面（1280×720・2px セル・128色。スクリーン差し替えも同じ） |
| `game/` | ゲームの形（1280×720 の可逆 WebP）。1回目は中央 x=370〜910 に帯・左右は鏡写し、2回目（`redraw_*`）は全面 |
| `compare/` | 上の比較図 |
| `gen.py` | 生成（OpenAI Images API。`OPENAI_API_KEY` が要る。`--edit` で参考画像を渡す） |
| `process.py` | 原画 → 帯 → ゲームの形 |
| `cinema_swap.py` | 映画館のスクリーンだけ差し替え（外側の画素が変わっていないことを検査） |
| `shoot.mjs` | 本編の縦画面で、背景の通信だけを差し替えて撮る（採用済みファイルは触らない）。`BEFORE_DIR` で直す前の縦画面のコードとの比較も撮れる |
| `sheets.py` | 比較図を作る |

### 生成の条件

- モデル `gpt-image-2`、品質 `high`。背景は 1024×1536（縦 2:3）、スクリーンの中身は 1536×1024（横 3:2）。
- 指示は回ごとに直した。`prompts/` にあるのは最後の版。前の回との違い:
  - トナリ: 1回目（`tonari_day_01`）は画風と場所だけ → 暗く沈んだので、2回目（`_02`・`_03`）に「明るく暖かい」と、左右に描き込み・中央に腰壁とタイルの帯を足した → 中央の壁がまだ空き、手前の卓のシーシャ台が大きいので、3回目（`_v3_*`）で入口寄りから引いて見る構図・奥のアーチの席・シーシャ台は奥の卓だけ、を足した。
  - あげはの店: 1回目（`ageha_shop_01`・`_02`）→ 手前のシーシャ台が大きいので、2回目（`_v2_*`）でシーシャ台を壁際へ・豹柄を本物の豹柄に・入口から少し引いた構図に直した。
  - 以後の生成は `log.jsonl` に指示の全文も残す。
- ゲームの形への変換: 縦 3:4 を幅いっぱいで切り出し（余る高さの上から 3 割を捨てる）、270×360 へ LANCZOS で縮め、メディアンカット＋k平均で 128 色（ディザなし）、2倍の最近傍。

### 作り直し・再現

```bash
python3 remake/tools/serve_preview.py --port 8123 &   # 撮影に使う
cd asset_sources/dot-bg-openai-20261201
python3 gen.py tonari_day --n 2 --tag v3              # 1回目の原画（originals/）
python3 gen.py redraw_tonari_day --model gpt-image-2.6-sunburst --size 2048x1152 --style _style_redraw \
  --edit ../../remake/img/backgrounds/bg_tonari_inside_day.webp      # 2回目（元の16:9を参考に描き直し）
python3 process.py redraw_tonari_day_01.png redraw_tonari_day_01 --full
python3 process.py tonari_day_v3_01.png tonari_day_v3_01 --top 0.3
python3 cinema_swap.py cinema_01 space=screen_space_01.png monster=screen_monster_01.png detective=screen_detective_01.png
node shoot.mjs bg_tonari_inside_day game/tonari_day_v3_01.webp shots/tonari_day_v3_01.png sumi
python3 sheets.py
```

撮影には `git lfs pull` で縦画面の UI・立ち絵・現行のドット背景の実体が要る（`shots/` はコミットしていない）。

## まだやっていないこと（次の一手）

1. 残りのドット背景（`remake/js/core/dot-art.js` の一覧のうち、トナリ昼夜・MELTY PUFF・路地裏シネマ4枚を除く80枚ほど）を、3回目と同じ決まり（元の16:9を参考に描き直し・16:9の全面・2pxのマス・128色・シーシャ台やタッパーは描かない・縦画面で見える中央に場所の特徴を集める）で章ごとに作る。昼夜の差分は昼の原画から作る。指示文は `tools/bg_prompts.txt` へ移す。
2. 店番（バイト接客）の舞台はトナリの店内画をそのまま使うので、トナリは今回の差し替えで新しい絵になった。ムカイの店・ドバイのカフェは1の量産で一緒に直す。
3. 路地裏シネマの B級3本立て（Draft PR #4595）は、作品ごとの「スクリーンの場面の絵」だけを `remake/img/cinema/screens/` に足し、`scene-art.js` の `CINEMA_FILMS` に作品名と場面の数を足せば、同じ客席で流れる（背景を作品ごとに合成し直す必要はない）。
