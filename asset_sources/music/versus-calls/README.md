# 対戦前と大会入場のコール

`assets/audio/se/versus/calls/` に19音。48 kHz、ステレオ、192 kbps MP3。音量はSEに連動する。

[本編の昇格コールの中間声](../../ui/craft-rank/README.md)と同じ [Kokoro-82M v1.0](https://github.com/hexgrad/kokoro)（Apache-2.0、[thewh1teagle の ONNX 版と話者データ](https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.1)）を使用。音素列の長さに対応する `bf_alice` と `bf_emma` の話者ベクトルを1対1で平均し、速度1.16でローカル合成した。録音の取り込みや声のクローンは行っていない。

英語のコールに合わせ、名前の読みは音素で指定した。洞吹の読みは [#5689](https://github.com/haseatsu114514-dot/shisha-game/issues/5689) の追記に合わせた。

| ファイル名（拡張子を除く） | 読み | Kokoro の入力 |
|---|---|---|
| hajime | はじめ | hˈɑːʤimɛ! |
| naru | なる | nˈɑːɹu! |
| adam | アダム | ˈʌdɑːmu! |
| minto | みんと | mˈiːntO! |
| ageha | あげは | ˌʌɡɛ hˈɑː! |
| kumicho | かんざき りゅうじ | kɑːnzˌɑːki ɹjˈuːʤiː! |
| kuraudo | クラウド | kʊɹˈWdO! |
| ayatori | ほらぶき じん | hɔːɹɑːbˌuːki ʤˈɪn! |
| steve | スティーブ | stˈiːv! |
| volk | ヴォルク | vˈɔːlk! |
| master_hookah | ワン・イェンロウ | wˌɑːn iˈɛn lO! |
| sheikh | シェイク | ʃˈAk! |
| dr_charcoal | チャコールはかせ | ʧˌɑːkˈOɹu hˈʌkʌsɛ! |
| shisha_9000 | シーシャ・キューセン | ʃˈiːʃʌ kjˈuːsɛn! |
| versus | Versus | vˈɜːsəs! |
| entry-1〜4 | Entry number one〜four | ˈɛntɹi nˌʌmbə の後に wˈʌn! / tˈuː! / θɹˈiː! / fˈɔː! |

昇格時の勢いに合わせて、合成時に声の高さを調整した。Kokoro が予測した基本周波数をデコーダーに渡す前に、名前ごとに強く読む位置を決め、そこに向けて約300 Hzまで上げた。番号は数字の部分でもう一度音程を上げ、最後の母音まで声が沈まないようにした。話者の配合、合成速度、ゲームの再生速度は維持している。

語尾の余分な摩擦音を切り、長い発声だけ FFmpeg の atempo で縮めた。名前には229・458ミリ秒の反響を加えた。低い打音を抑え、声のアクセントに風を切る音と氷のように響く金属音を合わせた。効果音はノイズと正弦波で合成した。

- 一対一では専用曲の0.8秒・1.8秒・2.6秒に「はじめ」「Versus」「相手」を合わせる。端末の「動きを減らす」で短縮するVSは従来どおり無音。
- 大会では2.8秒の入場カードごとに0.15秒で番号、1.44秒で名前。四人のVSでは繰り返さない。
