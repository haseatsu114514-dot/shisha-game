# 外部素材の表記（THIRD_PARTY_NOTICES）

『水煙前線 -EN:CODE-』の画面の部品・書体・処理に使っている外部の素材と、そのライセンス。
ライセンスの全文は「全文」の列のファイルに同梱している。ゲーム内では「設定 → 使用素材」とスタッフロールで見られる。

- 素材を足したときは、この表と `remake/js/scenes/credits.js`・`remake/js/scenes/staff-roll.js` の `STAFF_LICENSES` に同じ物を足し、ライセンスの全文を素材の近くへ置く。
- 音楽・効果音・音声の出典は `remake/js/scenes/staff-roll.js` と `asset_sources/music/` の各READMEにある。
- 採用の判断に使う確認項目は [外部ゲーム素材サイト集](docs/prompts/external_asset_sources.md) にある。

## アイコン

| 素材 | 著作権表示 | ライセンス | 配布元 | 全文 | 使っている所と改変 |
|---|---|---|---|---|---|
| Phosphor Icons 2.1.1 | Copyright (c) 2023 Phosphor Icons | MIT License | https://github.com/phosphor-icons/core | [LICENSE-PhosphorIcons.txt](remake/js/core/LICENSE-PhosphorIcons.txt)・[水煙VSの音量の印](remake/vendor/phosphor/LICENSE.txt) | 共通の印 `remake/js/core/ui-icons.js`、`remake/css/base.css` の `--ic-*` と記号の書体（矢印・ハート・星・三角・チェックなど20字）。使う形だけを抜き出し、枠を24×24へ縮めた。色は画面ごとに付ける。円の入った硬貨・硬貨の山・札束と、心の声の印は形を組み合わせた。記号の書体は文字の太さに合わせて線を太らせた |
| Pixel Icon Library 1.1.0 | HackerNoon | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)（配布元の表記は「CC 4.0」） | https://github.com/hackernoon/pixel-icon-library | [SOURCES.txt](remake/vendor/hackernoon/SOURCES.txt) | 水煙VSの操作の印 `remake/js/versus/dot-icons.js`・`remake/versus.html`・`remake/css/versus-dot.css`。色を画面に合わせ、ハートに明るい点を足し、矢印は左右反転でも使う |

## 書体

すべて SIL Open Font License 1.1。使う文字だけを残した WOFF2 にして `remake/fonts/` と `assets/fonts/` に置いている。

| 素材 | 著作権表示 | 配布元 | 全文 |
|---|---|---|---|
| Noto Sans JP | Copyright 2014-2021 Adobe, with Reserved Font Name 'Source' | https://github.com/notofonts/noto-cjk | [OFL-NotoSansJP.txt](remake/fonts/OFL-NotoSansJP.txt) |
| Zen Old Mincho | Copyright 2021 The Zen Old Mincho Project Authors | https://github.com/googlefonts/zen-oldmincho | [OFL-ZenOldMincho.txt](remake/fonts/OFL-ZenOldMincho.txt) |
| Zen Kaku Gothic New | Copyright 2022 The Zen Kaku Gothic Project Authors | https://github.com/googlefonts/zen-kakugothic | [OFL-ZenKakuGothicNew.txt](remake/fonts/OFL-ZenKakuGothicNew.txt) |
| DotGothic16 | Copyright 2020 The DotGothic16 Project Authors | https://github.com/fontworks-fonts/DotGothic16 | [OFL-DotGothic16.txt](assets/fonts/OFL-DotGothic16.txt) |
| Yomogi | Copyright 2020 The Yomogi Project Authors | https://github.com/satsuyako/YomogiFont | [OFL-Yomogi.txt](remake/fonts/OFL-Yomogi.txt) |
| Mochiy Pop One | Copyright 2020 The MochiyPop Project Authors | https://github.com/fontdasu/Mochiypop | [OFL-MochiyPopOne.txt](remake/fonts/OFL-MochiyPopOne.txt) |
| Barlow Condensed | Copyright 2017 The Barlow Project Authors | https://github.com/jpt/barlow | [OFL-BarlowCondensed.txt](remake/fonts/OFL-BarlowCondensed.txt) |
| Jersey 10・15・25（水煙VSの数字と英字） | Copyright 2023 The Soft Type Project Authors | https://github.com/scfried/soft-type-jersey | [OFL-Jersey.txt](remake/fonts/OFL-Jersey.txt) |

次の書体だけは M+ FONTS の独自のライセンス（自由に使用・改変・再配布でき、商用もよい。無保証）。

| 素材 | 著作権表示 | 配布元 | 全文 |
|---|---|---|---|
| PixelMplus12（水煙VSの見出し） | Copyright (C) 2002-2013 M+ FONTS PROJECT（ドット版：itouhiro） | https://github.com/itouhiro/PixelMplus | [LICENSE-PixelMplus.txt](remake/fonts/LICENSE-PixelMplus.txt) |

## 演出

| 素材 | 作者 | ライセンス | 配布元 | 全文 | 使っている所と改変 |
|---|---|---|---|---|---|
| Free VFX asset pack | CodeManu | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)（作者の表記は不要） | https://opengameart.org/content/free-vfx-asset-pack | [SOURCES.txt](remake/vendor/codemanu/SOURCES.txt) | 水煙VSの票と勝利の演出 `remake/img/ui/versus/fx-*.webp`。コマを縦に並べ直し、色と色数を変えた |

## 処理

| 素材 | 著作権表示 | ライセンス | 配布元 | 全文 | 使っている所 |
|---|---|---|---|---|---|
| BudouX | Copyright 2021 Google LLC | Apache License 2.0 | https://github.com/google/budoux | [LICENSE-BudouX.txt](remake/js/vn/LICENSE-BudouX.txt) | 日本語の改行 |
| uqr 0.1.2 | Copyright (c) Project Nayuki / Copyright (c) 2023 Anthony Fu | MIT License | https://github.com/unjs/uqr | [LICENSE.txt](remake/vendor/qr/LICENSE.txt) | 復旧カードのQRコードを作る |
| jsQR 1.4.0 | Cosmo Wolfe（npm の公開者名） | Apache License 2.0 | https://github.com/cozmo/jsQR | [LICENSE.txt](remake/vendor/qr/LICENSE.txt) | 復旧カードのQRコードを読む |
