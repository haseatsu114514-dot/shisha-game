# AXE RUSH のレーン床

[ゲーム用の背景](../../remake/axe-rush/lane.webp) は、既存のレーンの投球線より奥に木片を敷いた静止画。元と同じ 887×1774 px で、的の下地に使う板や金網、両隣のレーンは元の構図を維持した。本編と試遊ページの AXE RUSH が共用する。

## Blender で調整する

Blender 4.3.2 で [lane.blend](lane.blend) を開き、F12 でレンダリングする。元の背景は「Lane 02 | Clean plate」としてファイルに同梱済み。レンダリング後にコンポジターで床を重ねるため、合成結果は「Composite」で確認する。

- 「01 | Bed and retaining board」に敷き材の下地、手前の木枠とこぼれた木片、柵の影を落とすための板をまとめた。
- 「02 | Loose chips and straw」は粗い木片、割り材、細い繊維、長い削り片の4層。合計20,395個をジオメトリノードで配置。粒ごとの向きと寸法は点の属性で調整できる。
- 「03 | Matched camera and lamps」に元絵の消失点に合わせたカメラと3灯がある。カメラを動かすと柵の内側と敷き材の輪郭がずれる。
- ゲームへの反映はレンダー結果を WebP 品質94で保存し、上記の背景を差し替える。プレイ中は静止画1枚を読み込む。

## 配置を最初から作り直す

リポジトリのルートで次を実行すると、新しい作業用フォルダに元の背景と再生成したシーン、PNG、WebP を出力する。敷き材を重ねた後の画像を再び背景に使わないようにする。

```sh
out=$(mktemp -d)
git show 21be6e0b8bf08a9e6ad9d14095d4c4687012f9bd:remake/axe-rush/lane.webp > "$out/lane-clean.webp"
blender --background --factory-startup --python-exit-code 1 \
  --python asset_sources/axe-lane/build.py -- \
  "$out/lane-clean.webp" "$out/lane.png" --blend "$out/lane.blend"
```

部分的な履歴しかない場合は、同梱した元の背景を Blender の「ファイル → 外部データ → リソースを展開」から取り出して使える。
