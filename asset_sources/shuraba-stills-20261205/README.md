# 第5章 打ち上げの修羅場: 恋人1人ずつの怒りスチル（2026-12-05）

Issue #4690。打ち上げの修羅場（`data/dialogue/relationship_conflicts.json` の `shuraba_<id>`。打ち上げでも、スタッフロールの後でも同じ台本）で、
その人の反応の間だけ縦の画面に出す一枚絵。1枚に1人だけ。はじめの視点で、目の前の本人が怒る・うつろになる・泣く・呆れる。Grok の画像生成で作った。
2026-12-03〜05 に、オーナーが構図・怒りの種類・背景の怒りのオーラ（人ごとの意匠）を決めた（t546u〜t553u）。

| 恋人 | ゲームの id（`remake/img/cgs/portrait/<id>.webp`） | 怒り方と背景 |
|---|---|---|
| 凛想 | `cg_ch5_shuraba_rio` | 頬づえをついて呆れながら怒る（怒りマーク）。背後に魔女の鉄槌と鎖、ページ（2026-12-05 オーナー t599u: 鉄槌まわりを明るくして見やすくした `rio_hammer_B`） |
| ましろ | `cg_ch5_shuraba_mashiro` | 静かに、うつろな目でじっと見る。霧の暗い森（2026-12-05 オーナー t599u: 構図はそのまま、顔と本人にだけキーライト。光る目の `mashiro_face_C`） |
| ヌール | `cg_ch5_shuraba_noor` | 悲しむ。テレビ電話の画面の向こう、夜の砂漠。大きな隕石と小さな隕石。セルフビューは VOICE ONLY のカメラオフ（2026-12-05 オーナー t608u: contact-noor-call5.png の一番右 `noor_meteor_C4_C`） |
| サメちゃん | `cg_ch5_shuraba_samechan` | 本気で泣く。怒るサメに乗って、大荒れの雷雨の海。周りのサメも怒っている（2026-12-05 オーナー t600u: 顔を大きく明るく、フードは上げたままの `samechan_face_F`） |
| みんと | `cg_ch5_shuraba_minto` | 微笑んだまま怒る。氷のミントと「正」の字 |
| あげは | `cg_ch5_shuraba_ageha` | 泣きながら怒る。炎と怒るクマ |
| ひより | `cg_ch5_shuraba_hiyori` | 儚い顔をやめて激怒。斧を構え、ひたすら激しい炎 |
| つむぎ | `cg_ch5_shuraba_tsumugi` | ハイライトの消えたヤンデレの笑顔。紫黒のオーラ、猫とスケッチのページ（2026-12-05 オーナー t600u: わずかに明るくした `tsumugi_bright_B`） |

- `originals/` は生成したままの JPEG（720×1280）。ゲームの WebP は、この JPEG をそのまま WebP にしただけ（大きさ・切り抜き・色は変えていない。品質 90）。
- `prompts/` は依頼文（`aura` → `aura2` → `aura3` の順に、オーナーの指示で背景を作り直した）。`prompts/relight/` は 2026-12-05 の差し替え（ましろ: 顔と本人へのキーライト `mashiro_face_C` / りお: 鉄槌まわりを明るく `rio_hammer_B` / サメちゃん: 顔を大きく明るくフード上げ `samechan_face_F` / つむぎ: わずかに明るく `tsumugi_bright_B` / ヌール: 明るい本人・大きな隕石と小さな隕石・VOICE ONLY のカメラオフ `noor_meteor_C4_C`）。
- 顔は画面の上寄り（縦の画面の下は、文字枠とボタンで隠れるため。上から12〜45%）。
- はじめの顔は出さない。恋人1人ずつで、他のヒロインは入れない。
- 縦の画面で出すため、id は `remake/js/looks/vertical/stills.js` の `PORTRAIT_STILLS` に載っている（`portrait_only`）。
