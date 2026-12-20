# 対戦前と大会入場のコール

`assets/audio/se/versus/calls/` に23音。48 kHz、ステレオ、192 kbps MP3。音量はSEに連動する。

[本編の昇格コールの中間声](../../ui/craft-rank/README.md)と同じ [Kokoro-82M v1.0](https://github.com/hexgrad/kokoro)（Apache-2.0、[thewh1teagle の ONNX 版と話者データ](https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.1)）を使用。音素列の長さに対応する `bf_alice` と `bf_emma` の話者ベクトルを、声質を決める前半128次元は昇格と同じ50対50、発声の長さや抑揚を決める後半128次元は85対15で混ぜてローカル合成した。録音の取り込みや声のクローンは行っていない。

画面の名前とは別に、対戦と入場で使う呼び名の読みを音素で指定した。洞吹の読みは [#5689](https://github.com/haseatsu114514-dot/shisha-game/issues/5689) の追記に合わせた。

| ファイル名（拡張子を除く） | 呼び名 | Kokoro の入力 | 呼び方 |
|---|---|---|---|
| hajime | はじめ | hˈɑːʤimɛ! | 「は」で一気に上がり、「じ」でためて「め」で再び張る |
| naru | なる | nˈɑːɹu! | 「な」を高く伸ばして「る」で下げる |
| adam | アダム | ˈʌdɑːmu! | 低く入って「ダ」を強く伸ばす |
| minto | みんと | mˈiːntO! | 「ん」でためて「と」を跳ね上げる |
| ageha | あげは | ˌʌɡɛ hˈɑː! | 階段のように上がり、最後の「は」を強く伸ばす |
| kumicho | りゅうじ | ɹjˈuːʤiː! | 「りゅう」を大きく伸ばし、「じ」を短く切る |
| kuraudo | クラウド | kɹˈWdO! | 中央の母音を長く張って「ド」で落とす |
| ayatori | ほらぶき | hɔːɹɑːbˈuːki! | 「ほら」を刻んで「ぶ」に強勢を置き、「き」で返す |
| steve | スティーブ | stˈiːv! | 長い「イ」でせり上がり、後半で一気に落とす |
| volk | ヴォルク | vˈɔːlku! | 「ヴォ」に強い打音を合わせて短く落とす |
| master_hookah | マスター・フーカー | mˈɑːstə fˈuːkɑː! | 「マスター」から「フー」「カー」と二段上げる |
| sheikh | シェイク | ʃˈAk! | 母音を伸ばしてから鋭く切る |
| dr_charcoal | Dr. Charcoal | dˌɒktə ʧˈɑːkOl! | 「ドクター」を短く下げて「チャコール」を二拍で張る |
| shisha_9000 | Nine Thousand | nˌIn θˈWzənd! | Nine の母音で上げ、間を空けて Thousand をさらに強く出す |
| versus | Versus | vˈɜːsəs! | 二人の名前をつなぐ短い発声 |
| entry-1〜4 | Entry number one〜four | ˈɛntɹi nˌʌmbə の後に wˈʌn! / tˈuː! / θɹˈiː! / fˈɔː! | 数字でもう一度音程を上げる |
| cup-1 | SMOKE CROWN CUP | smˌOk kɹˈWn kˈʌp! | 三語を刻み、最後の Cup を強く短く切る |
| cup-2 | HAZE: OPEN CLOUD | hˈAz, ˌOpən klˈWd! | Haze で一拍置き、Cloud の母音で上げる |
| cup-3 | HAZE: NATIONAL TOKYO | hˈAz, nˌæʃənəl tˈOkiO! | National をひと息でつなぎ、Tokyo を二段で張る |
| cup-4 | HAZE: GRAND SMOKE | hˈAz, ɡɹˌænd smˈOk! | Grand を強く刻み、Smoke を長く伸ばして落とす |

合成速度は選手名・Versus が1.17、大会名が1.09、番号が1.25を基準とし、各音素の長さを個別に調整した。Kokoro が予測した細かい音程の変化を残しつつ、デコーダーに渡す前に、母音の伸びと強勢に合わせて基本周波数と声の強さを調整した。ゲームではすべて等速で再生する。

余分な語尾の摩擦音を整え、長い発声は FFmpeg の atempo で縮めた。選手名と大会名には左右で時間の異なる短い反射と残響を加え、強調する音節ごとに音量を調整した。風を切る音と氷のように響く金属音はノイズと正弦波で合成した。

- 一対一では冒頭の顔のアップでは呼ばず、紋章を見せた後、二人の立ち絵と名札がそろってから「はじめ」「Versus」「相手」を0.8秒間隔で呼ぶ。通常は開始から6.0秒、6.8秒、7.6秒。最後の声の余韻まで待ち、9.6秒で終了する。
- 大会は2.8秒の個別入場カードごとに0.15秒で番号、1.44秒で名前を呼ぶ。四人が並ぶVSでは冒頭の幕が開く約0.8秒後に、[各章の大会名](../../../remake/js/core/judge-preferences.js)だけを一度読む。
- 端末の「動きを減らす」で短縮するVSでは従来どおりコールを省く。
