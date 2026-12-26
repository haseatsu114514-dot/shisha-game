# サンドボード HUD・ブースト演出の生成画像

2026-11-10 オーナー依頼（「UIは画像生成とかも使っていいのでクオリティを上げて」「ブーストはなんか大袈裟にオーラとか出したい」）に対し、メーター枠・カーブ案内・リカバリー表記・ブーストHUDと、ライダー周りのオーラ／爆発／火花を生成して入れた。

ゲームで使うファイルは `remake/img/ui/desert_ride_hud/` の WebP（透過）。文言は画像に焼き込まず、速度・コース名・案内・「立て直せる！」などはコード側で描く。

## ファイル

- `panel.webp` — 左右 HUD の羊皮紙風の枠
- `speedo-dial.webp` — 速度メーターの文字盤
- `gauge-frame.webp` — ブーストゲージの枠
- `course-plate.webp` — コース名のプレート
- `recover-badge.webp` — リカバリー表示の徽章
- `bolt.webp` — ゲージ横の稲妻アイコン

旧看板とブースト演出は[制作当時の画像一覧](https://github.com/haseatsu114514-dot/shisha-game/tree/9d4eb169840b7fab6576fa4d64959c173e4192cf/remake/img/ui/desert_ride_hud)に残す。現行のカーブ案内は [左](../../remake/img/ui/desert_ride_controls/curve_left.webp)・[右](../../remake/img/ui/desert_ride_controls/curve_right.webp) の2枚。オーラ・爆発・火花の3枚は走路が隠れるため2026年11月13日に使用を終了した（[サンドボード仕様](../../docs/spec/desert_ride.md)）。

生成原画は白／黒／チェッカー背景つきだったため、透過を切り出してから入れている。
