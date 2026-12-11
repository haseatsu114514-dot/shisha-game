注水音は Mullnet の CC0 録音。元の MP3 は uus-rebane の配布版から取得した。[Freesound 164050](https://freesound.org/people/Mullnet/sounds/164050/) · [配布版の出典](https://github.com/nene/uus-rebane/blob/91fa78cd2978e4883a088d2d3e8b83d742941216/src/game/sounds/data/public-domain.md)

流水の 0.55〜2.25 秒から水はねの音を残し、中低域を足してボトルの中で水と泡が弾ける響きにした。末尾と先頭を 80 ms クロスフェードした 24 kHz モノラルのループを使う。開閉音はゲーム内で合成する。

FFmpeg、NumPy、SciPy が入った環境で `python3 asset_sources/music/faucet/build.py` を実行すると、`assets/audio/se/faucet_flow.wav` を再生成できる。
