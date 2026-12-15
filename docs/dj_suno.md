# SEAM　Suno用の選曲メモ

夏フェスの３曲から試す。入りはピアノ、２曲目は長い旋律、最後は低音のリフ。主役の音域と音の長さで勢いに段差をつける。

- **Instrumental** をオンにし、曲ごとの英文を **Styles** に貼る。歌詞は空欄でよい。
- **Exclude Styles** が使える場合は次の共通指定を入れる。

```text
chiptune, 8-bit, video game bleeps, toy piano, music box, ringtone, piercing staccato synth plucks, MIDI demo, vocals, vocal chops, spoken words, crowd noise, tempo changes
```

各曲２案ずつ作るなら、スマホで小さく鳴らしてもキックとベースのリズムが別々に聴こえ、サビの次の８小節で楽器の表情が変わるテイクを残す。ゲームでは２曲が８小節重なるので、短いメロディを休みなく詰めたテイクは避ける。

## まず作る３曲

### Coast Light　夏フェスの入り　勢い3

```text
Piano house, 124 BPM, C major, 4/4. A sunset festival opener with a warm, rolling groove. A close-miked grand piano plays syncopated chords with audible hammer attack and long natural decay. Muted rhythm guitar answers the piano. Round electric bass, dry four-on-the-floor kick, loose hand shakers. Let the chords breathe for two bars before answering. Keep the pulse steady for 32 continuous bars, with subtle changes every 8 bars. Instrumental only.
```

### High Wire　大きく広がる２曲目　勢い4

```text
Melodic progressive house, 126 BPM, A minor, straight 4/4. Night falls on an open-air festival. A wide, gently detuned saw ensemble carries a rising four-note hook in the middle register. Hold each note for one or two beats with a swelling filter and a soft release. A real piano answers in the gaps. Tight kick, rolling sub, handclaps with room reflections. Build for 8 bars into a lush 16-bar drop, then strip back to the groove for 8 bars. Fixed tempo, instrumental only.
```

### Prism Rush　最後のドロップ　勢い5

```text
Peak-time mainstage electro house, 128 BPM, A minor, straight 4/4. A low brass section punches out a two-bar syncopated riff. A gritty, moving mid-bass answers across a half-beat of silence. Huge short kick with a clear transient, deep centered sub, wide live tom fills. Eight bars of rising tension, then a 16-bar drop with a darker second variation. Leave 8 bars of drums and bass for the DJ. Powerful dynamics, steady tempo, instrumental only.
```

## 次に試す３曲

### Glass Canal　夕暮れのテラス・夏フェス　勢い2

```text
Deep house, 118 BPM, A minor, steady 4/4. Warm low-register Rhodes ninth chords with soft key noise and slow tremolo. Palm-muted guitar replies on the offbeats. Loping fingerstyle bass, rounded kick and brushed shakers with a slight shuffle. Intimate canal-side terrace at dusk. Hold a continuous 32-bar groove, changing the chord voicing every eight bars. Instrumental only.
```

### Iron Pulse　深夜のレイヴ　勢い5

```text
Driving warehouse techno, 126 BPM, D minor, locked 4/4. A solid short kick with a dark filtered rumble that breathes around it. A low acid bass pattern opens gradually under textured metal percussion, dry rimshots and a swinging ride. Tension comes from resonance and rhythmic displacement. Keep the kick present for 32 bars, add a new percussion layer every eight bars. Instrumental only.
```

### Solar Tide　深夜のレイヴ　勢い5

```text
Euphoric progressive trance, 126 BPM, A minor, fixed 4/4. A rolling offbeat bass and a crisp kick drive a long, legato lead melody. Slowly opening analog strings and a quiet filtered arpeggio sit behind it. Unfold the melody over eight bars with a long held note at the peak. Let the drop ride for 32 bars, varying the counter-melody halfway through. Instrumental only.
```

## ほかのオリジナル３曲

### Roller Rink　夕暮れのテラス　勢い4

```text
Live-band disco house, 120 BPM, F major, steady 4/4. A syncopated octave bass played with fingers, sixteenth-note muted funk guitar, dry snare and a real tambourine. A small horn section with breath and natural timing answers a silky string phrase. Four-on-the-floor drums for 32 bars, with short band fills at the end of each eight. Instrumental only.
```

### Side Street　夜明けのアフター　勢い3

```text
Urban breakbeat, 124 BPM, D minor, steady 4/4. A chopped acoustic drum break with distinct ghost notes, room ambience and a heavy syncopated kick. A smooth sub-bass follows the spaces in the drums. Smoky electric piano chords and muted guitar fragments drift across the stereo field. Keep the broken beat going for 32 bars, adding a new drum turnaround every eight. Instrumental only.
```

### After Hours　夜明けのアフター　勢い1

```text
Mellow analog synthwave, 116 BPM, C major, steady 4/4. First light through a club window. Soft polyphonic synth pads with slow filter movement, gentle tape drift on the chords, a warm fingered bass and restrained drum machine with a soft snare. A low, unhurried melody leaves whole bars open. Maintain a quiet 32-bar pulse, thinning the arrangement every eight bars. Instrumental only.
```

## ゲームに入れるとき

- WAV があれば WAV、なければ元の MP3 を曲名と一緒に残す。短く切る必要はない。
- 生成時の利用条件、ゲームへの同梱とリポジトリへの収録可否、制作日と曲のURLを記録する。
- 指定したBPMとキーは目標。実音源のテンポ、調性、拍頭を確認してから、拍の安定した32小節を選ぶ。試聴用の3.5秒はその音源から切り出す。
