# メルティプリの待機画面の絵（2026-12-24・#6042・PFC30）

オーナー「実際のプリクラの待機画面みたいにしたい　今それっぽくない」。プリ機（MELTY PUFF）のスタート画面で使う絵と書体の原画・指示文・作り方。

実際のプリ機の待機画面に共通する作り（ラメのヒョウ柄のふち・白い面・石のふちのロゴ・傾けて貼った見本・四辺まで埋めた落書き・ぷっくりした白い字）に合わせた。金・電球・回る光は、実機の写真に見当たらないので入れていない。参考にした実機の写真はリポジトリに入れていない。

## 絵

OpenAI の画像 API（`gpt-image-2.6-sunburst`・quality high）で作った。生成は8回: 採用6枚、見本の下絵1枚（`refs/prints-v1.webp`）、不採用1枚（ロゴの1回め。端が切れていた）。

| 原画（`originals/`） | 使う所 | ゲームの絵（`remake/img/purikura/attract/`） |
|---|---|---|
| `logo.png` | 機種ロゴ（MELTY PUFF・メルティプリ） | `logo.webp` |
| `prints.png` | 流れる見本6枚。背景はゲームで選べる柄 | `sample-*.webp` |
| `steps.png` | あそびかた4コマ | `step-1`〜`4.webp` |
| `stickers.png` | ロゴと見本に貼るシール・料金の札・タッチする手 | `seal-*.webp` |
| `button.png` | スタートの板。長い版は、石の間隔に合わせてまん中を足した | `start-long.webp`・`start-short.webp` |
| `leopard.png` | 画面のふちのラメのヒョウ柄（上下左右がつながる） | `leopard.webp` |

白い面のドットのハート `hearts.svg` は手で書いた。

- **作り直し**: `generate.py`（指示文と参照画像の組）→ `build_assets.py`（切り出しと変換）。
- **参照画像**（`refs/`。送ったのは PNG、控えは WebP）: ロゴの並びの下書き、あげはの店の背景のクマ、選べる背景2つ（ダブルアップル・桃の温泉）、先にできたロゴと見本（材質とクマをそろえるため）。
- **モデル**: あげはの店のソファにいる、白とピンクのクマ。人物は出していない。
- **検品**: ロゴの字と、見本の落書きの語（ズッ友・もくもく・きゅん・うちら最強・ぽかぽか・だいすき・なかよし・ニコイチ・たのしい・さいこう・かわいい・すき・盛れた・アゲ・いい湯・しあわせ・ずっと・いっしょ・BEST FRIEND・HAPPY・LOVE・GAL・RELAX・KAWAII）を1つずつ読み、誤字・擬似文字なし／人物なし／シーシャの機材は描いていない／透過の縁に色のにじみなし／ヒョウ柄と長いスタートの継ぎ目が見えない／実画面（390×844・390×664・320×568・375×553）で確認。
- **原画の SHA-256（先頭16桁）**: `logo` 47c004e88ef04ea3, `prints` cbf782b6821e7158, `steps` 5ed6cafbd22fab0a, `stickers` 0692b0da91f08602, `button` 4c2de678d8f2c840, `leopard` e930eebaa80d28a5

## 書体

`remake/fonts/MochiyPopOne-Purikura.woff2` は、Mochiy Pop One（SIL Open Font License 1.1、Copyright 2020 The MochiyPop Project Authors）から必要な字だけを取り出したもの。ライセンス文は `remake/fonts/OFL-MochiyPopOne.txt`。

```bash
npm pack @fontsource/mochiy-pop-one@5.3.1 && mkdir mochiy && tar xzf fontsource-mochiy-*.tgz -C mochiy
pip install fonttools brotli
python3 build_font.py mochiy/package/files ../../../remake/fonts/MochiyPopOne-Purikura.woff2
```

待機画面の文や題名（`remake/js/chapters/ch2-purikura.js`）に新しい漢字を足したら、`build_font.py` の `KANJI` にも足して作り直す。足りない字は基本ゴシックで出る。

ロゴの下書きの字は、Cherry Bomb One（SIL Open Font License 1.1、Copyright 2019 The Cherry Bomb Project Authors）の輪郭を崩して作った。書体そのものは同梱していない。
