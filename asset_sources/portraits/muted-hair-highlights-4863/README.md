# 天使の輪を抑えた立ち絵の試作

現行の髪を横切る明るい帯を弱め、毛束に沿うごく薄いツヤに整えた採用判断用の17枚です。現行絵の参照は [main の `968dcb8`](https://github.com/haseatsu114514-dot/shisha-game/commit/968dcb8aac40ab28eefbef59d4257b4b6bf295d8) の `remake/img/sprites/character_variants/new/` です。

| 対象 | 枚数 | 現行との比較 |
|---|---:|---|
| みんと・営業衣装 | 5 | [全表情の比較](compare-minto-regular.jpg) |
| みんと・私服（ura） | 5 | [全表情の比較](compare-minto-ura.jpg) |
| つむぎ、りお、ヌール、ましろ、ひより、マキ、チャコール博士 | 7 | [通常表情の比較](compare-cast.jpg) |

[みんと・通常表情の大きい比較](compare-normal.jpg)で頭部と全身を確認できます。[透過WebP 17枚](sprites/)は現行素材と同じ寸法・ファイル名です。

髪の仕上がりは画像編集で作り、元の WebP 上で対象の毛束にだけ反映しました。みんとは衣装ごとに通常表情を基準とし、表情による頭の角度や毛束の位置に合わせて補正しています。ヌールのサングラス、マキのオレンジの毛束、みんとの角や羽は意匠として維持しています。

全17枚を現行と並べて目視で確認しました。各ファイルをデコードし、896×1200、アルファ値の全画素一致、編集範囲外のRGB値の全画素一致を照合しました。本編への反映は採用判断後です。

関連 [#4863](https://github.com/haseatsu114514-dot/shisha-game/issues/4863)・[#4887](https://github.com/haseatsu114514-dot/shisha-game/issues/4887)。
