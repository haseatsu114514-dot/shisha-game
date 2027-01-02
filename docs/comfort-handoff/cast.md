# 人物・アイコンの引き継ぎ

作業は独立コピー内で中断しました。人物別の制作・比較は下記の資料にあります。最後に着手した本編と水煙VSの横断照合は途中です。全員分の照合が終わったという扱いにはしないでください。

## 次に確認する箇所

1. **てつこ5表情の原画。** `ledger/other-faces.json` の `source` は確認時点で `new/handdrawn/tetsuko/` でした。現行の `remake/tools/build_manifest.py` 154〜173行では、てつこは `new/tetsuko/` を採用しています。[原画とアイコンの比較](continuity/tetsuko.png)で上段は実際の会話に使う新版、中段は台帳の制作原画、下段は新版の共通顔です。左から通常・真剣・眠り・笑顔・驚きです。体色と構図は近く、目とひげに差があります。新版に揃える場合は5点の `previous` と `source` を再照合し、特に `sleep` の目の位置と専用描画座標を確認してから再制作してください。
2. **VSでサメちゃんを使う場合。** `remake/js/versus/craft.js` の `mindPortraits`、同 `duel-portraits.js` 33〜44行、同 `guests.js` の `duelPortrait` をたどると、心境欄の不安定時に `chr_samechan_sad.webp` を組み立てます。この表情は新版にありません。専用画像を読めない時は共通顔が残る設計です。実画面での再確認は未実施です。欠損URLを避ける場合は、専用表情がないときは共通顔を直接使い、他の表情や勝敗演出を変えない方法を検討してください。
3. **VSの挑戦状。** `remake/js/versus/ghost-designs.js` の `voices` と `designs` を合わせると、既存の選手画像とは別に7名17表情が `ghost-portraits.js` で本編の原画を参照します。対象は samechan、mashiro、ayatori、kumicho、rio、hiyori、sumi です。表示と一部の書き出しに使う `renderActor` は560×750への縮小後に彩度・輪郭・4段刻みの丸めを加えます。会話のC5と同じ表示になっているかは未検証です。`ghost.js` の受取画面、`ghost-art.js` の投稿画像と `ghost-card.js` の別経路を区別してください。テストでは送信・投稿しません。
4. **追加の会話立ち絵。** 照合時点で本編58表情は11人分が `ledger/main-stage.json` に登録済みです。追加200表情は `ledger/extra-stage.json` に12人105点が登録され、95点が未登録でした。登録済みの件数と検証済みの件数は別です。再開時は下のコマンドで実数を読み直してください。

## リゾルバ照合で判明したこと

- 元の [人物表](portraits.tsv) は1,168件です。`catalog.cjs` で作った当初の候補表で、作業コピーに新設したファイルは含みません。再生成しても最終判定にはなりません。
- `通常の表情解決に含まれない候補` の309件は `.blender.png` の制作原画161件と、比較用画風 `nanami` 148件です。`remake/tools/build_images.py` 72〜96行で比較用途と明記されます。manifestの登録はありますが、通常の会話の `portraitStyle` と `resolvePortrait` はこの画風を返しません。いずれも保存します。
- `参照要確認` の26件は、はじめの新版7件と、handdrawn配下のはじめ7件・ココタン7件・てつこ5件です。縦画面では `characterPortraitStyle` が新版を選び、はじめの新版7件は有効です。TRPGや制作画面にも新版の直接参照があります。残り19件は `build_manifest.py` の除外リストに合致します。ココタンはトングうさぎ、てつこはアニメ調の新版です。
- 37人の新版264表情に、ひよりの `axe_rage` と `axe_rage_tears` を加えた266件は、メイン58・追加200・はじめ7・SHISHA_9000の1件で計画上は網羅します。最新版の会話原画と制作原画が違う場合があります。特にメインの人間49点は制作に通常の新版を使用し、最新版のリゾルバはhanddrawnを返します。照合時は画風と衣装を確認してください。はじめの通常発話は一人称のため立ち絵を出しません。
- `remake/js/core/portrait-resolver.js` のファイル名は kuraudo→rei、uezono→maezono、ayatori→saku、sensu→sui、dr_charcoal→dr_kemuri です。話者 oneesan は minto の `ura_` 系、ログ・連絡先は `minto_private` の条件も確認してください。水着は `remake/js/chapters/ch4-beach.js` の参加者と衣装指定を照合します。ヌールは仕事服です。つむぎの `baito_` と私服、ひよりの職場・斧・学生服も区別します。
- `ゲスト定義を再照合` の `steve_smile.webp` は現行の `guestFaces` に登録がありません。既存の画像は残しました。ココタンの通常顔は第1章とVSで共用です。
- 横断照合を再開する際は、表情と画風ごとに台本の発話・明示立ち絵・実際のファイル名・画面のログ・アイコン・DPR別ファイルを突合し、対応表と画像比較を `cast/continuity/` に追加してください。未確認の項目を採用済みにしないでください。

## 再開コマンド

以下は共有作業環境で実行します。単体のPRには制作資料、比較用コピー、撮影データが揃わない場合があります。最初に `base`、`work`、`ledger`、`cast` の存在を確認してください。

```sh
cd /workspace/production
node - <<'NODE'
const fs = require('node:fs')
for (const [name, stage] of [['main', 'main'], ['other', 'extra']]) {
  const rows = require('./ledger/' + name + '-faces.json')
  const registered = require('./ledger/' + stage + '-stage.json')
  const pending = rows.filter(r => !registered[r.id])
  const missing = rows.filter(r => registered[r.id] && !fs.existsSync('work/' + r.output))
  console.log(name, { total: rows.length, registered: rows.length - pending.length,
    pending: pending.length, people: [...new Set(pending.map(r => r.id))],
    missing: missing.map(r => r.output) })
}
NODE
```

縦画面の通常会話ルールで制作原画と選ばれる原画の差を読み出します。台本を再生する処理ではありません。

```sh
cd /workspace/production
node - <<'NODE'
const manifest = require('./work/remake/data/manifest.json')
const { resolvePortrait } = require('./work/remake/js/core/portrait-resolver.js')
const plan = [...require('./ledger/main-faces.json'), ...require('./ledger/other-faces.json')]
globalThis.document = { documentElement: { dataset: { look: 'vertical' } } }
for (const r of plan) {
  const resolved = resolvePortrait(manifest, r.id, r.face, 'latest')
  const file = resolved && 'remake/img/' + resolved.rel.replace(/\.png$/, '.webp')
  if (file !== r.source) console.log(r.id, r.face, r.source, file)
}
NODE
```

保存済み検証の再確認はブラウザーを起動せずに行えます。チェックサムは台帳の再生成前に確認してください。

```sh
cd /workspace/production/cast
for f in cast-adopted.sha256 wheel-manifest.sha256 manifest.sha256 regular-manifest.sha256 floor-manifest.sha256 contacts-manifest.sha256 supplement.sha256 board.sha256
do
  sha256sum --check --quiet "$f" || break
done
node cast-rollup.cjs --final
node wheel-review.cjs --final
node supplement.cjs --final
node board.cjs --final
```

再撮影・再制作には [制作記録と個別コマンド](README.md) および [育成盤とUIの確認方法](board/README.md) を参照してください。共通顔の対応は [アイコン表](icon-map.tsv)、可逆の10場面は [単体HTML](direct.html) にあります。新たなブラウザー撮影は今回の横断照合では行っていません。
