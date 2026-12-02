# 瀬戸メグル・立ち絵5表情（2026-12-02 新規）

オーナーの依頼「東京の3章で陶芸でろくろ回しでハガルを作るスポット」「陶芸のキャラもなんか新しく作りたい　今までの形式で登場カットインとか作ったり立ち絵も作りつつ」で作った新キャラ。人物の正本は `data/characters.json` の `meguru` と `brand/character_profiles.md`「瀬戸メグル」。

- **生成**: OpenAI 画像API（images/edits・`gpt-image-2.6-sunburst`・quality high・透過 1024×1536）。指示文と参照は `gen.py`。規格は `docs/portrait_standard.md`（3節の画風の英文・6節の参照4枚）。新しいキャラの初回なので、本人の代わりに容姿の文を使い、頭身の目標に千須（新版）、画風の目標にみんと営業姿・あげは（新版）の通常の立ち絵を渡した。実在の人物・作家は参照していない。
- **通常**: 2案を作り、候補2を採用（`normal-source.png`）。候補1（`normal-candidate-1.png`）は不採用。
- **表情4枚**: 採用した通常の原画を本人の参照として先頭に入れ、同じ人物・同じ頭の大きさで表情だけ変えた（smile / serious / surprise / sad）。
- **配置**: `place.py`。通常の原画の人物の枠から縮小率と位置を一つ決め、全表情に同じ変換をかける（表情を切り替えても絵が跳ばない）。透過の端は 16 未満を 0、240 以上を 255 にそろえる。
  - 現行版 `assets/sprites/characters/meguru/chr_meguru_<表情>.png`（896×1200・人物の高さ約1170・足元 y1188）
  - 新版 `assets/sprites/character_variants/new/meguru/chr_meguru_<表情>.png`（896×1200・人物の高さ1080・足元 y1140）
- **頭身**: 7.09（`data/portrait_metrics.json`。現行版・新版とも目・顎・頭頂・頬を手で測った）。規格の 6.4〜7.7 に入る。
- **顔アイコン**: `python3 tools/make_face_icons.py meguru` と `--style new`。目録は `python3 remake/tools/build_manifest.py --portraits-only meguru`・`--portrait-variants-only meguru`。

| 原画 | SHA-256 |
|---|---|
| `normal-source.png` | `6b004dbe3ddcac8112ff85a6187af1ef957d05760a71e5b5f96c92ef20e1c728` |
| `smile-source.png` | `34b2a3ba944a3b13f8225181a7b2ba447229387e071b0dc6c553c8c1ac324c67` |
| `serious-source.png` | `00dd72fa3b2a9b85cae9a847fe932c3ca5a83b41b0f2cbe0bfcc23c6c411cae2` |
| `surprise-source.png` | `e00c33292e9f4c0b1ffe6adcc8dab270cae50388961dac4c6592c3d5088d402f` |
| `sad-source.png` | `8f5f99777ab4bfeb4f03334d0bbb7ceecfa1247ec441e6d3584a8fac356246f0` |
| `normal-candidate-1.png`（不採用） | `f5fb268a41795b42fd5db2e15b7a6581d60a3912030eae3e876501ca20f7f3b3` |
