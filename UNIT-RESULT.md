# PACK-CH1-OPENING 実施結果

作業基点: `f4cd4bc84` / `muse/ch1-opening-1201`。この checkout は疎な展開で、画像・音源・一部の `tools/` が未展開。

## #4557 BGM 開始遅延

- 原因: 第1章の `tonari` は章題が終わった直後に初めて `playBgm` される。`tonari.mp3` は通常 MP3 なので `playBgm` から HTMLAudioElement の取得・メディア準備が始まり、場面準備と並走していた。`preloadBgm` の `canplay` は取得とデコードを合算した完了点で、既存コードから両者の実機秒数を個別には読めない。トリガーは `playTonariOpening` の直前であり、台詞送り待ちではない。
- 対処: `openingPart` の冒頭、BGM を止めた後に `void preloadBgm("tonari")` を開始。コールドオープン、ポエム、章題の間に準備し、再生は従来どおり章題終了後だけ。`await` しないためロード画面の待機時間は増えず、無音場面でも再生されない。章題の固定表示時間は通常 4.8 秒。
- 変更ファイル: `remake/js/chapters/ch1.js`。
- 秒数と計測: 実機・ブラウザでの場面表示→音声 `playing` の実測は **修正前: 未測定、修正後: 未測定**。この checkout に音源・背景等がなく、Playwright と Chromium も見つからない。よって体感 1 秒以内の達成は未検証。機材のある環境では縦 390×844 で、`performance.now()` の場面表示時刻と `HTMLAudioElement` の `playing` 時刻を取得し、Network の `tonari.mp3` 完了時刻と `canplay` 時刻を並べる。前後それぞれ複数回測り中央値を秒単位で記載する。fetch とデコードの内訳は Resource Timing の responseEnd→canplay で分ける。
- テスト: `node --check remake/js/chapters/ch1.js` 終了コード 0。`node --experimental-vm-modules remake/test/bgm_readiness.mjs` 0、`bgm_packed_cache.mjs` 0、`bgm_gain.mjs` 0。ブラウザ再生は環境不足で未実施。
- 残件: 実機相当で前後秒数とポエム無音を測定し、1 秒以内を確認する。必要ならフェード 1.2 秒を体感で見直す。章冒頭の他曲は現行の再生入口ごとに追加確認する。

## #4558 夕方 tonari の背景

- 再現の切り分け: `ch1_opening` の1行目「夕方のtonari。」は `shot: room`、2行目「窓から差す光が、」は `portrait_shot: counter`。`frame.js` が後者を縦画面のコピーの `data-shot` にし、`look-vertical.css` の旧ルールが `left: 100%` / `translate(-100%, -50%)` に変えて視点を右端へ飛ばす。これは背景の種類に関係なくドット・従来絵の両方で発生する表示側の原因。旧ルールを削除し、両行とも中央固定にした。
- 床の三角形: Git LFS のローカル実体 `remake/img/backgrounds/dot/bg_tonari_inside_day.webp`（1280×720）を開いて確認。画像の床には濃い三角形が複数あり、とくに画像座標およそ x=900、y=470〜500 に目立つものがある。従来絵 `remake/img/backgrounds/bg_tonari_inside_day.webp`（1672×940）には同形の濃い三角形は見当たらない。したがってドット原画側の問題。右端へのパンがその部分を中央へ運び、2行目で目立たせていた。画像そのものはこの単元では変更しない。
- 変更ファイル: `remake/css/look-vertical.css`。背景は既定ドット ON のまま。
- 検証: `node remake/test/bg_day_variants.mjs` 終了コード 0（疎な checkout で欠けた `remake/data/manifest.json` を HEAD から展開して実行）。`node remake/test/browser/tonari_opening.mjs` と `look_vertical.mjs` は各終了コード 1、`playwright` 未導入でブラウザ起動前に停止。縦 390×844 の実画面・修正前後スクリーンショットは未取得。コードの状態遷移と原画の目視による切り分け。
- #4484 への引き継ぎ文案: 「第1章冒頭『夕方のtonari。』→『窓から差す光が、』の縦画面で、ドット背景 `remake/img/backgrounds/dot/bg_tonari_inside_day.webp` の床中央に濃い三角形の影が見えます。原画自体の x≈900, y≈470〜500 に確認でき、従来絵には同形がありません。2行目で視点が右へ飛ぶ表示不具合は #4558 側で修正しました。ドット背景リブートの tonari 試作で、床・ラグの三角形と反復模様を自然な形へ修正してください。」
- 残件: 縦画面ブラウザで中央固定と三角形の見え方を確認し、#4484 に上記所見を引き継ぐ。

## #4561 縦画面の1人立ち絵

- 原因: 縦画面の `talk.js` は、可視立ち絵が1枚ならスロットを画面幅の 50% にしている。該当の「お姉さん」場面は `serveFirstBrew` が `show_cg` 以降を新しい会話として再生するため1人表示。データに左寄せ指定はない。`new/minto/chr_minto_ura_smile.webp` のアルファ可視範囲は x=216〜617 / 896、中心は約 46.5%。共通 `ax=49.98%` はこの表情・私服の可視中心と約3.5%ずれ、画像幅に応じ左寄りに見える。画像余白と共通アンカーの組み合わせが原因。
- 対処: 1人表示の `oneesan`・`ura_smile` だけ横アンカーを 0.465 とし、絵全体を中央へ寄せた。2人時の `slots` と共通 `ax`、高さ・上位置は維持。新しい import は追加していない。
- 横展開: `talk.js` の1人スロットが全人物で 50%、2人は 24%/76%（tonari の特定組は 27%/72%）なのを確認。`data/dialogue/*.json` の単独話者の会話 ID を抽出し、代表として `bond_after_rio_1`、`bond_after_hiyori_1`、`bond_after_adam_1`、`ch1_tournament_match`（パッキー）、`bond_after_sumi_1`、`bond_after_tsumugi_1`、`bond_after_naru_1`、`bond_after_ageha_1` を確認対象にした。主要な新版通常絵の可視範囲中心と共通 `ax` をローカル LFS 原画から比較した。スミ 50.4%/50.0%、つむぎ 49.3%/49.3%、なる 49.9%/50.0%、あげは 54.8%/54.6% は近い。りお 49.9%/48.0%、ひより 59.9%/55.8%、アダム 48.0%/50.0%、パッキー 53.9%/50.0% は最大約4%の差がある。腕・小物を含む可視範囲の数値なので、そのまま表示不具合とは断定できず、該当の1人場面を画面で確認する残件一覧とする。みんとの `ura_normal` は 50.3%/50.0%、通常絵は 49.4%/50.0%。
- ドット立ち絵: 既定 OFF。`applyDotPortrait` は `ura_*` 衣装を差し替えないため、該当のお姉さんはドット設定 ON でも同じ新版画像・補正になる。通常顔のドット絵は同じ1人 50% スロットと新版 `ax` を使う。実画面での確認は未実施。
- 変更ファイル: `remake/js/looks/vertical/talk.js`。
- テスト: `node --check remake/js/looks/vertical/talk.js` 終了コード 0。`node --experimental-vm-modules remake/test/portrait_style.mjs` 0（45/45）、`node remake/test/portrait_framing.mjs` 0（`tools/portrait_metrics.py` を HEAD から展開）、`node remake/test/conversation_cutin.mjs` 0。`node remake/test/browser/portrait_framing.mjs` と `look_vertical.mjs` は各 1（`playwright` 不在）。修正前後の縦画面スクリーンショットは未取得。
- 残件: 縦 390×844 で該当2択と上記の差が大きい1人場面、ドット設定 ON の通常顔を目視し、必要な人物だけ追加補正する。スクリーンショットを PR に添付する。

## 保存・PR

- `bash /tmp/ch1-check-git-safety.sh` は開始時・保存前とも終了コード 0（hooksPath と canonicalRoot の WARN あり）。疎な checkout にスクリプト本体がないため、HEAD から `/tmp` に取り出して実行した。
- `git diff --check` は終了コード 0。
- `git add remake/css/look-vertical.css remake/js/chapters/ch1.js remake/js/looks/vertical/talk.js UNIT-RESULT.md PR-BODY.md` は終了コード 128。共有 repo の `.git/worktrees/wt-ch1opening-1201/index.lock` が Read-only file system で作れない。
- **commit/push/PR 未実施（.git 書き込み不可）**。変更はこの作業ツリーに残した。取り込み時は上記5ファイルだけを対象にし、既存の未追跡 `PROMPT.md` は対象外。PR 本文案は `PR-BODY.md`。
