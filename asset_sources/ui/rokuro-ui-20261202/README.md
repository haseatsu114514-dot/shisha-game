# ろくろ（陶芸のミニゲーム）の画面部品（2026-12-02 新規）

オーナーの依頼:「UIとか画面とか今仮のやつなのでクロードからAPIを叩いて市販ゲームやソシャゲみたいな見た目になるようにお願い」。

`remake/previews/rokuro/` の仮の見た目を差し替えるための部品で、どれも OpenAI 画像API（`images/generations`、quality high）で作った。指示文は `generate.py` が正本。部品には文字を描かせず（擬似文字を避ける）、文字はゲームの書体で重ねる。見た目の方向は、雲窯らしく「藍の漆＋金箔の縁＋朱の釉＋雲の飾り」。

- 作る: `python3 generate.py [<job> ...]` → `originals/<job>.png`（キーは環境変数 `OPENAI_API_KEY`。クラウド環境ではプロキシが付ける）
- 組み込む: `python3 build.py` → `remake/img/ui/rokuro/*.webp`（透過の余白を切り詰めて縮める。工程のアイコンは5つに切り分けて、同じ大きさで横に並べた1枚にする）

| 原画 | 使い先（`remake/img/ui/rokuro/`） | 画面での使い方（`style.css` 末尾の「見た目」の節） | SHA-256 |
|---|---|---|---|
| `panel.png` | `panel.webp` 512×512 | 札（はじめに・遊び方・結果）の枠。9分割（`border-image`、切り位置 58） | `590339e7405157912846996b8757638ee5e9f19a5ba6995c514ed6f95e16cb5f` |
| `btn_gold.png` | `btn_gold.webp` | 主のボタン（はじめる・これにする）。左右の雲だけを端に描き、中は伸ばす | `b6a1d8d3dc8e34f49865f1e2eb4522b16c7337f2c4fe74b299a1840c3b09d53a` |
| `btn_indigo.png` | `btn_indigo.webp` | 従のボタン（もう一度） | `317a34e2d891197713ebb66cdf39d233365f84c9ec0f61c9db6fb99ca368bbb8` |
| `icons.png` | `step_icons.webp` 960×192（5つ横並び） | 上の工程のメダル・遊び方の一覧・パッドの中央の絵（芯出し・穴あけ・挽き上げ・形・糸切り） | `ce695d471bcbf31082ef7fd833bdcfca58f4a2b38847c9d7bcc132462fe6e5b1` |
| `burst.png` | `burst.webp` | 結果の器の後ろの後光（出てくる時に広がり、ゆっくり回る） | `a3e3d83b7257f0bcb11054604f4cee8b92bfdaa7707fbfa94778e78cd92dd6d2` |
| `medal.png` | `medal.webp` | 評価（S〜C）のメダル。文字は書体で重ね、判を押すように出す | `fa2b52cacc4dbdf9d4bd6b99a915ab56ef4e29bf135824f48ccfce31ce59b8bd` |
| `ribbon.png` | `ribbon.webp` | はじめの札の題・結果の札の「できあがり」の帯 | `9693ce5d7dcbeb3e618078120186f326ed5f0f3a734374e6163105f8814972fa` |
| `pad.png` | `pad.webp` 900×600 | 右の操作パッドの面（湿った土と挽き目） | `a5df1e75930c36821fb239d0aa30f2f254ab2dea1ed5805eea45871003320e45` |
| `pedal.png` | `pedal.webp` | 左のペダルの溝（鋳物の板と目盛り） | `49480debf8f7ae95aca3ce77089ba1b8a8be2f479daaf1360cc4bc055023ba63` |

## 確認したこと

- 撮影: 390×844、375×667、430×932（縦のスマホ）、1280×720（横長の PC）。はじめの札・遊び方・手で芯出し中・結果の札。結果の札は2倍で撮って、ボタンの文字と端の雲が重ならないことを確かめた。
- 9点とも文字・擬似文字なし。ハガル（器）は既存の `bowl_empty_rokuro_*` のまま（この部品では描いていない）。
- 動き: 光るのは、いまの工程のメダルと、結果の後光・評価のメダルだけ。動きを減らす設定（`prefers-reduced-motion`）では止める。

## 不採用

なし（9点とも1回目を採用した）。
