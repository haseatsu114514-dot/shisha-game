注水音は Mullnet の CC0 録音。元の MP3 は uus-rebane の配布版から取得した。[Freesound 164050](https://freesound.org/people/Mullnet/sounds/164050/) · [配布版の出典](https://github.com/nene/uus-rebane/blob/91fa78cd2978e4883a088d2d3e8b83d742941216/src/game/sounds/data/public-domain.md)

流水の 0.55〜2.25 秒から水はねの音を残し、中低域を足してボトルの中で水と泡が弾ける響きにした。末尾と先頭を 80 ms クロスフェードした 24 kHz モノラルのループを使う。開閉音はゲーム内で合成する。

FFmpeg、NumPy、SciPy が入った環境で `python3 asset_sources/music/faucet/build.py` を実行すると、`assets/audio/se/faucet_flow.wav` を再生成できる。

`remake/astra.html` の試遊用には、同じ CC0 録音から `assets/audio/se/astra_water/` の3音を作成した。注水の `fill.wav` は広帯域の水はねに瓶の共鳴を重ね、`spill.wav` は傾けたときに空気が入る不規則な水音を加えた。両方とも 24 kHz モノラルのループで、水位と傾きに応じて再生速度・音量を変える。`drops.wav` は原音末尾の滴に短い残響を加えた。上記の本編用生成スクリプトとは別の音源。

同じフォルダの `rain.wav` は雨の日の開始時だけに使う別の音。今回の試遊用に雨のざわめき、細かい雨粒、軒に当たる3滴と短い反響を合成した。外部の録音は使っていない（24 kHz・モノラル・1.75秒）。
