# 第4章 水着回・解散後の二人の時間のスチル（2026-12-02）

Issue #4481 / Draft PR #4625。恋人8人の「二人の時間」（`data/dialogue/ch4_beach.json` の `ch4_beach_lover_*` と `ch4_beach_rio_lover`）で、縦の画面に出す一枚絵。
各人2枚の候補（A・B）を Grok の画像生成で作り、2026-12-02 オーナー（t508u）が下の8枚を採用した。残りの8枚は使わない。

| 恋人 | 採用 | ゲームの id（`remake/img/cgs/portrait/<id>.webp`） | 絵 |
|---|---|---|---|
| つむぎ | B | `cg_ch4_beach_lover_tsumugi` | 乾いた砂の端。スケッチブックの上で手が重なる。ページに猫と小さなはじめ |
| 栞（みんと） | B | `cg_ch4_beach_lover_minto` | パラソルの陰の端に立つ。片方の手袋を外し、指が絡み始める。緑の差し色 |
| 凛想 | B | `cg_ch4_beach_lover_rio` | ビーチチェアで、閉じた手帳を抱える。手帳の端に彼の手。濡れたタオルの `cg_rio_lover_wet` は別の絵として残す |
| あげは | B | `cg_ch4_beach_lover_ageha` | 波打ち際。頭を彼の肩にのせ、スマホを見る。砂に立てたスマホとグミの袋 |
| ましろ | B | `cg_ch4_beach_lover_mashiro` | 浅瀬。浮き輪を後ろに、目を閉じて（起きている）紐の巻かれた手を握る |
| サメちゃん | B | `cg_ch4_beach_lover_samechan` | いちばん高い見晴らし、夕日。両手で彼の手を包む。隣にコロちゃん |
| ひより | A | `cg_ch4_beach_lover_hiyori` | 波打ち際のタオル2枚。片方に座って髪を拭く。隣のタオルは空き |
| ヌール | B | `cg_ch4_beach_lover_noor` | 仕事服のまま（水着ではない）。砂の塔の前で、指で砂の線をつなぐ |

- `originals/` は生成したままの JPEG（720×1280）。ゲームの WebP は、この JPEG をそのまま WebP にしただけ（大きさ・切り抜き・色は変えていない。品質 90）。
- はじめの顔は出さない（手・腕・肩だけ）。
- 縦の画面で出すため、id を `remake/js/looks/vertical/stills.js` の `PORTRAIT_STILLS` に載せている（`portrait_only` の絵は、ここに無いと出ない）。
