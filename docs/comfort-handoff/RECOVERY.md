# PR #6559 の再開

https://github.com/haseatsu114514-dot/shisha-game/pull/6559

PR ブランチは codex/comfort-c5-c6-handoff-6380。最初に PR の HEAD と docs/comfort-handoff/README.md を確認。
元の独立環境で /workspace/shisha-handoff がある場合はそちらの git status と git log -3 を調べる。
0bbfa10 が既に PR の履歴にあれば復元不要。最新コミットにある未処理リストを使う。
まだ反映されていなければ、この環境の /workspace/shisha-handoff から通常の Git LFS 対応の push を再開できる。
別の環境では PR-6559-restore.tar を新しい独立コピーでのみ使う。基点は cb399efa7c42b51b88e482aada1d5138fad9824a。
tar の中身は 0bbfa10 までの変更ファイル一式。画像は実体。作業中のファイルには上書きしない。
元の GitHub 作業ブランチの履歴を維持し、force push、main への直接push、マージと本番反映は禁止。

参照は右側のcomfort。C5人物、C6ロボ。元の色・塗り・一人称・台詞・仕様・セーブを保護。
未完70表情、機材の各稿の比較、最新mainの対戦会話と挑戦状の再確認を進める。てつこの原画はnew/tetsuko。

## 追加の表情の再開方法



1. PR #6559 の HEAD を既存の作業場所とは別に取得する。必要なリポジトリ画像、採用見本と対象キャラクターのファイルに Git LFS の中身があるか確認する。最初に `node remake/test/dot_art.mjs` を実行。AIの変更を他のブランチや本番へ反映しない。
2. 次は da_silva、emil、faris、khalil、sheikh の22枚。その後は naru、ageha、adam、minto の19枚、残り7人の29枚。てつこの5表情は [原画の比較](references/tetsuko.png) を確認し、ひげと目の位置を合わせてから再制作する。台帳の source は現在の new/tetsuko に訂正済み。従来のペン座標は仮。
3. `resume` は追加表情用の作業道具。ゲームに組み込まれない。次はリポジトリのルートから以下の例を実行する。作業用フォルダに独立コピーを用意し、Node 24、sharp 0.35.5、Playwright 1.62.1、Chromium を使用。テスト用のポートが使用中なら既存のサーバーの内容を先に確認する。

```bash
ROOT="$PWD"
JOB="$(mktemp -d)"
cp -R "$ROOT/docs/comfort-handoff/resume/." "$JOB/"
cd "$JOB/production"
mkdir -p base work
cp -R "$ROOT/remake" "$ROOT/data" "$ROOT/assets" base/
cp -R base/. work/
npm install --no-save --no-package-lock sharp@0.35.5 playwright@1.62.1
python3 base/remake/tools/serve_preview.py --port 3141 --test-no-cloud-save &
python3 work/remake/tools/serve_preview.py --port 3142 --test-no-cloud-save &
for v in v1 v2 v3; do node ops/extra-render.cjs "$v" da_silva; done
node ops/extra-density.cjs v3 da_silva
for v in original v1 v2 v3; do node ops/extra-shot.cjs "$v" da_silva; done
node ops/extra-shot.cjs v3 da_silva 390x2,320x2,390x3,320x3
```

4. 写真は checks/chapter、色と不透明度の検査は checks/extra、出力は extras、調整点は ops/pencils。撮影環境は /usr/bin/chromium を想定。両幅で必ず撮影画像を開いて原寸と拡大を確認。差分が悪いときは戻し、旧版が良い場合は比較と理由を記録する。
5. 採用後に限り、対象のWebP・表示密度別画像とPNGを入れ、`remake/js/core/dot-art.js` の additionalExpressions と `comfort-art.js` の storySizes の両方へ追加。既存の通常顔を消さないこと。仮差し替えなしの `INSTALLED=1 node ops/extra-shot.cjs v3 da_silva` でも比較。会話していないキャラを表示しない。全体の最終検証と採否表の更新まで継続する。
