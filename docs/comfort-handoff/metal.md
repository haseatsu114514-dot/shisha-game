# 水煙の素材制作引き継ぎ（metal）

2027-01-02 04:23 UTC 時点。作業場所 /workspace/production/metal。原本は ../base（6380c32550e0abce0d55bf553399be3fba1f5019）。本体への反映、コミット、PR は統合担当が行う。ここには本番変更なし。

## 台帳と成果

- records.json に重複を除く949パスを収録。採用候補604点、現行維持345点。判定は制作上の選択であり、実画面の検証を完了した個数とは異なる。name は原本基準、output、master、proof は metal 基準。history は初稿と2巡の変更、reason は理由、source と final はハッシュ。各ディレクトリの ledger.json と gear/coverage.json も参照。node normalized.cjs で統合台帳を再作成できる。
- v3、gear/v3、gear/shared/v3、mainparts/v3、pantry/v3、atelier/v3 が可逆WebP候補。PNG は各 masters/v3。旧版は v1 と v2。compare.html は切替、inspection.html は実画面の比較。coverage/status.json には現状の不足を記録。画面ごとの proof/ 配下と review/ 配下を確認する。
- ダークメカ勝敗、SHISHA-9000 の会話、回想、アイコン、グラフィックは検証済み。proof/paired/ に同じ背景の原画を保存。serious とダークメカ顔は統合担当。gear はVSと本編の共用、機種固有を含む。gear/preflight.md に構造確認の記録。参考写真の再配布禁止。
- mainparts の装着検証は v3 の42組×6条件＝252画面、359/359画像が読込、配置検査を通過。トングの握りと器の高さの検証治具を修正済み。誤った初期の治具は proof/test-fixtures/ に隔離。atelier の追加39場面は v3 の234画面を検証。手の工程12点（83、89～96、104、105、107）は統合担当の checks/wheel に別途記録。pantry の商品11組は v3 66画面、57画像を検証。ほかに棚、本編・VS配合、機材提供は統合担当が記録。
- 本編のボタン等52点は現行維持。最初の6点は実表示の比較済み。46点の追加画面は未了。各 SHA・採否は records.json を正とする。現行維持は元ファイルを使用し、候補を上書きしない。

## 未完工程と再開

上限のため追加の自動キューは停止。再開前にログとファイルを確認。端末は縦390×844 と 320×568、原画・v1・v2は DPR1、v3 は DPR1/2/3。Chromium を一度に一つ、他の担当と同時に重い処理を避ける。原本のサーバーを 127.0.0.1:3141 で起動した状態で作業。Node、Playwright、Chromium、sharp、/workspace/lab/build/node_modules/esbuild が必要。各テストはライブのクライアントに一時注入し、永続セーブは使わない。

```sh
cd /workspace/production/metal
export VIPS_CONCURRENCY=1 MAGICK_THREAD_LIMIT=1 GOMAXPROCS=1 UV_THREADPOOL_SIZE=2
tail -3 atelier/live-versions.log
cat atelier/verify-*.log mainparts/kit-status.log pantry/product-status.log
bash versions-after.sh >versions-resumed.log 2>&1
bash preserve-after.sh >preserve-resumed.log 2>&1
bash diagnosis-after.sh >diagnosis-resumed.log 2>&1
bash audit-queue.sh >audit-resumed.log 2>&1
```

1. versions-after.sh は工房、装着、個別商品、炭火の原画・v1・v2の実画面を順次記録する。工房は原画・v1・v2各78枚とも39場面の検査完了。統合台帳に追記済み。--resume 付きの先頭2件は既存証跡を再利用する。各 review/{old,v1,v2,v3} の画像と coverage/*-pairs.json の alerts を目視。pantry の products0 と products6 の各 DPR を再確認。audit.log の chai390 と items390 の DPR2/3 に差があり、実画面を見て切り分ける。
2. preserve-after.sh は現行維持のマウスピース40機種×4種とパネル46点の描画を確認。diagnosis-after.sh は診断用植物2種と30フレーバーの切り出しを確認。verify-retained.cjs と coverage/{panels,poses,botany}*.png を確認。未撮影を合格扱いしない。
3. 鉄虎の部屋の renderProps 実装で小物と猫の重なりを確認する検証用コードは生成済み、撮影は未着手。pantry/props.js、props.inc、prepare-props.cjs、objects.cjs を確認する。props.js を変えたら必ず生成し直す。試写で CSS の疑似要素とブラシのカーソル、猫の手前・奥、餌皿、膝、贈り物手帳の表示を確認し、不具合は修正後に再撮影。既存商品や食事の単独検証と分ける。

```sh
cd /workspace/production/metal/pantry
node prepare-props.cjs
node objects.cjs v3 --build --rebuild
node objects.cjs v3 --pilot >props-pilot.log 2>&1
node objects.cjs v3 --resume >props.log 2>&1
node objects.cjs old,v1,v2 --resume >props-versions.log 2>&1
```

4. pantry/product-verify.cjs を参考に props-verify.cjs を新規作成。proof/{old,v1,v2,v3}/objects の12場面×12条件＝144画面を検証し、見えている ids のみ pantry/ledger.cjs に紐付け。inspection.cjs の phone に12場面を登録。未表示・非売品・カーソルなどは単なる読込を可視確認扱いにせず根拠を残す。解決後に最終確認を実行。

```sh
cd /workspace/production/metal
(cd pantry && node ledger.cjs)
node normalized.cjs
node coverage/status.cjs
node inspection.cjs --final
node inspect-ui.cjs
node preview-additions.cjs --final
```

採用見本は /workspace/lab/comfort/screens/compare.png の右側、人間C5、ロボC6。既存の塗りの維持を最優先。元画像、Blenderファイル、台詞、セーブには触れず、素材は少数ずつ確認する。PR対象への統合は親担当の判断に従う。
