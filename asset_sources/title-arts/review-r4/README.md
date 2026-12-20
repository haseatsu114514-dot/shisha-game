# 水煙前線　タイトルアート第4稿

**比較・引き継ぎ用。10人11枚とも本編未反映。** このブランチの絵は採用決定まで候補として保管する。ファイル名は前の候補との対応用で、本編での表示先を指定するものではない。

[本編のタイトルとメニュー](review/main-ui.png)　[本編の全13場面](review/main-scenes.png)　[今回の3枚](review/changes.png)　[候補11枚](review/illustrations.png)　[タイトルでの見え方](review/titles.png)

[比較用HTMLのZIP](review/compare.zip) を展開して `compare.html` をブラウザで開くと、前の絵、候補、立ち絵、縦のタイトル表示を一度に見られる。端末サイズの切り替えと画像の拡大が可能。画像はすべてファイル内に収録。

## 本編に入っているもの

- #5821 で金の飾り枠・アイコン・火の粉の夜のタイトルに戻した。ギャラリー、アワード、設定、引き継ぎ、確認画面も同じ配色。
- #5841 で `opening` を夜の tonari でスミさんがはじめにコーヒーを淹れる一幕に変更。はじめは無地の黒Tシャツ、黒いパーカー、ネックレスなし。帽子の細い白い煙2本は [採用済みの絵](../encounters/title_art_scene_opening.png) を参照。
- 基準は main の `57dc9b3b`。縦のタイトルは [解放条件と登場人物](../../../remake/js/core/title-art-unlock.js) と [抽選と切り替え](../../../remake/js/scenes/title-art.js) に従う。13場面、登場33枠。セーブなしなら全場面、セーブありなら主人公を除く登場人物全員と出会った場面が対象。個人絵の対応表は公式サイトやミニゲームでも使うため、個人絵の候補と複数人の場面を混同しない。

## 個人絵の候補

全て縦 1122 × 1402。下のリンクが原寸PNG、同名の [WebP](webp/) は表示確認用。次に選ぶときは番号で指定できる。

| 番号 | 人物と場面 | 状況 |
|---|---|---|
| [01](png/tsumugi02.png) | つむぎが夜の tonari で絵を描く | 第4稿。画面を見せず、立ち絵と端末の大きさを比較 |
| [02](png/samechan03.png) | サメちゃんが水族館でぬいぐるみを抱く | 好評、維持 |
| [03](png/hiyori03.png) | ひよりが雨上がりの街を歩く | 好評、維持 |
| [04](png/naru01.png) | なるがパン屋の前でひと口 | 好評、維持 |
| [05](png/sumi01.png) | スミさんが自作の粘土ボウルを拭く | 好評、維持 |
| [06](png/ageha01.png) | あげはが一人でプリクラを撮る | 第4稿。ウインクと顎の下のギャルピ |
| [07](png/mashiro05.png) | ましろが屋上であくびする | 好評、維持 |
| [08](png/rio04.png) | 凛想がネオンの下で傘を差す | 前稿から継続、未決定 |
| [09](png/adam01.png) | アダムが夕日にリンゴを掲げる | 前稿から継続、未決定 |
| [10A](png/minto-window.png) | みんとが開店前の窓辺で一服 | 別案として維持 |
| [10B](png/minto01.png) | みんとがチェキに小さなハートを描く | 第4稿。本人の肩越しから撮った構図 |

## 描き直しの基準

本編の顔、目の形、髪の束と衣装を優先し、線の強弱と2〜3段のセル影を合わせる。昔の仕草を残しつつ、人物ごとに視線、手の動き、画角、光の入り方を変える。一律の粒子や強い光沢、顔を変えてしまう厚塗り、店にない植物や装飾、吸い口を持つ同じ構図の繰り返しを避ける。次回の生成前に最新の [立ち絵の選択処理](../../../remake/js/core/portrait-resolver.js) と実際の表示を再確認する。

- **01**　[通常立ち絵](../../../remake/img/sprites/character_variants/new/tsumugi/chr_tsumugi_normal.webp) と [頭幅をそろえた比較](review/tsumugi-scale.png)。端末の幅は髪を含む頭幅の約半分、高さは約7割。背面右上のレンズとひび、左上・中央左の剥がれ、斜め傷は [A2の原画](../../character-intros/graphic-20261031/replacements/2026-12-20-tsumugi/tsumugi.png) も参照。本人が画面を見てペンを走らせる。画面や描いた絵は見せない。背景は [夜の tonari](../../../remake/img/backgrounds/bg_tonari_inside_night.webp)。
- **06**　[現行立ち絵](../../../remake/img/sprites/character_variants/new/handdrawn/ageha/chr_ageha_normal.webp)、[ギャルピ伝授](../../../remake/img/cgs/cg_purikura_ageha_gyarupi.webp)、[本編のブース](../../../remake/img/ui/title_arts/title_art_scene_booth.webp) を参照。画面左にピンク、右に白のクマ飾り。撮影中の一瞬で、店内やシーシャは出さない。
- **10B**　[現行立ち絵](../../../remake/img/sprites/character_variants/new/handdrawn/minto/chr_minto_normal.webp)、[本編のチェキ](../../../remake/img/cgs/portrait/cg_minto_cheki.webp)、[ぺぱーみんと](../../../remake/img/backgrounds/peppermint.webp) を参照。チェキはカード大。写真の頭を本人の奥、太い白い余白とハートの下端を手前に向ける。客に差し出す場面から、書き込む最中に変更。
- **10A**　[提供画面の見本](review/minto-served.png) はステンレス削り出しの台、氷晶シリコンボウル、ロートスプラスHMD。機材を描く場合は [機材資料](../../../docs/shisha_reference.md) と `remake/img/ui/served/` の該当する台・ホース・ボウル・HMDを照合する。
- [旧案の保管場所](previous/) には第3稿で変更前の3枚と初期の「つむぎの川辺」「閉店後のみんと」を収録。初期案は仕草と雰囲気の参考。現在の11枚とは別に管理する。

## 検品範囲

[小さい縦画面の3枚](review/changes-titles.png) と [縦390×844の一覧](review/titles.png) はタイトルに候補を仮表示した確認用の画像。縦390×844で5項目、320×568で6項目を検証した。候補だけに仮の表示位置を設定したため、採用時はロゴと手元の位置を実装側で再確認する。第4稿の変更は01・06・10Bの3枚で、残り8枚は第3稿と原画・WebP・両サイズのプレビューが同一。ゲームのコード、配信画像、解放条件、セーブに変更なし。
