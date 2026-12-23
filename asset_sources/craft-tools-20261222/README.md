# シーシャ作りの道具の描き直し（#5948 指摘12・2026-12-22）

オーナー指摘「アルミの網目がひび割れに見える。コンロは錆まで光る。秤は金、蛇口と流しは銅で、どれも同じ照り返し」。形・置き場所・大きさ・判定は変えず、絵だけを替えた。

| 絵 | 作り方 | 見た目 |
|---|---|---|
| `assets/ui/making/foil_interactive_top.png` → `remake/img/ui/making/foil_interactive_top.webp` | Blender（`foil.py`）で描き、`post.py` で面の明暗を足す | 平らな面と、縁の不ぞろいな折りじわ。穴は描かない |
| `ui-stove-zoom.webp` | Blender（`stove.py`）で描き、`post.py` で電熱線の周りだけにじませる | 黒い鉄の天板、ステンレスの輪、1本の渦巻きの電熱線、6本の腕。光るのは電熱線だけ。背景は透過。短い画面で切り口が見えないよう、左右と手前のふちはぼかす |
| `ui-sink-faucet.webp` | 前の絵の色だけを直す（`post.py`） | 銅色 → ステンレス |
| `ui-scale.webp` | 前の絵の色だけを直す（`post.py`） | 金色 → ステンレス。黒い天板と表示窓はそのまま |
| `care-coal-pot.webp`・`care-coal-pot-lit.webp`（2026-12-23・AIU20） | Blender（`pot.py`）で描き、`pot_post.py` で台のまわりを薄くして webp にする | 調整で焼きたての炭を入れて席まで運ぶ炭壺。炭焼きの工程の炭壺（`heat_carrier`）と同じ、使い込んだ銅色の壺に灰を敷き、持ち手を後ろへ倒して木の台に置く。1376×740＝19.6cm幅。炭は描かず、ゲームが1個ずつ載せる。炭の明かりが灰と壺の内側へ落ちた絵を重ね、残った炭の数だけ明るくする。描く順: `LIT=0 OUT=pot_unlit.png python pot.py 40`・`LIT=1 OUT=pot_lit.png python pot.py 40`・`MASK=1 OUT=pot_mask.png python pot.py 8` |

`ui-` で始まる絵は、本編用（`remake/img/ui/vertical-craft/`）と試作用（`remake/previews/portrait-stage/img/`）の両方に同じものを置く。秤は本編も試作用の1枚を読む。

- 描画は bpy 5.3（Cycles・CPU）、仕上げは numpy・opencv・Pillow。実行の順番は `post.py` の先頭に書いてある。
- 流しと秤の入力は、この変更の前の絵（git の履歴にある）。
- 人物・炭・ホース・HMD・文字は描いていない。シーシャ台の機材ではないアルミ以外は、`docs/shisha_reference.md` §4 の対象外。アルミは §4.1 の「口に平らに張る」に合わせた。
