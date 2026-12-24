# 縦画面の店内小物

背景原画に合わせた透過 WebP 25枚と、編集用の Blender 原本11点です。ゲームは現在の縦画面のまま、来店先と台詞に応じて小物を重ねます。店にシーシャ機材を追加しません。写真版とドット絵版には重ねません。

## 配置と切り替え

| 店 | Blender 原本 | 置き場所と切り替え |
| --- | --- | --- |
| ぺぱーみんと | peppermint-flowers | 金縁の受け皿と花器をカウンター左に置きます。 |
| 喫茶こはく | sugar | 昼と夜のテーブルのグラス横にシュガーポットを置きます。窓が画面を占める曇天の原画では表示しません。 |
| 雲窯 東京工房 | kumogama | 預けた品の木箱を最上段の棚に置きます。筒・椀・平で箱の寸法、窯入れ時・同日再訪・翌日以降で下げ札の釉薬見本が変わります。受け取り後は元の棚に戻ります。 |
| KEMURIYA | cookies | ch1_naru_first の18行目、なるが皿を出してから奥の卓上に置きます。 |
| MELTY PUFF | gummies | ch1_ageha_gummy_share の冒頭から19行目までカウンターにグミの瓶を置きます。 |
| EDEN | eden | 奥の壁のランプの下にリンゴの額を3枚と小さなメニューを掛けます。 |
| Smoke & Glory | pizza-closed / pizza-open / pizza-empty | ch3_steve_two_timers の14行目で箱を開き、ch3_outing_steve_visit_b の10行目で空箱にします。lesson_steve_pizza と bond_after_steve_4 は閉じた箱です。 |
| 煙幕 | enmaku | 窓際の小鉢。ch3_outing_enmaku_visit_f の9行目で流しに移り、10行目から湿った鉢と受け皿に変わります。 |
| SHISHARK | shark | 既存の看板の歯と波に立体感を足します。準備中の貼り紙は上端を留め、下端だけが揺れます。動きを減らす設定では止まります。 |

行番号は台本の主列で0から数え、portrait_only の命令を除きます。既存の背景・立ち絵・台詞・セーブ項目はそのままです。

配置は remake/js/looks/vertical/shop-details.js の shopLayout にあります。size は原画の幅と高さ、rect は原画の左上を基準にした x、y、幅、高さです。雨で窓側を映す場合は windowRect を使います。立ち絵の切り替えは talk.js、画像の配置と読み込み失敗時の処理は background-details.js にあります。

## 編集

Git LFS の Shop-Parts.zip を展開してください。各原本は独立して開けます。雲窯の箱はコレクションで形を切り替えます。SHISHARKの貼り紙は本編の準備中の背景から文字を取り出してモデルに内蔵しています。

再生成には Python 3.11、bpy 4.3.0、NumPy 1.26、ImageMagick 7 を使いました。EDEN の文字は DejaVu Serif を曲線に変換しています。既存の編集結果を残すため、スクリプト4本を新しい作業用ディレクトリにコピーし、その中で実行してください。

```sh
python -m pip install bpy==4.3.0 numpy==1.26.4
TARGET=mint python studio.py
TARGET=kiln python studio.py
python shops.py
python bakes.py
python shop_spin.py --backgrounds /path/to/shisha-game/remake/img/backgrounds
```

bakes.py と shops.py は作業用ディレクトリに、studio.py と shop_spin.py は web/ に WebP を出力します。ゲームへの反映先は remake/img/atelier/shops/ です。貼り紙だけは横に24コマを並べた画像で、再生時間は3.6秒です。
