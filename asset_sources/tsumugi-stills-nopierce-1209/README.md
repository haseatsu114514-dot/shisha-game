# つむぎのスチル2枚をピアスなしで作り直し（Issue #4691 関連）

- 理由: つむぎのピアスは没設定。旧版の立ち絵（`remake/img/sprites/characters/tsumugi/`）を参照にした古いスチルに耳のピアスが出ていた。
- 対象: `cg_ch1_tsumugi_heart_art`（第1章 タブレットで作品を見せる）、`cg_ch5_tsumugi_serves_hajime`（第5章 ホースを渡す）。
- 生成: Grok GenerateImage。参照は旧スチル（構図のみ）、現行手描き立ち絵 `new/handdrawn/tsumugi`（顔アップと全身、耳は素）、画風の見本。プロンプトに「no earrings, no piercings, bare earlobes」を明記。
- 検証: 耳を8倍拡大して確認（両方とも耳たぶは素）。局所の塗りつぶし・色補正はしていない。
- ゲーム用: `remake/img/cgs/portrait/*.webp`（720×1280・WebP 品質88。原画と同寸、変換のみ）。原画はこのフォルダの `*.original.jpg`。
- 注意: 旧版は1024×1536（2:3）、新版は720×1280（9:16）。縦レイアウト（390×844）には9:16のほうが合う。
