# C.STATION柚ヶ谷店の棚の4台（2026-12-26）

オーナー「なんかシーシャ台の見た目が変かもシーステーション」。カウンター奥の棚に並ぶ4台が、丸い瓶に木の棒を挿して黒い花を載せたような形で、シーシャ台に見えなかった。採用済みのC.STATIONの台（青い胴・銀の受け皿・裾の広い透明な瓶。大会の舞台やゲームの提供画面に出ている台）へ、昼・夜とも描き直した。

## いまの状態

**絵はまだゲームに入っていない（2026-12-26）。** 新しい画像を、画像の置き場（Git LFS）の容量の上限で送れないため。絵は `paint.py` だけで同じものを作り直せるので、送れるようになったら次の順で入れる。

1. `python3 asset_sources/backgrounds/yuzugaya-c-station-rigs-20261226/paint.py`（昼・夜の2枚が `assets/backgrounds/` に書き出される）
2. 下の表の SHA-256 と同じことを確かめる
3. `python3 tools/background_catalog.py sync` で一覧を合わせる
4. `asset_sources/ch2-city-issue921/` の README（昼・夜）に、ゲームの絵はこの記録の版だと書き足し、台帳 CSR01 を完了にする

## 作り方

**画像生成は使っていない。** [`paint.py`](paint.py) が、#921 の無加工原画（1672×941）の棚の壁を復元し、ゲームの提供画面の部品を同じ組み方で重ねて、棚の灯りの色と影を合わせる。乱数は固定で、何度実行しても同じ絵になる。原寸（1672×941）のPNGは、保存先を渡した時だけ残す。

- 使った部品: `remake/img/ui/served/` の `served_c_station.webp`・`silicone_bowl.webp`・`lotos_hagal.webp`
- 変えたのは棚の中の x 977〜1093・y 251〜320（1672×941の座標）だけ。棚の外は原画と同じ画素。
- 書き出し: 元のファイルと同じ条件（昼 1279×720・WebP 品質88・method 4、夜 1280×720・WebP 品質92・method 6。Lanczosで縮小）

| ファイル | SHA-256 |
|---|---|
| 原寸の昼 `day.png`（1672×941・リポジトリには入れない） | `578def09846d6a2aa5419873a32c4e532cc8e215e64ad4893dfe8f0a35c52157` |
| 原寸の夜 `night.png`（同上） | `3ba2063736e1d824e04a2333945fc9e5889d8f2b67bca38170edbc7e8fd0467a` |
| `assets/backgrounds/bg_yuzugaya_c_station.webp` | `39dd9a2831e5021176585ad3c2ac0aa4f37b3b43a8b88a37046c9a916d92dbee` |
| `assets/backgrounds/bg_yuzugaya_c_station_night.webp` | `8287c8491764d8c6d5dc00065778c1aad6dc3562de72c6fd50ce2b89fb51bd1f` |
| 元の昼: `asset_sources/ch2-city-issue921/selected/c-station.png` | `10fec44b7697fdb97b5d17b4b1d31202f090be3f8566316a6b9b9329d14f5f01` |
| 元の夜: `asset_sources/ch2-city-issue921/night/c-station-source.png` | `c1cf40d5c09a4f7ed11d77e294e5c244673da2135fd0801328f1b12262eb7916` |

## 描く前に決めた8行（`docs/shisha_reference.md` §4.3）

```text
人物      : なし
場面      : 棚に飾ってある、使っていない台
台の型    : 採用済みのC.STATIONの台（青い胴・銀の受け皿・裾の広い透明な瓶）
HMD       : ロートス型を、黒いシリコンボウルに直接載せる
炭        : なし（部品の絵の通気口に見える赤は消した）
ホース    : なし（飾ってある台なので外した。差し込み口とパージ弁は残す）
吸い口    : なし
構図      : 元の絵のまま。棚の真ん中の段に4台、棚板に立てる
```

## 描いた後の確認（§4.4。原寸で見た）

- 積み順（瓶 → 差し込み口とパージ弁 → 胴 → 受け皿 → ボウル → HMD）と、胴が瓶の口へまっすぐ入っていること: よい
- 縮尺: ボウルとHMDを合わせた高さ ÷ 台全体の高さ = 約0.15（目安 0.12〜0.2）
- 受け皿の径 ÷ HMDの径 = 約3.2。目安の約2.5より広いのは、採用済みのC.STATIONの台の比をそのまま使ったため
- ホース・炭・煙・文字・ロゴ: 描いていない
- ゲームの画面: 縦390×844の昼・夜・雨と、320×568の昼で、4台が正しい形で見えること
