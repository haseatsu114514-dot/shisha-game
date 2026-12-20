# 吸い出しの試着

試着動画で使用した位置合わせ用モジュールです。ゲームのセーブや入手条件には関与しません。各ポーズの銀軸に合わせて吸い口を配置し、輪郭、ゴムの反射、金属と接する部分の影、唇の重なりを描きます。元の立ち絵は変更しません。

描画は各ポーズのキャンバスにまとめ、画面上のサイズと端末のピクセル比に合わせます。拡大図は同じ描画処理を使い、元の透過素材から直接作ります。

ローカルの検証用コピーで、次のように使用しました。

1. side フォルダ内の PNG を remake/previews/portrait-stage/tips/ に、rest フォルダ内の PNG をその下の rest/ に配置します。
2. mouthpiece-preview.js を remake/js/looks/vertical/craft/ に配置します。
3. 同フォルダの pull.js で `import { attachTip } from "./mouthpiece-preview.js";` を追加し、pic 作成後の `const smoke = el("div.vtc-pull-smoke");` の直前に `attachTip(pic);` を挿入します。
4. `setClass(pic, "unpulled", …)` の次の行に `pic.querySelectorAll(".mouthpiece").forEach(tip => { tip.hidden = pic.classList.contains("unpulled"); });` を追加し、立ち姿では隠します。
5. 検証用サーバーで `/remake/?look=vertical&mouthpiece=1` を開き、吸い出しに進みます。番号 1〜20 で各案を選べます。番号の指定がなければ標準の表示です。

この試着モジュールは動画用です。正式な装備メニューや家シーシャへの反映は含みません。
