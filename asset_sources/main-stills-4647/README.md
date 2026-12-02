# 本編スチルの原画（#4647）

第2章のあげはの「県大会の控室」を基準に、Grok版ヒロインスチルのくっきりした輪郭線と暖かいセル塗りで揃えた。あげははオーナーが確認した原画をそのまま収録。場面・人物・衣装は 2026-12-02 の main `ecebcbfe1` を参照した。

| 原画 | 台本・表示位置 | 対応 |
|---|---|---|
| [つむぎの下描き](originals/cg_ch1_tsumugi_sketch_wip.png) | `ch1_tsumugi / ch1_tsumugi_work_in_progress` | 旧横絵を縦に再構成。葉耳の猫、鉛筆線、色見本を一緒に読める大きさにした |
| [味が遠のく夜](originals/cg_ch2_taste_distant.png) | `ch2_main / ch2_slump_taste` の鞄を置いてから手が止まるところ | 新規。手と鞄の間に隙間を残し、冒頭の煙のモーションと使い分ける |
| [県大会の控室](originals/cg_ch2_ageha_tournament_lobby.png) | `ch2_tournament / ch2_tournament_lobby` の撮影音から、鞄を握る指の描写まで | オーナー確認済みの縦試作。スマホ、顔、反対側の手を上半分に配置 |
| [ダブルアップル](originals/cg_mashiro_double_apple.png) | `ch3_double_apple / ch3_double_apple_incident` のホースを渡すところ | 縦版の差し替え候補。青灰の腰壁、黒い照明、窓、階段、丸い卓をmukaiの背景に合わせた。ホースは画角外へ抜ける |
| [龍の煙](originals/cg_ch4_dragon_smoke.png) | `ch4_main / ch4_wang_reception` の龍の煙モーション | 旧横絵の縦版。王煙楼を作業台の横に立たせ、両足と台を同じ舞台床に置いた。A案をここに置き、B・C案は選別ページに掲載 |
| [十五年前の一杯の水](originals/cg_ch4_young_sumi_water_wide.png) | `ch4_main / ch4_ending` の「注文より先に、水が置かれた」 | 横画面のみ差し替え候補。採用済み縦版に合わせて帽子を外し、ひげを若い頃の薄い無精ひげにした |
| [黒板の葉耳猫](originals/cg_ch5_tsumugi_chalkboard.png) | `ch5_main / ch5_tsumugi_full_house` の翌朝の黒板 | 既存試作を再構成。店先、つむぎの顔、チョークと猫を会話帯の上に配置 |
| [引き継ぎノート](originals/cg_ch5_shop_handoff_notebook.png) | `ch5_main / ch5_shop_hands` のノートを出して引き出しへ戻すところ | 新規。閉店後の灯り一つと、途中まで書いたノート |
| [勝負のない日のお茶](originals/cg_ch5_mashiro_tea_visit.png) | `ch5_main / ch5_free_mashiro_visit` の紙袋を渡すところ | 新規。昼のtonari入口で、ましろが紙袋を置いて帰るまで |

原画は当初の縦8枚が1024×1536、若いスミさんの横版が1672×941。390×844相当の会話帯を重ねた確認用画面で、表情と物語を伝える手元の位置を確認した。表示接続の条件・ギャラリー・実ゲームの再生検証は [#4647](https://github.com/haseatsu114514-dot/shisha-game/issues/4647) を参照。

## 龍の煙の機材

- 人物は `master_hookah` の新版立ち絵を参照。
- 場面は第4章の前夜祭。完成した一台を吸った直後。
- 台は細い黄銅色のステムと透明ベース。水はベース下部。
- ハガルは小型陶器。低い金属HMDを載せ、外から炭が見えない蓋を一つ付けた。
- 小さい角炭2個はHMD内。
- 一本のホースはステム側面から卓に落ち、右手の硬い金色のハンドルへつながる。
- 吸い口はハンドルの先端。煙は下ろしたハンドルではなく口元から出る。
- 正面から見た縦の舞台構図で人物と台を同じ奥行きに置く。受け皿とガラスベースまで画角内。機材の形と使用時の持ち方は `siryou` の写真で確認した。

## 縦画面の棚卸しと選別

[選別ページ](selection/index.html) は、リポジトリのチェックアウトから開くと横の元絵と縦のA・B・Cを比較できる。チェックした案はブラウザ内に保存し、選別結果をコピーできる。「会話帯・演出の寄り」で、第1章は会話帯、第4章は1.07倍の寄りを確認できる。

調査時点の main `adc83da30` の `show_cg` とモーションの直接参照を画像の目録・ファイルツリーと照合。収集用チェキとプリクラを除いた物語スチルは93点。縦素材の実ファイル91点も確認し、1024×1536が83点、720×1280が8点だった。

- **横版のみの2点**。第1章の「つむぎの下描き」と第4章の「龍の煙」。両場面に1024×1536の3案を用意。下描きは紙の傾きと色見本、龍は同じ縮尺・位置関係の中で煙の巻き方や台の写りを変えた。
- **縦画像あり・本編の縦表示リストに未登録の12点**。`cg_ageha_lover_aan`、`cg_ageha_lover_backhug`、`cg_ageha_shaky_hand`、`cg_hiyori_lover_shoulder`、`cg_hiyori_lover_stool`、`cg_mashiro_lover_lap`、`cg_minto_lover_balcony`、`cg_minto_lover_wall`、`cg_noor_lover_hose`、`cg_noor_lover_tumble`、`cg_samechan_lover_cinema`、`cg_tsumugi_lover_rain`。この範囲は既存の縦素材を登録する作業。
- **縮小した縦表示で見直し候補**。第5章の「今日は時間、あるから」は膝のホースが会話帯の近く、第1章「葉耳の猫の完成画」はタブレット内の絵が小さく、台詞を重ねた実機で確認したい。店の背景は、今回の候補とtonariの昼夜、mukai、前夜祭の舞台を並べた。tonariの入口付近は台本から補った構図。

## つむぎが見せる別の絵

| 縦原画 | 台本 | 絵の内容 |
|---|---|---|
| [苔の羽の鳥と、角に森のある鹿](originals/cg_ch1_tsumugi_portfolio.png) | `ch1_tsumugi / ch1_tsumugi_third` の投稿画面を開く行 | 雨の鳥は墨と青緑の淡彩、鹿は土色と緑の色鉛筆。いつもの猫は小さいサムネイルに置いた |
| [窓の光、グラス、働く手](originals/cg_ch1_tsumugi_tonari_notes.png) | `ch1_tsumugi / ch1_tsumugi_fourth` のtonariのスケッチを見せる所 | 実際に観察した店の光と手を鉛筆で描いた画面。右下ははじめが静かに炭を置く手 |
| [ドバイの空と小さな人影](originals/cg_ch4_tsumugi_dubai_sky.png) | `ch4_tsumugi_dubai / ch4_tsumugi_dubai_girlfriend` のページの隅を指でたどる行 | 空を主役にしたガッシュ風の旅の絵。右下に階段を下りるはじめ。友人版には雲と葉耳の猫の描写があるため、恋人版の挿入候補 |

第1章の葉耳の猫の下描き・完成画と、黒板の猫は物語で同じモチーフが続く。別の作品を見せる上の3場面は、それぞれ別の画材と題材が見える。
