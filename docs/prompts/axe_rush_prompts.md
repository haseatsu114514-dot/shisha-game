# 斧投げ（AXE RUSH）の構えの絵 — Codex用依頼文

オーナー「このカット腕の持ち方が変」「合成感強い　再生成してもいいかも」「編集で直したのは再生成いりそう」（2026-12-25・AXV03）。
構えの右腕に左手のこぶしが付いていた。もとの絵を編集して直す案は合成に見えたため不採用。体・手・斧を1枚の絵として描き直す。

- 対象は4枚。相手選びの正面2枚と、対戦の後ろ姿2枚（ひより・アダム）。マキと主人公の手は点検して問題なし。
- 1回の生成で1枚。添付の `axe-reference.png` は、ゲーム画面の斧を切り出したもの（チャットで渡す）。
- 受け取ったら、背景を抜いて `remake/axe-rush/` に入れる。構えの斧は絵に含まれるので、`arms.js` の `drawFeatured`・`drawBack` は構えのとき斧を重ねない形に変える。投げた後に飛ぶ斧は今までどおりコードが描く。

```
斧投げミニゲームで使う絵を4枚、新しく描いてください。1回の生成で1枚ずつ作り、1/4 から順に見せてください。
今の絵は、完成した人物に手や斧を後から重ねているため、合成に見えます。
既存の絵への貼り足しや部分修正ではなく、体・手・斧を最初から1枚の絵として描いてください。
保存先は asset_sources/axe-rush/ready-20261225/ です。commit・push はしないでください。

=== 4枚共通 ===

■ 画風（この英文に従う）
STYLE STANDARD (shisha-game cast): draw this character in the same artist's hand as the approved Minto, Ageha and Rio sprites. Japanese 2D visual-novel game art; confident dark outlines, slightly heavier on the outer silhouette and thinner inside; flat local colors with two to three clearly shaped cel-shadow steps; highlights only as a few deliberate bands on the hair and small catchlights in the eyes. No skin gloss, no airbrush gradients, no rim light or glow, no photographic texture, no pore or fabric micro-detail, no dense ornamental noise, no hundreds of thin hair strands. Limited palette: hair and skin plus three or four main colors. Keep this character's own eye, brow, nose and mouth shapes and natural age and gender differences; do not drift toward a generic AI pretty face.
HEAD-TO-BODY STANDARD: the head from the top of the hair (not counting hats, hoods or ornaments) to the chin must be about one seventh of the full height from the top of the hair to the shoe soles (about 7 heads tall).

■ 毎回渡す参照（中身がLFSのポインタなら、必要な1枚だけ git lfs pull --include= で取得）
・画風の目標だけ: assets/sprites/character_variants/new/minto/chr_minto_normal.png
・画風の目標だけ: assets/sprites/character_variants/new/ageha/chr_ageha_normal.png
・斧の形と色だけ: 添付 axe-reference.png（CG風の塗りと背景は写さない）
このほかの参照は、各枚の指示に書く。

■ 斧
・片手で投げる小ぶりの斧を1本。全長は、その人物の頭のてっぺんからあごまでの約1.3倍
・頭は濃い紺灰色の鉄。刃は1つだけで銀色、反対側は平らな背
・柄はオレンジ寄りの木に濃い紫の巻き革と金色の細い帯。下端は木の色で少し広がる
・輪郭線の太さと色、影の段数、光の向きを人物と完全にそろえる。斧だけ金属CGのような細かいグラデーションにしない

■ 握り方（いちばん大事）
・斧を持つのは本人の右手だけ。左手は斧に触れない
・柄の下から3分の1あたりを握る。柄は手のひらの中を通り、こぶしの上と下で一直線につながって見える
・指は柄の太さに合わせて曲がり、柄に指の影が落ちる。手首は斧の重さを支える自然な角度

■ 画像の仕様
・背景は単色のマゼンタ #FF00FF。床の影、背景、煙、光の演出は描かない
・文字、ロゴ、数字、透かし、枠は入れない

■ 描き終えたら確認し、1つでも違えば描き直す
・各人物の腕は2本、指は片手5本。斧を持つ手が右手として正しい向きか
・柄がこぶしの上下でずれたり、途切れたりしていないか
・斧や腕だけ別の絵に見えないか
・顔・髪・体格・衣装が、参照の本人と同じ人物に見えるか

--- 1/4: hiyori-front.png ---
泡沫ひより、25歳の会社員の女性。正面の全身。
・本人の参照: assets/sprites/character_variants/new/hiyori/chr_hiyori_axe_shout.png（顔・髪・体格・衣装・色・表情を合わせる）
・頭身の目標だけ: assets/sprites/character_variants/new/rio/chr_rio_normal.png（顔・髪・体格・衣装は写さない）
・赤みのあるピンクブラウンの高いポニーテール、軽い前髪、明るい茶色の瞳。アイボリーの小さな立ち襟、フレンチスリーブのレースブラウス、黒いスラックス、黒いローファー、参照の耳飾り
・斧投げが楽しくて仕方がない、元気いっぱいの大きな笑顔で声を上げている。怒りや敵意には見せない
・体はほぼ正面。右ひじを曲げて上げ、右のこぶし（画面では左側）は肩から頬の高さ。斧の頭はこぶしより上。左腕は自然に下ろして軽く握る
・手の見え方: 右手の甲と、柄に巻きついた4本の指が見える側に来る。親指は柄の裏から回り、先だけ見えるか隠れる
・刃は画面の左（体の外側）へ向ける。髪・顔・斧が重なって隠れない
・縦長、1536x2048以上。頭から靴まで人物の高さ1300px以上。人物も斧も端で切らず、周囲に余白を取る

--- 2/4: adam-front.png ---
アダム、28歳の男性。正面の全身。
・本人の参照: assets/sprites/character_variants/new/adam/chr_adam_normal.png（顔・髪・体格・衣装・色・表情を合わせる）
・頭身の目標だけ: assets/sprites/character_variants/new/hajime/chr_hajime_normal.png（顔・髪・体格・衣装は写さない）
・髪は、正面から見て画面の左が赤いリンゴ色、右が緑のリンゴ色。青にしない。左右を逆にしない
・白い半袖Tシャツ、黒い腰エプロンと黒いズボン、靴は参照のとおり
・落ち着いた真剣な表情。怒鳴らない
・体はほぼ正面。右ひじを曲げて上げ、右のこぶし（画面では左側）は肩から頬の高さ。斧はほぼ垂直で、頭はこぶしより上。左腕は自然に下ろす
・上げた腕の太さは、下ろした左腕と同じ。袖は腕の動きに合わせて自然に引かれ、肩とつながる
・手の見え方、刃の向き、画像サイズ、余白は 1/4 と同じ

--- 3/4: hiyori-back.png ---
泡沫ひよりの後ろ姿を2つ、横に並べて1枚に描く。左が「構え」、右が「投げた直後」。
・配置、人物の大きさ、切り取り位置、体・髪・衣装の参照: remake/axe-rush/hiyori-back.webp（左の絵の右手は向きが間違っているので写さない）
・1/4 で完成した絵も、同じ人物・同じ画風の参照にする
・左「構え」: 的のほうを向いて立つ背中。右ひじを曲げ、画面の右側で斧を振りかぶる。刃は的のある奥へ向け、自分の頭には向けない。左腕の姿勢は参照のとおり
・構えの手の見え方: 後ろから見た右手。親指が柄の手前を右から左へ回り、4本の指の先が柄の左側に見え、手の甲は右側に来る
・右「投げた直後」: 右腕を画面の右上へ伸ばし、手を開いている。斧は描かない
・2つは同じ人物、同じ縮尺、同じ衣装。左の斧と右の人物の髪は重ねず、間にマゼンタの隙間を空ける
・横長 3:2、3072x2048（出せなければ1536x1024）。足元は参照と同じ位置で切ってよい。頭・髪・手・斧は端で切らない

--- 4/4: adam-back.png ---
アダムの後ろ姿を2つ、横に並べて1枚に描く。左が「構え」、右が「投げた直後」。
・配置、人物の大きさ、切り取り位置、体・髪・衣装の参照: remake/axe-rush/adam-back.webp（左の絵の右手は向きが間違っているので写さない）
・2/4 で完成した絵も、同じ人物・同じ画風の参照にする
・髪は、後ろから見て画面の左が緑、右が赤。正面とは画面上の左右が逆になるのが正しい
・左「構え」: 的のほうを向いて立つ背中。右ひじを曲げ、画面の右側で斧を振りかぶる。刃は的のある奥へ向け、自分の頭には向けない。左腕は自然に下ろす
・構えの手の見え方、右「投げた直後」、並べ方、画像サイズは 3/4 と同じ
```
