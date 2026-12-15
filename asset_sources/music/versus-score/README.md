# VS開幕曲「針が落ちる」

2026-12-15制作。本作用に書き下ろしたインストゥルメンタル。コントラバスを指で弾く音に金管とバイオリンが応え、アップライトピアノとハープが十六分音符を刻む。二小節目からギターの和音を重ね、強弱の違うスネアとタムで最後のレとラへつなぐ。ギターは合成音で、ほかの楽器には下記の単音録音を使った。参考映像の音声は収録していない。

全曲150 BPM、20拍（8秒）。再生開始から0.4秒と0.6秒に弱起、1秒で対戦名、2.6秒から和音の連打、5.5秒からドラムのフィル、5.8秒に最後の一打。演出の時刻は `remake/js/chapters/battle-versus.js`、楽譜と音作りは `build.mjs` に記録している。

| ファイル | 場面 | 弦とピアノのフレーズ |
| --- | --- | --- |
| score-duel.mp3 | 一対一 | ラから跳び下りて上がる。二小節目はシから応える |
| score-1.mp3 | 地元大会 | レ・ファ・ラの分散和音にソ・シ・レを重ねていく |
| score-2.mp3 | 県大会 | 高音から一気に下り、跳ね返る二つの短い動機 |
| score-3.mp3 | 全国大会 | 一オクターブ下りて上がり、最高音のミに届く |
| score-4.mp3 | 世界大会 | ミ♭とファ♯の間を広く取った旋律 |

## 再生成

リポジトリのルートで `node asset_sources/music/versus-score/build.mjs` を実行すると、`assets/audio/se/versus/` に5曲を出力する。再生音量はゲームのBGM設定に従う。Node.js と FFmpeg（libmp3lame 対応）を使用。生成時の外部ダウンロードは不要。

各曲は44.1 kHz、ステレオ、8秒（片チャンネル352,800サンプル）。タイミングや強弱の揺らぎを付ける乱数の種は曲ごとに固定した。今回のMP3は [lamejs](https://github.com/zhuker/lamejs/blob/582bbba6a12f981b984d8fb9e1874499fed85675/lame.all.js) で192 kbpsに圧縮し、Infoヘッダーを付けた。音声308フレームのうち、先頭のエンコーダー遅延576サンプルと末尾の余白1,440サンプルを除いて再生するための情報を格納している。手元で再生成する際はFFmpegのエンコーダーを使うため、MP3のバイト列は異なる。

## 単音素材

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

### 2026-12-15追加分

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
