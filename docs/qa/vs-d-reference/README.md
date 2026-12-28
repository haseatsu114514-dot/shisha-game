# 水煙VS　タイトルと選手選択の参照資料

[実装PR #6415](https://github.com/haseatsu114514-dot/shisha-game/pull/6415) の見本。ここは参照専用ブランチ `codex/vs-d-reference`。**このブランチはマージしない。** 実装は `codex/vs-d-ui-portraits` の [f5e44648](https://github.com/haseatsu114514-dot/shisha-game/commit/f5e446481f6f423af2bbadfe7f89ff045ebbf32f) に分離。採否とmainへの反映は区別し、最新のマージ状態はPRで確認する。

[3画面の一覧](vs-d-overview.png)　／　[変更前後](vs-d-before-after.png)　／　[選手6人の比較](vs-d-cast.png)　／　[小画面とPC](vs-d-devices.png)

## 実画面と参照範囲

| 画面 | 390×844の原寸画像 | 見るところ |
|---|---|---|
| タイトル | [水煙VS](screens/final-m-title.png) ・ [再開注記](screens/final-m-resume.png) | 四隅の4人、台の奥の博士、前面のロゴ、黄色の主操作と紫の対戦モード。台は従来の仮表示 |
| ストーリーモード | [対戦相手を選べ](screens/after-m-pick-ageha.png) | 2×2の札。あげはの顔と名前帯の間隔、選択枠、審査員と「勝負」 |
| 対戦モード | [選手選択](screens/after-m-duel-ageha.png) ・ [反対席](screens/after-m-duel-dr_charcoal.png) | 左右の大きな選手、中央のVS、下の6人、1Pのピンク・2Pの黄、矢印と文字による選択表示 |
| 補助資料 | [なるとの会話](screens/after-m-story.png) ・ [機材を選べ](screens/after-m-gear.png) ・ [水入れ](screens/after-m-water.png) | 長文・小ボタンと見出しの区別。ストーリー側での確認で、機材の絵や水入れの再設計は対象外 |

`screens/` の `-m-` を `-s-` に替えると320×568、`-p-` なら1280×720のPC全体。`after-m-pick.png` はなる、末尾 `-ageha`、`-adam`、`-minto` は他の選択例。`after-m-duel.png` ははじめ／なる、末尾 `-ageha` はあげは／アダム、`-minto` はみんと／博士、`-dr_charcoal` は博士／あげは、`-naru` はなる／はじめ、`-adam` はアダム／みんと。

UI照合の基準は実装PRの画面で、この資料を別ブランチへ適用する必要はない。今回の「対戦」は試合前の選手選択。試合中、通信待機、投票・審査、勝敗画面、決勝戦のこの調整版の画像は収録していない。別担当の比較資料と混同したり、未撮影の場面を決定済みとして補ったりしない。

## 採用差分と既存の意匠

- **採用した書体D**　タイトル「ストーリーモード」「対戦モード」、ストーリー「対戦相手を選べ」「勝負」、対戦「選手選択」「勝負開始」、機材「機材を選べ」で実描画を確認。読み込み成功後だけ、同梱済み `assets/fonts/DotGothic16-Regular.woff2` を `Suien Dot` 400として使用する。`remake/css/base.css` の `--font-dot` は `var(--font)` にフォールバック。本文と注記はゴシック系、会話の名前は明朝、選択札の英字店名や撃破数はBarlow Condensed。会話のLOG、AUTO、早送り、設定は縮小後12px以上。未採用のA〜Cは含まない。
- **今回の配置**　顔を寄せ、帽子や髪飾りごとの余白を補正。あげはを両モードで上げた。タイトルは既存の `remake/img/ui/versus/dot/dr_charcoal_serious.webp` を `.sv-sides::before` に表示し、台の両側に眼鏡を出す。黒紫の背景、斜めのパネル、網点、細い金の区切り、強い見出しと読みやすい本文の使い分けを参考にする。
- **mainにあったもの**　#6294・#6334 のモード入口と選手選択、#6399 の紫の夜景・ロゴ・炭火と煙、#6403 の選手6人のドット立ち絵33枚、#6405 の先読みと操作案内。基調色は `#120a29`、`#3a206b`、`#e7ddff`。1Pは `#ff6998`、2Pは `#ffdb5d`。
- **実装を読む入口**　`remake/versus.html` と `remake/js/versus/entry.js`。`remake/css/` の `versus-midnight.css` が配色と書体、`versus-title.css` がタイトル、`versus-ember.css` が相手札、`versus-duel.css` が両席と小アイコン、`versus-story.css` が会話操作列。このCSS 5ファイルと `entry.js` だけが #6415 の変更。立ち絵、機材、セーブ、会話本文や本編のコードを含めていない。

## 併走作業の境界

| リモート | 状態と取り扱い |
|---|---|
| [#6412](https://github.com/haseatsu114514-dot/shisha-game/pull/6412) `089865134` | 別担当の作業中・ゲスト立ち絵。44ファイルと #6415 の6ファイルに重複なし。仮統合でも衝突なし。#6078 との扱いは担当側に残す |
| [codex/vs-dot-title](https://github.com/haseatsu114514-dot/shisha-game/tree/codex/vs-dot-title/docs/qa/vs-dot/title) | `8da285215` が担当側の基本案（タヌキッシュリッドの台と薄い影）、`b12fe641` は大きな影・動く熱源の比較専用。両方が #6415 の `versus-title.css` の同じ擬似要素と競合。どちらも丸ごと取り込まない |
| [#6414](https://github.com/haseatsu114514-dot/shisha-game/issues/6414) | [担当側の台だけを取り出す手順](https://github.com/haseatsu114514-dot/shisha-game/issues/6414#issuecomment-8151702371) を参照。4ファイルに絞った差分の適用チェックはf5e44648で成功。未適用。素材は基本案の `remake/img/ui/versus/dot/title/rig.webp`。画像・台の寸法・炭火位置と、別案の `silhouette.svg` および影CSSを区別。現見本の台と機材は未差し替え |
| [codex/vs-dot-gear](https://github.com/haseatsu114514-dot/shisha-game/tree/codex/vs-dot-gear/docs/qa/vs-dot/gear) `d82716ba` | プレイ中の機材104点の比較用。`rigDots=1` で試す別案。#6415 対象外 |
| [codex/vs-dot-faces](https://github.com/haseatsu114514-dot/shisha-game/tree/codex/vs-dot-faces/docs/qa/vs-dot/faces) `cfe98154` | [#6416](https://github.com/haseatsu114514-dot/shisha-game/issues/6416) で追跡する対戦中の顔アイコン候補。選手選択の寄り調整と区別。#6415 対象外 |

## 検証と取得

撮影基準は `13677ab9` と当時のローカル差分。#6415 は後発の #6410 を保持した `54ce0cb1` 上で実装。初版 `85a17527` はCIの旧表記検査でCSSコメントを指摘され、`f5e44648` でコメントだけを現行の「あげは」に修正した。`tools/check_legacy_terms.py` は再検査で成功。Chromium 156 で縦390×844、320×568とPC 1280×720を再確認した。タイトル・あげはの相手札・あげは対アダムの原寸9枚が再検証時とバイト一致。通常7表示は各サイズでDotGothic16・1行。全6人の両席、戻る、4人の選択、会話・ログ・設定、機材、水入れまで確認。`versus-title-battle-mode`、`versus_duel.mjs`、`battle_trial.mjs` が成功。実機、アプリ内ブラウザ、通信・全編通しは未確認。公開版の実機確認は #6343。

Cloudで参照するときは作業ツリーを切り替えず、未使用のディレクトリに参照ブランチだけを取得する。PNGはGit LFS。下記の方法で別コピーに実体を取得し、照合した。大規模なリポジトリ全体の走査を避けられる。

```sh
GIT_LFS_SKIP_SMUDGE=1 git clone --depth 1 --single-branch --filter=blob:none --sparse --branch codex/vs-d-reference https://github.com/haseatsu114514-dot/shisha-game.git vs-d-art
cd vs-d-art
GIT_LFS_SKIP_SMUDGE=0 git -c filter.lfs.process='git-lfs filter-process' -c filter.lfs.required=true sparse-checkout set docs/qa/vs-d-reference
cd docs/qa/vs-d-reference
sha256sum -c SHA256SUMS
```

[vs-d-portraits.patch](vs-d-portraits.patch) は `54ce0cb1` 基準の実装差分の控え。参照だけなら適用不要。マージ済みの場合は再適用しない。
