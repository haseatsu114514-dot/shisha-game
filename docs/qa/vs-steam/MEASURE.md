# 水煙VS 蒸らしの現状（8d0e252）

[計測画面](before.png)。Linux Chromium headless、390×844 CSS px、DPR 1、タッチ有効。実機のGPU・熱・音声出力遅延は対象外。/remake/?look=vertical で portrait_live_scenes と同じ openBench → runSteamDodge に practiceKind=versus、world、18秒を指定。波用乱数は Park–Miller 初期値65。先頭約12.6秒、静止、最後に左入力。VSの対戦上段や通信は含まない。

- versus/rules.js の撃破数で practice〜world。初回は緩和。craft/steam-patterns.js は横なぎ1、章別10×5（VSの通常到達は4段まで）、開幕の星2。図形・扇・雨・門・光柱に結晶対を重ねる。通常追加は90個まで。一斉射は別枠で総数のハード上限なし。passingStars → snowflake → battens → ramparts → twoGates の実測最大54。
- craft/steam.js がDOMの弾と隊列をtransformで移動し、steam-art.js が背景・予告・尾をCanvas 2Dで描く。弾DOM90、線32、隊列16まで再利用済み。steam-heart.js は毎フレーム全弾に矩形最近点とコア円の距離²、外側12以内から抜けた時に一度グレイズ。標準半径4、外形27。
- 756間隔で60.002 fps、平均16.666、p95 16.80、最大16.80 ms。CDP devtools.timeline,v8 の12秒合計は UpdateLayoutTree 1232、Layout 102、Paint 71、MinorGC 5、MajorGC 15 ms。盤を visibility:hidden にすると同じ54発で1065、84、39、3、14 ms、60.002 fps。描画関連でスタイル更新が最大。全画面を含むため弾だけの費用とは限らない。
- loop冒頭からworld.draw直前まで（移動・接触・HUD・DOM書込み全て込み）は0〜9発で平均0.231 ms、40〜54発で0.331 ms。判定単独もこの合計以下。Canvas呼び出し平均0.075 ms、SE呼び出し24回平均0.096 ms（ミキサー別）。この条件ではGC、判定、発音の削減を目的とした変更は不要。

## 試聴・分析

参考音は同作の作業台で実際に鳴る assets/audio/craft/seam.mp3 冒頭4秒と core/audio.js の steamCueBuffer を24 kHzで出力した一斉射・かすり・被弾。低い規則的なキック、裏で刻む短い高音、広がる持続和音。短く落ちる発射、上がる鈴、低く濁る被弾の順に試聴。参考ゲームの録音・素材は使っていない。
SEAMは44.1 kHz monoに復号、各100 msの余白を除いた64拍×3。420サンプルHann窓の正のスペクトル差の自己相関（35〜71窓）で全て50窓＝126 BPM、振幅重心1329/3170/3558 Hz。末尾→先頭の絶対差0.00010/0.01939/0.00190、内部隣接差p99は0.0834/0.1590/0.1684。効果音のFFTピーク434/1392/308 Hz、電力重心1145/1925/662 Hz。発射は生成時（開幕の実測間隔166/166 ms、連打抑制120 ms）、かすりは離脱時（160 ms制限）、被弾は接触時。光柱は予告音あり。worldの波間2.65秒は5.565拍、BGM位相を参照しない。
