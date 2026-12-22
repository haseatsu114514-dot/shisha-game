# 過去の制作画像を毎回参照する

> 2026-11-02：画風の言葉と生成用の英文は [docs/portrait_standard.md](../../../../docs/portrait_standard.md) 3節が正本。渡す参照画像は同6節の4枚。下の「fine pixel-art grain」の英文と「何を合わせるか」の表は制作当時の記録で、新しい生成には使わない。画像の一覧・比較ビューアーは引き続き使える。

2026-10-08の採用更新：はじめ・アダム・なる・博士のv1各5表情と、サメちゃんの最新青インナー6ポーズをオーナー「新立ち絵や背景は一旦採用」で本編へ採用。対象5グループは `approved` に更新済み。[最新の制作記録](review-status.md)と[採用記録](../../../../asset_sources/adoptions/ch1-art-20261008/README.md)を参照。以下のpending・未採用は過去時点の履歴。

2026-10-07の最新追加：はじめv1・アダムv1に続き、なるv1・チャコール博士v1の確認用5表情を加え、[一覧](style-references.json)は23グループ96画像。新しい4セットはpending。同じ確認用PR #201に保存。生成元と896×1200の5枚ずつ、[制作記録](review-status.md)、各 `asset_sources/portraits/<id>-remaster-v1/generation.json` を参照する。博士の5枚目は既存の `evil`＝光る眼鏡の邪悪な含み笑い。アダムの内部初案2枚は履歴として保存し、採用済み画風には加えない。以下の人数・状態の説明は以前の制作時点の履歴。


対象キャラの元絵と、これまで制作した画像を毎回実際に見る。画質と質感は文章だけでは引き継がない。

## 画像一覧と比較

- [全画像の一覧](style-references.json)：初期15枚からの制作・採用履歴。以下のセット数・確認待ち状態・v11の指定は当時の記録で、現在の採用状態は現行runtime、制作記録と対象Issue/PRで確認する。
- [比較ビューアー](style-gallery.html)：全画像の縮小一覧、1倍／2倍の原寸表示、白／暗い背景の切り替え。
- 初期の採用済み基準コミット：`cd76b8cf640bca11bf3b6afe2420484823247505`。

ビューアーはリポジトリのルートで `python3 -m http.server 8765 --bind 127.0.0.1` を起動し、
`http://127.0.0.1:8765/.claude/skills/character-portrait-remaster/references/style-gallery.html` を開く。
ファイルを直接開くとJSONを読み込めないブラウザがある。

画像一覧の `path` はこのディレクトリからの相対パス。全画像を目視したうえで、各セットの代表画像の顔・髪・服・縁を原寸で確認する。
ビューアーが使えない場合も、画像表示ツールでPNGを開き、必要な部分はブラウザ等の拡大表示で確認する。
透過の縁は白と暗い背景の両方で見る。ビューアーの2倍表示は補間なしで、保存元の画素は変えない。

## 何を合わせるか

| 見る箇所 | 揃える点 |
|---|---|
| 顔・目 | 小さな線やハイライトの鮮明さ、陰影の細かさ、顔の描き込みの密度 |
| 髪 | 細かなドットの粒度、ハイライトの段階、束と輪郭のシャープさ |
| 服・小物 | 布と金属の塗り分け、細部の密度、丁寧な陰影による高級感 |
| 輪郭・透過 | 線の太さ、ぼやけの有無、細い髪の残り方、色付きの縁や背景残り |
| 全身 | 顔と服で質感が揃っているか、表情ごとの品質と頭身が揃っているか |

意図された細かな高解像度ドット絵調を保つ。縮小でドットが見えなくなっても、滑らかな塗りへ寄せない。
2倍表示で見るドットの大きさと、1倍表示での完成度を両方確認する。
サメちゃんの基本4差分v2は2026-10-03、追加5枚目v3は2026-10-04に採用。[5表情比較](samechan-five-review.html)で本人と初期基準を確認する。

旧デザインのつむぎ（茶色のボブ・紫パーカー）と凛想（白シャツをとめた姿）の画像と生成記録は、2026-12-22 オーナー指示「もう使わないので消していい」で削除した。必要なら Git の履歴から見る。今の見た目は `assets/sprites/character_variants/new/tsumugi/`・`new/rio/` を参照する。

ましろv1の基本5表情は[生成元](mashiro-v1-sheet.png)・[生成記録](mashiro-generation.json)・[5表情の顔比較](mashiro-v1-faces-preview.png)・[共通画風との原寸比較](mashiro-v1-style-comparison.png)。元の二つの三つ編み・眠たげな黄金色の目・衣装を維持。5枚目は元の `sad` のあくび表情。
あくびを残して立ち寝を6枚目として追加。[追加生成元](mashiro-sleep-v1.png)・[追加生成記録](mashiro-sleep-generation.json)・[6表情の比較](mashiro-six-review.png)・[あくびとの比較](mashiro-sleep-yawn-comparison.png)。当初の採用前記録と、その後の採用指示（要望台帳PRT49）を区別する。

## 生成に必ず実画像を添付する

1. 現行runtimeと対象Issue/PRで確認した採用済みの本人画像をデザインの参照にする。特定の過去版へ固定して後発の採用済み修正を戻さない。
2. 過去の採用済みPNGを最低1枚、通常は2枚、画風の参照として添付する。
   みんと営業姿＋あげはが標準。私服や落ち着いた衣装ではみんと私服も使う。
3. 最大5枚の環境なら、対象キャラに2〜3枚、画風に1〜2枚を割り当てる。
   対象の表情一覧を比較シートにまとめても、画風の参照は鮮明な元のPNGを含める。
4. 次のように役割を明記し、選んだファイルパスも生成プロンプトとともに保存する。

```text
The target character references define this character's identity, face, hair,
clothes, accessories and expressions. The attached previously approved Minto
and Ageha artwork defines the shared rendering quality and texture: refined,
high-resolution fine pixel-art grain, crisp delicate outlines, carefully stepped
shading, detailed hair and fabric, and a premium finish. Match those actual
images closely in rendering style. Preserve the target character's own design.
```

生成後は全身を同じ人物表示サイズで並べて比較し、顔・髪・服は双方の原寸で確認する。
粗いドット、ぼやけ、滑らかすぎる塗り、表情間で違う粒度や切り抜き残りを見つけたら直す。
確認用の比較画像を作る際も、画質の判断には元のPNGを使う。

## 新チャットでの取得と今後の更新

すみさんの[5表情v1](sumi-five-review.png)は通常／笑顔／真剣／驚き／考えるで、元の帽子・四角い眼鏡・ひげ・衣装と46歳の男性らしさを保持した。[生成元・実参照・配置記録](sumi-generation.json)と後発の採用記録（要望台帳PRT49）を読み、当初の確認待ちを現在の状態と取り違えない。新しい未採用案は共通画風の確定基準にしない。

最新mainを取得し、一覧にある画像ファイルをローカルへ用意する。パスだけ読んで生成を始めない。
初期基準のSHA-256が一覧と異なる場合は、その変更履歴を確認する。
意図しない再圧縮や加工があれば、保存した初期基準コミットから元のPNGを取得して比較する。
後から採用された改善版を使う場合も、初期基準への固定参照を消さず履歴を残す。

新しく制作したセットを一覧へ追加する。採用前は `pending`、採用後は `approved` とし、
画像パス・表情名・参照役割・SHA-256・採用元コミットまたはPRを記録する。
ビューアーは一覧から表示するため、一覧の更新で次回も全制作セットを参照できる。
不採用になった案は採用済み基準へ加えない。直前の1人だけを参照して画風を徐々に変えない。

次チャットの依頼文：

> https://github.com/haseatsu114514-dot/shisha-game の character-portrait-remaster スキルを使って、
> 対象Issue/PRで現在の担当・残作業と採用状態を確認し、現行runtimeの本人画像で画風と質感を揃えて。
> 保存済み成果（PRのDONE / TODO）を継続し、過去の制作順・担当分担・確認待ちを現在の指示にしないで。
