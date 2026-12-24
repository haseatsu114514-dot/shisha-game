# 対戦前と大会入場のコール

`assets/audio/se/versus/calls/` に25音。48 kHz、ステレオ、192 kbps MP3。音量はSEに連動する。

[本編の昇格コールの中間声](../../ui/craft-rank/README.md)と同じ [Kokoro-82M v1.0](https://github.com/hexgrad/kokoro)（Apache-2.0、[thewh1teagle の ONNX 版と話者データ](https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.1)）を使用。本編の昇格時（C〜SSS、`ice-blend`）と同じく、音素列の長さに対応する `bf_alice` と `bf_emma` の話者ベクトルを全体で1対1に平均し、速度1.16でローカル合成した。録音の取り込みや声のクローンは行っていない。

画面の名前とは別に、対戦と入場で使う呼び名の読みを音素で指定した。洞吹の読みは [#5689](https://github.com/haseatsu114514-dot/shisha-game/issues/5689) の追記に合わせた。

| ファイル名（拡張子を除く） | 呼び名 | Kokoro の入力 |
|---|---|---|
| hajime | はじめ | hˈɑːʤimɛ! |
| naru | なる | nˈɑːɹu! |
| adam | アダム | ˈʌdɑːmu! |
| minto | みんと | mˈiːntO! |
| ageha | あげは | ˌʌɡɛ hˈɑː! |
| kumicho | りゅうじ | ɹjˈuːʤiː! |
| kuraudo | クラウド | kɹˈWdO! |
| ayatori | ほらぶき | hɔːɹɑːbˈuːki! |
| steve | スティーブ | stˈiːv! |
| volk | ヴォルク | vˈɔːlku! |
| master_hookah | マスター・フーカー | mˈɑːstə fˈuːkɑː! |
| sheikh | シェイク | ʃˈAk! |
| dr_charcoal | Dr. Charcoal | dˌɒktə ʧˈɑːkˌOl! |
| shisha_9000 | Nine Thousand | nˌIn θˈWzənd! |
| versus | Versus | vˈɜːsəs! |
| entry-1〜4 | Entry number one〜four | ˈɛntɹi nˌʌmbə の後に wˈʌn! / tˈuː! / θɹˈiː! / fˈɔː! |
| cup-1 | SMOKE CROWN CUP | smˌOk kɹˈWn kˈʌp! |
| cup-2 | HAZE: OPEN CLOUD | hˈAz, ˌOpən klˈWd! |
| cup-3 | HAZE: NATIONAL TOKYO | hˈAz, nˌæʃənəl tˈOkiO! |
| cup-4 | HAZE: GRAND SMOKE | hˈAz, ɡɹˌænd smˈOk! |
| battle | Battle | bˈætəl! |
| start | Start! | stˈɑːt! |

音節ごとのアクセントは音素列で指定し、音程、発声の長さ、声の強さはそのままモデルに任せた。ゲーム内でもすべて等速で再生する。

語尾の余分な音を整え、強調したい音節に小さな音量差を付けた。声は中央に置き、昇格コールに合わせて229ミリ秒間隔で左右に減衰する反響を加えた。入場番号と Versus は次の名前に重ならないように反響を短く抑えた。風切り音と打音はノイズと正弦波から合成し、強勢に合わせて重ねた。

- 一対一では冒頭の白い幕が開き、顔と名札が出たところで「はじめ」「Versus」「相手の呼び名」と続ける。[一対一の開幕曲「火花」](../versus-score/README.md)の開始から通常は1.0秒、1.8秒、2.6秒に再生する。
- 大会は2.8秒の個別入場カードごとに0.15秒で番号、1.44秒で名前を呼ぶ。四人が並ぶVSでは選手の名前は繰り返さず、幕が開いたあとの1.0秒で[各章の大会名](../../../remake/js/core/judge-preferences.js)を読む。
- どちらも「対戦開始」の表示で Battle、立ち絵の登場で Start! と続け、8秒で終了する。曲の開始から4.44秒と5.60秒に発声を予約し、強く発音する母音を4.6秒と5.8秒の拍に合わせる。専用曲の音量は二人の名前の間は68%、大会名と開始の掛け声の間は60%に絞る。
- 端末の「動きを減らす」で短縮するVSでは従来どおりコールを省く。

## 水煙VSの開幕

体験版では既存の5声を使い、対戦前の会話中に読み込む。「火花」の開始時に上記の5つの時刻をまとめて予約し、スキップ時には未発声の分も止める。相手の音源が欠けた場合は、名前の組を省いて Battle と Start! の組だけを残す。

名前の間は曲を52%、開始の掛け声の間は46%に絞る。声の高さや速さは変えず、次の声に重なる反響を早めに絞り、最後の Start! は8%上げる。作業台に時々出る相手の一言は顔と文字だけで、音声ファイルを追加しない。
