# ランクコール試聴

米語の合成音声 Kokoro-82M v0.19 の男性声 am_michael を使用した。ゲームのランク絵に記載された英語名を新たに合成し、Smokin’ の語尾を米語の /ɪn/ に指定した。

| ランク | コール | 音声長 | 通し試聴の開始 |
|---|---|---:|---:|
| D | Dull | 0.57秒 | 0.00秒 |
| C | Chill | 0.65秒 | 1.19秒 |
| B | Balanced | 0.99秒 | 2.45秒 |
| A | Aromatic | 1.08秒 | 4.06秒 |
| S | Smokin’ | 1.04秒 | 5.76秒 |
| SS | Smooth Smokin’ | 1.41秒 | 7.42秒 |
| SSS | Super Smooth Smokin’ | 1.78秒 | 9.45秒 |

Dは低く短く、Cはやや軽く発音。Bから母音の高低差を広げ、Aは強勢を立てた。Sはひと言を伸ばし、SSとSSSは語の間に拍を置いた。B以上に短いステレオの反射音を加えた。各音声と通しの sequence.mp3 は48 kHz・128 kbpsのステレオMP3。

- エンジンは sherpa-onnx 1.12.40。使用した量子化モデルの同梱 LICENSE は Apache License 2.0。音声だけを書き出した。[Kokoro](https://github.com/hexgrad/kokoro) ・ [使用モデルの配布アーカイブ](https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/kokoro-int8-en-v0_19.tar.bz2)
- 音声IDは6。[v0.19の話者一覧](https://github.com/k2-fsa/sherpa-onnx/blob/9a70a2268ae79ec822a772ec52c56c955bff25dc/scripts/kokoro/v0.19/generate_voices_bin.py)
- ランク名の出典はゲームの7枚の原画と[制作ランク素材表](https://github.com/haseatsu114514-dot/shisha-game/blob/main/asset_sources/ui/craft-rank/README.md)。
