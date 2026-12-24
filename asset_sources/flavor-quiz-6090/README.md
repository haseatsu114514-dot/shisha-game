# シーシャフレーバー診断のシェア用イラスト（#6090）

[診断ページ](../../remake/flavor-quiz.html)で、結果を共有・保存するときだけ使う。通販の商品写真はシェア画像にもこのフォルダにも入れない。

- 果物とスパイスの18点は本編の `remake/img/shop/flavors.webp` を参照。
- 残る12点は画像生成で描き起こした透過原画 `ingredients.png` から、同じ寸法の配信用WebPを作った。分割位置は `remake/js/flavor-quiz/cards.js`、味ごとの番号は同じフォルダの `flavors.js` にある。左上が0。コーラ、ザクロ、グアバ、ライムは原画にだけある予備。
- 写真付きの外部リンクは各商品のプレビューを直接表示する。AF は [Shisha Mart](https://www.shisha-mart.com/product-list/39)、Dozaj は [Dr.Shisha](https://drshisha.jp/) の商品ページと写真を2026年12月24日に確認。リンク先と画像URLは `flavors.js` にある。

リポジトリ直下から配信用の画像を再生成する。

```sh
convert asset_sources/flavor-quiz-6090/ingredients.png -quality 90 remake/img/ui/flavor-quiz/ingredients.webp
```
