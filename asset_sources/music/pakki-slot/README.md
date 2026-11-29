# パッキースロットのボーナス音

最後のリールが止まった時に鳴る一回再生の効果音。両方とも2026-11-29に配布元のCC0 1.0を確認した。商用利用、改変、ブラウザゲームへの同梱、GitHubでの原音源と加工版の公開が可能。作者表記は任意。[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)

- **BIG** は Fupi の「Win Jingle」のブラス版 `WinBrass.ogg`。先頭2.23秒を使い、末尾をフェードして、音程を保ったままテンポを1.25倍にした。同梱版は約1.83秒の `assets/audio/se/pakki_bonus_big.mp3`。[配布元](https://opengameart.org/content/win-jingle)
- **REG** は Kenney の「Music Jingles」の8-Bit版 `jingles_NES03.ogg`。短い上昇音を使い、同梱版は約0.65秒の `assets/audio/se/pakki_bonus_reg.mp3`。[配布元](https://kenney.nl/assets/music-jingles)

原音源は配布元のファイル名でこのフォルダに保存した。取得にはライセンスと元ファイル名が照合できる公開ミラーを使用した。[ミラーの出典台帳](https://github.com/newrare/gamedustry/blob/main/assets/audio/sfx/sources.tsv)

同梱版は両方とも約−20 LUFSに調整した44.1 kHz・128 kbpsのMP3。

```sh
ffmpeg -i WinBrass.ogg -af 'atrim=duration=2.23,afade=t=out:st=2.10:d=0.13,atempo=1.25,volume=5.480dB' -c:a libmp3lame -b:a 128k -ar 44100 pakki_bonus_big.mp3
ffmpeg -i jingles_NES03.ogg -af 'volume=-9.810dB' -c:a libmp3lame -b:a 128k -ar 44100 pakki_bonus_reg.mp3
```
