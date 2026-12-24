# 水煙前線 -EN:CODE-　店内と小道具の制作資料

Blender 4.3 で制作した縦画面用の素材です。ゲームは必要な場面で WebP と無音の MP4 を読み込みます。プレイに Blender は不要です。

## ゲーム内で見る

* 冒頭の tonari では夕方の店内からトルコランプと煙に寄ります。店内は時刻と雨に合わせて切り替わり、会話中は話者にピントが合います。入店時には6店それぞれの看板が映ります。
* 日常の「手帳」から「自室の机」を開くと、第1章、第2〜4章、第5章で机の上が変わります。「持ち物」の「機材と贈り物のケース」には現在の装備4枠と、交流で受け取ったマウスピース19枠を重ねます。
* 人物の持ち物は台詞に合わせて映ります。例えば、つむぎが窓際で猫の隣に煙を描き足す場面で、ひびの入ったタブレットが見えます。
* 縦の会話に入る手元のカットは remake/js/looks/vertical/object-cuts.js の会話IDと行番号で指定します。番号は既読と同じく0から始まり、portrait_only の行を除きます。台詞の順番を変えた場合は対応する場面も確認してください。一枚絵や図解、会話の帯が出ている間はそちらが優先されます。

## 背景の一部を編集する

自室のローテーブル、鉄の煙の壁計器、クラブSEAMのミラーボール、ひよりとの食事で使う丼は、別の `Background-Parts.zip` に収録しています。配置や台本との対応は [背景の部分合成](parts/README.md) にあります。

ぺぱーみんと、喫茶こはく、雲窯を含む8店の小物と、13か所の照明に使う原本6点は `Shop-Parts.zip` に収録しています。[縦画面の店内小物](shops/README.md) に各店での表示条件と再制作手順があります。

## 編集用の原本

Git LFS にある `Blender-Models.zip` を作業用の別フォルダに展開してください。各 .blend はカメラ、造形と素材を含みます。テンキーの 0 でカメラから確認できます。

| フォルダ | 原本 | 内容 |
| --- | ---: | --- |
| room | 2 | tonari と自室の机。時間帯や光源、机の上の品を変えて12枚を書き出します |
| personal | 17 | 8人の私物、仕事道具、ケース、SHISHA-9000。対応表は personal/README.md にあります |
| places | 11 | 6店の看板。4都市の模型と6人を並べたフィギュアの5原本は制作資料のみで、ゲームに読み込みません |
| motion | 7 | 吊り札、氷、車窓、手帳、LIME、レシート、投票。タイムラインの1〜19フレームを使用します |

## 再生成

原本を編集した場合、生成スクリプトによる再作成ではその変更が失われます。スクリプトは別の書き出し用フォルダで実行してください。

* 店と机は room/interiors.py 冒頭のコマンド、人物の私物は personal/README.md を参照してください。ノイズ除去には OpenImageDenoise が使える Blender または公式 bpy 4.3.0 を使います。
* 看板、ジオラマ、フィギュアの生成には Linux の fonts-urw-base35 と fonts-noto-cjk が必要です。文字は原本に図形として保存しています。places で `blender -b -t 2 --python make_places.py -- signs` を実行すると、その隣の blend と web に出力します。
* 店、机と短い動作で使用した DejaVu の利用条件は DejaVu-LICENSE.txt に収録しています。
* 動画の再生成には Blender 4.3、公式 bpy 4.3.0、FFmpeg、Python 3.11 を使います。氷は屈折を含めて描画時に、ほかの6本は描画後にノイズを除去します。次の例では、この README と同じ場所から作業用の build に出力します。煙の計算には NumPy、SciPy、Pillow が必要です。

```sh
python motion/motion.py -- build ice
blender -b -t 2 --python-exit-code 1 -P motion/motion.py -- build page phone receipt sign train vote
python motion/denoise.py -- build page phone receipt sign train vote
cp -r build/frames/ice build/clean/frames/
python motion/pack.py build/clean build/remake
python motion/haze.py build/remake/img/atelier
```

動画は1本約1.25秒。端末で動きを減らす設定を使う場合や再生できない場合は静止画を表示します。開店時の灯りは同じカメラで撮った4段階の明かりを順に重ねます。煙は二次元で流れを計算した透過アニメーションです。灰と水面の反射はゲーム内で炭を取る動作と台の提供に同期します。
