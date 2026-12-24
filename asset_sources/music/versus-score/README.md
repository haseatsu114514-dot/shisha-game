# VS開幕曲

## 一対一「火花」

#6060 でオーナーが選んだD案。OpenAI Sound で生成したギター主体のインストゥルメンタルを、立ち絵の登場に合わせて編集した。第1章のなる戦、地図のライバル戦、第5章のSHISHA-9000戦で共通の `score-duel.mp3` を使う。コールと3.9秒の風切り音はゲーム側で重ねる。

[編集済みマスター](hibana.wav) は48 kHz、ステレオ、8秒。試聴版と同じMP3を書き出すにはリポジトリのルートで次を実行する。

```sh
ffmpeg -i asset_sources/music/versus-score/hibana.wav -codec:a libmp3lame -q:a 2 assets/audio/se/versus/score-duel.mp3
```

## 大会「針が落ちる」

2026-12-15制作。本作用に書き下ろしたインストゥルメンタル。コントラバスを指で弾く音に金管とバイオリンが応え、アップライトピアノとハープが十六分音符を刻む。二小節目からギターの和音を重ね、強弱の違うスネアとタムで最後のレとラへつなぐ。ギターは合成音で、ほかの楽器には下記の単音録音を使った。参考映像の音声は収録していない。

大会4曲は150 BPM、20拍（8秒）。再生開始から0.4秒と0.6秒に弱起、1秒で主旋律、2.6秒から和音の連打、5.5秒からドラムのフィル、5.8秒に立ち絵と合わせて最後の一打。演出の時刻は `remake/js/chapters/battle-versus.js`、楽譜と音作りは `build.mjs` に記録している。

#5474 では各曲の主旋律と演出の拍を保ち、一小節目の二拍目からコントラバスとチェロがラ・レ・ラと応えるようにした。弓と打鍵はフレーズの強弱に合わせて音色と音の長さを変える。ギターの歪みを抑え、弦とピアノに同じホールの残響を付けた。最後のスネアにシンバルの逆再生を重ね、一打の後も弦のレを残す。

| ファイル | 場面 | 弦とピアノのフレーズ |
| --- | --- | --- |
| score-1.mp3 | 地元大会 | レ・ファ・ラの分散和音にソ・シ・レを重ねていく |
| score-2.mp3 | 県大会 | 高音から一気に下り、跳ね返る二つの短い動機 |
| score-3.mp3 | 全国大会 | 一オクターブ下りて上がり、最高音のミに届く |
| score-4.mp3 | 世界大会 | ミ♭とファ♯の間を広く取った旋律 |

### 大会曲の再生成

リポジトリのルートで `node asset_sources/music/versus-score/build.mjs` を実行すると、`assets/audio/se/versus/` に大会曲4曲だけを出力する。一対一の「火花」は上書きしない。再生音量はゲームのBGM設定に従う。Node.js と FFmpeg（libmp3lame 対応）を使用。生成時の外部ダウンロードは不要。

各曲は44.1 kHz、ステレオ、8秒（片チャンネル352,800サンプル）。タイミングや強弱の揺らぎを付ける乱数の種は曲ごとに固定した。左右連動のリミッターで打音のピークを抑え、FFmpeg（libmp3lame）で192 kbpsのMP3に圧縮する。

### 大会曲の単音素材

2026-12-14と2026-12-15に以下の配布元でいずれも CC0 1.0 Universal と確認した。商用利用、加工、ゲームと公開リポジトリでの再配布が可能。クレジットの義務なし。録音の冒頭を表の長さだけ切り出し、モノラル、44.1 kHz、16 bit の FLAC または WAV に変換して `samples/` に保存した。

- 弦、金管、アップライトピアノは [VSCO 2 Community Edition](https://github.com/sgossner/VSCO-2-CE/tree/440300901dfe9275fd84e0b7763af1f8443ae62e) より。Versilian Studios、Sam Gossner、Simon Dalzell、Elan Hickler（Soundemote）。[ライセンス](https://github.com/sgossner/VSCO-2-CE/blob/440300901dfe9275fd84e0b7763af1f8443ae62e/LICENSE)
- ドラムは [Virtuosity Drums](https://github.com/sfzinstruments/virtuosity_drums/tree/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc) より。Versilian Studios、Karoryfer Samples、演奏 Austin McMahon。[ライセンス](https://github.com/sfzinstruments/virtuosity_drums/blob/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/LICENSE)

| ファイル名（拡張子 .flac） | 冒頭の使用秒数 | 配布元の原音 |
| --- | --- | --- |
| vn62 | 0.42 | [VlnEns_Spic_D3_v2_rr2.wav](https://github.com/sgossner/VSCO-2-CE/blob/440300901dfe9275fd84e0b7763af1f8443ae62e/Strings/Violin%20Section/Spic/VlnEns_Spic_D3_v2_rr2.wav) |
| vn69 | 0.42 | [VlnEns_Spic_A3_v2_rr1.wav](https://github.com/sgossner/VSCO-2-CE/blob/440300901dfe9275fd84e0b7763af1f8443ae62e/Strings/Violin%20Section/Spic/VlnEns_Spic_A3_v2_rr1.wav) |
| vn76 | 0.42 | [VlnEns_Spic_E4_v2_rr2.wav](https://github.com/sgossner/VSCO-2-CE/blob/440300901dfe9275fd84e0b7763af1f8443ae62e/Strings/Violin%20Section/Spic/VlnEns_Spic_E4_v2_rr2.wav) |
| long72 | 1.9 | [VlnEns_susVib_C4_v2.wav](https://github.com/sgossner/VSCO-2-CE/blob/440300901dfe9275fd84e0b7763af1f8443ae62e/Strings/Violin%20Section/susVib/VlnEns_susVib_C4_v2.wav) |
| long79 | 1.9 | [VlnEns_susVib_G4_v2.wav](https://github.com/sgossner/VSCO-2-CE/blob/440300901dfe9275fd84e0b7763af1f8443ae62e/Strings/Violin%20Section/susVib/VlnEns_susVib_G4_v2.wav) |
| vc50 | 0.5 | [spic_D2_v2_RR1.wav](https://github.com/sgossner/VSCO-2-CE/blob/440300901dfe9275fd84e0b7763af1f8443ae62e/Strings/Cello%20Section/spic/spic_D2_v2_RR1.wav) |
| horn50 | 0.58 | [MOHorn_stac_D2_v3_rr1.wav](https://github.com/sgossner/VSCO-2-CE/blob/440300901dfe9275fd84e0b7763af1f8443ae62e/Brass/F%20Horn/stac/MOHorn_stac_D2_v3_rr1.wav) |
| horn57 | 0.58 | [MOHorn_stac_A2_v3_rr1.wav](https://github.com/sgossner/VSCO-2-CE/blob/440300901dfe9275fd84e0b7763af1f8443ae62e/Brass/F%20Horn/stac/MOHorn_stac_A2_v3_rr1.wav) |
| kick | 0.45 | [kick.flac](https://raw.githubusercontent.com/sfzinstruments/virtuosity_drums/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples/kickmic/kick/kickmic_kick_snon_vl4_rr2.flac) |
| snare | 0.36 | [snare.flac](https://raw.githubusercontent.com/sfzinstruments/virtuosity_drums/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples/snaremic/snare/snaremic_snare_rimshot_vl12.flac) |
| snare2 | 0.48 | [snare2.flac](https://raw.githubusercontent.com/sfzinstruments/virtuosity_drums/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples/oh/snare/oh_snare_center_vl36.flac) |
| hh | 0.21 | [hh.flac](https://raw.githubusercontent.com/sfzinstruments/virtuosity_drums/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples/oh/hh/oh_hh_closed_vl4_rr2.flac) |
| open | 0.52 | [open.flac](https://raw.githubusercontent.com/sfzinstruments/virtuosity_drums/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples/oh/hh/oh_hh_half_vl4_rr2.flac) |
| crash | 2.45 | [crash.flac](https://raw.githubusercontent.com/sfzinstruments/virtuosity_drums/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples/oh/crash/oh_crash_crash_vl3_rr3.flac) |
| lo | 0.62 | [lo.flac](https://raw.githubusercontent.com/sfzinstruments/virtuosity_drums/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples/oh/ltom/oh_ltom_center_vl16.flac) |
| hi | 0.55 | [hi.flac](https://raw.githubusercontent.com/sfzinstruments/virtuosity_drums/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples/oh/htom/oh_htom_center_vl16.flac) |

#### 2026-12-15追加分

| ファイル名（拡張子 .wav） | 冒頭の使用秒数 | 配布元の原音 |
| --- | --- | --- |
| piano60 | 0.56 | [UR1_C4_f_RR1.wav](https://github.com/sgossner/VSCO-2-CE/blob/440300901dfe9275fd84e0b7763af1f8443ae62e/Keys/Upright%20Nr1/UR1_C4_f_RR1.wav) |
| piano67 | 0.52 | [UR1_G4_f_RR2.wav](https://github.com/sgossner/VSCO-2-CE/blob/440300901dfe9275fd84e0b7763af1f8443ae62e/Keys/Upright%20Nr1/UR1_G4_f_RR2.wav) |
| piano72 | 0.52 | [UR1_C5_f_RR1.wav](https://github.com/sgossner/VSCO-2-CE/blob/440300901dfe9275fd84e0b7763af1f8443ae62e/Keys/Upright%20Nr1/UR1_C5_f_RR1.wav) |
| piano79 | 0.46 | [UR1_G5_f_RR1.wav](https://github.com/sgossner/VSCO-2-CE/blob/440300901dfe9275fd84e0b7763af1f8443ae62e/Keys/Upright%20Nr1/UR1_G5_f_RR1.wav) |
| piano84 | 0.45 | [UR1_C6_f_RR1.wav](https://github.com/sgossner/VSCO-2-CE/blob/440300901dfe9275fd84e0b7763af1f8443ae62e/Keys/Upright%20Nr1/UR1_C6_f_RR1.wav) |
| harp69 | 0.56 | [KSHarp_A4_mf.wav](https://github.com/sgossner/VSCO-2-CE/blob/440300901dfe9275fd84e0b7763af1f8443ae62e/Strings/Harp/KSHarp_A4_mf.wav) |
| bass36 | 1.48 | [BKCtbss_Pizz_C1_v3_rr1.wav](https://github.com/sgossner/VSCO-2-CE/blob/440300901dfe9275fd84e0b7763af1f8443ae62e/Strings/Solo%20Contrabass/Pizz/BKCtbss_Pizz_C1_v3_rr1.wav) |
| brass67 | 0.48 | [Sum_SHTrumpet_stac_G3_v3_rr1.wav](https://github.com/sgossner/VSCO-2-CE/blob/440300901dfe9275fd84e0b7763af1f8443ae62e/Brass/Trumpet/stac/Sum_SHTrumpet_stac_G3_v3_rr1.wav) |
| vn79 | 0.39 | [VlnEns_Spic_G4_v2_rr2.wav](https://github.com/sgossner/VSCO-2-CE/blob/440300901dfe9275fd84e0b7763af1f8443ae62e/Strings/Violin%20Section/Spic/VlnEns_Spic_G4_v2_rr2.wav) |
| vn83 | 0.39 | [VlnEns_Spic_B4_v2_rr2.wav](https://github.com/sgossner/VSCO-2-CE/blob/440300901dfe9275fd84e0b7763af1f8443ae62e/Strings/Violin%20Section/Spic/VlnEns_Spic_B4_v2_rr2.wav) |
| snareSoft | 0.43 | [oh_snare_center_vl23.flac](https://github.com/sfzinstruments/virtuosity_drums/blob/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples/oh/snare/oh_snare_center_vl23.flac) |
| snareMid | 0.45 | [oh_snare_center_vl31.flac](https://github.com/sfzinstruments/virtuosity_drums/blob/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples/oh/snare/oh_snare_center_vl31.flac) |
| snareRim | 0.45 | [oh_snare_rimshot_vl12.flac](https://github.com/sfzinstruments/virtuosity_drums/blob/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples/oh/snare/oh_snare_rimshot_vl12.flac) |
| hiSoft | 0.48 | [oh_htom_center_vl12.flac](https://github.com/sfzinstruments/virtuosity_drums/blob/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples/oh/htom/oh_htom_center_vl12.flac) |
| loSoft | 0.54 | [oh_ltom_center_vl12.flac](https://github.com/sfzinstruments/virtuosity_drums/blob/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/Samples/oh/ltom/oh_ltom_center_vl12.flac) |
