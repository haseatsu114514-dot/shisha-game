# 縦画面の棚卸し

> **比較画像の開き方**　この依頼に添付した `suien-portrait-ui.zip` を展開し、`index.html` で画面を選択する。収録の `STATE.html` と `SCREENS.html` からも左右比較を直接開ける。GitHubのLFS利用枠が上限に達したため、PRでは画像を[照合用の一覧](EVIDENCE.sha256)とファイル名で示した。展開したフォルダで `sha256sum --check EVIDENCE.sha256` を実行すると、全396枚を確認できる。

本編の独立したレイアウトと、操作・内容が変わる表示状態を1件ずつ数えた。計198件。台詞、人物、商品が替わるだけの場合は代表例を使用。デバッグ・開発画面、OS標準ダイアログ、外部サービス、シーシャ制作工程、ゲーム内ゲームは含めない。EXTRAは入口だけを確認。

添付の比較画像は左が基準版、右が作業版。ファイル名はZIP内の evidence フォルダに対応する。記載の幅と高さは片側の寸法で、中央に5pxの区切りがある。専用の演出など、既存の意匠を維持した画面も掲載した。[数値基準](DESIGN.md)・[検品記録](STATE.md)

## R1　タイトルと進行確認（12件）

|識別子|画面・状態|比較画像（390×844・320×568）|判定|
|---|---|---|---|
|<a id="boot"></a>boot|起動・読み込み|`boot-390.webp` ・ `boot-320.webp`|確認済み・必要な改善は完了|
|<a id="title"></a>title|タイトル|`title-390.webp` ・ `title-320.webp`|確認済み・必要な改善は完了|
|<a id="title-resume"></a>title-resume|タイトル・クリア済み|`title-resume-390.webp` ・ `title-resume-320.webp`|確認済み・必要な改善は完了|
|<a id="title-bonds"></a>title-bonds|タイトル・交流解放|`title-bonds-390.webp` ・ `title-bonds-320.webp`|確認済み・必要な改善は完了|
|<a id="bonds"></a>bonds|前回の交流と好感度|`bonds-390.webp` ・ `bonds-320.webp`|確認済み・必要な改善は完了|
|<a id="title-confirm"></a>title-confirm|はじめからの確認|`title-confirm-390.webp` ・ `title-confirm-320.webp`|確認済み・必要な改善は完了|
|<a id="continue"></a>continue|再開先の選択|`continue-390.webp` ・ `continue-320.webp`|確認済み・必要な改善は完了|
|<a id="loop-confirm"></a>loop-confirm|周回の上書き確認|`loop-confirm-390.webp` ・ `loop-confirm-320.webp`|確認済み・必要な改善は完了|
|<a id="save"></a>save|セーブ・ロード|`save-390.webp` ・ `save-320.webp`|確認済み・必要な改善は完了|
|<a id="load"></a>load|読み直しの確認|`load-390.webp` ・ `load-320.webp`|確認済み・必要な改善は完了|
|<a id="title-all"></a>title-all|タイトル・7項目解放|`title-all-390.webp` ・ `title-all-320.webp`|確認済み・必要な改善は完了|
|<a id="extra"></a>extra|EXTRAへの入口|`extra-390.webp` ・ `extra-320.webp`|確認済み・必要な改善は完了|

## R2　設定・引き継ぎと規則（15件）

|識別子|画面・状態|比較画像（390×844・320×568）|判定|
|---|---|---|---|
|<a id="config"></a>config|設定|`config-390.webp` ・ `config-320.webp`|確認済み・必要な改善は完了|
|<a id="config-lower"></a>config-lower|設定・切替後とスクロール|`config-lower-390.webp` ・ `config-lower-320.webp`|確認済み・必要な改善は完了|
|<a id="loop"></a>loop|周回の引き継ぎ|`loop-390.webp` ・ `loop-320.webp`|確認済み・必要な改善は完了|
|<a id="transfer"></a>transfer|引き継ぎとバックアップ|`transfer-390.webp` ・ `transfer-320.webp`|確認済み・必要な改善は完了|
|<a id="transfer-empty"></a>transfer-empty|データなし|`transfer-empty-390.webp` ・ `transfer-empty-320.webp`|確認済み・必要な改善は完了|
|<a id="transfer-help"></a>transfer-help|移行手順|`transfer-help-390.webp` ・ `transfer-help-320.webp`|確認済み・必要な改善は完了|
|<a id="export"></a>export|コード発行|`export-390.webp` ・ `export-320.webp`|確認済み・必要な改善は完了|
|<a id="import"></a>import|コード入力|`import-390.webp` ・ `import-320.webp`|確認済み・必要な改善は完了|
|<a id="import-confirm"></a>import-confirm|読み込み確認|`import-confirm-390.webp` ・ `import-confirm-320.webp`|確認済み・必要な改善は完了|
|<a id="import-file"></a>import-file|ファイル選択|`import-file-390.webp` ・ `import-file-320.webp`|確認済み・必要な改善は完了|
|<a id="rules"></a>rules|大会の規則|`rules-390.webp` ・ `rules-320.webp`|確認済み・必要な改善は完了|
|<a id="rules-detail"></a>rules-detail|大会の細則|`rules-detail-390.webp` ・ `rules-detail-320.webp`|確認済み・必要な改善は完了|
|<a id="config-press"></a>config-press|音量の変更・ミュート押下中|`config-press-390.webp` ・ `config-press-320.webp`|確認済み・必要な改善は完了|
|<a id="online"></a>online|オンライン保存ありのDATA|`online-390.webp` ・ `online-320.webp`|確認済み・必要な改善は完了|
|<a id="login"></a>login|オンライン保存のログイン案内|`login-390.webp` ・ `login-320.webp`|確認済み・必要な改善は完了|

## R3　会話・履歴・LIME・幕間（15件）

|識別子|画面・状態|比較画像（390×844・320×568）|判定|
|---|---|---|---|
|<a id="chapter"></a>chapter|章タイトル|`chapter-390.webp` ・ `chapter-320.webp`|確認済み・必要な改善は完了|
|<a id="day"></a>day|日付と大会までの日数|`day-390.webp` ・ `day-320.webp`|確認済み・必要な改善は完了|
|<a id="loading"></a>loading|幕間の読み込み|`loading-390.webp` ・ `loading-320.webp`|確認済み・必要な改善は完了|
|<a id="story"></a>story|KEMURIYA・地の文|`story-390.webp` ・ `story-320.webp`|確認済み・必要な改善は完了|
|<a id="story-person"></a>story-person|KEMURIYA・人物|`story-person-390.webp` ・ `story-person-320.webp`|確認済み・必要な改善は完了|
|<a id="intro"></a>intro|人物紹介|`intro-390.webp` ・ `intro-320.webp`|確認済み・必要な改善は完了|
|<a id="narration"></a>narration|tonari・地の文|`narration-390.webp` ・ `narration-320.webp`|確認済み・必要な改善は完了|
|<a id="talk"></a>talk|会話|`talk-390.webp` ・ `talk-320.webp`|確認済み・必要な改善は完了|
|<a id="reply"></a>reply|返事の選択|`reply-390.webp` ・ `reply-320.webp`|確認済み・必要な改善は完了|
|<a id="log"></a>log|会話ログ|`log-390.webp` ・ `log-320.webp`|確認済み・必要な改善は完了|
|<a id="lime-coach"></a>lime-coach|LIME初回案内|`lime-coach-390.webp` ・ `lime-coach-320.webp`|確認済み・必要な改善は完了|
|<a id="lime"></a>lime|トーク一覧|`lime-390.webp` ・ `lime-320.webp`|確認済み・必要な改善は完了|
|<a id="lime-talk"></a>lime-talk|受信メッセージ|`lime-talk-390.webp` ・ `lime-talk-320.webp`|確認済み・必要な改善は完了|
|<a id="lime-reply"></a>lime-reply|返事の選択肢|`lime-reply-390.webp` ・ `lime-reply-320.webp`|確認済み・必要な改善は完了|
|<a id="lime-sent"></a>lime-sent|送信と返事|`lime-sent-390.webp` ・ `lime-sent-320.webp`|確認済み・必要な改善は完了|

## R4　手帳と所持品（63件）

|識別子|画面・状態|比較画像（390×844・320×568）|判定|
|---|---|---|---|
|<a id="book-agenda"></a>book-agenda|手帳・予定|`book-agenda-390.webp` ・ `book-agenda-320.webp`|確認済み・必要な改善は完了|
|<a id="book-condition"></a>book-condition|体調の説明|`book-condition-390.webp` ・ `book-condition-320.webp`|確認済み・必要な改善は完了|
|<a id="book-desk"></a>book-desk|自室の机|`book-desk-390.webp` ・ `book-desk-320.webp`|確認済み・必要な改善は完了|
|<a id="book-loadout"></a>book-loadout|装備一覧|`book-loadout-390.webp` ・ `book-loadout-320.webp`|確認済み・必要な改善は完了|
|<a id="book-people"></a>book-people|人間関係|`book-people-390.webp` ・ `book-people-320.webp`|確認済み・必要な改善は完了|
|<a id="book-person"></a>book-person|人物詳細|`book-person-390.webp` ・ `book-person-320.webp`|確認済み・必要な改善は完了|
|<a id="book-books"></a>book-books|記録一覧|`book-books-390.webp` ・ `book-books-320.webp`|確認済み・必要な改善は完了|
|<a id="book-diary"></a>book-diary|交流記録|`book-diary-390.webp` ・ `book-diary-320.webp`|確認済み・必要な改善は完了|
|<a id="book-diary-entry"></a>book-diary-entry|交流の詳細|`book-diary-entry-390.webp` ・ `book-diary-entry-320.webp`|確認済み・必要な改善は完了|
|<a id="book-guests"></a>book-guests|常連図鑑|`book-guests-390.webp` ・ `book-guests-320.webp`|確認済み・必要な改善は完了|
|<a id="book-items"></a>book-items|持ち物|`book-items-390.webp` ・ `book-items-320.webp`|確認済み・必要な改善は完了|
|<a id="book-equipment"></a>book-equipment|機材|`book-equipment-390.webp` ・ `book-equipment-320.webp`|確認済み・必要な改善は完了|
|<a id="book-photo"></a>book-photo|マイシーシャ|`book-photo-390.webp` ・ `book-photo-320.webp`|確認済み・必要な改善は完了|
|<a id="book-bowl"></a>book-bowl|ボウル|`book-bowl-390.webp` ・ `book-bowl-320.webp`|確認済み・必要な改善は完了|
|<a id="book-candidate"></a>book-candidate|装備候補|`book-candidate-390.webp` ・ `book-candidate-320.webp`|確認済み・必要な改善は完了|
|<a id="book-compare"></a>book-compare|装備比較|`book-compare-390.webp` ・ `book-compare-320.webp`|確認済み・必要な改善は完了|
|<a id="book-compare-detail"></a>book-compare-detail|比較の詳細|`book-compare-detail-390.webp` ・ `book-compare-detail-320.webp`|確認済み・必要な改善は完了|
|<a id="book-rig"></a>book-rig|本体装備|`book-rig-390.webp` ・ `book-rig-320.webp`|確認済み・必要な改善は完了|
|<a id="book-catalog"></a>book-catalog|図鑑|`book-catalog-390.webp` ・ `book-catalog-320.webp`|確認済み・必要な改善は完了|
|<a id="book-skins"></a>book-skins|外観|`book-skins-390.webp` ・ `book-skins-320.webp`|確認済み・必要な改善は完了|
|<a id="book-leaves"></a>book-leaves|フレーバー|`book-leaves-390.webp` ・ `book-leaves-320.webp`|確認済み・必要な改善は完了|
|<a id="book-tools"></a>book-tools|道具|`book-tools-390.webp` ・ `book-tools-320.webp`|確認済み・必要な改善は完了|
|<a id="book-cases"></a>book-cases|ケース|`book-cases-390.webp` ・ `book-cases-320.webp`|確認済み・必要な改善は完了|
|<a id="book-recipes"></a>book-recipes|レシピ一覧|`book-recipes-390.webp` ・ `book-recipes-320.webp`|確認済み・必要な改善は完了|
|<a id="book-samples"></a>book-samples|サンプル|`book-samples-390.webp` ・ `book-samples-320.webp`|確認済み・必要な改善は完了|
|<a id="book-recipe"></a>book-recipe|レシピ詳細|`book-recipe-390.webp` ・ `book-recipe-320.webp`|確認済み・必要な改善は完了|
|<a id="book-own"></a>book-own|自分のレシピ|`book-own-390.webp` ・ `book-own-320.webp`|確認済み・必要な改善は完了|
|<a id="book-rename"></a>book-rename|名前変更|`book-rename-390.webp` ・ `book-rename-320.webp`|確認済み・必要な改善は完了|
|<a id="book-level"></a>book-level|育成|`book-level-390.webp` ・ `book-level-320.webp`|確認済み・必要な改善は完了|
|<a id="book-skills"></a>book-skills|スキル|`book-skills-390.webp` ・ `book-skills-320.webp`|確認済み・必要な改善は完了|
|<a id="book-awards"></a>book-awards|アワード|`book-awards-390.webp` ・ `book-awards-320.webp`|確認済み・必要な改善は完了|
|<a id="book-award-detail"></a>book-award-detail|アワード詳細|`book-award-detail-390.webp` ・ `book-award-detail-320.webp`|確認済み・必要な改善は完了|
|<a id="book-alley"></a>book-alley|裏路地|`book-alley-390.webp` ・ `book-alley-320.webp`|確認済み・必要な改善は完了|
|<a id="book-board"></a>book-board|心得の盤|`book-board-390.webp` ・ `book-board-320.webp`|確認済み・必要な改善は完了|
|<a id="book-board-detail"></a>book-board-detail|心得の詳細|`book-board-detail-390.webp` ・ `book-board-detail-320.webp`|確認済み・必要な改善は完了|
|<a id="book-board-options"></a>book-board-options|盤の操作|`book-board-options-390.webp` ・ `book-board-options-320.webp`|確認済み・必要な改善は完了|
|<a id="book-board-focus"></a>book-board-focus|盤の選択|`book-board-focus-390.webp` ・ `book-board-focus-320.webp`|確認済み・必要な改善は完了|
|<a id="book-stock"></a>book-stock|フレーバー在庫あり|`book-stock-390.webp` ・ `book-stock-320.webp`|確認済み・必要な改善は完了|
|<a id="book-photo-scenes"></a>book-photo-scenes|撮影の背景一覧|`book-photo-scenes-390.webp` ・ `book-photo-scenes-320.webp`|確認済み・必要な改善は完了|
|<a id="book-photo-edit"></a>book-photo-edit|写真カード編集|`book-photo-edit-390.webp` ・ `book-photo-edit-320.webp`|確認済み・必要な改善は完了|
|<a id="book-photo-parts"></a>book-photo-parts|トングの拡大|`book-photo-parts-390.webp` ・ `book-photo-parts-320.webp`|確認済み・必要な改善は完了|
|<a id="book-remove"></a>book-remove|レシピを外す確認|`book-remove-390.webp` ・ `book-remove-320.webp`|確認済み・必要な改善は完了|
|<a id="book-board-summary"></a>book-board-summary|育成のまとめ|`book-board-summary-390.webp` ・ `book-board-summary-320.webp`|確認済み・必要な改善は完了|
|<a id="book-board-help"></a>book-board-help|心得盤の説明・ながれ|`book-board-help-390.webp` ・ `book-board-help-320.webp`|確認済み・必要な改善は完了|
|<a id="book-board-help-fire"></a>book-board-help-fire|心得盤の説明・火種|`book-board-help-fire-390.webp` ・ `book-board-help-fire-320.webp`|確認済み・必要な改善は完了|
|<a id="book-board-help-kinds"></a>book-board-help-kinds|心得盤の説明・マスの種類|`book-board-help-kinds-390.webp` ・ `book-board-help-kinds-320.webp`|確認済み・必要な改善は完了|
|<a id="book-board-help-lesson"></a>book-board-help-lesson|心得盤の説明・人のマス|`book-board-help-lesson-390.webp` ・ `book-board-help-lesson-320.webp`|確認済み・必要な改善は完了|
|<a id="book-board-help-perks"></a>book-board-help-perks|心得盤の説明・能力|`book-board-help-perks-390.webp` ・ `book-board-help-perks-320.webp`|確認済み・必要な改善は完了|
|<a id="book-board-help-states"></a>book-board-help-states|心得盤の説明・マスの状態|`book-board-help-states-390.webp` ・ `book-board-help-states-320.webp`|確認済み・必要な改善は完了|
|<a id="book-board-help-how"></a>book-board-help-how|心得盤の説明・操作|`book-board-help-how-390.webp` ・ `book-board-help-how-320.webp`|確認済み・必要な改善は完了|
|<a id="book-board-help-rules"></a>book-board-help-rules|心得盤の説明・決まり|`book-board-help-rules-390.webp` ・ `book-board-help-rules-320.webp`|確認済み・必要な改善は完了|
|<a id="book-recipe-search"></a>book-recipe-search|レシピ検索結果|`book-recipe-search-390.webp` ・ `book-recipe-search-320.webp`|確認済み・必要な改善は完了|
|<a id="book-recipe-empty"></a>book-recipe-empty|レシピ検索0件|`book-recipe-empty-390.webp` ・ `book-recipe-empty-320.webp`|確認済み・必要な改善は完了|
|<a id="book-calendar"></a>book-calendar|手帳・今月のカレンダー|`book-calendar-390.webp` ・ `book-calendar-320.webp`|確認済み・必要な改善は完了|
|<a id="book-calendar-next"></a>book-calendar-next|手帳・翌月のカレンダー|`book-calendar-next-390.webp` ・ `book-calendar-next-320.webp`|確認済み・必要な改善は完了|
|<a id="book-consumables"></a>book-consumables|消費アイテム一覧|`book-consumables-390.webp` ・ `book-consumables-320.webp`|確認済み・必要な改善は完了|
|<a id="book-consumable-recovery"></a>book-consumable-recovery|消費アイテム・体力回復の確認|`book-consumable-recovery-390.webp` ・ `book-consumable-recovery-320.webp`|確認済み・必要な改善は完了|
|<a id="book-consumable-detail"></a>book-consumable-detail|消費アイテム・次の交流で使う効果|`book-consumable-detail-390.webp` ・ `book-consumable-detail-320.webp`|確認済み・必要な改善は完了|
|<a id="book-consumable-active"></a>book-consumable-active|消費アイテム・使用後の残数と効果中の表示|`book-consumable-active-390.webp` ・ `book-consumable-active-320.webp`|確認済み・必要な改善は完了|
|<a id="book-consumable-blocked"></a>book-consumable-blocked|消費アイテム・効果中に再使用できない場合|`book-consumable-blocked-390.webp` ・ `book-consumable-blocked-320.webp`|確認済み・必要な改善は完了|
|<a id="book-consumable-full"></a>book-consumable-full|消費アイテム・体力満タン時の確認|`book-consumable-full-390.webp` ・ `book-consumable-full-320.webp`|確認済み・必要な改善は完了|
|<a id="book-consumable-empty"></a>book-consumable-empty|消費アイテム・在庫なし|`book-consumable-empty-390.webp` ・ `book-consumable-empty-320.webp`|確認済み・必要な改善は完了|
|<a id="book-items-all"></a>book-items-all|持ち物・遊びの道具を含む全分類|`book-items-all-390.webp` ・ `book-items-all-320.webp`|確認済み・必要な改善は完了|

## R5　地図・移動・店（42件）

|識別子|画面・状態|比較画像（390×844・320×568）|判定|
|---|---|---|---|
|<a id="map-city"></a>map-city|地図（橙須）|`map-city-390.webp` ・ `map-city-320.webp`|確認済み・必要な改善は完了|
|<a id="map-wide"></a>map-wide|地図（全体表示）|`map-wide-390.webp` ・ `map-wide-320.webp`|確認済み・必要な改善は完了|
|<a id="map-list"></a>map-list|行き先一覧|`map-list-390.webp` ・ `map-list-320.webp`|確認済み・必要な改善は完了|
|<a id="map-price"></a>map-price|店主と料金・初回ボーナス|`map-price-390.webp` ・ `map-price-320.webp`|確認済み・必要な改善は完了|
|<a id="map-tonari"></a>map-tonari|tonariの行動選択|`map-tonari-390.webp` ・ `map-tonari-320.webp`|確認済み・必要な改善は完了|
|<a id="map-work"></a>map-work|勤務票（連勤の注意つき）|`map-work-390.webp` ・ `map-work-320.webp`|確認済み・必要な改善は完了|
|<a id="map-tutorial"></a>map-tutorial|地図の案内（十字キー）|`map-tutorial-390.webp` ・ `map-tutorial-320.webp`|確認済み・必要な改善は完了|
|<a id="map-tutorial-2"></a>map-tutorial-2|地図の案内（行き先）|`map-tutorial-2-390.webp` ・ `map-tutorial-2-320.webp`|確認済み・必要な改善は完了|
|<a id="map-tutorial-3"></a>map-tutorial-3|地図の案内（手帳と全体）|`map-tutorial-3-390.webp` ・ `map-tutorial-3-320.webp`|確認済み・必要な改善は完了|
|<a id="map-guide"></a>map-guide|DAY2の案内|`map-guide-390.webp` ・ `map-guide-320.webp`|確認済み・必要な改善は完了|
|<a id="map-challenge"></a>map-challenge|地図（店主のいる場所）|`map-challenge-390.webp` ・ `map-challenge-320.webp`|確認済み・必要な改善は完了|
|<a id="map-rest"></a>map-rest|地図（自宅）|`map-rest-390.webp` ・ `map-rest-320.webp`|確認済み・必要な改善は完了|
|<a id="map-exp"></a>map-exp|再訪による経験値の注意|`map-exp-390.webp` ・ `map-exp-320.webp`|確認済み・必要な改善は完了|
|<a id="map-morning"></a>map-morning|朝の行き先|`map-morning-390.webp` ・ `map-morning-320.webp`|確認済み・必要な改善は完了|
|<a id="map-ch2"></a>map-ch2|橙須と駅|`map-ch2-390.webp` ・ `map-ch2-320.webp`|確認済み・必要な改善は完了|
|<a id="map-station"></a>map-station|駅の行き先選択|`map-station-390.webp` ・ `map-station-320.webp`|確認済み・必要な改善は完了|
|<a id="map-train"></a>map-train|運賃と移動の確認|`map-train-390.webp` ・ `map-train-320.webp`|確認済み・必要な改善は完了|
|<a id="map-widehanga"></a>map-widehanga|地図（柚ヶ谷）|`map-widehanga-390.webp` ・ `map-widehanga-320.webp`|確認済み・必要な改善は完了|
|<a id="map-delivery"></a>map-delivery|配達中の地図|`map-delivery-390.webp` ・ `map-delivery-320.webp`|確認済み・必要な改善は完了|
|<a id="map-door"></a>map-door|配達後の店先|`map-door-390.webp` ・ `map-door-320.webp`|確認済み・必要な改善は完了|
|<a id="map-story-card"></a>map-story-card|東京の場面カード|`map-story-card-390.webp` ・ `map-story-card-320.webp`|確認済み・必要な改善は完了|
|<a id="map-tokyo-dialog"></a>map-tokyo-dialog|旧行程の東京の地図|`map-tokyo-dialog-390.webp` ・ `map-tokyo-dialog-320.webp`|確認済み・必要な改善は完了|
|<a id="map-tokyo"></a>map-tokyo|地図（東京）|`map-tokyo-390.webp` ・ `map-tokyo-320.webp`|確認済み・必要な改善は完了|
|<a id="map-dubai"></a>map-dubai|地図（ドバイの夜）|`map-dubai-390.webp` ・ `map-dubai-320.webp`|確認済み・必要な改善は完了|
|<a id="map-ch5-home"></a>map-ch5-home|帰国後の地図（東京便）|`map-ch5-home-390.webp` ・ `map-ch5-home-320.webp`|確認済み・必要な改善は完了|
|<a id="map-ch5-dubai"></a>map-ch5-dubai|再訪したドバイの地図|`map-ch5-dubai-390.webp` ・ `map-ch5-dubai-320.webp`|確認済み・必要な改善は完了|
|<a id="shop-guide"></a>shop-guide|仕入れとレシピ帳の案内|`shop-guide-390.webp` ・ `shop-guide-320.webp`|確認済み・必要な改善は完了|
|<a id="shop-entry"></a>shop-entry|Dr.fookahの階選択|`shop-entry-390.webp` ・ `shop-entry-320.webp`|確認済み・必要な改善は完了|
|<a id="shop-flavor"></a>shop-flavor|フレーバー売り場|`shop-flavor-390.webp` ・ `shop-flavor-320.webp`|確認済み・必要な改善は完了|
|<a id="shop-detail"></a>shop-detail|フレーバー詳細|`shop-detail-390.webp` ・ `shop-detail-320.webp`|確認済み・必要な改善は完了|
|<a id="shop-more"></a>shop-more|香り・メーカーの特徴|`shop-more-390.webp` ・ `shop-more-320.webp`|確認済み・必要な改善は完了|
|<a id="shop-cart"></a>shop-cart|選択数と合計金額|`shop-cart-390.webp` ・ `shop-cart-320.webp`|確認済み・必要な改善は完了|
|<a id="shop-summary"></a>shop-summary|選択した商品|`shop-summary-390.webp` ・ `shop-summary-320.webp`|確認済み・必要な改善は完了|
|<a id="shop-equip"></a>shop-equip|機材売り場|`shop-equip-390.webp` ・ `shop-equip-320.webp`|確認済み・必要な改善は完了|
|<a id="shop-gear"></a>shop-gear|機材詳細|`shop-gear-390.webp` ・ `shop-gear-320.webp`|確認済み・必要な改善は完了|
|<a id="shop-sell"></a>shop-sell|売却|`shop-sell-390.webp` ・ `shop-sell-320.webp`|確認済み・必要な改善は完了|
|<a id="shop-sell-confirm"></a>shop-sell-confirm|機材売却の確認|`shop-sell-confirm-390.webp` ・ `shop-sell-confirm-320.webp`|確認済み・必要な改善は完了|
|<a id="shop-discard"></a>shop-discard|購入前の退出確認|`shop-discard-390.webp` ・ `shop-discard-320.webp`|確認済み・必要な改善は完了|
|<a id="shop-errand"></a>shop-errand|初めての買い出し|`shop-errand-390.webp` ・ `shop-errand-320.webp`|確認済み・必要な改善は完了|
|<a id="shop-widehanga"></a>shop-widehanga|柚ヶ谷店|`shop-widehanga-390.webp` ・ `shop-widehanga-320.webp`|確認済み・必要な改善は完了|
|<a id="shop-tokyo"></a>shop-tokyo|東京店|`shop-tokyo-390.webp` ・ `shop-tokyo-320.webp`|確認済み・必要な改善は完了|
|<a id="shop-dubai"></a>shop-dubai|ドバイ店|`shop-dubai-390.webp` ・ `shop-dubai-320.webp`|確認済み・必要な改善は完了|

## R6　記録・大会・章末（49件）

|識別子|画面・状態|比較画像（390×844・320×568）|判定|
|---|---|---|---|
|<a id="event-gallery-locked"></a>event-gallery-locked|空のアルバム|`event-gallery-locked-390.webp` ・ `event-gallery-locked-320.webp`|確認済み・必要な改善は完了|
|<a id="event-gallery-hints"></a>event-gallery-hints|未解放のヒント|`event-gallery-hints-390.webp` ・ `event-gallery-hints-320.webp`|確認済み・必要な改善は完了|
|<a id="event-gallery"></a>event-gallery|ギャラリー・すべて|`event-gallery-390.webp` ・ `event-gallery-320.webp`|確認済み・必要な改善は完了|
|<a id="event-gallery-cheki"></a>event-gallery-cheki|ギャラリー・チェキ|`event-gallery-cheki-390.webp` ・ `event-gallery-cheki-320.webp`|確認済み・必要な改善は完了|
|<a id="event-gallery-purikura"></a>event-gallery-purikura|ギャラリー・受取写真|`event-gallery-purikura-390.webp` ・ `event-gallery-purikura-320.webp`|確認済み・必要な改善は完了|
|<a id="event-gallery-still"></a>event-gallery-still|ギャラリー・スチル|`event-gallery-still-390.webp` ・ `event-gallery-still-320.webp`|確認済み・必要な改善は完了|
|<a id="event-gallery-viewer"></a>event-gallery-viewer|作品拡大|`event-gallery-viewer-390.webp` ・ `event-gallery-viewer-320.webp`|確認済み・必要な改善は完了|
|<a id="event-gallery-awards"></a>event-gallery-awards|ギャラリー・アワード|`event-gallery-awards-390.webp` ・ `event-gallery-awards-320.webp`|確認済み・必要な改善は完了|
|<a id="event-gallery-routes"></a>event-gallery-routes|ルート記録|`event-gallery-routes-390.webp` ・ `event-gallery-routes-320.webp`|確認済み・必要な改善は完了|
|<a id="event-gallery-filter"></a>event-gallery-filter|キャラ絞り込み|`event-gallery-filter-390.webp` ・ `event-gallery-filter-320.webp`|確認済み・必要な改善は完了|
|<a id="event-clear1"></a>event-clear1|第1章クリア|`event-clear1-390.webp` ・ `event-clear1-320.webp`|確認済み・必要な改善は完了|
|<a id="event-clear2"></a>event-clear2|第2章クリア|`event-clear2-390.webp` ・ `event-clear2-320.webp`|確認済み・必要な改善は完了|
|<a id="event-clear3"></a>event-clear3|第3章クリア|`event-clear3-390.webp` ・ `event-clear3-320.webp`|確認済み・必要な改善は完了|
|<a id="event-clear4"></a>event-clear4|第4章クリア|`event-clear4-390.webp` ・ `event-clear4-320.webp`|確認済み・必要な改善は完了|
|<a id="event-clear5"></a>event-clear5|第5章クリア|`event-clear5-390.webp` ・ `event-clear5-320.webp`|確認済み・必要な改善は完了|
|<a id="event-credits"></a>event-credits|スタッフロール|`event-credits-390.webp` ・ `event-credits-320.webp`|確認済み・必要な改善は完了|
|<a id="event-ten-years"></a>event-ten-years|十年後|`event-ten-years-390.webp` ・ `event-ten-years-320.webp`|確認済み・必要な改善は完了|
|<a id="event-ending"></a>event-ending|エンドリザルト・周回|`event-ending-390.webp` ・ `event-ending-320.webp`|確認済み・必要な改善は完了|
|<a id="event-loss"></a>event-loss|コンティニュー|`event-loss-390.webp` ・ `event-loss-320.webp`|確認済み・必要な改善は完了|
|<a id="event-retry"></a>event-retry|再挑戦・難易度選択|`event-retry-390.webp` ・ `event-retry-320.webp`|確認済み・必要な改善は完了|
|<a id="event-retry-vote"></a>event-retry-vote|再挑戦・承認|`event-retry-vote-390.webp` ・ `event-retry-vote-320.webp`|確認済み・必要な改善は完了|
|<a id="event-day"></a>event-day|大会当日|`event-day-390.webp` ・ `event-day-320.webp`|確認済み・必要な改善は完了|
|<a id="event-entry"></a>event-entry|選手紹介|`event-entry-390.webp` ・ `event-entry-320.webp`|確認済み・必要な改善は完了|
|<a id="event-round"></a>event-round|ラウンド表示|`event-round-390.webp` ・ `event-round-320.webp`|確認済み・必要な改善は完了|
|<a id="event-interval"></a>event-interval|幕間|`event-interval-390.webp` ・ `event-interval-320.webp`|確認済み・必要な改善は完了|
|<a id="event-live"></a>event-live|大会中継|`event-live-390.webp` ・ `event-live-320.webp`|確認済み・必要な改善は完了|
|<a id="event-judge"></a>event-judge|審査員投票|`event-judge-390.webp` ・ `event-judge-320.webp`|確認済み・必要な改善は完了|
|<a id="event-standings"></a>event-standings|中間順位|`event-standings-390.webp` ・ `event-standings-320.webp`|確認済み・必要な改善は完了|
|<a id="event-count"></a>event-count|優勝者発表|`event-count-390.webp` ・ `event-count-320.webp`|確認済み・必要な改善は完了|
|<a id="event-final"></a>event-final|最終票|`event-final-390.webp` ・ `event-final-320.webp`|確認済み・必要な改善は完了|
|<a id="event-champion"></a>event-champion|優勝表彰|`event-champion-390.webp` ・ `event-champion-320.webp`|確認済み・必要な改善は完了|
|<a id="event-champion-result"></a>event-champion-result|大会結果・工程評価|`event-champion-result-390.webp` ・ `event-champion-result-320.webp`|確認済み・必要な改善は完了|
|<a id="event-taste"></a>event-taste|大会結果・一台の特性|`event-taste-390.webp` ・ `event-taste-320.webp`|確認済み・必要な改善は完了|
|<a id="event-ranking"></a>event-ranking|大会結果・最終順位|`event-ranking-390.webp` ・ `event-ranking-320.webp`|確認済み・必要な改善は完了|
|<a id="event-breakdown"></a>event-breakdown|得票内訳|`event-breakdown-390.webp` ・ `event-breakdown-320.webp`|確認済み・必要な改善は完了|
|<a id="event-review"></a>event-review|審査員評|`event-review-390.webp` ・ `event-review-320.webp`|確認済み・必要な改善は完了|
|<a id="event-lose"></a>event-lose|順位発表・敗退|`event-lose-390.webp` ・ `event-lose-320.webp`|確認済み・必要な改善は完了|
|<a id="event-lose-result"></a>event-lose-result|大会結果・敗退|`event-lose-result-390.webp` ・ `event-lose-result-320.webp`|確認済み・必要な改善は完了|
|<a id="event-ch2-entry"></a>event-ch2-entry|県大会・会場案内|`event-ch2-entry-390.webp` ・ `event-ch2-entry-320.webp`|確認済み・必要な改善は完了|
|<a id="event-ch2-ready"></a>event-ch2-ready|県大会・開始案内|`event-ch2-ready-390.webp` ・ `event-ch2-ready-320.webp`|確認済み・必要な改善は完了|
|<a id="event-ch2-standings"></a>event-ch2-standings|県大会・持ち点|`event-ch2-standings-390.webp` ・ `event-ch2-standings-320.webp`|確認済み・必要な改善は完了|
|<a id="event-ch3-entry"></a>event-ch3-entry|全国大会・会場案内|`event-ch3-entry-390.webp` ・ `event-ch3-entry-320.webp`|確認済み・必要な改善は完了|
|<a id="event-ch3-ready"></a>event-ch3-ready|全国大会・開始案内|`event-ch3-ready-390.webp` ・ `event-ch3-ready-320.webp`|確認済み・必要な改善は完了|
|<a id="event-ch3-result"></a>event-ch3-result|全国大会・最終結果|`event-ch3-result-390.webp` ・ `event-ch3-result-320.webp`|確認済み・必要な改善は完了|
|<a id="event-ch3-win"></a>event-ch3-win|全国大会・日本第一代表|`event-ch3-win-390.webp` ・ `event-ch3-win-320.webp`|確認済み・必要な改善は完了|
|<a id="event-ch4-standings"></a>event-ch4-standings|世界大会・持ち点|`event-ch4-standings-390.webp` ・ `event-ch4-standings-320.webp`|確認済み・必要な改善は完了|
|<a id="event-ch5-first"></a>event-ch5-first|観客投票・前半|`event-ch5-first-390.webp` ・ `event-ch5-first-320.webp`|確認済み・必要な改善は完了|
|<a id="event-ch5-match"></a>event-ch5-match|観客投票・結果|`event-ch5-match-390.webp` ・ `event-ch5-match-320.webp`|確認済み・必要な改善は完了|
|<a id="event-ch5-match-detail"></a>event-ch5-match-detail|観客投票・詳細|`event-ch5-match-detail-390.webp` ・ `event-ch5-match-detail-320.webp`|確認済み・必要な改善は完了|

## R7　体力の案内と回復（2件）

|識別子|画面・状態|比較画像（390×844・320×568）|判定|
|---|---|---|---|
|<a id="book-stamina-guide"></a>book-stamina-guide|体力低下の案内|`book-stamina-guide-390.webp` ・ `book-stamina-guide-320.webp`|確認済み・必要な改善は完了|
|<a id="book-stamina-offer"></a>book-stamina-offer|体力回復の選択|`book-stamina-offer-390.webp` ・ `book-stamina-offer-320.webp`|確認済み・必要な改善は完了|
