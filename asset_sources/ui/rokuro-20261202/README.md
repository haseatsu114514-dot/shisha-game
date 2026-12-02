# ろくろ（陶芸工房「雲窯 東京工房」）の絵（2026-12-02 新規）

オーナーの依頼「東京の3章で陶芸でろくろ回しでハガルを作るスポット　ちょっと変わった性能のハガルが手に入る」「今までの形式で登場カットインとか作ったり」「一旦画面のUIをAPIもつかったりシステムを作ってみて」で作った絵。生成は OpenAI 画像API（images/edits・`gpt-image-2.6-sunburst`・quality high）。指示文と参照は `generate.py`（キーはコードに書かず、環境変数 `OPENAI_API_KEY`）。原画は `originals/`。実在の店・作家・商品は参照していない。

| 原画 | 使い先 | SHA-256 |
|---|---|---|
| `cutin_portrait.png` | 登場カットイン（グラフィック絵柄）の人物 `remake/img/ui/character_intros/graphic/meguru.webp`（`tools/intro_graphic_import.py`） | `32af5b64615aa081a8396c7184699a317073fa05dac63d3048dbb965926295fd` |
| `cutin_bg.png` | 登場カットインの背景 `graphic/bg_meguru.webp`、旧絵柄の背景 `assets/ui/character_intros/meguru.png`（高さ1024へ縮小し右寄せで1536×1024） | `71d454e6cb9820b3e03b0428dec262af0447e15a8e633760c5e02262d6a14412` |
| `studio_day.png` | 工房の背景（昼）`assets/backgrounds/bg_kumogama_studio_day.png`（2048×1152 を 1920×1080 へ縮小。`data/background_catalog.json`） | `f9249f8993b96c8ab5e0761208f28ea54d444bda18d6e36f00fb4c1bcf623e1b` |
| `studio_night.png` | 工房の背景（夜）`assets/backgrounds/bg_kumogama_studio_night.png` | `fa0809d673ed30c3217f28407a08facd6633eb8b9c513206ce7af08118ab19ac` |
| `hagal_tsutsu_cool.png` | 示温釉のハガル・筒（冷たい藍）`assets/ui/making/bowl_empty_rokuro_tsutsu.png` | `c5cd2b908de2bf09199ba1aebec3a95c8f1d87f6ca9b9f9dc79536b9fcf50cbc` |
| `hagal_tsutsu_hot.png` | 同・熱した朱 `bowl_empty_rokuro_tsutsu_hot.png` | `03c0595d73ab8317694d6c8182c2ee028d6c8afd55f3a61967cb9f182cb259d3` |
| `hagal_wan_cool.png` | 椀（藍）`bowl_empty_rokuro_wan.png` | `8958d9744d35c8a3ddb3086d41a9c32d13d9b8d6474ada5f05577b317fc6c9cf` |
| `hagal_wan_hot.png` | 椀（朱）`bowl_empty_rokuro_wan_hot.png` | `3ffa168f508b6027dcfe8aed080a2c8cecc0b88aeed26918bba9ab3918753c80` |
| `hagal_hira_cool.png` | 平（藍）`bowl_empty_rokuro_hira.png` | `a306f0a7f8066432d195d1a3630d0d908c80dbac579d297214c7a513ebb9c2f0` |
| `hagal_hira_hot.png` | 平（朱）`bowl_empty_rokuro_hira_hot.png` | `681f485a94a013911ed5b791d55e5c75908030e0067db94d64b7f27adbbd0e8e` |

ハガルは 1254×1254 の透過に置き直した（既存の器と同じく、器の高さ1140・上端 y57・左右中央。透過の端は 16 未満を 0、240 以上を 255）。冷たい版と熱した版を同じ位置に重ねて、結果の札でゆっくり切り替える。

## 不採用

- `cutin_portrait-rejected-v1.png` / `-v2.png`: 共通の指示文（`graphic-20261031/portrait_prompt.txt`）の「頭布のつばの影で目元を隠す」に引っ張られ、手ぬぐいが目の上に下がって目隠しに見えた。v3 で「手ぬぐいは眉より上・目元は眉骨の下の影の形で隠す」を英文で上書きして採用（既存のカットインと同じく、目元は影の形で隠れる）。
- `hagal_wan_cool-rejected-v1.png`: 見本に渡した器（ひよりのハガル）の斧と葉の彫りを写した。「見本は描き方・角度・大きさだけ。彫りは写さない」を足して再生成。

## ハガルの8行（docs/shisha_reference.md §4.3）

```
人物      : なし（器だけ）
場面      : 準備中（ボウル未装着）。ろくろで挽き、削り・脚・穴を仕上げて焼いた空の器
台の型    : なし（器だけ。台・ステム・ベースは描かない）
HMD       : なし（空の器）
炭        : なし
ホース    : なし
吸い口    : なし
構図      : 既存の器 assets/ui/making/bowl_empty_hiyori.png と同じ斜め上からの角度・大きさ・透過。底に中央の大きな穴1つと周りの小さな穴4つ（素焼きのハガル）。脚の下は素焼きの地肌、胴に釉薬（冷たい時は藍、熱した時は朱）
```

渡した画像の役割: 冷たい版は `bowl_empty_hiyori.png` だけ（描き方・角度・大きさの見本。彫りは写さない）。熱した版は、同じ形の冷たい版を「同一の器」の参照として先頭に入れ、釉薬の色だけを変えた。§4.4 の生成後チェック（穴の数と位置・脚の形・透過の縁）を原寸で確認した。
