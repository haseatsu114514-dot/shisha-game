# クラウド保存（#5064）

GitHub Pages のゲームから Firebase Authentication と Cloud Firestore を利用する。認証は Google、保存先はユーザーの UID ごとの `gameSaves/{uid}` 1件。プレイヤーが最初の送信または復元を済ませると、その端末のセーブ更新を順次送信する。通信が戻れば次の同期で再試行する。

## プレイヤーの操作

1. 端末にセーブできたあと、クラウド保存を一度だけ通知で案内する。そのまま遊び続けられる。
2. バックアップしたい場合は、タイトル右上の「クラウド保存」で「Googleでバックアップ」を選ぶ。別の進行がクラウドにある場合は、端末とクラウドの進行を確認してから操作を選ぶ。以後は定期的（約1分ごと）に送信し、マップの手動セーブでも同期を試みる。すぐ別端末に移る場合は、タイトルでクラウド側の日付を確かめる。
3. 別の端末では同じアカウントでログインし、「クラウドから読み込む」を選ぶ。

端末でも従来どおり保存する。アカウントが切り替わった場合や端末とサーバーの進行が分かれた場合は、プレイヤーが残す進行を選ぶ。サーバー側の版番号は Firestore のトランザクションで確認し、後から送った端末が別の端末のセーブを自動で上書きするのを防ぐ。復元は従来の引き継ぎと同じ検証・取り込み処理を通る。

送信するのは実際に保存済みの再開データと、書き出しに含まれる共通記録（CG・写真・ルート・周回等）。端末の設定と本文の既読は含まない。送信上限は書き出し文字列で 950,000 文字。上限を超えた場合は、引き継ぎ画面からファイルに保存できる。通信できない間や同期が終わる前に閉じた場合は、クラウドには最後に同期できた進行が残る。

## Firebase の初回設定

1. [Firebase コンソール](https://console.firebase.google.com/) でゲーム用プロジェクトを作成し、Spark（無料）プランを使う。Web アプリを追加して公開用の `firebaseConfig` を控える。Hosting の設定は不要。
2. Authentication のログイン方法で Google を有効にする。Authentication の設定から、承認済みドメインに `haseatsu114514-dot.github.io` を加える。ローカルで実サービスを試す場合は `localhost` も加える。
3. Firestore Database の既定データベースを本番環境モードで作成する。保存場所はプレイヤーに近いリージョンを選ぶ。デフォルトを東京にする場合は `asia-northeast1`。
4. Firestore の「ルール」から [firestore.rules](../../remake/tools/firebase/firestore.rules) の内容を公開する。Firebase CLI を使う場合は `remake/tools/firebase/` で `firebase deploy --only firestore:rules --project プロジェクトID` を実行する。
5. [cloud-save-config.json](../../remake/cloud-save-config.json) の `{}` を Web アプリの公開設定 JSON に差し替え、通常の Pages デプロイで反映する。必須項目は `apiKey`、`authDomain`、`projectId`、`appId`。サービスアカウントの鍵や管理トークンは使わない。
6. 公開版で、保存があるブラウザーから送信し、新しいブラウザープロファイルで同じアカウントから復元する。別の Google アカウントに切り替えると、保存なしと表示されることも確認する。管理者は Firebase コンソールの Firestore で保存件数と更新時刻を確認できる。

設定が空の間はクラウド保存のボタンは表示されない。認証やデータベースの利用上限は Firebase コンソールで確認する。無料枠の詳細は [Firebase の料金ページ](https://firebase.google.com/pricing) を参照。
