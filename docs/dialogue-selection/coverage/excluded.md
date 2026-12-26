# 総場面数に含めなかった確認項目

[カバー表](../COVERAGE.md)

一覧作成時に拾った項目のうち、内部例外、旧仕様、重複表示など 126 項目。

| ファイル | 識別子 | 確認内容 |
| --- | --- | --- |
| `data/dialogue/axe_tutorial.json` | `axe_tutorial.info` | メタのみ確認。斧投げチュートリアルの説明。 |
| `data/dialogue/hiyori.json` | `hiyori.info` | メタのみ確認。ひよりの交流の前提フラグ表。 |
| `remake/js/versus/audio-prime.js` | `audio-prime` | RIFF・WAVEは音声ヘッダー。表示文なし、集計外。 |
| `data/story_routes.json` | `story_routes` | 制御用メタデータ。訪問と交際の条件を参照。 |
| `remake/data/choice-hints.json` | `choice-hints` | 推奨選択肢のコメントを照合。growthChoiceIndex は推奨番号のみを返し、note と reason は非表示のため指摘から除外。 |
| `remake/js/appearance/model.js` | `model` | 内部の検証エラーは非表示のため除外。外観未読込時は別の日本語案内。 |
| `remake/js/axe-rush/session.js` | `session` | セッションの例外は内部エラーで、画面上に出ないため除外。 |
| `remake/js/chapters/ch1.js` | `isRewardCue` | 台詞と報酬案内を見分ける内部判定。単独で表示されないため除外。 |
| `remake/js/chapters/ch2-city-data.js` | `loadPreparationDialogues` | 台本データ不備の開発用例外。 |
| `remake/js/chapters/ch2-story.js` | `readStep` | 例外と開発用の警告。画面用の別の復旧案内があるため内部メッセージは除外。 |
| `remake/js/chapters/ch2-tournament-state.js` | `tournamentProgress` | 例外と開発用の警告。画面用の別の復旧案内があるため内部メッセージは除外。 |
| `remake/js/chapters/ch2-tournament-state.js` | `castVotes` | 例外と開発用の警告。画面用の別の復旧案内があるため内部メッセージは除外。 |
| `remake/js/chapters/ch2-tournament-state.js` | `recordResult` | 例外と開発用の警告。画面用の別の復旧案内があるため内部メッセージは除外。 |
| `remake/js/chapters/ch2-tournament.js` | `read` | 例外と開発用の警告。画面用の別の復旧案内があるため内部メッセージは除外。 |
| `remake/js/chapters/ch2.js` | `scene` | 例外と開発用の警告。画面用の別の復旧案内があるため内部メッセージは除外。 |
| `remake/js/chapters/ch2.js` | `continueDayOne` | 例外と開発用の警告。画面用の別の復旧案内があるため内部メッセージは除外。 |
| `remake/js/chapters/ch3-aftermath-progress.js` | `beginChapterThreeAftermath` | 例外と開発用の警告。画面用の別の復旧案内があるため内部メッセージは除外。 |
| `remake/js/chapters/ch3-aftermath-progress.js` | `chapterThreeAftermathProgress` | 例外と開発用の警告。画面用の別の復旧案内があるため内部メッセージは除外。 |
| `remake/js/chapters/ch3-aftermath.js` | `playScene` | 例外と開発用の警告。画面用の別の復旧案内があるため内部メッセージは除外。 |
| `remake/js/chapters/ch3-progress.js` | `chapterThreeProgress` | 内部の読込・進行検証用のエラー文。画面表示用の復旧案内とは別のため除外。 |
| `remake/js/chapters/ch3-social.js` | `loadTokyoSocial` | 内部の読込・進行検証用のエラー文。画面表示用の復旧案内とは別のため除外。 |
| `remake/js/chapters/ch3-tournament-state.js` | `rivalQuality` | 内部の読込・進行検証用のエラー文。画面表示用の復旧案内とは別のため除外。 |
| `remake/js/chapters/ch3-tournament-state.js` | `tournamentProgress` | 内部の読込・進行検証用のエラー文。画面表示用の復旧案内とは別のため除外。 |
| `remake/js/chapters/ch3-tournament-state.js` | `startAttempt` | 内部の読込・進行検証用のエラー文。画面表示用の復旧案内とは別のため除外。 |
| `remake/js/chapters/ch3-tournament-state.js` | `beginStep` | 内部の読込・進行検証用のエラー文。画面表示用の復旧案内とは別のため除外。 |
| `remake/js/chapters/ch3-tournament-state.js` | `finishStep` | 内部の読込・進行検証用のエラー文。画面表示用の復旧案内とは別のため除外。 |
| `remake/js/chapters/ch3-tournament-state.js` | `tastingEffect` | 内部の読込・進行検証用のエラー文。画面表示用の復旧案内とは別のため除外。 |
| `remake/js/chapters/ch3-tournament-state.js` | `castVotes` | 内部の読込・進行検証用のエラー文。画面表示用の復旧案内とは別のため除外。 |
| `remake/js/chapters/ch3-tournament-state.js` | `recordResult` | 内部の読込・進行検証用のエラー文。画面表示用の復旧案内とは別のため除外。 |
| `remake/js/chapters/ch3-tournament.js` | `voteAfterDialogue` | 内部の読込・進行検証用のエラー文。画面表示用の復旧案内とは別のため除外。 |
| `remake/js/chapters/ch3-trials.js` | `makeTrial` | 内部検証用の例外は非表示のため除外。 |
| `remake/js/chapters/ch3-trials.js` | `runChapterThreeTrial` | 内部検証用の例外は非表示のため除外。 |
| `remake/js/chapters/ch3.js` | `loadIntroDialogues` | 内部検証用の例外は非表示のため除外。 |
| `remake/js/chapters/ch4-beach.js` | `chapterFourBeachScript` | 内部検証用の例外は非表示のため除外。 |
| `remake/js/chapters/ch4-desert.js` | `loadNoorConfession` | 内部の未読込例外。画面用の通知はvisitDesert側なので除外。 |
| `remake/js/chapters/ch4-prep.js` | `readPrologueScene` | 進行の検証・中断例外のため画面向けの校正から除外。 |
| `remake/js/chapters/ch4-progress.js` | `chapterFourProgress` | 進行の検証・中断例外のため画面向けの校正から除外。 |
| `remake/js/chapters/ch4-staff-work.js` | `chapterFourStaffNightEvent` | 進行の検証・中断例外のため画面向けの校正から除外。 |
| `remake/js/chapters/ch4-tournament-state.js` | `rulesFor` | 進行の検証・中断例外のため画面向けの校正から除外。 |
| `remake/js/chapters/ch4-tournament-state.js` | `chapterFourMatch` | 進行の検証・中断例外のため画面向けの校正から除外。 |
| `remake/js/chapters/ch4-tournament-state.js` | `beginChapterFourStep` | 進行の検証・中断例外のため画面向けの校正から除外。 |
| `remake/js/chapters/ch4-tournament-state.js` | `qualityAt` | 進行の検証・中断例外のため画面向けの校正から除外。 |
| `remake/js/chapters/ch4-tournament-state.js` | `chapterFourQuality` | 進行の検証・中断例外のため画面向けの校正から除外。 |
| `remake/js/chapters/ch4-tournament-state.js` | `finishChapterFourStep` | 進行の検証・中断例外のため画面向けの校正から除外。 |
| `remake/js/chapters/ch4.js` | `readScene` | 台本がないときの内部例外。 |
| `remake/js/chapters/ch5-party.js` | `prepareParty` | 進行確認用の例外は非表示のため除外。 |
| `remake/js/chapters/ch5-progress.js` | `chapterFiveProgress` | 進行確認用の例外は非表示のため除外。 |
| `remake/js/chapters/ch5.js` | `loadEndingRoutes` | 進行確認用の例外は非表示のため除外。 |
| `remake/js/chapters/ch5.js` | `startMatch` | 進行確認用の例外は非表示のため除外。 |
| `remake/js/chapters/ch5.js` | `renderStaffRoll` | 進行確認用の例外は非表示のため除外。 |
| `remake/js/chapters/ch5.js` | `preparePostEnding` | 進行確認用の例外は非表示のため除外。 |
| `remake/js/chapters/continue-view.js` | `EMPHASIS` | 既存台詞の強調に用いる語句の一覧。単独表示されないため除外。 |
| `remake/js/chapters/departure-prep.js` | `loadDepartureTalks` | 開発者向けの警告は非表示のため除外。 |
| `remake/js/chapters/tokyo-mukai.js` | `MUKAI_ORDERS` | 旧二択注文の定数。互換用のデータで現行の店番ゲームでは非表示のため除外。 |
| `remake/js/core/audio.js` | `audio` | 音声・引き継ぎ・台本読込の内部用記述とエラーは画面に出ないため除外。 |
| `remake/js/core/carry.js` | `carry` | 周回引き継ぎ対象を記す内部コメント用データ。新しい消費アイテムと効果を持ち越す。 |
| `remake/js/core/chapter-data.js` | `chapter-data` | 音声・引き継ぎ・台本読込の内部用記述とエラーは画面に出ないため除外。 |
| `remake/js/core/growth-board-layout.js` | `growth-board-layout` | 盤の座標や要所の不一致は検証用のエラー。通常画面の文言から除外。 |
| `remake/js/core/growth-board.js` | `growth-board` | 現行はレベル制に固定。旧盤の重複表示と章冒頭の組み直し通知は本編に出ないため除外。 |
| `remake/js/core/growth-chapter-notice.js` | `growth-chapter-notice` | 現行はレベル制に固定。旧盤の重複表示と章冒頭の組み直し通知は本編に出ないため除外。 |
| `remake/js/core/loading-prefetch.js` | `loading-prefetch` | 事前読込用のエラーは内部向けのため除外。 |
| `remake/js/core/ngplus-measurement.js` | `ngplus-measurement` | 周回条件の比較用シナリオ、集計表とエラーは画面に出ないため除外。 |
| `remake/js/core/recovery-client.js` | `recovery-client` | POST は通信メソッドで表示対象外。 |
| `remake/js/core/transfer-progress.js` | `transfer-progress` | 内部の移行例外。 |
| `remake/js/core/ui-theme.js` | `ui-theme` | 設定は紙とラベンダーに固定。テーマの番号と素材メモ、旧版の選択肢は通常画面に出ないため除外。 |
| `remake/js/core/vn-fonts.js` | `vn-fonts` | あいうえおはフォント読込用の見本文。画面には出ないため除外。 |
| `remake/js/craft/rank-music.js` | `rank-music` | 楽曲識別と内部の読込エラー。 |
| `remake/js/daily/growth-board-help.js` | `PERK_HELP` | 営業と心得の盤の表示条件、遊び方と照合。 旧盤専用部分は検査用で表示なし。 |
| `remake/js/daily/growth-board-help.js` | `HELP_PAGES` | 旧盤のヘルプ。growth-mode.jsで本編は常にレベル制、検査用のため表示なし。 |
| `remake/js/daily/growth-board-help.js` | `openBoardHelp` | 営業と心得の盤の表示条件、遊び方と照合。 旧盤専用部分は検査用で表示なし。 |
| `remake/js/daily/growth-board-screen.js` | `payText` | 営業と心得の盤の表示条件、遊び方と照合。 旧盤専用部分は検査用で表示なし。 |
| `remake/js/daily/growth-board-screen.js` | `PLACE_JA` | 営業と心得の盤の表示条件、遊び方と照合。 旧盤専用部分は検査用で表示なし。 |
| `remake/js/daily/growth-board-screen.js` | `openBoard` | 旧盤。growth-mode.jsで本編は常にレベル制のため表示なし。旧セーブ比較用。 |
| `remake/js/daily/growth-board-screen.js` | `REFLECTIONS` | 旧盤。growth-mode.jsで本編は常にレベル制のため表示なし。旧セーブ比較用。 |
| `remake/js/daily/growth-board-screen.js` | `perkReflection` | 旧盤。growth-mode.jsで本編は常にレベル制のため表示なし。旧セーブ比較用。 |
| `remake/js/daily/growth-board-tutorial.js` | `TUTORIAL_STEPS` | 旧盤。growth-mode.jsで本編は常にレベル制のため表示なし。旧セーブ比較用。 |
| `remake/js/daily/growth-board-tutorial.js` | `CAPPED_WHITE_LINE` | 旧盤。growth-mode.jsで本編は常にレベル制のため表示なし。旧セーブ比較用。 |
| `remake/js/daily/growth-board-tutorial.js` | `startBoardTutorial` | 旧盤。growth-mode.jsで本編は常にレベル制のため表示なし。旧セーブ比較用。 |
| `remake/js/daily/growth-fx.js` | `growth-fx` | 旧盤。growth-mode.jsで本編は常にレベル制のため表示なし。旧セーブ比較用。 |
| `remake/js/daily/hud.js` | `announceGrowth` | 旧盤専用の火種通知。レベル制は別経路で表示。 |
| `remake/js/daily/kuji.js` | `previewReveal` | 演出プレビュー用の分岐。 |
| `remake/js/daily/menu.js` | `boardShortcut` | レベル制では表示しない旧盤のショートカット。 |
| `remake/js/daily/menu.js` | `statusTab` | レベル制では使用しない旧盤の能力紹介。 |
| `remake/js/daily/menu.js` | `growthCards` | レベル制では表示しない旧盤の育成カード。 |
| `remake/js/daily/reel.js` | `LEGACY_REWARD_GUIDE` | 旧版の報酬案内。本編では表示なし。 |
| `remake/js/daily/reel.js` | `force` | 検査向けの強制呼び出し。通常時は表示なし。 |
| `remake/js/daily/status.js` | `boardMeTab` | 旧盤の表示。レベル制では表示なし。 |
| `remake/js/daily/tonari-floor-view.js` | `recipeNode` | 店番の来店・接客・注文・営業結果と、営業時間、雨・気温・季節の条件を確認。 |
| `remake/js/looks/index.js` | `index` | コンソール専用。 |
| `remake/js/looks/vertical/board.js` | `board` | 既定レベル制で旧盤は非表示。 |
| `remake/js/looks/vertical/hose-preview.js` | `hose-preview` | 絵の色指定のみ。 |
| `remake/js/looks/vertical/rig-portrait.js` | `rig-portrait` | 画像処理の例外名のみ。 |
| `remake/js/looks/vertical/rig-preview.js` | `rig-preview` | 絵の色指定のみ。 |
| `remake/js/looks/vertical/tong-preview.js` | `tong-preview` | 絵の色指定のみ。 |
| `remake/js/minigames/axe-pull-model.js` | `axe-pull-model` | 試作の例外メッセージのみ。 |
| `remake/js/minigames/ichidai-blend.js` | `ichidai-blend` | 「清涼」は練習時の初回注文として表示。「デッキにない初期札」は内部エラーで、表示文から除外。 |
| `remake/js/minigames/ichidai-data.js` | `ichidai-data` | 旧内部データ。七口版の台詞の判定にカードIDは残るが、解説の表示なし。 |
| `remake/js/minigames/ichidai-rules.js` | `ichidai-rules` | 現行対戦から使われない旧ルールの内部ログ。 |
| `remake/js/minigames/minigame-styles.js` | `minigame-styles` | スタイル取得の内部例外。 |
| `remake/js/motions/kuji-fx.js` | `kuji-fx` | コンソールの警告のみ。 |
| `remake/js/motions/kuji-optics.js` | `kuji-optics` | LASTの内部判定のみ。 |
| `remake/js/scenes/chapter-poem.js` | `showChapterPoem` | 巻頭の指定エラー。 |
| `remake/js/scenes/extra.js` | `openExtra` | 読み込みエラーのコンソール出力のみ。 |
| `remake/js/scenes/rule-sheet.js` | `roundPoints` | 配点の区切り文字のみ。 |
| `remake/js/scenes/save-transfer.js` | `transferSettings` | 設定値の検証例外。 |
| `remake/js/scenes/title.js` | `createDebugTap` | デバッグ用の隠し操作。 |
| `remake/js/scenes/trpg-room.js` | `openTrpgRoom` | 旧タイトルからのみ呼び出す読み取り専用の本棚。現行の入口なし。 |
| `remake/js/scenes/trpg-room.js` | `showRoom` | 旧タイトルからのみ呼び出す読み取り専用の本棚。現行の入口なし。 |
| `remake/js/trpg/index.js` | `index` | 素材と読込の内部エラー。 |
| `remake/js/ui/ember-board-samples.js` | `ember-board-samples` | 旧盤の効果見本。 |
| `remake/js/vn/conversation-cutin.js` | `conversation-cutin` | 台本の原文に一致させる演出キー。本文で計上。 |
| `remake/js/vn/conversation-effects-data.js` | `conversation-effects-data` | 演出比較専用の仮台詞で本編表示なし。 |
| `remake/js/vn/text.js` | `text` | 禁則処理の文字表。 |
| `remake/previews/dj/master-tempo.mjs` | `master-tempo` | テンポ設定の内部エラー。 |
| `remake/previews/dj/sfx.mjs` | `sfx` | 効果音の判定キー。 |
| `remake/previews/dj/synth.mjs` | `synth` | 試験音用の内部識別子。 |
| `remake/previews/rokuro/gl.mjs` | `gl` | シェーダと開発ログ。 |
| `remake/css/bundle-1.css` | `bundle-1` | 結合版CSSにも同文が出力される。元の表示側で集計。 |
| `remake/css/bundle-craft-base.css` | `bundle-craft-base` | 結合版CSSにも同文が出力される。元の表示側で集計。 |
| `remake/css/bundle-craft-effects.css` | `bundle-craft-effects` | 結合版CSSにも同文が出力される。元の表示側で集計。 |
| `remake/css/bundle-craft-stage.css` | `bundle-craft-stage` | 結合版CSSにも同文が出力される。元の表示側で集計。 |
| `remake/css/bundle-layout.css` | `bundle-layout` | 結合版CSSにも同文が出力される。元の表示側で集計。 |
| `remake/css/bundle-trpg.css` | `bundle-trpg` | 結合版CSSにも同文が出力される。元の表示側で集計。 |
| `remake/css/bundle-ui.css` | `bundle-ui` | 結合版CSSにも同文が出力される。元の表示側で集計。 |
| `remake/css/continue-encore.css` | `continue-encore` | 旧コンティニュー演出の試作。 |
| `remake/js/versus/duel-room.js` | `duel-room` | POST は通信方式。通信エラーの識別子は画面へ直出しせず、duel.js の日本語に置き換わる。 |
