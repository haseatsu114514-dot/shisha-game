# 蒸らし弾幕のはじめ背景（2026-12-06）

- 採用: オーナーが今回生成した3案のうち**2枚目（正面・目閉じ・腕組み）**を指定。蒸らしの雑念弾幕の背景へ半透明で重ねるための素材。
- 本人参照: 現行新版 `assets/sprites/character_variants/new/hajime/chr_hajime_normal.png`。参照版は main `bdfaace8deb5887a75af5010158cdee1e753e442`、参照画像SHA256は `d4c956f33c8acc656b8ad5d25f7f4064c3fcd0b1f149971b765a428e21f3f85f`。黒帽子・黒髪・黒服、ネックレスなし。オーナー添付のダンガンロンパ画像は正面で目を閉じる構図の参考。

## 生成と修正の履歴

- 初回生成・選定日: 2026-12-06。ChatGPT標準画像生成で制作した2枚目 `exec-a9825eeb-2127-46e9-9258-ce92dce05eb5.png`。修正前の選定出力SHA256: `aa672ceb962d4c82e82f277b78c91f3c96434959d37a931904aa3e66b5b3f58c`。
- 修正依頼: オーナーが帽子の湯気マークの位置違いを指摘。正本に合わせ、前面中央から**画面左側（本人の右側）の前面パネル内、左の縦の縫い目の内側、つばの付け根より少し上**へ直す。
- 修正生成日: 2026-12-06。ChatGPT標準画像生成の編集で修正した出力は `exec-466b1dbd-b419-4398-899b-36a724679262.png`。修正出力SHA256: `8c18040ad6d68d68417e0e68b4d8e37420f0ecec1c35760b2c94f8ffd8e5914c`。
- 目視確認: 湯気マークが画面左の前面パネルへ移り、旧位置の中央には残っていない。正面・閉眼・腕組みの構図を維持している。

## 現在の保存物と配信用変換

- 原画: `original.png`、1024×1536、RGBA透過PNG、1,187,525 bytes。上記の**修正生成出力**をバイト単位でそのまま保存。生成編集後に追加の再作画・縮小・トリミング・色調整は行っていない。
- 原画SHA256: `8c18040ad6d68d68417e0e68b4d8e37420f0ecec1c35760b2c94f8ffd8e5914c`
- ゲーム用PNG: `../../assets/ui/making/hajime_steam_focus.png`（修正出力・原画とバイト単位で完全一致）。
- 配信用WebP: `../../remake/img/ui/making/hajime_steam_focus.webp`、853×1280、77,760 bytes。既存の `remake/tools/build_images.py` の作業台素材規則に従い、透過を保持して長辺1280pxへLANCZOS縮小し、可逆 `lossless=True, method=6` と非可逆 `quality=90, method=6` を比較して小さい方を採用。
- WebP SHA256: `b5d43805c355b8e3e5ac4fc17389e2c78e7fe21f02c25e7778adb571b1cc3f55`
- 再生成コマンド: `python3 remake/tools/build_manifest.py --making-only hajime_steam_focus.png`。配信用WebPだけを既存の規格へ合わせ、原画・ゲーム用PNGは修正生成出力の画素数と内容を保持する。画像固有のビルド例外は追加しない。
- 透過確認: 原画・ゲーム用PNGにアルファ0の透明画素がある。配信用WebPのアルファは、同じLANCZOS縮小を行ったPNGのアルファと完全一致。半透明度・画面への配置はCSS側で指定する。
- 格納: 3つの画像はいずれも既存のGit LFS属性に従う。通常Gitへの例外は追加しない。
