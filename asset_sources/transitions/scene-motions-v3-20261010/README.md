# 場面のモーショングラフィックス v3：もう1パターンずつ・天気（2026-10-10・CI109〜CI116）

オーナー「こういうモーショングラフィックスを本気でもう１パターンずつ作ってみて」「占いのはキャラの顔出てくるのは違和感　タロットとかを出すのはいいけど」「チェキはお絵描きしてないのが出てきて、かわいて色がついてきて、その後マーカーでお絵描きアニメーションが入って完成とかがいい」「贈り物のハガルはもう少し見た目がちゃんと生成されてるハガルがいい」「サメちゃんのはシンプルに牙ががぶりみたいなトランジションがいいかも　逆に開くのとか」「スケッチはいい感じ　ペンだけダサい」「DAY4とかのやつは雨と太陽と曇りとか天気わかるようにしてもいいかも　３パターン」。

各場面に a／b の2パターン、配色は紫1色（mono・紫）と場面ごとの色（free・色）。動画は前半が実際の速さ、後半が同じ場面の0.5倍速。音は入っていない。960px幅に縮めて保存。オーナー確認後（CI117〜CI119）、緑が基調だった配色（バイト・占い b・贈り物 a・チェキ b など）を緑以外に替え、扉 b を抽象的な形だけに、サメちゃん b の顔を外して撮り直した。扉 a・バイト a は前回（[v2](../scene-motions-v2-20261010/README.md)）と同じ動き。

| 場面 | 動画 | 何が起きるか |
|---|---|---|
| マップ→場所の扉 A | [紫](https://github.com/haseatsu114514-dot/shisha-game/blob/f26aabc1bd22c3b57b6307c118ac0ff9d2ff4a1a/asset_sources/transitions/scene-motions-v3-20261010/door_a_mono.mp4)・[色](https://github.com/haseatsu114514-dot/shisha-game/blob/f26aabc1bd22c3b57b6307c118ac0ff9d2ff4a1a/asset_sources/transitions/scene-motions-v3-20261010/door_a_free.mp4) | ピンから輪が弾け、長方形の扉が下から立ち上がって開き、戸口が画面いっぱいに広がる（前回のまま）。 |
| マップ→場所の扉 B | [紫](https://github.com/haseatsu114514-dot/shisha-game/blob/f26aabc1bd22c3b57b6307c118ac0ff9d2ff4a1a/asset_sources/transitions/scene-motions-v3-20261010/door_b_mono.mp4)・[色](https://github.com/haseatsu114514-dot/shisha-game/blob/f26aabc1bd22c3b57b6307c118ac0ff9d2ff4a1a/asset_sources/transitions/scene-motions-v3-20261010/door_b_free.mp4) | ピンで四角が回り、3色の面がずれて画面を覆う。真ん中に縦の線が引かれ、線が左右に割れて縦長の窓が開き、窓が画面いっぱいに広がって次の場面。扉の絵は描かない抽象的な形だけ。 |
| チェキ A | [紫](https://github.com/haseatsu114514-dot/shisha-game/blob/f26aabc1bd22c3b57b6307c118ac0ff9d2ff4a1a/asset_sources/transitions/scene-motions-v3-20261010/cheki_a_mono.mp4)・[色](https://github.com/haseatsu114514-dot/shisha-game/blob/f26aabc1bd22c3b57b6307c118ac0ff9d2ff4a1a/asset_sources/transitions/scene-motions-v3-20261010/cheki_a_free.mp4) | シャッターのあと、余白が真っ白なチェキが出てくる。振るうちに乳白→白黒→色がつく。そのあとマーカーがキャップを外して「はじめくん♡」をピンク、緑に持ち替えて「また来てね♡」、ピンクで「みんと♡」と書き、葉っぱやハートが足されて完成。 |
| チェキ B | [紫](https://github.com/haseatsu114514-dot/shisha-game/blob/f26aabc1bd22c3b57b6307c118ac0ff9d2ff4a1a/asset_sources/transitions/scene-motions-v3-20261010/cheki_b_mono.mp4)・[色](https://github.com/haseatsu114514-dot/shisha-game/blob/f26aabc1bd22c3b57b6307c118ac0ff9d2ff4a1a/asset_sources/transitions/scene-motions-v3-20261010/cheki_b_free.mp4) | 平らなインスタントカメラが弾んで出て、絞りが閉じてフラッシュ。裏向きのフィルムが飛び出しながら表に返り、あおがれて色がつく。右に丸いルーペが開き、拡大した中でマーカーが落書きを書き、ルーペが閉じて残りが描き足される。 |
| 占い A | [紫](tarot_a_mono.mp4)・[色](tarot_a_free.mp4) | 星図の輪に3枚の札が並び、真ん中が裏返ると表は光だけ（何の札かは見せない）。裏返った瞬間に画面が白く光り、十字の光と放射線で「ピカーン」。札の名前・文字は出さない（CI122）。 |
| 占い B | [紫](tarot_b_mono.mp4)・[色](tarot_b_free.mp4) | 傾いた布に魔法陣が描かれ、山札が落ちてきて混ぜられ、3枚を滑らせて配る。真ん中の1枚が起き上がって裏返り「XVII THE STAR／星」。顔は出さない。 |
| 贈り物 A | [紫](https://github.com/haseatsu114514-dot/shisha-game/blob/f26aabc1bd22c3b57b6307c118ac0ff9d2ff4a1a/asset_sources/transitions/scene-motions-v3-20261010/gift_a_mono.mp4)・[色](https://github.com/haseatsu114514-dot/shisha-game/blob/f26aabc1bd22c3b57b6307c118ac0ff9d2ff4a1a/asset_sources/transitions/scene-motions-v3-20261010/gift_a_free.mp4) | 白い箱が落ちて弾み、リボンがほどけてふたが飛ぶと、光の柱の中から生成したハガルの絵が大きくせり上がる。スポットライト・回る光線・香りの細い煙。贈り主と品名が出る。 |
| 贈り物 B | [紫](https://github.com/haseatsu114514-dot/shisha-game/blob/f26aabc1bd22c3b57b6307c118ac0ff9d2ff4a1a/asset_sources/transitions/scene-motions-v3-20261010/gift_b_mono.mp4)・[色](https://github.com/haseatsu114514-dot/shisha-game/blob/f26aabc1bd22c3b57b6307c118ac0ff9d2ff4a1a/asset_sources/transitions/scene-motions-v3-20261010/gift_b_free.mp4) | 水玉の風呂敷包みが回りながら飛び込み、結び目がはじけて四隅がめくれて開く。布が床になり、真ん中から同じハガルの絵が立ち上がる。 |
| バイトの終わり A | [紫](https://github.com/haseatsu114514-dot/shisha-game/blob/f26aabc1bd22c3b57b6307c118ac0ff9d2ff4a1a/asset_sources/transitions/scene-motions-v3-20261010/shift_a_mono.mp4)・[色](https://github.com/haseatsu114514-dot/shisha-game/blob/f26aabc1bd22c3b57b6307c118ac0ff9d2ff4a1a/asset_sources/transitions/scene-motions-v3-20261010/shift_a_free.mp4) | 吊り札が落ちて揺れ、OPEN から CLOSED へくるっと回る（前回のまま・時計なし）。 |
| バイトの終わり B | [紫](https://github.com/haseatsu114514-dot/shisha-game/blob/f26aabc1bd22c3b57b6307c118ac0ff9d2ff4a1a/asset_sources/transitions/scene-motions-v3-20261010/shift_b_mono.mp4)・[色](https://github.com/haseatsu114514-dot/shisha-game/blob/f26aabc1bd22c3b57b6307c118ac0ff9d2ff4a1a/asset_sources/transitions/scene-motions-v3-20261010/shift_b_free.mp4) | 円盤のまわりに「tonari ・ THANK YOU FOR TODAY」の文字の輪。丸い OPEN の札がコインのように弾かれて回り、裏の CLOSED で着地して「おつかれさま」。札が転がって去る。 |
| サメちゃん A | [紫](https://github.com/haseatsu114514-dot/shisha-game/blob/f26aabc1bd22c3b57b6307c118ac0ff9d2ff4a1a/asset_sources/transitions/scene-motions-v3-20261010/shark_a_mono.mp4)・[色](https://github.com/haseatsu114514-dot/shisha-game/blob/f26aabc1bd22c3b57b6307c118ac0ff9d2ff4a1a/asset_sources/transitions/scene-motions-v3-20261010/shark_a_free.mp4) | がぶり: 上下からサメのあごがのぞき、ひと呼吸大きく開いてから「がぶっ！」と閉じて画面を覆う。もぐもぐ噛む間に SHISHARK へ替わり、あごが開いて去る。 |
| サメちゃん B | [紫](https://github.com/haseatsu114514-dot/shisha-game/blob/f26aabc1bd22c3b57b6307c118ac0ff9d2ff4a1a/asset_sources/transitions/scene-motions-v3-20261010/shark_b_mono.mp4)・[色](https://github.com/haseatsu114514-dot/shisha-game/blob/f26aabc1bd22c3b57b6307c118ac0ff9d2ff4a1a/asset_sources/transitions/scene-motions-v3-20261010/shark_b_free.mp4) | 逆に開く: 背びれが横切って画面を塗り、残った線が口の形に縮む。口が歯の並んだ大きな口へ開くと中に SHISHARK。口の中へ寄って抜ける（目やほっぺは付けない）。 |
| スケッチ A | [紫](https://github.com/haseatsu114514-dot/shisha-game/blob/f26aabc1bd22c3b57b6307c118ac0ff9d2ff4a1a/asset_sources/transitions/scene-motions-v3-20261010/sketch_a_mono.mp4)・[色](https://github.com/haseatsu114514-dot/shisha-game/blob/f26aabc1bd22c3b57b6307c118ac0ff9d2ff4a1a/asset_sources/transitions/scene-motions-v3-20261010/sketch_a_free.mp4) | 動きは前のまま、鉛筆だけ作り直し（六角の軸・削った木・芯・金具・消しゴム・影）。 |
| スケッチ B | [紫](https://github.com/haseatsu114514-dot/shisha-game/blob/f26aabc1bd22c3b57b6307c118ac0ff9d2ff4a1a/asset_sources/transitions/scene-motions-v3-20261010/sketch_b_mono.mp4)・[色](https://github.com/haseatsu114514-dot/shisha-game/blob/f26aabc1bd22c3b57b6307c118ac0ff9d2ff4a1a/asset_sources/transitions/scene-motions-v3-20261010/sketch_b_free.mp4) | リング綴じのスケッチブックの表紙がめくれ、細いペンが店の線画を描く。水彩の色がにじんで広がり、色の染みたところから本当の店が出る。 |
| 夜明け 晴れ | [動画](https://github.com/haseatsu114514-dot/shisha-game/blob/f26aabc1bd22c3b57b6307c118ac0ff9d2ff4a1a/asset_sources/transitions/scene-motions-v3-20261010/dawn_sun.mp4) | 太陽のアイコンと「晴れ」の札。下から淡い金色の朝日が昇り、光の線がゆっくり回る |
| 夜明け くもり | [動画](https://github.com/haseatsu114514-dot/shisha-game/blob/f26aabc1bd22c3b57b6307c118ac0ff9d2ff4a1a/asset_sources/transitions/scene-motions-v3-20261010/dawn_cloud.mp4) | 雲のアイコンと「くもり」。紫の濃さが違う3層の雲が流れ込む |
| 夜明け 雨 | [動画](https://github.com/haseatsu114514-dot/shisha-game/blob/f26aabc1bd22c3b57b6307c118ac0ff9d2ff4a1a/asset_sources/transitions/scene-motions-v3-20261010/dawn_rain.mp4) | 前と同じ斜めの雨筋に、足もとの波紋。傘のアイコンがぱっと開く |
| 夜明け 熱っぽい朝 | [動画](https://github.com/haseatsu114514-dot/shisha-game/blob/f26aabc1bd22c3b57b6307c118ac0ff9d2ff4a1a/asset_sources/transitions/scene-motions-v3-20261010/dawn_sick.mp4) | 天気は出さない（前と同じ） |

就寝を挟まない朝のDAYカードにも、小見出しの後ろに天気（晴れ・くもり・雨）のアイコンと文字を出す。くもりは見た目だけで、背景・会話・給料・制作は変わらない（`daily/weather.js` の `weatherOf()`）。

## 試し方

URL に `?movar=b`（別パターン）や `?mopal=free`（場面ごとの色）を付ける。ブラウザのコンソールでは `__remake.dev.motionVariant("b")`・`__remake.dev.motionPalette("free")` で切り替え、`__remake.dev.motion("cheki")`（`tarot`・`gift`・`shift`・`shark`・`sketch`・`dawn-sun`・`dawn-cloud`・`dawn-rain`・`dawn-sick`）で本来の背景・会話つきで再生する。扉は `?move=door`。今のセーブを上書きするので、試すときはセーブしてから。

## 実装

- 場面ごとのファイル: `remake/js/motions/<場面>.js`（`a` と `b` を書き出す）と `remake/css/motions/<場面>.css`。窓口は `core/scene-motions.js`、扉は `core/transition-moves.js` から使うときに読み込む（一つの場面の不具合がほかを止めない）
- 夜明けの天気: `motions/dawn-weather.js`。朝のDAYカードは `ui.dayCard(..., { weather })`
- 新しく画面に出る文字: 占い b の「星　正位置」、バイト b の「tonari ・ THANK YOU FOR TODAY」「おつかれさま」、サメちゃん a の「がぶっ！」

## 確認

- 全クリップをゲーム内で再生して録画し、ブラウザエラー0
- `remake/test/illness.mjs`・`remake/test/daily_consistency.mjs` PASS（天気の関数のスタブを追加）
