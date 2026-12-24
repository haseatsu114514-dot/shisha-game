# 縦画面の店内小物と照明

8店の小物用に透過 WebP 22枚、13か所の照明用に WebP 6枚を使います。編集用の Blender 原本は小物8点と照明6点です。ゲームは現在の縦画面のまま、来店先と台詞に応じて小物を重ねます。店にシーシャ機材を追加しません。写真版とドット絵版には重ねません。

## 配置と切り替え

| 店 | Blender 原本 | 置き場所と切り替え |
| --- | --- | --- |
| ぺぱーみんと | peppermint-flowers | カウンターの左に花器を置き、大理石に落ちる影を薄く残します。 |
| 喫茶こはく | sugar | 昼と夜のテーブルのグラス横にシュガーポットを置きます。窓が画面を占める曇天の原画では表示しません。 |
| 雲窯 東京工房 | kumogama | 預けた品の木箱を最上段の棚に置きます。筒・椀・平で箱の寸法、窯入れ時・同日再訪・翌日以降で下げ札の釉薬見本が変わります。受け取り後は元の棚に戻ります。 |
| KEMURIYA | cookies | ch1_naru_first の18行目、なるが皿を出してから奥の卓上に置きます。俯角7.5度で、皿の縁が天板に収まるようにしています。 |
| MELTY PUFF | gummies | ch1_ageha_gummy_share の冒頭から19行目までカウンターにグミの瓶を置きます。 |
| EDEN | eden | 奥の壁のランプの下にリンゴの額を3枚掛けます。 |
| 煙幕 | enmaku | 窓際の小鉢。ch3_outing_enmaku_visit_f の9行目で流しに移り、10行目から湿った鉢と受け皿に変わります。 |
| SHISHARK | shark | 既存の看板の歯と波に立体感を足します。準備中の貼り紙は上端を留め、下端だけが揺れます。動きを減らす設定では止まります。 |

行番号は台本の主列で0から数え、portrait_only の命令を除きます。既存の背景・立ち絵・台詞・セーブ項目はそのままです。

配置は remake/js/looks/vertical/shop-details.js の shopLayout にあります。size は原画の幅と高さ、rect は原画の左上を基準にした x、y、幅、高さです。雨で窓側を映す場合は windowRect を使います。立ち絵の切り替えは talk.js、画像の配置と読み込み失敗時の処理は background-details.js にあります。

## 店の灯り

昼夜差分を含む17枚の原画で、描かれた電球の発光部に光を重ねます。雨で画角が移っても座標は原画に固定します。雲窯など、縦画面で光源が見えない背景はそのままです。Smoke & Glory は窯の見える原画を保ち、ペンダントと窓側の丸い電球だけに光を重ねます。

| Blender 原本（lamps/） | 用途 |
| --- | --- |
| tungsten | KEMURIYA、喫茶こはく、ドバイの路地裏カフェの電球。ガラス越しに巻いたフィラメントを映します。 |
| opal | ぺぱーみんと、MELTY PUFF、喫茶こはく、EDEN、Smoke & Glory、SHISHARKの乳白ガラスや飾り灯の中心。 |
| reflector | 鉄の煙、ラーメン店、Smoke & Gloryの金属シェード。内側とその下の反射光。 |
| lantern | EDEN、東京の隠れ家、龍々水煙館にあるランタンや提灯の内側。 |
| aqua、violet | クラブSEAMの青と紫の照明。ミラーボールとは別に光量が変わります。 |

照明画像は黒地に光だけを描いた素材です。縦画面の `shop-lights.js` に原画上の中心、発光部の幅と光の強さを設定し、`look-vertical.css` のスクリーン合成で原画を透かします。Blenderでカメラの正投影スケールを変えた場合は、同じ値を `field` に指定します。

電球の位置を固定し、発光部とその周囲のにじみを一緒に明暗させます。金属の傘は下側に光が広がります。通常は4.8〜6.36秒、クラブは3.8秒で一巡します。OSの視差効果を減らす設定とゲームの揺れ軽減設定では明るさを固定します。読み込み失敗時には該当する光だけが消えます。

## 編集

Git LFS の Shop-Parts.zip を展開してください。各原本は独立して開けます。雲窯の箱はコレクションで形を切り替えます。SHISHARKの貼り紙は本編の準備中の背景から文字を取り出してモデルに内蔵しています。

再生成には Python 3.11、bpy 4.3.0、NumPy 1.26、ImageMagick 7 を使いました。既存の編集結果を残すため、スクリプト5本を新しい作業用ディレクトリにコピーし、その中で実行してください。

```sh
python -m pip install bpy==4.3.0 numpy==1.26.4
TARGET=mint python studio.py
TARGET=kiln python studio.py
python shops.py
python bakes.py
python lamps.py
python shop_spin.py --backgrounds /path/to/shisha-game/remake/img/backgrounds
```

bakes.py と shops.py は作業用ディレクトリに、studio.py と shop_spin.py は web/ に WebP を出力します。小物の反映先は remake/img/atelier/shops/ です。lamps.py が作業用ディレクトリに出力する照明用の6枚は remake/img/atelier/lamps/ に置きます。貼り紙だけは横に24コマを並べた画像で、再生時間は3.6秒です。
