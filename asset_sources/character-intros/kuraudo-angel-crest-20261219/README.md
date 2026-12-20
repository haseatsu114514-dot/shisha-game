# クラウドの紋章：爆煙の堕天使（2026-12-19）

`remake/img/ui/character_intros/crests/kuraudo.svg` の作図元。オーナー依頼「クラウドの紋章も堕天使要素とか強めたい　爆煙と」（台帳 CLD08）。

- 銀の十字（百合の端・鎖・ロザリオ・カシスの房）は前の紋章から引き継ぎ、`cross.svg` に残してある。
- 十字の後ろに垂れた黒い翼を置いた。右の翼は羽根が2枚抜け、3枚が折れている。
- 十字の頭の光輪は傾いて割れ、かけらが1つ外れている。光輪の前半分は十字の手前、後ろ半分は奥に置いた。
- 十字の根元からは、太さの違う3本の煙が左右に渦を巻いて広がり、細い煙が立ちのぼる。上の両隅には抜けた羽根が舞っている。
- 紋章の決まり（`remake/test/tournament_entrance.mjs`）に合わせ、塗りは白だけ、`<path>` は1本にしてある。重なりは隙間で描き分ける。

## 作り直し方

```bash
pip install shapely svgelements numpy
cd asset_sources/character-intros/kuraudo-angel-crest-20261219
python3 crest.py cross.svg ../../../remake/img/ui/character_intros/crests/kuraudo.svg
```

翼の羽根の数・長さ・抜け方は `crest.py` の翼の節、煙の太さと渦は煙の節の数値で変える。
