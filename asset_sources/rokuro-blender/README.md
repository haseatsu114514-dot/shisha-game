# 雲窯の示温釉ハガル

`kumogama.blend` を Blender 4.3.2 で開くと、左から筒（`tsutsu`）、椀（`wan`）、平（`hira`）が並ぶ。上段はストレート、下段はファンネル（`_phunnel`）。F12 で6点を見比べられる。どれも器の下半分が、ステムの先に差し込む中空の筒になっている。口縁は厚く角を丸め、器の底から差し込み口まで煙の通り道を作った。

| 形 | 外形 | ストレートの通気穴（各5個） |
| --- | --- | --- |
| 筒 | 太くまっすぐな筒から肩が開き、口まで垂直に立ち上がる | 直径約7.9mm |
| 椀 | 筒の中央がゆるくくびれ、丸みのある胴に続く | 直径約7.7mm |
| 平 | 背が低く、口が広い。浅い見込みに合わせて穴の間隔も広い | 直径約8.7mm |

ファンネルは「80beat」と同系統の構造。器の中心に口縁より約2.3mm低い煙突を立て、直径約11.7mmの通気穴を1つ通した。周囲の溝は一周つながり、底に穴はない。煙突の上部にも外側と同じ釉を掛けた。外形と口の大きさは各ストレートと共通。6点とも陶器で、シリコン製の原型は含まない。

各器の先頭のマテリアルを「藍の示温釉」から「朱の示温釉」に替えると熱した色になる。端の素地と内側の焼締は両色で共通。鉄斑、釉の濃淡、ろくろの挽き筋はシェーダーノードで作り、外部画像は使っていない。両色のカメラ位置と輪郭を合わせているので、ゲームでは同じ器の色が移る。

## 編集した器をゲームへ反映する

オブジェクト名、マテリアル名、回転軸を保って `kumogama.blend` を保存する。F12 の集合写真用に、光源の距離と大きさを4倍にしている。書き出し時には器を1点ずつ原点に置き、光源を近付け、光量も調整する。Blender の Python で Pillow が使える環境で、リポジトリ直下から実行する。

```bash
blender -b -t 4 --python-exit-code 1 -P asset_sources/rokuro-blender/render_finish.py -- verify
blender -b -t 4 --python-exit-code 1 -P asset_sources/rokuro-blender/render_finish.py -- {tsutsu,wan,hira}{,_phunnel}
node remake/tools/build_rokuro_stills.mjs
python3 remake/tools/build_manifest.py --making-only bowl_empty_rokuro_{tsutsu,wan,hira}{,_phunnel}{,_hot}.png
```

- `-- verify` は保存済みの6点を開き、メッシュと穴の数を検査する。各穴から筒の底までの経路に障害物がないこと、ファンネルの煙突が溝より高いことも調べる。手編集で穴を移したら `vent_centres` の位置も合わせる。
- 大きさや口径を変える場合は `render_finish.py` の `FORMS` と `outline` にも反映する。これらは撮影範囲を決める計算でも使う。`PITCH` は穴を見せる1254角の原画の撮影角度を決める。ストレートの手前の2穴が口縁で隠れない角度に合わせている。
- 焼き上がり見本用に `remake/img/ui/rokuro/blender-hagal-*.webp` へ、1コマ320角、4列×6段で書き出す。上3段は藍、下3段は朱。各色で一周12方向を撮る。真上に近い角度で通気穴、低い角度で胴と脚を確認できる。
- `build_rokuro_stills.mjs` は上の回転見本から静止表示用の2コマだけを `remake/img/ui/rokuro/still/` に可逆 WebP で書き出す（libwebp の `dwebp`・`cwebp` が必要）。`--check` なら書き換えず、藍と朱の全画素が透過を含めて一致することを確認する。
- 装備・作業台・温度計では、ミントのハガルと同じ俯角約29°の2コマ目（朱は14コマ目）を使う。形やカメラを変えたら `remake/js/core/making-art.js` の切り出し範囲と `remake/js/craft/art.js` の葉面を合わせる。`ROKURO_RIMS` は320角のコマ内での内縁の中心高・横半径・縦半径。`ROKURO_SPOUTS` は煙突の上端と裾での中心高・横半径。
- 原画を `assets/ui/making/bowl_empty_rokuro_*.png` へ、1枚1254角の透過画像を12点書き出す。最後の行で本編用のWebPと外接範囲を更新する。ファンネルだけを書き出すときは、2行目と3行目の `{,_phunnel}` を `_phunnel` に替える。
- `-- kiln` は窯の背景だけを書き出す。**`-- model` はスクリプトの断面と釉薬から編集用の .blend を作り直し、保存した手編集を上書きする。** 通常の書き出しには不要。

## 機材の確認

3形・2構造・両色に共通する制作条件（`docs/shisha_reference.md` §4）。

| 項目 | 内容 |
| --- | --- |
| 人物 | なし |
| 場面 | 準備中。焼成後の空の器 |
| 台の型 | 未装着の器単体 |
| HMD | なし |
| 炭 | なし |
| ホース | なし |
| 吸い口 | なし |
| 構図 | 透過背景。作業台に置く正面斜め上からの見本と、角度を変えて眺める回転見本 |

機材写真は非公開の資料庫 `siryou/shisha-hardware-reference/web-refs/images/` で確認。底の5穴とくびれに `bowl-turkish-wood-pair-01`、煙突と周囲の溝に `bowl-phunnel-glazed-01` と `bowl-phunnel-brown-01`、釉薬と口の厚みに `bowl-solaris-blue-01` と `bowl-solaris-onTable-02`、掌との比に `hand-holding-packedBowl-01` を参照した。写真・製品の模様・ロゴの転用はない。原型と素材はこのゲーム用に制作した。

編集用モデルの高さは約7〜8cm。器ごとに脚と器がつながった一体のメッシュであること、ストレートは中央1穴と周囲4穴、ファンネルは煙突の1穴が貫通すること、台や付属品、文字が映らないこと、藍と朱で輪郭が一致することを確認する。
