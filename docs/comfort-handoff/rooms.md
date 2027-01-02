# シーシャゲームの背景、対戦演出、補足調査の引き継ぎ

作業場所は /workspace/production/rooms/。既存のゲーム、原画、セーブを直接変更していない。担当でのコミット、プッシュ、PR作成、公開は実施していない。取り込みとPRの状態は全体の作業記録で確認する。

## 採用候補の範囲

|担当|採用画像|取得元|ゲームへの差分|
|---|---:|---|---|
|店舗、舞台、会話、劇中映画|139|picks/remake/img/|rooms.css.patch|
|ケムキングの筐体|1|cabinet/v3/remake/img/ui/versus/gacha/kemking/cabinet.webp|cabinet/kemking.patch|
|投票、勝利、コイン、夜景|7|results/v3/remake/img/ui/versus/|results/effects.patch|
|ラクダレースの騎手|1|riders/picks/remake/img/ui/camel_race/jockey.webp|画像のみ|

計148ファイル。相対パスは remake/ 以下を基準にした。v1、v2、v3 の候補フォルダーを一括で取り込むと不採用稿も混じる。上記の画像だけを使い、CSSとJSは他の変更との競合や適用済みの箇所を確認してから扱う。masters/ は保存用PNG。筐体・演出・騎手は各フォルダーの README.md に保存先を記録。背景の採用分は可逆化に伴い合計8,660,762から57,698,320バイトへ増えた。

## 検証が済んでいるもの

- [背景台帳](ledger.md) の144点を実際のゲームで比較。390 × 844、320 × 568の現行・初稿・修正1・修正2、最後の稿はDPR 2と3も撮影し、計1,728枚。139採用、5維持。描画領域差は最大0 CSS px。元の明暗、背景の奥行き、人物との重なりを重視した。[比較](preview/index.html) と [結果](notes/findings.md) を参照。
- [非会話と地図、店舗、イベントCG](scenes/README.md) は716ファイルを調査、画面239枚。CGや通常画を一律に加工していない。[一覧](scenes/index.html) と [CG資料](scenes/cgs.md) を参照。
- [筐体](cabinet/index.html) は36枚。[対戦演出](results/index.html) は68枚。3シート63コマを確認し、隣接コマの混入検査でRGB差0。本編大会の表彰等は29枚で比較し現行維持。詳しい試験は [対戦演出の記録](results/README.md) を参照。
- [補足台帳](scenes/supplement.json) は644件。通常画509、現行使用未確認51、制作資料45、見本ページ1、共有用30、ドット比較8件。比較した8件は [騎手](riders/README.md) 1採用、ラクダの4姿勢、伴走車、車輪、ハートの7件維持。計92枚。騎手のPNGと配信用の可視画素・透過率が一致した。[切替](riders/index.html) と [採用版の比較](riders/proof/adopted.png) を参照。
- [器具と制作開始の補足台帳](scenes/kitchen.json) は23件。試作ページのみ18、現行使用未確認の合成済みハガル3、開幕のはじめと白い型の2件は比較後に現行維持。試作と本編の別パスを区別。導入ポスターはC5を3稿作り、拡大時のまつ毛と上唇が滑らかな元のJPGを選んだ。390と320、DPR 1～3、揺れ軽減を含む44枚を残した。初回に文字の登場時刻がずれた540msの12枚は再撮影済み。 [切替](kitchen/index.html) と [動きの比較](kitchen/proof/motion.png) を参照。

調査資料のファイル数や画面数には重複があるため、ゲーム全体の総数には加算しない。素材の採否を数える際はゲーム内の相対パスで照合する。

## 残りと注意点

担当の上記範囲は検証と採否の記録まで完了。ユーザーからの引き継ぎ依頼で作業を停止した。統合後の全体版とこの148件の最終照合は全体の取り込み担当が管理しており、この担当では確認していない。物理端末、Safari、全分岐の通しプレイ、端末固有の最大メモリーや長時間の眼精疲労は未検証。表示試験はChromiumの端末エミュレーションで、比較用に場面や時刻を固定した。揺れ軽減と動作再開も併せて確認した。非ドット調査は参照先中心であり、全ファイルを本編で直接再生した記録ではない。

## 再開と照合

この独立コピーが残っている場合に rooms/ から実行。下は撮影済みファイルによる照合と報告の再生成。既存の測定画像は保持する。

```sh
cd /workspace/production/rooms
export VIPS_CONCURRENCY=1 MAGICK_THREAD_LIMIT=1 UV_THREADPOOL_SIZE=1
find picks/remake/img cabinet/v3/remake/img results/v3/remake/img riders/picks/remake/img -type f | wc -l
node riders/verify.cjs
node kitchen/verify.cjs
node kitchen/verify.cjs early still
node scripts/other-report.cjs
node kitchen/report.cjs
```

再撮影時は、同じゲーム版の読み取り専用 base/ がローカル3141番で利用できる状態、Sharp、Playwright、Chromiumが必要。1つのブラウザだけを使用する。担当の作業コピー内での代表例を示す。

```sh
bash scripts/one.sh riders/race.cjs baseline picks
bash scripts/one.sh kitchen/intro.cjs originals v1 v2 v3
EARLY=1 bash scripts/one.sh kitchen/intro.cjs originals v3
bash scripts/one.sh kitchen/test.cjs
```

全再現の手順は [背景](README.md)、[劇中映画](notes/cinema.md)、[筐体](cabinet/README.md)、[対戦演出](results/README.md)、[騎手](riders/README.md)、[ポスター](kitchen/README.md) を参照。手元の画像やパッチだけをPRに含める場合、ここで参照する台帳、画面PNG、実行コード、検証用の元画像は別途この作業場所に残る。
