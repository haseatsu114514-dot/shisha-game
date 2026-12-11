# Kuji gacha art source record（GCH・シーシャくじの演出の絵）

シーシャくじの演出（ガラガラ → 賞の札。台帳 GCH）で使う、描いた絵の原画と記録。依頼文は [prompts.md](prompts.md)。
画風は採用済みのショップ背景 `assets/backgrounds/bg_shop.png` と同じ（倉庫のような問屋の、くるみ材・黒い鉄・くすんだ真鍮・クラフト紙）。

**23枚すべて採用し、ゲームに組み込み済み**（2026-11-11・台帳 GCH14）。道具は1つずつ別の部品で、描いた絵が読み込めなかったときだけ、コードで描いた下絵（`remake/js/motions/garagara-stage.js` の `*Sketch`）に戻る。

## 原画の記録

原画は `raw/`（生成の記録は `raw/GENERATION.md`。依頼は Issue #3228、納品は PR #3251）。透明の清書・寸法合わせをした後処理版は `processed/`（#3313・記録は `processed/PROCESSING.md`）。
胴・脚・台・ハンドル・受け皿と5色の玉は、自作のBlenderモデルから書き出した透過画像を使用。木目と照明を画像に焼き込み、回転と排出はゲーム側で動かす。
採用版の正本は `processed/` のPNGで、`assets/ui/` へは複製しない（同じ絵をLFSに二重に置かない）。
配信用の WebP は `python3 remake/tools/build_ui_skin.py kuji` で `processed/` から部品の枠に合わせて切り出して作る（切り出しと大きさは同ファイルの `KUJI_PARTS`）。

| 採用した絵（`remake/img/ui/kuji/`） | 元の原画（`processed/`） | WebP のサイズ | 使う所 |
|---|---|---:|---|
| `garagara-drum.webp` | `garagara-drum.png` | 616×616 | 胴（`KUJI_ART.drum`。軸を中心に回す） |
| `garagara-frame.webp` | `garagara-frame.png` | 660×675 | 脚（手前と奥。`box` で枠を上へ広げる） |
| `garagara-base.webp` | `garagara-base.png` | 848×114 | 台（`box`）。下端の灰色の半透明の筋（影の名残）は切り落とす（GCH15） |
| `garagara-handle.webp` | `garagara-handle.png` | 560×560 | ハンドル（軸を中心に回す） |
| `garagara-tray.webp` | `garagara-tray.png` | 440×168 | 受け皿 |
| `ball-s/a/b/c/last.webp` | `ball-*.png` | 256×256 | 抽選器から出る玉・黒板の玉・伏せた札の玉 |
| `counter.webp` | `counter.png` | 1536×461 | カウンター |
| `sign.webp` | `sign.png` | 452×682 | 黒板（`box`。字は書ける面に収める） |
| `bell.webp` | `bell.png` | 280×600 | 係の人の鐘 |
| `rail.webp` | `rail.png` | 1444×100 | 玉置き（CSS の九分割） |
| `card-s/a/b/c/last.webp` | `card-*.png` | 1414×595 | 札の地・連続の小さい札の縁（CSS） |
| `gift.webp` | `gift.png` | 400×347 | 景品の包み（CSS。ショップの景品一覧も） |
| `banner.webp` | `banner.png` | 600×115 | 「大当たり」の帯（CSS） |
| `burst.webp` | `burst.png` | 1024×1024 | 札の後ろの光（CSS。賞の色を multiply） |
| `sparkle.webp` | `sparkle.png` | 160×160 | きらめき（`kuji-fx.js`。明るさを透明度に移した絵） |

## ランク（店）ごとの抽選器（GCH16・2026-11-11）

オーナー「くじのランクによってガラガラの見た目を変えたり豪華にしていきたい」。新しい生成はせず、`processed/` の5枚（`garagara-drum`・`frame`・`base`・`handle`・`tray`）を**素材ごとに塗り替えて**作る。

| 見た目（`data/kuji.json` の `machine`） | くじ | 木 | 鉄 | 真鍮 | 受け皿の布 | ほか |
|---|---|---|---|---|---|---|
| `walnut` | 本店・シーシャくじ | くるみ材（元の絵） | 黒い鉄 | くすんだ真鍮 | 緑 | — |
| `steel` | 柚ヶ谷店・機材くじ | 明るいオーク材 | 磨いたステンレス | クロム | 紺 | — |
| `brass` | 東京店・上級機材くじ | 深い赤のマホガニー | 古びた真鍮 | 明るい金 | えんじ | — |
| `marble` | ドバイ店・特注台くじ | 白い大理石調 | 金 | 明るい金 | 紫 | 軸に緑の宝石 |
| `lacquer` | 第5章の本店・限定台くじ | 黒い漆 | 金 | 明るい金 | 深紅 | 握りは朱、軸に紫の宝石 |

- 作り方（`remake/tools/build_ui_skin.py` の `KUJI_LOOKS`・`kuji_materials`）: 色で素材に分け（彩度の低い所＝鉄、黄みがあって明るい所＝真鍮、緑＝布、残りの茶＝木）、色だけでは分けにくい所は場所で決める（胴の軸頭と玉の出口の蓋＝真鍮、脚の軸受けの芯＝真鍮、ハンドルの握り＝木）。素材ごとの明るさを、その見た目の色の階調（暗い側 → 明るい側）に当て直す。木目や金属の擦れは元の絵の明るさがそのまま残る。
- 形・位置は元の絵と画素単位で同じなので、置き場所（`kuji-art.js` の `box`）と回転の中心は共通。
- 出力: `remake/img/ui/kuji/garagara-<部品>-<見た目>.webp`（5部品×4種）、回転でぶれた胴 `garagara-drum-blur[-<見た目>].webp`（軸を中心に ±9° を平均。5種）、宝石 `gem-<見た目>.webp`（B賞の玉の絵の色相だけを替える。賞の玉に無い色）。合計 約0.77MB で、読み込むのはその店のくじの分だけ。
- 色を変えるときは `KUJI_RAMPS`（階調）と `KUJI_LOOKS`（素材 → 階調）を直してビルドし直す。形から違う専用の絵に替えるときは、同じ名前の WebP を置き換える（`processed/` に原画を足し、ビルドの対象から外す）。

## 受け取った後の手順（実装側・作り直すとき）

1. 原寸で CHECK と[納品前「AIっぽさ」排除チェック](../../../docs/asset_ai_guidance.md)（テカリ・擬似文字・小物の崩れ・採用済み素材と並べて同じ描き手に見えるか）を確かめる。実画面に置いて、店の背景と並べて浮かないかを見る。
2. 透過の画像は alpha≥8 の外接範囲で切り出す（玉5種・札5種は、同じ切り出し枠を全種に使う）。背景がマゼンタ #FF00FF で届いた絵は、先にマゼンタを抜く。黒地の `burst`・`sparkle` は切り出さない。土台・受け皿・玉置き・包みの接地の影は絵に入れていないので、CSS で付ける。
3. 後処理版を `processed/` に置き（上の表を更新）、`remake/tools/build_ui_skin.py` の `KUJI_PARTS` の切り出し（原画の px）と幅を合わせて `python3 remake/tools/build_ui_skin.py kuji` で `remake/img/ui/kuji/<名前>.webp` を作る。新規画像は Git LFS（`git lfs ls-files` で確認）。
4. 差し込む。
   - **抽選器の道具と玉・カウンター・黒板・鐘**: `remake/js/motions/kuji-art.js` の `KUJI_ART` に `名前: { url }` を足す。絵は下の枠いっぱいに表示される。枠と絵の縦横比が違うときだけ `box: [left, top, width, height]` を添える。下絵（`*Sketch`）は読み込めなかったときの代わりに残す。
   - **玉置き**: `css/motions/garagara.css` の `.kj-rail-wood` の `border-image`（九分割。左右の端70px）。
   - **札の地・光・包み・帯**: `remake/css/motions/garagara.css` の該当の背景を絵に替える（下の表）。
5. `node remake/test/browser/kuji_gacha.mjs` と `shop_ui.mjs` のくじのケースを通し、PC とスマホ横持ちで目視する（`__remake.dev.motion("garagara-S")`・`"garagara-10S"`・`"garagara-LAST"`）。

### 部品の枠（ステージ 1280×720 の座標。抽選器の軸は x540・y292）

| 部品（`KUJI_ART` の名前） | 原画 | 枠（left, top, 幅×高さ） | 合わせる点 |
|---|---|---|---|
| `drum` | `garagara-drum` | 軸を中心に 308×308 | 八角の外接半径が150。軸頭が枠の中心。回すのは CSS の回転。厚みは同じ八角を右上へ7枚ずらして重ねて出している（`.kj-drum-side`） |
| `frame` | `garagara-frame` | 375, 274, 330×330 | 軸受けの中心が枠の上から18・左右の中央。足の先が枠の下端近く。奥の脚は同じ絵を暗くして右上へずらす（`.kj-frame-far`） |
| `base` | `garagara-base` | 320, 560, 440×64 | 板の幅が約424。原画は3:2なので、切り出してから枠に合わせる |
| `handle` | `garagara-handle` | 400, 152, 280×280（中心が軸） | 軸の円の中心が枠の中心、握りの中心が軸から右へ104。切り出し後に軸が中心へ来るよう余白を足す |
| `tray` | `garagara-tray` | 762, 562, 220×84 | 皿の外周の楕円が約192×54、中心が枠の (110, 36) |
| `ball-s` `ball-a` `ball-b` `ball-c` `ball-last` | `ball-*` | 34×34（位置はコード） | 玉の直径が32。黒板と札の上の玉（`.kj-ball`）にも同じ絵を使う |
| `counter` | `counter` | -60, 478, 1400×420 | 奥の縁が枠の上端（y478）。手前の縁が y694 付近に来る（原画の78%の線） |
| `sign` | `sign` | 100, 250, 196×340 | 板の面に字（`.kj-sign-text`）が収まるよう、字の内側の余白を絵に合わせて直す |
| `rail` | `rail` | 玉の数で幅が変わる（高さ48） | 中ほどを横に伸ばす（九分割）。くぼみは描かない |
| `bell` | `bell` | 140×300（上端の中央が手首） | 柄が上端まで届く。振るのは CSS の回転 |

### CSS で差し替えるもの

| 原画 | 差し替える所（`css/motions/garagara.css`） |
|---|---|
| `card-s` `card-a` `card-b` `card-c` `card-last` | `.kuji-card:not(.kuji-short)`（884×372）の背景を絵に（`.rank-S` など賞ごと）。左の窓（`.kj-art`）は絵に含まれるので、CSS の窓の地と縁は消す。連続の小さい札（`.kuji-short`）は、同じ絵の縁を九分割（`border-image`）で使う |
| `burst` | `.kj-rays`（札の後ろで回る光）。黒地の絵を `mix-blend-mode: screen` で重ね、賞の色は上に `multiply` の色を重ねて付ける。今の `repeating-conic-gradient` とぼかしは消す |
| `gift` | `.kj-gift`（絵の無い景品の包み）。中の `<i>` 3つは消す |
| `banner` | `.kj-banner`（S賞の「大当たり」の帯の地）。字はそのまま |
| `sparkle` | `motions/kuji-fx.js` の `star`（十字のきらめき）を、この絵の加算描画に替える |

## 縦画面のガラスの予告・箔・上位賞の札

抽選前に映す真鍮の軸には30枚のカットガラスがはまっている。琥珀色は期待度の予告。虹が一周するS賞、逆に回って銀紫に変わるラストワン賞では、同じ軸が回転中の抽選器にも見える。着地後に接写する金の玉と黒真珠、5種類を各6方向から撮影した箔は同じBlenderの撮影シーンで作った。札の箔押しは別の版で描いてある。店の景品名や説明はゲームのデータを読む。

リポジトリのルートから次のコマンドで撮り直せる。Blender 4.3、Python 3、Pillow、NumPyを使う。

```sh
src=asset_sources/ui/kuji-gacha-20261111/optics
mkdir -p /tmp/kuji-studio
KUJI_BLEND=/tmp/kuji-studio/optics.blend blender -b -P "$src/render.py" -- /tmp/kuji-studio
python3 "$src/pack.py" /tmp/kuji-studio remake/img/ui/kuji
python3 "$src/engraving.py" remake/img/ui/kuji
```

`projection.json` は真鍮の輪の画面座標を記録する。接写用カメラを動かすときは `remake/js/motions/kuji-opening.js` の中心・投影軸と、`pack.py` が出力する切り出しの左上も合わせる。
