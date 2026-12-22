# つむぎの役衣装の作り直し（TSG52・2026-12-19）

オーナー「あとミモザとかコスプレキャラも新しいつむぎに合わせて練り直して」（2026-12-19）。つむぎがPLの4冊の役（各2案・計8枚）を、新しいつむぎ（赤い服・目にハイライトなし・好きな香りはローズ・猫の役なし・紫やラベンダーなし）に合わせて練り直した。役の中身は台帳 TSG52、絵の一覧は #5690。

**収録済み**。PLの旧衣装6枚を差し替え、ネルとアイビーを追加した。『星の駅の煙職人ロボ』は本棚に戻さず、原画とゲーム用画像を保管する。『荊姫は、まだ起きたくない』ではGMのつむぎが、侍女ロゼ（`maid`）、庭師のおばあさん（`gardener`）、料理番のおかみ（`cook`）、荊姫（`princess`）に扮する。

## 前提

- **顔は新しい立ち絵（TSG07・v7）に合わせる**。本人の参照は `remake/img/sprites/character_variants/new/tsumugi/chr_tsumugi_normal.webp`。
- 画風・頭身は `docs/portrait_standard.md` §3 の STYLE STANDARD（小柄組なので約5.8頭身）。ただし**つむぎの目にはハイライト（キャッチライト）を入れない**（目の光が戻るのは第4章の決勝の後。TRPGの衣装はそれより前にも出る）。
- 縮尺と画風の参照に、同じ本の既存の衣装を1枚添付する（例: 普通の一台なら `remake/img/ui/trpg/costumes/ordinary-cup/hajime_apprentice.webp`）。足元の高さと人物の大きさをそろえる。
- 紫・藤・ラベンダー・ライラックを使わない（TSG40）。差し色はくすんだ薔薇の赤（ワインレッド寄り）。薔薇は棘のある蔓・小さな蕾・鉢植えで小さく入れ、一輪の真っ赤な薔薇を気取って持たせない（TSG21）。猫・猫耳・尻尾・肉球の意匠を入れない（TSG06）。
- 文字・数字・ロゴ・記号を描かない（番号札・名札・画面・本の表紙も無地）。

## 組み込み

1. 台紙つきの原画を `asset_sources/trpg-costumes/backing/<シナリオ>/tsumugi_<役>.webp` に置き、`README.md` の「新しい役衣装を足す時」の手順で背景を抜く。
2. ゲーム用を `remake/img/ui/trpg/costumes/<シナリオ>/tsumugi_<役>.webp` に置く。ネル・アイビーと荊姫の4役は `remake/js/trpg/costumes.js` の `COSTUME_KEYS` と `frames.json` に足す（`node remake/test/trpg_face_scale.mjs` が両方の一致を確かめる）。
3. 使わなくなった `ordinary-cup/tsumugi_leaf.webp`（猫耳フード）と `smoke-robot/tsumugi_konoha.webp`（肩に猫）は、常連Bの代役 `regularb_leaf` が残るので、つむぎの分だけ外す。
4. ブラウザの `remake/test/browser/trpg.mjs` の `staging-incarnation-layers-and-cutin`（seed 54 でネルが出る）の期待値を「衣装未収録」から衣装ありに戻す。

## 役と衣装

| 本 | 役 | どんな役か | 衣装 |
|---|---|---|---|
| 世界一普通の一台（`ordinary-cup`） | ルカ「窓辺の絵描き」 | 雨の日の窓を、乾く前に描く | くすんだ薔薇色の短いレインケープ（フードは下ろす）、生成りのブラウス、黒いスカート、黒いタイツ、焦げ茶のブーツ。黒インクの細い棘の蔓が表紙に一本だけ走るスケッチブックを、閉じて胸に抱える。ベレー帽とパレットはやめる |
| 〃 | ネル「傘の預かり番」 | 預かった傘を一本も取り違えずに返す | 袖をまくった白いブラウス、くすんだ薔薇色のエプロン、黒の長いスカート。腰に無地の木の札の束を紐で下げる。閉じた黒い傘を一本持ち、縁から薔薇色の裏地が少し見える |
| サメは閉店を待たない（`shark-last-order`） | セラ「照明係」 | 暗い所も高い所も平気。好きなのはローズ色のライト | 袖をまくった黒い作業つなぎ、首にくすんだ薔薇色のバンダナ、肩にケーブルを一巻き。箱形の手持ちスポットライトを胸の前で持つ（灯りは点けない・光らせない） |
| 〃 | ノア「お約束に詳しい照明係」 | 誰も一人にしない。全員そろったエンドロールが好き | くすんだ薔薇色のスタジャン（文字・ワッペンなし）、黒いTシャツ、黒いカーゴパンツ。額にヘッドライト（消灯）、首から笛、下に向けた懐中電灯 |
| 怪盗と原点の林檎（`apple-thief`） | シオン「似顔絵係」 | 一度見た顔は忘れない | 膝までの生成りのスモック、襟にくすんだ薔薇色のリボン、黒いスカート。肩掛けの画板（白紙を数枚クリップで留める・何も描かない）、手に鉛筆 |
| 〃 | ノクト「黒幕っぽい案内係」 | 怪しくない。たぶん。地下の鍵だけなぜか持っている | 館の案内係の黒い長いコート、くすんだ薔薇色のネクタイ、ベルトに古い鉄の鍵束。小さなランタンを下げる（灯りは平塗り・光らせない）。少しだけ口元が笑う |
| 星の駅の煙職人ロボ（`smoke-robot`） | ルナ「展望デッキの記録係」 | 毎晩同じ時刻に星を記録する。好きなのはばら星雲 | 濃紺に近い黒のつなぎ、くすんだ薔薇色の細い縁取り、腕に赤い花のような星雲の丸いワッペン（文字なし）。無地の記録板を両手で持つ |
| 〃 | アイビー「温室の薔薇番」 | 駅の温室で薔薇を一鉢だけ育てている。まだ一度も枯らしていない | 生成りのつなぎ、膝と肘にくすんだ薔薇色の当て布、園芸手袋、ベルトに小さなじょうろ。素焼きの小さな鉢を両手で抱える（低い薔薇の株に小さな蕾がいくつかと、半分開いた花が一つ。茎に棘が見える。長い茎の一輪にしない） |

## Codex用の依頼文（個別の再生成用）

1回の生成で1枚ずつ使う。添付は「新しい立ち絵（本人）」「同じ本の既存の衣装1枚（縮尺・画風）」の2枚。

```
Reference images: [1] Tsumugi's new standing sprite = identity (face, hair, body proportions; keep them exactly). [2] An existing TRPG costume sprite from the same scenario = scale, framing, line and color style only (do not copy its clothes or character).

Draw Tsumugi (21, petite, quiet) in a tabletop-RPG role costume, full body, standing, weight on one leg, slight three-quarter view, calm and quiet expression. Canvas 896x1200, a single flat cream backing color RGB(239,229,207) behind the figure, no floor, no scenery, no shadow other than a small soft contact shadow under the shoes. Match the figure height and the shoe-sole line of reference [2].

STYLE STANDARD (shisha-game cast): draw this character in the same artist's hand as the approved Minto, Ageha and Rio sprites. Japanese 2D visual-novel game art; confident dark outlines, slightly heavier on the outer silhouette and thinner inside; flat local colors with two to three clearly shaped cel-shadow steps; highlights only as a few deliberate bands on the hair and small catchlights in the eyes. No skin gloss, no airbrush gradients, no rim light or glow, no photographic texture, no pore or fabric micro-detail, no dense ornamental noise, no hundreds of thin hair strands. Limited palette: hair and skin plus three or four main colors. Keep this character's own eye, brow, nose and mouth shapes and natural age and gender differences; do not drift toward a generic AI pretty face.
HEAD-TO-BODY STANDARD: the head from the top of the hair (not counting hats, hoods or ornaments) to the chin must be about one seventh of the full height from the top of the hair to the shoe soles (about 7 heads tall). For the petite cast (Tsumugi, Mashiro, Ageha, Same-chan) it is about 5.8 heads tall instead.
EXCEPTION FOR TSUMUGI: her eyes have NO catchlights and no highlights at all; flat irises as in reference [1].

Colors: the accent color is a muted dusty rose leaning to wine red; the rest black, cream and the costume's own neutral colors. Do not use purple, violet, lavender or lilac anywhere. No cats, cat ears, tails or paw motifs. Roses only small (a thin thorny vine line, small buds, a potted bush); never a single long-stem red rose held up. No text, letters, numbers, logos, emblems with writing, or watermarks anywhere (tags, badges, screens and covers stay blank). Lights and lanterns are drawn unlit or as flat color, with no glow.

--- 1/8: ordinary-cup/tsumugi_luca.webp — Luca, the window-side painter ---
A short dusty-rose rain cape with the hood down, a cream blouse, a black skirt, black tights and dark brown boots. She hugs a closed sketchbook to her chest; its plain cover has one thin black-ink thorny vine line. No beret, no palette.

--- 2/8: ordinary-cup/tsumugi_nel.webp — Nel, the umbrella keeper of a harbor tea house ---
A white blouse with rolled sleeves, a dusty-rose apron, a long black skirt. A bundle of small blank wooden tags hangs on a cord at her waist. She holds one closed black umbrella; a little of its dusty-rose lining shows at the edge.

--- 3/8: shark-last-order/tsumugi_sera.webp — Sera, the lighting crew ---
Black work coveralls with rolled sleeves, a dusty-rose bandana around her neck, a coil of cable over one shoulder. She holds a boxy handheld stage spotlight in front of her chest, switched off.

--- 4/8: shark-last-order/tsumugi_noa.webp — Noa, the lighting crew who knows every horror-movie rule ---
A dusty-rose varsity-style jacket with no letters or patches, a black T-shirt, black cargo pants. A switched-off headlamp on a strap across her forehead, a whistle on a cord around her neck, a flashlight held pointing down.

--- 5/8: apple-thief/tsumugi_shion.webp — Shion, the portrait sketcher at a mansion door ---
A knee-length cream artist smock with a dusty-rose ribbon tie at the collar, a black skirt. A portable drawing board on a shoulder strap with a few blank sheets clipped to it, a pencil in her hand.

--- 6/8: apple-thief/tsumugi_nocto.webp — Nocto, the suspicious-looking mansion guide ---
A long black mansion-guide coat, a dusty-rose necktie, a ring of old iron keys at her belt, a small lantern hanging from one hand (unlit). The faintest hint of a knowing smile at the mouth only; the eyes stay calm.

--- 7/8: smoke-robot/tsumugi_luna.webp — Luna, the observation-deck recorder of a space station ---
Near-black navy coveralls with thin dusty-rose piping, a round sleeve patch showing a small red flower-shaped nebula (no letters). She holds a blank record board with both hands.

--- 8/8: smoke-robot/tsumugi_ivy.webp — Ivy, the rose keeper of the station greenhouse ---
Cream coveralls with dusty-rose patches on the knees and elbows, gardening gloves, a small watering can clipped to her belt. She holds a small terracotta pot with both hands: a low rose bush with several small buds and one half-open flower, thorns visible on the stems (not a single long-stem rose).
```
