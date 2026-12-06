# 蒸らし弾幕のはじめ背景（2026-12-06）

- 採用: オーナーが今回生成した3案のうち**2枚目（正面・目閉じ・腕組み）**を指定。蒸らしの雑念弾幕の背景へ半透明で重ねるための素材。
- 生成日: 2026-12-06。ChatGPT標準画像生成で制作。元出力名は `exec-a9825eeb-2127-46e9-9258-ce92dce05eb5.png`。
- 本人参照: 現行新版 `assets/sprites/character_variants/new/hajime/chr_hajime_normal.png`。参照版は main `bdfaace8deb5887a75af5010158cdee1e753e442`、参照画像SHA256は `d4c956f33c8acc656b8ad5d25f7f4064c3fcd0b1f149971b765a428e21f3f85f`。黒帽子・黒髪・黒服、ネックレスなし。オーナー添付のダンガンロンパ画像は正面で目を閉じる構図の参考。
- 原画: `original.png`、1024×1536、RGBA透過PNG。採用出力をバイト単位でそのまま保存し、再生成・再作画・縮小・トリミング・色調整を行っていない。
- 原画SHA256: `aa672ceb962d4c82e82f277b78c91f3c96434959d37a931904aa3e66b5b3f58c`
- ゲーム用PNG: `../../assets/ui/making/hajime_steam_focus.png`（原画と完全一致）。
- 配信用WebP: `../../remake/img/ui/making/hajime_steam_focus.webp`、853×1280、77,060 bytes。既存の `remake/tools/build_images.py` の作業台素材規則に従い、透過を保持して長辺1280pxへLANCZOS縮小し、可逆 `lossless=True, method=6` と非可逆 `quality=90, method=6` を比較して小さい方を採用。
- 再生成コマンド: `python3 remake/tools/build_manifest.py --making-only hajime_steam_focus.png`。配信用WebPだけを既存の規格へ合わせ、原画・ゲーム用PNGは採用出力の画素数と内容を保持する。画像固有のビルド例外は追加しない。半透明度・画面への配置はCSS側で指定する。
