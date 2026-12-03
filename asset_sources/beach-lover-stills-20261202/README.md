# 第4章 水着回・解散後の二人の時間のスチル（2026-12-02・ドバイ背景版）

Issue #4481 / Draft PR #4625。恋人8人の「二人の時間」（`data/dialogue/ch4_beach.json` の `ch4_beach_lover_*` と `ch4_beach_rio_lover`）で、縦の画面に出す一枚絵。
2026-12-02 オーナー（t508u）が構図を採用（つむぎB・栞B・凛想B・あげはB・ましろB・サメちゃんB・ひよりA・ヌールB）したあと、
背景をドバイの場所に描き直し、8枚とも夕日にそろえた版を、同日オーナー（t518u「これで採用　実装までして」）が採用した。Grok の画像生成で作った。

| 恋人 | ゲームの id（`remake/img/cgs/portrait/<id>.webp`） | 場所と絵 |
|---|---|---|
| つむぎ | `cg_ch4_beach_lover_tsumugi` | 板張りのデッキ。後ろにダウ船と監視台。スケッチブックの上で手が重なる。ページに猫と小さなはじめ |
| 栞（みんと） | `cg_ch4_beach_lover_minto` | ビーチクラブのプールサイド、ヤシの葉の日よけの下。外した手袋を手に、指が絡み始める。緑の差し色 |
| 凛想 | `cg_ch4_beach_lover_rio` | ビーチチェア、ドバイ・マリーナの高層ビルと夕日。閉じた手帳を抱える。彼の手は写らない。濡れたタオルの `cg_rio_lover_wet` は別の絵として残す |
| あげは | `cg_ch4_beach_lover_ageha` | 夕日の浜、灯ったアイン・ドバイの観覧車。頭を彼の肩にのせ、スマホを見る。グミの袋で支えて砂に立てたスマホ |
| ましろ | `cg_ch4_beach_lover_mashiro` | ヤシの島のそばの澄んだ浅瀬。浮き輪を後ろに、目を閉じて（起きている）紐の巻かれた手を握る |
| サメちゃん | `cg_ch4_beach_lover_samechan` | 木の監視台の上、遠くにブルジュ・アル・アラブ。両手で彼の手を包む。隣にコロちゃん |
| ひより | `cg_ch4_beach_lover_hiyori` | カイトビーチ（カイト、木の浜小屋、ヤシ、遠くにかすかなブルジュ・ハリファ）。敷いたタオルに座り、タオルで髪を拭く。顔は上、太ももまでの寄り（二枚目のタオルは絵に入らない） |
| ヌール | `cg_ch4_beach_lover_noor` | 仕事服のまま（水着ではない）。古いクリークの港（ダウ船と風の塔）の浜、砂の城のそばで砂の線をつなぐ |

- `originals/` は生成したままの JPEG（720×1280）。ゲームの WebP は、この JPEG をそのまま WebP にしただけ（大きさ・切り抜き・色は変えていない。品質 90）。
- はじめの顔は出さない（手・腕・肩だけ）。
- 縦の画面で出すため、id を `remake/js/looks/vertical/stills.js` の `PORTRAIT_STILLS` に載せている（`portrait_only` の絵は、ここに無いと出ない）。

## 試作: OpenAI APIで作り直した2案（2026-12-03・ひより・未採用）

ひより（`cg_ch4_beach_lover_hiyori`）を OpenAI 画像API（`images/edits`・1024×1536・quality high）で作り直した。**ゲームには組み込んでいない**（`remake/img/cgs/portrait/` は Grok 版のまま）。置き場所は `trial-openai-20261203/`。

| 案 | オーナーの依頼 | 画風の指示 |
|---|---|---|
| `cg_ch4_beach_lover_hiyori-gacha-01.png` | 「グロックで作った履歴があるサービスシーンスチルを試しにオープンAIのAPIで再生成してみて　少しソシャゲや美少女ゲーム感を増して　ためしに一枚頼む」 | 高レアのカード絵・恋愛ゲームのイベントCG のつや。髪のハイライトの帯、瞳の重ねたハイライト、頬の赤み、夕日のリムライト、肌の水滴 |
| `cg_ch4_beach_lover_hiyori-standard-01.png` | 「次はソシャゲとか美少女ゲームは忘れて同じシーン作ってみて」 | 縦スチルの標準（`asset_sources/stills-portrait-20261128/generate.py` の STYLE と BG_OUTDOOR をそのまま読み込む）。立ち絵と同じ手の線、つやのないセル塗り、リムライトやきらめきなし。画風の目標に `chr_minto_normal`・`chr_ageha_normal` を足す |

- 比較: `compare_hiyori_grok_gacha_standard.jpg`（左から Grok 版・ソシャゲ寄り・標準）。
- 2案とも、場面・構図・安全の文と、参照画像のうち次の3枚は同じ: 今の Grok 版（場面・ポーズ・場所・夕日の中身だけ）、ひよりの水着の立ち絵 `chr_hiyori_swim_smile`（本人と水着）、照れの立ち絵 `chr_hiyori_love_blush`。変えたのは画風の段だけ（`generate.py` の `standard_prompt()`）。渡した文面は各 `*.prompt.txt`。
- 構図・会話帯（下30%）・場所（カイトビーチ、木の浜小屋、ヤシ、遠くの細い塔）・二枚目のタオルを絵に入れない点は Grok 版と同じ。立ち絵を参照にしたので、髪色が立ち絵どおりの赤みのあるピンクブラウンになった（Grok 版は茶色寄り）。
- 生成: `python3 generate.py gacha|standard <タグ>`（キーは環境変数 `OPENAI_API_KEY`）。
- 採用する場合は、選んだ案を WebP（品質84）にして `remake/img/cgs/portrait/cg_ch4_beach_lover_hiyori.webp` を差し替える。ほかの7枚も揃えるかは、オーナーの判断待ち。
