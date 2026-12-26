# tonari の照明比較　#6260

[全32枚を切り替える](index.html)　[第1章と第3章の動画（18秒・無音）](evidence/tonari-6260.mp4)　[笠と反射面の測定値](measurements.json)

本編に採用する前の比較資料。左から**旧アニメ版の原画、#6238 の縦背景、同じ縦背景に照明を重ねた案**。見出しを押すと同じ位置で1枚ずつ切り替えられる。原画と本編の表示は変更していない。

## 縦の会話画面

| 場面 | 390×844 | 320×568 |
| --- | --- | --- |
| 昼 | [背景](evidence/day-room-390.webp)・[会話](evidence/day-talk-390.webp) | [背景](evidence/day-room-320.webp)・[会話](evidence/day-talk-320.webp) |
| 夜 | [背景](evidence/night-room-390.webp)・[会話](evidence/night-talk-390.webp) | [背景](evidence/night-room-320.webp)・[会話](evidence/night-talk-320.webp) |
| 曇り昼 | [背景](evidence/overcast_day-room-390.webp)・[会話](evidence/overcast_day-talk-390.webp) | [背景](evidence/overcast_day-room-320.webp)・[会話](evidence/overcast_day-talk-320.webp) |
| 曇り夜 | [背景](evidence/overcast_night-room-390.webp)・[会話](evidence/overcast_night-talk-390.webp) | [背景](evidence/overcast_night-room-320.webp)・[会話](evidence/overcast_night-talk-320.webp) |
| 雨の昼・話者への寄り | [背景](evidence/rain_day-room-390.webp)・[会話](evidence/rain_day-talk-390.webp) | [背景](evidence/rain_day-room-320.webp)・[会話](evidence/rain_day-talk-320.webp) |
| 雨の夜・話者への寄り | [背景](evidence/rain_night-room-390.webp)・[会話](evidence/rain_night-talk-390.webp) | [背景](evidence/rain_night-room-320.webp)・[会話](evidence/rain_night-talk-320.webp) |
| 第1章　夕方 → 寄りと煙 → 店内 | [390](evidence/ch1-390.webp) | [320](evidence/ch1-320.webp) |
| 第3章　消灯 → 中央 → 左 → 全点灯 | [390](evidence/ch3-390.webp) | [320](evidence/ch3-320.webp) |
| 第2章の夕方と第3章の閉店後、各カットの次の台詞 | [390](evidence/cuts-390.webp) | [320](evidence/cuts-320.webp) |
| 揺れ軽減　寄り・点灯・雨の夜 | [390](evidence/reduced-390.webp) | [320](evidence/reduced-320.webp) |

### 照明の決め方

[旧版の範囲](../STATE.md#正本の確定)と同じ左端476、幅720、高さ940。4枚とも [lanterns.py](../lanterns.py) のガラスの輪郭を基準にした。昼との差は輝度の勾配を照合し、上下左右と幅・高さを補正した。測定値は左上原点の中心、ガラスの幅・高さ、縁から1px内側の領域の平均輝度と95パーセンタイル。輝度は8bitのRGBに順に0.2126、0.7152、0.0722を掛けた和。14番は中心が画面外にあり、見えている部分からの推定。

- 左から1・4・5・7・9・10・11番に[既存の opal](../../../blender-world/shops/README.md) をスクリーン合成。光の芯をガラスの幅の79%、高さの82%に収め、笠ごとの輝度と昼夜・天気で強さを変えた。2・3・6・8・12・13番は原画の明るい模様を生かし、14番の見切れにも光を足さない。
- 青い笠の下の漆喰 (340,225)、棚と窓の間 (557,330) に淡い光を返す。右窓 (646,289) の平均輝度は昼214.7、夜45.8、曇り昼207.9、曇り夜40.7。夜の2枚だけ反射を入れた。金具・家具の縁取りや鏡面の映り込みは足していない。
- 発光、壁・窓の反射、雨粒を同じ座標面に置いた。雨の会話では3列とも話者に合わせて背景を1.026倍に拡大し、同じぼかしを適用。下部のぼかしは横の原画を使い続ける。従来の縦絵と5灯は重ねない。
- 第1章は同じ画面の赤い笠を3倍に寄せ、既存の煙を重ねた。#6238 に夕方の専用画がないため昼の絵を少し暖かく暗くした。寄りでは元の描き込みも拡大される。
- 第3章は開店前の朝。背景が先に表示される間も14灯のガラス部分を暗くし、原画の光を抑える。会話開始後250msから470ms間隔で3組を各550msかけて点灯。全点灯後も同じ昼の絵を使う。閉店後のカットでは追加の灯りと反射をまとめて消す。揺れ軽減時は煙と明滅を止め、点灯演出は最後の状態を表示する。

### 確認範囲と再撮影

基準は #6238 取り込み時の `352396e8b`。Chromium 156、Playwright 1.62.1、DPR 2のスマホ縦画面。背景単体は会話UIと立ち絵を隠し、上の表示枠をCSS等倍で収録した。3列とも現在の本編の同じ会話に仮当てし、スミさんの立ち絵と台詞を固定。雨の粒と話者への寄りも同条件にしている。

- 画面内の光のずれや笠の二重表示は見られなかった。24枚の3列比較で、中央と右のRGB平均絶対差は背景で最大1.009、会話で最大0.704（各255段階）。下部は390幅で上から290px以降、320幅で238px以降の全画素が中央と右で一致した。数値は撮影した位相での比較。
- 寄りは `playTonariOpening`、第2章・第3章の各カットは台本を本編の `play` に渡して次の台詞まで操作した。点灯の記録は開始から0、760、1230、1740ms。動画は第1章と第3章の実時間の記録をつないだ。別途320幅で第1章最終夜と第5章つむぎの接客、OS側の動き軽減も確認した。全章通し・実機での確認は行っていない。

Git LFS の実体を取得した作業ツリーを使う。比較を見るだけならこのフォルダの `index.html` を開く。再撮影には Node.js、Playwright、Chromium と ImageMagick 7 を使う。測り直す場合は Python 3、NumPy、SciPy、Pillow で [measure.py](measure.py) を実行する。

```sh
# リポジトリのルートで起動
python3 remake/tools/serve_preview.py --port 8123 --test-no-cloud-save

# 別の端末で実行。必要なら CHROME_EXECUTABLE_PATH を指定
cd asset_sources/backgrounds/tonari-blender/lighting
node capture.cjs /path/to/output
```

[撮影スクリプト](capture.cjs) が専用ブラウザ内でのみ [照明とカット](room.js)・[合成と動き](room.css) を読み込む。出力は比較用WebP 32枚。煙はアニメWebPのためコマが前後する。採用と他店への展開は #6260 の確認後に決める。
