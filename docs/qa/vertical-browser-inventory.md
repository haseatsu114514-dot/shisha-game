# 縦画面へのブラウザテスト移行台帳

調査基準は main の `95d69b59`。ファイルは `remake/test/` からの相対パス。目的は CI のスイート名またはテストのケース名から採った。

`既定・要確認` はビューポートの既定値や変数を使うため実行条件の確認が必要な候補。共通の `suite()` はビューポートを指定しない場合に 1280×720 を使う。表の数値はソースで見つかった画面幅・高さの組であり、端末回転用の値も含む。縦サイズの指定だけでは、同じ assertion が縦にあるとは判断しない。

縦版自体が横長の端末で出す回転案内、PC の縦列、回転後の進行復帰には、横長のビューポートが必要。廃止した横レイアウト上の操作と、これらの端末条件を区別する。

| ファイル | 横サイズ候補 | 確認内容 | 縦での同等確認 |
| --- | --- | --- | --- |
| `affinity_notifications.mjs` | 1280×720 | Minto identity and relationship progression | 縦サイズ指定あり。ケース単位の重複は要照合 |
| `bgm_browser.mjs` | 既定・要確認 | Recorded sound effects in the browser | 縦の同等ケースは要照合 |
| `bgm_readiness_browser.mjs` | 既定・要確認 | BGM waits for real media readiness and reuses the prepared player | 縦の同等ケースは要照合 |
| `bonds.mjs` | 844×390・1280×720 | Complete bonds, nicknames and lover progression | 縦の同等ケースは要照合 |
| `browser/action_context.mjs` | 844×390 | Action and night scene contexts | 縦の同等ケースは要照合 |
| `browser/adam_eden_711.mjs` | 844×390・1280×720 | Adam and EDEN adopted art | 縦の同等ケースは要照合 |
| `browser/affinity_gates.mjs` | 844×390 | Hiyori, Samechan and relationship UI | 縦の同等ケースは要照合 |
| `browser/audio_entry_diagnostics.mjs` | 1280×720 | Recorded sound effects in the browser | 縦の同等ケースは要照合 |
| `browser/audio_modes.mjs` | 844×390・1280×720 | Recorded sound effects in the browser | 縦の同等ケースは要照合 |
| `browser/axe_audio_performance.mjs` | 1280×720 | Axe throw on PC and touch | 縦の同等ケースは要照合 |
| `browser/axe_bar_discovery.mjs` | 844×390 | Hiyori, Samechan and relationship UI | 縦の同等ケースは要照合 |
| `browser/axe_bgm_788.mjs` | 既定・要確認 | Axe throw on PC and touch | 縦の同等ケースは要照合 |
| `browser/axe_lesson.mjs` | 844×390・1280×800 | Axe throw on PC and touch | 縦サイズ指定あり。ケース単位の重複は要照合 |
| `browser/axe_menu_decor.mjs` | 既定・要確認 | Axe throw on PC and touch | 縦の同等ケースは要照合 |
| `browser/axe_polish.mjs` | 844×390・1280×720・1280×800 | Axe throw on PC and touch | 縦サイズ指定あり。ケース単位の重複は要照合 |
| `browser/axe_tap_pull.mjs` | 740×200・740×320・844×390・932×430・1200×700・1280×720 | Axe throw on PC and touch | 縦の同等ケースは要照合 |
| `browser/axe_throw.mjs` | 844×390・1280×720・1280×800 | Axe throw on PC and touch | 縦サイズ指定あり。ケース単位の重複は要照合 |
| `browser/axe_versus.mjs` | 844×390 | Axe throw on PC and touch | 縦サイズ指定あり。ケース単位の重複は要照合 |
| `browser/bgm_tempo_continuity.mjs` | 既定・要確認 | Real media clock + production audio module; tiny generated WAV, no game assets. | 縦の同等ケースは要照合 |
| `browser/board_focus.mjs` | 844×390 | Growth board keyboard focus (aria-modal, Tab/Shift+Tab stay inside, redraws keep focus, close returns to MENU) and the same-effect note (#1801 U4/U2) | 縦の同等ケースは要照合 |
| `browser/board_notification_visibility.mjs` | 844×390 | Paper mastery/purchase notices and stable board selection, undo and saved lit markers | 縦の同等ケースは要照合 |
| `browser/board_phone_text.mjs` | 844×340・844×390・932×430 | Growth board on landscape phones: text/tap minimums and the payment line kept beside the pinned actions | 縦の同等ケースは要照合 |
| `browser/board_tutorial.mjs` | 既定・要確認 | Growth board first-time tutorial and starter fire (board_tutorial) | 縦の同等ケースは要照合 |
| `browser/camel_duel_zoom.mjs` | 844×390 | Camel race duel camera: zooms on a sustained close leading pair, keeps the controls usable on touch, ends at the finish and is skipped with reduced motion (#4613) | 縦の同等ケースは要照合 |
| `browser/camel_judge_feedback.mjs` | 844×390 | ラクダレースの判定表示・スタミナ予告・加速（観客ティッカーなし） | 縦サイズ指定あり。ケース単位の重複は要照合 |
| `browser/camel_stamina_feedback.mjs` | 844×390 | ラクダレースの判定表示・スタミナ予告・加速（観客ティッカーなし） | 縦の同等ケースは要照合 |
| `browser/ch1_arrival.mjs` | 既定・要確認 | Chapter 1 arrival conflict order and SAVE compatibility (#2089) | 縦の同等ケースは要照合 |
| `browser/ch1_eve.mjs` | 844×390 | Chapter 1 eve choices and saves | 縦の同等ケースは要照合 |
| `browser/ch1_feedback.mjs` | 844×390 | Opening checkpoints and lover milestones | 縦の同等ケースは要照合 |
| `browser/ch1_first_play_feedback.mjs` | 844×390 | Chapter 1: foil ring feedback and same-day LIME reply guide | 縦サイズ指定あり。ケース単位の重複は要照合 |
| `browser/ch1_loading.mjs` | 844×390 | Chapter 1 loading, playtest fixes and early contacts | 縦の同等ケースは要照合 |
| `browser/ch1_opening_resume.mjs` | 844×390 | Opening checkpoints and lover milestones | 縦サイズ指定あり。ケース単位の重複は要照合 |
| `browser/ch1_practice.mjs` | 844×390 | Chapter 1 focused practice and saves | 縦の同等ケースは要照合 |
| `browser/ch1_presentation.mjs` | 844×390 | Chapter 1 presentation, first brew and deliveries | 縦の同等ケースは要照合 |
| `browser/ch1_preview.mjs` | 844×390 | Chapter ends: clear screen to next chapter title (trailers removed) | 縦の同等ケースは要照合 |
| `browser/ch1_story_feedback.mjs` | 1180×740 | Chapter 1 presentation, first brew and deliveries | 縦の同等ケースは要照合 |
| `browser/ch1_title_motion.mjs` | 844×390・1440×900 | Approved chapter title cards | 縦の同等ケースは要照合 |
| `browser/ch1_tournament.mjs` | 844×390・1280×720 | Chapter 1 tournament | 縦サイズ指定あり。ケース単位の重複は要照合 |
| `browser/ch1_victory_resume_2190.mjs` | 1180×757 | Chapter 1 victory LOAD scenes, title removal and readable sentence pages | 縦の同等ケースは要照合 |
| `browser/ch1_vote_style.mjs` | 既定・要確認 | シーシャ作りの版（CRN16）と第1章の大会の審査の方式（SKR04）: リニューアル／桜井版の切替と保存・?craft=・作業台の版・攻めの帯・途中経過の見る所・競技規則の第四条 | 縦の同等ケースは要照合 |
| `browser/ch2_choice_echoes.mjs` | 既定・要確認 | Chapter 1 presentation, first brew and deliveries | 縦の同等ケースは要照合 |
| `browser/ch2_daily.mjs` | 844×390 | Chapter 2 browser suite ch2_daily | 縦の同等ケースは要照合 |
| `browser/ch2_followups.mjs` | 844×390 | Chapter 2 browser suite ch2_followups | 縦の同等ケースは要照合 |
| `browser/ch2_main.mjs` | 568×320・844×390 | Chapter 2 browser suite ch2_main | 縦サイズ指定あり。ケース単位の重複は要照合 |
| `browser/ch2_preview.mjs` | 844×390 | Chapter 2 browser suite ch2_preview | 縦の同等ケースは要照合 |
| `browser/ch2_rain_j08.mjs` | 既定・要確認 | Chapter 2 rain weather effects and window masks | 縦の同等ケースは要照合 |
| `browser/ch2_story.mjs` | 844×390・1280×720 | Chapter 2 browser suite ch2_story | 縦の同等ケースは要照合 |
| `browser/ch2_tournament.mjs` | 844×390 | Chapter 2 browser suite ch2_tournament | 縦の同等ケースは要照合 |
| `browser/ch3_departure_prep.mjs` | 既定・要確認 | Chapter 3 three prep days at home before the Tokyo departure (VOL02) | 縦の同等ケースは要照合 |
| `browser/ch3_full_flow.mjs` | 既定・要確認 | Chapter 3 full playthrough on one save | 縦の同等ケースは要照合 |
| `browser/ch3_map_activities.mjs` | 844×390 | Tokyo map and nationwide gym membership | 縦の同等ケースは要照合 |
| `browser/ch3_outings.mjs` | 既定・要確認 | Chapter 3 Tokyo free-time destinations from the map (#1655) | 縦の同等ケースは要照合 |
| `browser/ch3_tokyo_daily.mjs` | 既定・要確認 | Chapter 3 Tokyo days on the shared daily loop (VOL03) | 縦の同等ケースは要照合 |
| `browser/ch3_tournament.mjs` | 既定・要確認 | Chapter 3 national tournament | 縦の同等ケースは要照合 |
| `browser/ch3_trials.mjs` | 既定・要確認 | Chapter 3 post-recovery workbench trials (#1654) | 縦の同等ケースは要照合 |
| `browser/ch4_camel_race.mjs` | 既定・要確認 | Chapter 4 camel race in the real UI (legacy 5-day map and the 14-day daily map): meet, invite, watch, race, record, save/load, replay, one daytime slot; hold-to-whi… | 縦の同等ケースは要照合 |
| `browser/ch4_dubai_daily.mjs` | 844×390 | Chapter 4 Dubai days on the shared daily loop (VOL04), one shisha at the local cafes, the Longlong shop, the eve acquaintance branch, daytime heat, lively nights an… | 縦サイズ指定あり。ケース単位の重複は要照合 |
| `browser/ch4_full_flow.mjs` | 844×390 | Chapter 4 full playthrough on one save | 縦の同等ケースは要照合 |
| `browser/ch4_staff_work.mjs` | 既定・要確認 | ${spec.preparation}-${spec.result}-real-care-and-saved-callback | 縦の同等ケースは要照合 |
| `browser/ch5_catering.mjs` | 既定・要確認 | Chapter 5 catering request by Sumi's LIME: accept, next-day map job, pick a blend for kuji tickets (no money), decline and expiry (DLV) | 縦の同等ケースは要照合 |
| `browser/ch5_full_flow.mjs` | 既定・要確認 | Chapter 5 full playthrough on one save | 縦の同等ケースは要照合 |
| `browser/ch5_home_talks.mjs` | 既定・要確認 | Chapter 5 one-time talks at Adam's, Cloud's and Kanzaki's shops (Kanzaki's rewritten Chapter 2 aftermath) on the real map, then the usual visits | 縦の同等ケースは要照合 |
| `browser/ch5_noor_calls.mjs` | 既定・要確認 | Chapter 5 home rest on the real map: Noor's video call replaces the rest scene for a lover, not on the same night, not for a friend, not recorded when another save … | 縦の同等ケースは要照合 |
| `browser/ch5_shop_stamps.mjs` | 既定・要確認 | Chapter 5 shop stamp book: a stamp after a shop visit, no repeat, last stamp grants kuji tickets, LIME book view (MGR) | 縦の同等ケースは要照合 |
| `browser/ch5_sumi_trial.mjs` | 既定・要確認 | Chapter 5 optional real cup after the prep talk: offer at night, craft, Sumi's answer, decline and resume (#2020 F) | 縦の同等ケースは要照合 |
| `browser/chapter_clear_levelup_3938.mjs` | 740×320・844×390・1280×720 | 第2〜5章の「第N章・完」で、章クリアのレベルアップ・火種の札が本文・成長図・ボタンにかからない | 縦の同等ケースは要照合 |
| `browser/chapter_completion_input.mjs` | 844×390 | Chapter 2/3 completion card input across the final dialogue tap | 縦の同等ケースは要照合 |
| `browser/chapter_moments.mjs` | 844×390・1280×720 | 第2〜4章の山場の演出（味が遠のく・結果発表前の静けさ・四つ目の台の影）の位置・後片付け・再開 | 縦の同等ケースは要照合 |
| `browser/chapter_poems.mjs` | 844×390 | 巻頭ポエムの表示順・操作・再開 | 縦サイズ指定あり。ケース単位の重複は要照合 |
| `browser/chapter_preview.mjs` | 既定・要確認 | Chapter ends: clear screen to next chapter title (trailers removed) | 縦の同等ケースは要照合 |
| `browser/chapter_save_recovery.mjs` | 既定・要確認 | chapter-${chapter}-restart | 縦の同等ケースは要照合 |
| `browser/chapter_titles.mjs` | 640×360・844×390 | Approved chapter title cards | 縦の同等ケースは要照合 |
| `browser/cinema.mjs` | 844×390 | Chapter 2 cinema introduction and facility | 縦の同等ケースは要照合 |
| `browser/coal_training.mjs` | 844×390・1280×720 | Heat feedback and craft progress | 縦の同等ケースは要照合 |
| `browser/continue_closeup.mjs` | 667×375・844×390・1280×720・1920×1080 | Continue close-up, keyboard, lifecycle and output | 縦サイズ指定あり。ケース単位の重複は要照合 |
| `browser/continue_keyboard.mjs` | 844×390・1280×720 | Continue close-up, keyboard, lifecycle and output | 縦サイズ指定あり。ケース単位の重複は要照合 |
| `browser/continue_lifecycle.mjs` | 844×390・1280×720 | Continue close-up, keyboard, lifecycle and output | 縦サイズ指定あり。ケース単位の重複は要照合 |
| `browser/continue_output.mjs` | 1280×720 | Continue close-up, keyboard, lifecycle and output | 縦の同等ケースは要照合 |
| `browser/continue_vertical.mjs` | 1280×720 | Portrait continue presentation: title resume smoke and tournament CONTINUE manga layout | 環境固有。端末を回したときの進行とカウントダウンの維持 |
| `browser/conversation_cutin_2990.mjs` | 既定・要確認 | Conversation cut-ins in the main VN engine (#2990, #3417, CCR redesign): every placement plays, partner lines wait for the text, enter/leave, SKIP/LOG | 縦の同等ケースは要照合 |
| `browser/conversation_effects_2828.mjs` | 既定・要確認 | Conversation effects in the main VN engine (#2828): beat, BGM duck, [pause], inner voice, [shiver] | 縦の同等ケースは要照合 |
| `browser/conversation_ui.mjs` | 844×390・844×438・1280×768 | Approved chapter 1 scenes and salaryman portraits | 縦の同等ケースは要照合 |
| `browser/craft_cues_2190.mjs` | 1180×740・1280×720 | Craft action limits and practice labels | 縦の同等ケースは要照合 |
| `browser/craft_layout_2190.mjs` | 1180×740・1280×720 | Horizontal mix recipe, status explanation and full result details (#2190) | 縦の同等ケースは要照合 |
| `browser/craft_layout_703.mjs` | 844×390 | Packing and craft layout on PC, landscape touch and the portrait rotate guard (#703) | 縦サイズ指定あり。ケース単位の重複は要照合 |
| `browser/craft_materials.mjs` | 844×390・1280×720 | Craft materials | 縦サイズ指定あり。ケース単位の重複は要照合 |
| `browser/craft_phone_detail_links.mjs` | 844×340・844×390 | Landscape phone detail links tap target | 縦の同等ケースは要照合 |
| `browser/craft_phone_layout.mjs` | 既定・要確認 | スマホ横持ちの桜井版の作業台（PHN）: 全工程で文字・押す所・絵が、ステージの外へ出ない／入れ物に切られない／実寸11.4px・44pxを割らない／別の部品に覆われない。はじめの状態（844×390）と、育成済み（効果の印・単体で勝負・香りの記憶・ズボー・味の名前を伏せる）の3サイズ | 縦の同等ケースは要照合 |
| `browser/craft_phone_text.mjs` | 844×340・844×390 | Landscape phone craft stage text size | 縦の同等ケースは要照合 |
| `browser/craft_progress.mjs` | 740×320・844×390・1280×720 | Heat feedback and craft progress | 縦の同等ケースは要照合 |
| `browser/craft_rank_hud.mjs` | 568×320・844×390・1280×720 | Isolated craft rank header on PC and landscape touch | 縦サイズ指定あり。ケース単位の重複は要照合 |
| `browser/craft_rank_wire.mjs` | 844×340・844×390・1180×740 | Craft rank during real sessions and cleanup | 縦サイズ指定あり。ケース単位の重複は要照合 |
| `browser/craft_readiness.mjs` | 既定・要確認 | Craft scene readiness and actions | 縦の同等ケースは要照合 |
| `browser/craft_result_card.mjs` | 640×360・844×390・1280×720 | Craft result PNG download on desktop and touch screens | 縦の同等ケースは要照合 |
| `browser/craft_version.mjs` | 844×390 | 制作の桜井版統一（#3795）: 全章の入口・旧SAVE・チュートリアルのランクと攻めの帯、独立プレビューの旧版比較 | 縦の同等ケースは要照合 |
| `browser/daily_menu.mjs` | 568×320・844×390 | Full-screen daily MENU: four read-only tabs, keys, save guard and landscape layout (#2097) | 縦サイズ指定あり。ケース単位の重複は要照合 |
| `browser/debug_tools.mjs` | 844×390・1280×720 | Debug tools for development: ?debug=1 panel, speed, auto shisha-making (debug_tools) | 縦サイズ指定あり。ケース単位の重複は要照合 |
| `browser/desert_ride.mjs` | 844×390 | DESERT RIDE on PC and touch, reduced motion, and the chapter 4 outing with save/load and interruption | 縦サイズ指定あり。ケース単位の重複は要照合 |
| `browser/desert_ride_feel.mjs` | 既定・要確認 | DESERT RIDE feel: hit stops, recover cue, instant lean, squash and stretch, goal afterglow, short restart, next goal, reduced motion | 縦の同等ケースは要照合 |
| `browser/desert_ride_guide.mjs` | 844×390 | DESERT RIDE return-to-course guide and practice lesson spacing | 縦の同等ケースは要照合 |
| `browser/dev_tools.mjs` | 既定・要確認 | Developer tools available on this branch | 縦の同等ケースは要照合 |
| `browser/dj_club.mjs` | 既定・要確認 | Club SEAM from the game: first meeting with the owner, embedded DJ, result recorded to state.dj, no time used (DJS10/DJS12) | 縦の同等ケースは要照合 |
| `browser/dj_preview.mjs` | 844×390・1280×720 | Independent DJ preview WebAudio and controls | 縦の同等ケースは要照合 |
| `browser/early_contacts_705.mjs` | 844×390 | Chapter 1 loading, playtest fixes and early contacts | 縦の同等ケースは要照合 |
| `browser/facility_icons.mjs` | 844×390・1280×900 | Store logos, map facilities and shop UI | 縦サイズ指定あり。ケース単位の重複は要照合 |
| `browser/facility_map.mjs` | 844×390・1280×900 | Store logos, map facilities and shop UI | 縦サイズ指定あり。ケース単位の重複は要照合 |
| `browser/first_brew.mjs` | 844×390 | Chapter 1 presentation, first brew and deliveries | 縦の同等ケースは要照合 |
| `browser/first_brew_care.mjs` | 既定・要確認 | Portrait first customer and tournament optional care | 縦サイズ指定あり。ケース単位の重複は要照合 |
| `browser/first_brew_finish.mjs` | 既定・要確認 | Chapter 1 presentation, first brew and deliveries | 縦の同等ケースは要照合 |
| `browser/flavor_card.mjs` | 1280×720 | Flavor card from the result and chapter-clear screens: templates, PNG save, Web Share and X fallback | 縦サイズ指定あり。ケース単位の重複は要照合 |
| `browser/flavor_expression.mjs` | 844×390 | Compact flavor features, forecasts and actual cup review | 縦の同等ケースは要照合 |
| `browser/flavor_mastery.mjs` | 844×390 | Flavor mastery and private leaves in actual UI | 縦の同等ケースは要照合 |
| `browser/foil_skip.mjs` | 既定・要確認 | Craft scene readiness and actions | 縦の同等ケースは要照合 |
| `browser/form_font_doubletap.mjs` | 844×340・844×390 | Landscape-only game display on PC and touch, legacy DS preference migration | 縦の同等ケースは要照合 |
| `browser/full_day_rest.mjs` | 844×390 | Full-day rest | 縦の同等ケースは要照合 |
| `browser/gallery.mjs` | 844×390・1280×720 | Title layout, contacts, home shisha and practice | 縦サイズ指定あり。ケース単位の重複は要照合 |
| `browser/game_layout.mjs` | 568×320・844×390・1280×720 | Landscape-only game display on PC and touch, legacy DS preference migration | 縦の同等ケースは要照合 |
| `browser/gameover_title_center.mjs` | 既定・要確認 | Continue close-up, keyboard, lifecycle and output | 縦の同等ケースは要照合 |
| `browser/growth_board_denominator.mjs` | 既定・要確認 | Growth board, status and menu share one stat denominator statTotal (#2444) | 縦の同等ケースは要照合 |
| `browser/growth_chapter_notice.mjs` | 844×390 | Growth board chapter-start notice: new skills, respec card and map reminder on the first daily morning (#1801 C10) | 縦の同等ケースは要照合 |
| `browser/growth_fx.mjs` | 844×390・1331×760 | Growth level-up reward chips, colour-fire note, board light/commit effects, tap-again lighting, gain pops, commit banner, lesson flow and tags, peak show, map lesso… | 縦の同等ケースは要照合 |
| `browser/growth_levelup.mjs` | 844×390・1280×720・1331×760 | Growth HUD gauge, EXP chip, night level-up and hidane badge (?growth=1), part 1/2 / Growth HUD gauge, EXP chip, night level-up and hidane badge (?growth=1), part 2/2 | 縦サイズ指定あり。ケース単位の重複は要照合 |
| `browser/heat_advice.mjs` | 既定・要確認 | Heat feedback and craft progress | 縦の同等ケースは要照合 |
| `browser/hiyori_axe_assets.mjs` | 844×390・1280×720 | Hiyori axe art | 縦の同等ケースは要照合 |
| `browser/hiyori_axe_natural.mjs` | 844×390・1280×720 | Natural New Game to the axe story / Natural New Game to Hiyori work / Natural New Game to Hiyori gift (pc) / Natural New Game to Hiyori gift (mobile) | 縦の同等ケースは要照合 |
| `browser/hiyori_axe_story.mjs` | 844×390 | Hiyori formal axe story | 縦の同等ケースは要照合 |
| `browser/hiyori_gate.mjs` | 844×390 | LIME invitation reminders and Hiyori gate | 縦の同等ケースは要照合 |
| `browser/hiyori_hagal.mjs` | 844×390 | Hiyori work and relationship story | 縦の同等ケースは要照合 |
| `browser/hiyori_work_relationship.mjs` | 844×390 | Hiyori work and relationship story | 縦の同等ケースは要照合 |
| `browser/hobby_gear.mjs` | 844×390 | Minigame gear offers at the axe bar, club SEAM and the board game cafe (VOL07) | 縦の同等ケースは要照合 |
| `browser/home_practice_leaves.mjs` | 844×390 | Title layout, contacts, home shisha and practice | 縦の同等ケースは要照合 |
| `browser/home_rig_backgrounds.mjs` | 844×390 | Home rig ownership backgrounds | 縦の同等ケースは要照合 |
| `browser/home_shisha.mjs` | 844×390・1180×740 | Title layout, contacts, home shisha and practice | 縦サイズ指定あり。ケース単位の重複は要照合 |
| `browser/hud_layout.mjs` | 844×390・1280×900 | Unified HUD and stamina | 縦サイズ指定あり。ケース単位の重複は要照合 |
| `browser/hud_visibility_2190.mjs` | 1180×757 | Hidden HUD accessibility, focus and LOAD recovery (#2190) | 縦の同等ケースは要照合 |
| `browser/ichidai.mjs` | 844×390 | Card game Ichidai Shobu: standalone page (setup, embers, prep, serve, judge, help, quit, touch) and the in-game tonari entry (off by default, record saved, no time … | 縦の同等ケースは要照合 |
| `browser/ichidai_modes.mjs` | 既定・要確認 | Card game Ichidai Shobu: the guide (turn flow, goal, next-step hints, automatic cooling, burn-out marks, prep tray captions) and the four-player table (rival faces,… | 縦の同等ケースは要照合 |
| `browser/ichidai_phone_text.mjs` | 844×390・846×393 | Card game Ichidai Shobu on a landscape phone (844x390 / 846x393): text size, tap size, no clipped names after the table settles, leaf names clear of the pile count,… | 縦の同等ケースは要照合 |
| `browser/intro_wait_2444.mjs` | 844×390 | First-appearance cut-in waits like other VN asset waits: no stale next mark, loading notice, input held, art fetched once the speaker talks (#2444 obs. 4) | 縦の同等ケースは要照合 |
| `browser/intro_wide_3012.mjs` | 844×390 | Wide character introduction band coverage | 縦の同等ケースは要照合 |
| `browser/issue439.mjs` | 844×390 | Chapter 1 loading, playtest fixes and early contacts | 縦の同等ケースは要照合 |
| `browser/issue508_theme.mjs` | 844×390・1280×720 | Approved chapter 1 scenes and salaryman portraits | 縦の同等ケースは要照合 |
| `browser/judge_comment_2190.mjs` | 1180×740・1280×720 | Saved craft temperature comments in the final result table | 縦サイズ指定あり。ケース単位の重複は要照合 |
| `browser/kannondo_day3.mjs` | 844×390・1280×720 | Chapter 1 DAY3 Kannondo, interactive fire-seed tutorial, day/night and SAVE/LOAD (#3820) | 縦の同等ケースは要照合 |
| `browser/kuji_gacha.mjs` | 844×390 | Kuji gacha presentation: in-shop garagara stage with art slots, prize cards, 10-pull grid, skip, last-one, touch sizes, reduced motion (GCH) | 縦の同等ケースは要照合 |
| `browser/lesson_consult_coverage.mjs` | 1331×760 | Growth-board person squares learned on lighting (no consult) across the chapter 3 aftermath, chapter 5 Tokyo, regular shops and Dubai (#1801, SBD163) | 縦の同等ケースは要照合 |
| `browser/lime_appointment_recovery.mjs` | 844×390 | Opening checkpoints and lover milestones | 縦の同等ケースは要照合 |
| `browser/lime_badge.mjs` | 844×390・1280×900 | LIME invitation reminders and Hiyori gate | 縦サイズ指定あり。ケース単位の重複は要照合 |
| `browser/lime_close_1081.mjs` | 844×390 | LIME evening visit | 縦の同等ケースは要照合 |
| `browser/lime_evening.mjs` | 844×390 | LIME evening visit | 縦の同等ケースは要照合 |
| `browser/lime_exchange_774.mjs` | 844×390・1280×720 | LIME evening visit | 縦の同等ケースは要照合 |
| `browser/lime_layout_2190.mjs` | 844×390・1180×740 | layout-${device}-invitation-cost-${money ? ・layout-${device}-last-stamp-${read ?  | 縦の同等ケースは要照合 |
| `browser/lime_reply_once.mjs` | 844×390・1180×740 | LIME evening visit | 縦の同等ケースは要照合 |
| `browser/lime_unread_meeting_1081.mjs` | 844×390 | LIME evening visit | 縦の同等ケースは要照合 |
| `browser/loading_craft.mjs` | 844×390・1280×720 | Loading gate, two-panel comic lifecycle, fixed points and scene waits in the game | 縦サイズ指定あり。ケース単位の重複は要照合 |
| `browser/loading_game.mjs` | 1280×720 | Loading gate, two-panel comic lifecycle, fixed points and scene waits in the game | 縦サイズ指定あり。ケース単位の重複は要照合 |
| `browser/loading_gate.mjs` | 844×390・1280×720・1280×900 | Loading gate, two-panel comic lifecycle, fixed points and scene waits in the game | 縦サイズ指定あり。ケース単位の重複は要照合 |
| `browser/logo_j06.mjs` | 844×390・1280×720 | Chapter 2 store logo map surfaces | 縦の同等ケースは要照合 |
| `browser/look_default.mjs` | 既定・要確認 | 見た目の様式の既定: プレイヤーの端末は新版・自動操作のブラウザは旧版・選び直しの保存と起動時の移行 | 一部あり。旧設定移行と全章の既定を390×844へ移行。PCの縦列と共通舞台の入口は維持 |
| `browser/look_neo.mjs` | 844×390 | 新版: 第1〜5章の会話の帯と操作の札・地図とHUD・MENU・場面カード・モーダル・タイトル・ショップ・LIME・レベルアップ・ギャラリーの収まりと、旧版へ戻した時に痕跡が残らないこと | 一部候補。会話・地図・設定などは look_vertical.mjs。購入・返信・進行等の条件一致は要照合 |
| `browser/look_neo_more.mjs` | 844×390 | 新版: 心得の盤（夜紫の面・旧版と同じ並び・灯す→決定・案内）と、店の人の一言・章のクリア・リザルト・古い STATUS のタブ・大会の MENU が読める見た目で、テーマ7種で同じ・旧版へ戻せること | 一部候補。盤の操作は look_vertical.mjs。灯す前後の火種・進行等の条件一致は要照合 |
| `browser/look_vertical.mjs` | 844×390 | 縦画面（煙の舞台・C案）: 会話を2行ずつ・返事・地図と店へ・tonari の行動選び・LIME と MENU のシート・心得の盤を十字キーで灯す・登場カットインの縦のポスター・シーシャ作りの水入れ・詰め・穴あけ・炭焼き・蒸らし時間（縦の作る場面で長押し・札・炭・タイマー・結果の札を本編へ中継）・ほかの工程は回転案内・横持ちは… | 一部は環境固有。回転時の進行維持、縦に戻るまでの操作遮断 |
| `browser/look_vertical_motion.mjs` | 844×390 | 縦持ちが基本（VPO01）: 縦画面を縦持ちで開くと起動からタイトルまで回転案内が出ない・旧版の縦持ちは回転案内・ホーム画面版の向きを固定しない。演出の縦の舞台（VPO02〜）: LIME・タロットは縦の構図で画面に収まり、縦の構図の無い演出は横長のまま真ん中、シーシャくじは縦で引けて札が画面に収まり、夜明けの日付の札は画面の… | あり。縦演出の配置・完走を維持。旧版の回転案内と横の演出配置を削除 |
| `browser/lover_date_route.mjs` | 844×390 | Saved-lover date routes | 縦の同等ケースは要照合 |
| `browser/lover_hidden_growth.mjs` | 844×390 | Title layout, contacts, home shisha and practice | 縦の同等ケースは要照合 |
| `browser/lover_milestones.mjs` | 844×390 | Opening checkpoints and lover milestones | 縦の同等ケースは要照合 |
| `browser/lover_strain.mjs` | 既定・要確認 | Lover strain: the hidden number's morning signs (LIME and monologue), the breakup talk on the way home with its three answers, and going back to friends | 縦の同等ケースは要照合 |
| `browser/map_guests.mjs` | 844×390 | Hiyori, Samechan and relationship UI | 縦の同等ケースは要照合 |
| `browser/map_reveals.mjs` | 844×390・1280×900 | Store logos, map facilities and shop UI | 縦サイズ指定あり。ケース単位の重複は要照合 |
| `browser/mastery_display.mjs` | 740×320・844×390 | Flavor mastery and private leaves in actual UI | 縦の同等ケースは要照合 |
| `browser/minigame_bgm_input.mjs` | 1280×720 | DESERT RIDE practice-to-run steering and standalone minigame BGM startup/retry | 縦の同等ケースは要照合 |
| `browser/minto_delivery.mjs` | 844×390 | Chapter 1 presentation, first brew and deliveries | 縦の同等ケースは要照合 |
| `browser/minto_invite_reminder.mjs` | 844×390 | LIME invitation reminders and Hiyori gate | 縦の同等ケースは要照合 |
| `browser/mix_temperature.mjs` | 844×390 | Mix temperature and thermal regressions | 縦サイズ指定あり。ケース単位の重複は要照合 |
| `browser/mobile_craft_layout.mjs` | 852×393・1280×591・1280×720 | Mobile packing regions and foil/stove impact scale regression | 縦の同等ケースは要照合 |
| `browser/mobile_dialogue.mjs` | 既定・要確認 | In-game paper dialogue frame and nameplate on phone | 縦の同等ケースは要照合 |
| `browser/mobile_doubletap.mjs` | 844×390 | Landscape-only game display on PC and touch, legacy DS preference migration | 縦サイズ指定あり。ケース単位の重複は要照合 |
| `browser/naru_chapter_context.mjs` | 844×390 | Hiyori, Samechan and relationship UI | 縦の同等ケースは要照合 |
| `browser/neo_light_swap.mjs` | 既定・要確認 | 新版: 表情が替わる間も立ち絵の光の層が消えない（型は新しい表情の絵をデコードしてから替える・LD08） | 旧neoの光マスク。縦で同じ効果を使うか要確認 |
| `browser/newgame_font_wait.mjs` | 1280×720 | New game opens while conversation font is stalled | 縦の同等ケースは要照合 |
| `browser/no_zoom.mjs` | 844×390 | 縦持ちはタイトルから回転案内のみ・ダブルタップ拡大の抑止 | 縦サイズ指定あり。ケース単位の重複は要照合 |
| `browser/packing_layout.mjs` | 568×320・844×390・1280×720 | Packing and craft layout on PC, landscape touch and the portrait rotate guard (#703) | 縦サイズ指定あり。ケース単位の重複は要照合 |
| `browser/packing_temperature.mjs` | 1280×720 | Mix temperature and thermal regressions | 縦の同等ケースは要照合 |
| `browser/page_boot.mjs` | 既定・要確認 | Trial pages (minigames, TRPG) reopen at the latest published build and read modules from its folder | 縦の同等ケースは要照合 |
| `browser/petit_shuraba.mjs` | 既定・要確認 | Petit shuraba: one scene after a date or a visit while two lovers are hidden, the LIME misfire, the short stare cut-in, and the recall at the final shuraba | 縦の同等ケースは要照合 |
| `browser/phone_density.mjs` | 844×340・844×390・932×430・1280×720 | Phone density standard on landscape touch: common parts keep real text >= 11px and taps >= 38px; edge parts stay outside a simulated notch; desktop unchanged (#2851… | 縦の同等ケースは要照合 |
| `browser/phone_layout_1110.mjs` | 852×340・852×393・932×377・932×430・1280×720 | 横持ち Safari のマップと制作共通殻の重なり・文字・操作域 | 縦の同等ケースは要照合 |
| `browser/play_feedback.mjs` | 844×390 | Opening checkpoints and lover milestones | 縦の同等ケースは要照合 |
| `browser/play_spots.mjs` | 844×390 | Chapter play spots | 縦の同等ケースは要照合 |
| `browser/portrait_bond_still.mjs` | 1280×720 | 縦スチル: 絆締めくくりの縦専用スチルが縦でのみ出入りし、横では取得せず、既読とギャラリーへ影響しないこと | 縦サイズ指定あり。ケース単位の重複は要照合 |
| `browser/portrait_framing.mjs` | 844×390・1280×720 | All adopted portrait rasters and companions on desktop / All adopted portrait rasters and companions on landscape touch | 縦の同等ケースは要照合 |
| `browser/portrait_games.mjs` | 844×390・1280×720 | Portrait prototype frames for DESERT RIDE, the camel race, the DJ, Tetsuko and the TRPG: layout fits, touch works, landscape default untouched (DJ: the nudge button… | 縦サイズ指定あり。ケース単位の重複は要照合 |
| `browser/portrait_live_scenes.mjs` | 844×390・1280×720 | 縦画面の本編で機材・卓・店番・遊びを操作し、端末の回転後も続行する | 縦サイズ指定あり。ケース単位の重複は要照合 |
| `browser/portrait_outline.mjs` | 1180×740 | 会話の立ち絵は絵のまま（POL01）: 輪郭と足元の影（#5095 の drop-shadow）を付けず、聞き手だけ少し暗い（横画面の会話。縦画面は別の層 .vt-actor） | 縦の同等ケースは要照合 |
| `browser/portrait_shop_fallback.mjs` | 844×390 | 縦持ちスマホのショップ・ショップ入口・地図の回転ガード（横画面一本） | 縦サイズ指定あり。ケース単位の重複は要照合 |
| `browser/portrait_style.mjs` | 844×390・1280×720 | Portrait setting on desktop/touch, partial artwork, companions and save isolation | 縦の同等ケースは要照合 |
| `browser/premium_shop.mjs` | 既定・要確認 | Premium equipment and home stands in the branch shops (VOL08) | 縦の同等ケースは要照合 |
| `browser/purikura_studio.mjs` | 既定・要確認 | プリクラの自分でらくがき（VPO22〜VPO24）: 背景をえらんでね♪からコマごとに柄を敷き、らくがきタイムの残り時間・プリント中♪。縦持ちは縦の舞台・横持ちはステージに収まり、文字（キーボード・書体・色・ふち）・スタンプ（ずらす・大きさ・消す）・ペン・1つ戻すが効く。2回目からの撮影の受け取りで描き直し・おまかせに戻すがで… | 縦サイズ指定あり。ケース単位の重複は要照合 |
| `browser/pwa_network_regression.mjs` | 既定・要確認 | Service Worker freshness and routes on a standalone server: registration, no-store freshness, versioned build caching, content-hashed fonts keep the HTTP cache, dia… | 縦の同等ケースは要照合 |
| `browser/recent_intros.mjs` | 844×390・1280×720 | New cast introduction artwork and first-encounter state | 縦サイズ指定あり。ケース単位の重複は要照合 |
| `browser/recipe_finds.mjs` | 既定・要確認 | Late-chapter recipe chain on the real daily loop: Steve's hint, return after the recipe book, all scenes, LOAD (#2020 G) | 縦の同等ケースは要照合 |
| `browser/recorded_se.mjs` | 844×390・1280×720 | Recorded sound effects in the browser | 縦の同等ケースは要照合 |
| `browser/reel_registration_load.mjs` | 844×390 | Chapter 1 presentation, first brew and deliveries | 縦サイズ指定あり。ケース単位の重複は要照合 |
| `browser/reel_visuals.mjs` | 1280×720 | Pakki reel visuals: BIG/REG announce, right-reel spin/slowdown, remount | 縦の同等ケースは要照合 |
| `browser/regular_service_response.mjs` | 844×390 | Approved chapter 1 scenes and salaryman portraits | 縦の同等ケースは要照合 |
| `browser/relationship_ui.mjs` | 844×390 | Hiyori, Samechan and relationship UI | 縦の同等ケースは要照合 |
| `browser/resume_loading_a01.mjs` | 既定・要確認 | Resume recovers from failed module fetches and removed deployment JS (#1081 A01, #3463) | 縦の同等ケースは要照合 |
| `browser/resume_modal_title_cleared.mjs` | 既定・要確認 | LOAD直後に最初のモーダルが出る再開でも、タイトル画面が背後に残らない | 縦の同等ケースは要照合 |
| `browser/rio_shop_entry.mjs` | 844×390 | Tutorial shopping order and return dialogue | 縦の同等ケースは要照合 |
| `browser/roamers.mjs` | 既定・要確認 | People who drop by other shops: plan, map faces, talk, once a day (roamers) | 縦の同等ケースは要照合 |
| `browser/rokuro_preview.mjs` | 1280×720 | Rokuro preview in a real browser: portrait board fits phone and PC, intro and ? help, centering by hand, embedded result sent once on keep then exit, images load | 縦サイズ指定あり。ケース単位の重複は要照合 |
| `browser/rokuro_workshop.mjs` | 既定・要確認 | Tokyo pottery workshop, kiln pickup after saving, and the equipped thermo-glaze bowl | 縦サイズ指定あり。ケース単位の重複は要照合 |
| `browser/romance_hesitation.mjs` | 844×390 | Eight confession transitions, real lover memory portraits, two-step return and SAVE/LOAD | 縦の同等ケースは要照合 |
| `browser/runaway_shots.mjs` | 既定・要確認 | #4993 の3案を本物の吸い出し画面で撮る。 | 縦サイズ指定あり。ケース単位の重複は要照合 |
| `browser/salaryman_intro.mjs` | 1280×720 | New cast introduction artwork and first-encounter state | 縦の同等ケースは要照合 |
| `browser/samechan_confession.mjs` | 844×390 | Hiyori, Samechan and relationship UI | 縦の同等ケースは要照合 |
| `browser/samechan_dates.mjs` | 844×390 | Samechan dates | 縦の同等ケースは要照合 |
| `browser/samechan_entry.mjs` | 844×390 | Hiyori, Samechan and relationship UI | 縦の同等ケースは要照合 |
| `browser/samechan_milestones.mjs` | 844×390 | Samechan milestones | 縦の同等ケースは要照合 |
| `browser/save_load.mjs` | 844×390・1280×720 | Save/load and legacy migration | 一部あり。配信更新からの再開・タブ間の保存競合・旧セーブの昇格と移行・全スロットの往復・無効な保存を縦へ移行。残りは要照合 |
| `browser/save_transfer.mjs` | 844×340・844×390 | Save/load and legacy migration | 縦の同等ケースは要照合 |
| `browser/setup_continuation.mjs` | 844×390・1280×800 | Chapter 1 presentation, first brew and deliveries | 縦サイズ指定あり。ケース単位の重複は要照合 |
| `browser/shisha_diagram.mjs` | 既定・要確認 | Sumi's shisha mechanism diagram (step sync, skip, load, portrait) | 縦サイズ指定あり。ケース単位の重複は要照合 |
| `browser/shop_ui.mjs` | 800×600・844×390・1232×672 | Store logos, map facilities and shop UI | 縦の同等ケースは要照合 |
| `browser/shopping_tutorial.mjs` | 844×390 | Tutorial shopping order and return dialogue | 縦サイズ指定あり。ケース単位の重複は要照合 |
| `browser/short_seen.mjs` | 844×390・1280×720 | UI theme switching and preference persistence | 縦の同等ケースは要照合 |
| `browser/side_area.mjs` | 740×320・786×393・852×393・1024×768・2560×1080 | 左右の余白（YHK）: 煙と縁・縦書きの帯・親指ボタン（会話の AUTO／SKIP／LOG／次へ、地図の LIME／MENU、シーシャ作りの「?」・外観とランク＝PHN19）。主流のスマホの置き場所、モーダルの下では効かないこと、狭い画面・PC・DS風・設定「ぼかしだけ」・自動操作の既定は今までどおり。試遊ページ7つは煙と縁だけ | 縦の同等ケースは要照合 |
| `browser/sketch_lines_3653.mjs` | 既定・要確認 | #3653 スケッチの線画をワーカーで作っても SVG フィルタと同じ見た目（演出の直前の固まりをなくす） | 縦の同等ケースは要照合 |
| `browser/slot_growth.mjs` | 既定・要確認 | Pakki reel visuals: BIG/REG announce, right-reel spin/slowdown, remount | 縦の同等ケースは要照合 |
| `browser/smoke_breath.mjs` | 既定・要確認 | Breath smoke and shop haze in the game (KMR11・KMR21・KMR23): VN exhale that keeps the face clear, craft exhale and rings from the worker's mouth, faint haze in shish… | 縦の同等ケースは要照合 |
| `browser/smoke_dissolve.mjs` | 既定・要確認 | Standard scene switch: smoke dissolve (TMG44) | 縦の同等ケースは要照合 |
| `browser/spot_encounters.mjs` | 844×390 | Facility encounters and Eden service | 縦の同等ケースは要照合 |
| `browser/staff_roll.mjs` | 844×390・1280×720 | Chapter 5 end card radar, staff roll, first-time no skip, post-roll shuraba and talks, result screen, then title and NEXT CYCLE unlock | 縦の同等ケースは要照合 |
| `browser/stage_fit.mjs` | 844×390・1280×960・2560×1080 | Fixed 1280x720 stage fit with blurred backdrop margins | 縦の同等ケースは要照合 |
| `browser/stamina_guide.mjs` | 既定・要確認 | 初めての赤い体力の案内、ラムネの選択・保存・中断と夜の進行 | 縦サイズ指定あり。ケース単位の重複は要照合 |
| `browser/stamina_recovery.mjs` | 844×390 | Unified HUD and stamina | 縦の同等ケースは要照合 |
| `browser/station_j01.mjs` | 844×390 | Station availability, layout and save/load | 縦の同等ケースは要照合 |
| `browser/steam_attack_growth.mjs` | 844×390・1280×720 | Steam slash, recharge and thermometer | 縦の同等ケースは要照合 |
| `browser/steam_attack_lesson.mjs` | 844×390 | Steam slash, recharge and thermometer | 縦の同等ケースは要照合 |
| `browser/step_intro.mjs` | 844×390 | Step intro (choice steps explain first, #3028) | 縦の同等ケースは要照合 |
| `browser/store_logo_comparison.mjs` | 844×390・1280×720 | Store logo map pin layout metrics and screenshots (#574) | 縦の同等ケースは要照合 |
| `browser/store_logo_layout.mjs` | 68×42・844×390・1280×720 | Store logos, map facilities and shop UI | 縦サイズ指定あり。ケース単位の重複は要照合 |
| `browser/store_logo_portrait.mjs` | 既定・要確認 | Store logos, map facilities and shop UI | 縦サイズ指定あり。ケース単位の重複は要照合 |
| `browser/story_canon.mjs` | 既定・要確認 | Chapter 2 browser suite ch2_story | 縦の同等ケースは要照合 |
| `browser/story_edit_564.mjs` | 844×390 | Home rig ownership backgrounds | 縦の同等ケースは要照合 |
| `browser/sumi_contact.mjs` | 844×390 | Title layout, contacts, home shisha and practice | 縦の同等ケースは要照合 |
| `browser/support.mjs` | 1280×720 | support | 縦の同等ケースは要照合 |
| `browser/tetsuko_feel.mjs` | 844×340・844×390 | Tetsuko Time feel: her wish bubble, petting zones, pounce and catch, the joy hearts and their peak, and just watching counts (spec section 10) | 縦サイズ指定あり。ケース単位の重複は要照合 |
| `browser/tetsuko_theme.mjs` | 844×340 | Tetsuko Time dedicated theme: box-opening intro never blocks taps, HUD hidden then back, no lavender, help behind ? and a clean base screen (#2717) | 縦サイズ指定あり。ケース単位の重複は要照合 |
| `browser/text_editor.mjs` | 844×390・1280×720・1440×1000 | Text editor, wrapping, notifications and rewards | 縦の同等ケースは要照合 |
| `browser/thermometer_alignment.mjs` | 844×390・1280×720 | Steam slash, recharge and thermometer | 縦サイズ指定あり。ケース単位の重複は要照合 |
| `browser/title_extra.mjs` | 既定・要確認 | タイトルの EXTRA（あそびば）: 斧投げを遊ぶまでタイトルに出ない・実際の画面の写真の横スライドで遊んでいない遊びは鍵・段とセットと本棚はいちばん進んだセーブから・遊んで戻る・前のセーブから拾う・縦持ちと指で流す・題字のロゴと生成した部品の読み込み（EXT01〜EXT07） | 縦サイズ指定あり。ケース単位の重複は要照合 |
| `browser/title_layout.mjs` | 844×390・1280×720 | Title layout, contacts, home shisha and practice | 縦サイズ指定あり。ケース単位の重複は要照合 |
| `browser/title_save_guard.mjs` | 既定・要確認 | タイトルへ戻る前のオートセーブ失敗と再試行 | 縦の同等ケースは要照合 |
| `browser/tokyo_visits.mjs` | 844×390 | Tokyo long-distance LIME and visit reservations | 縦の同等ケースは要照合 |
| `browser/tonari_floor.mjs` | 844×390・852×393 | tonari floor service on the real screen: noon-to-night shift flow, step-by-step tutorial (PC/touch), mix list with flavors and shuffle, coal tending, rare visitor's… | 縦の同等ケースは要照合 |
| `browser/tonari_opening.mjs` | 844×390 | Visual readiness, opening and tutorial transition | 縦サイズ指定あり。ケース単位の重複は要照合 |
| `browser/tournament_rules.mjs` | 844×390 | Tournament rule sheets | 縦の同等ケースは要照合 |
| `browser/tournament_story.mjs` | 844×390 | Chapter 2 browser suite ch2_tournament | 縦の同等ケースは要照合 |
| `browser/town_ties.mjs` | 既定・要確認 | Facility encounters and Eden service | 縦の同等ケースは要照合 |
| `browser/trial_stage_fit.mjs` | 932×430 | Trial pages (camel race, axe throw, desert ride, craft preview) use the fixed 1280x720 stage fit with blurred backdrop | 縦の同等ケースは要照合 |
| `browser/trpg.mjs` | 667×375・844×340・844×390・1280×720 | TRPG story collection | 縦サイズ指定あり。ケース単位の重複は要照合 |
| `browser/trpg_experience.mjs` | 844×390・1280×720 | TRPG story collection | 縦サイズ指定あり。ケース単位の重複は要照合 |
| `browser/trpg_main.mjs` | 844×340・844×390・1280×720 | TRPG story collection | 縦サイズ指定あり。ケース単位の重複は要照合 |
| `browser/trpg_reading.mjs` | 844×340・844×390・1280×720 | TRPGを横持ちで読む・押す（#3199）: 本棚（過去プレイを再生）と店の「？」、探索の危機の数と調べる場所の名札、チュートリアルの図、判定の詳細（PC・844×340）、キャラ作りの「能力を自分で振る」、シートと結末の文字。844×390・844×340・1280×720 | 縦の同等ケースは要照合 |
| `browser/trpg_resize.mjs` | 844×390・1280×720 | TRPG story collection | 縦の同等ケースは要照合 |
| `browser/trpg_tabletop.mjs` | 1280×720 | TRPG story collection | 縦の同等ケースは要照合 |
| `browser/tsumugi_draft_response.mjs` | 844×390 | Tsumugi fixed events and chapter days | 縦の同等ケースは要照合 |
| `browser/tsumugi_sketch_timing.mjs` | 既定・要確認 | Tsumugi fixed events and chapter days | 縦の同等ケースは要照合 |
| `browser/tutorial_growth.mjs` | 844×390 | Chapter 1 scout and delivery EXP, stamina capacity HUD and saves | 縦の同等ケースは要照合 |
| `browser/tutorial_transition.mjs` | 844×390 | Visual readiness, opening and tutorial transition | 縦の同等ケースは要照合 |
| `browser/tutorial_transition_performance.mjs` | 844×390・1280×720 | Tutorial transition performance under network and media profiles | 縦の同等ケースは要照合 |
| `browser/ui_themes.mjs` | 844×390・844×438・1280×720・1280×768 | UI theme switching and preference persistence | 縦の同等ケースは要照合 |
| `browser/venue_arrivals.mjs` | 844×390 | 遊び場の来店のやり取り（VAR）: 斧投げBar・クラブSEAM・ボドゲカフェ・ラクダレース場で、会話を読んでからメニューやゲームへ | 縦の同等ケースは要照合 |
| `browser/venue_hours.mjs` | 844×390 | Chapter play spots | 縦の同等ケースは要照合 |
| `browser/vertical_pc.mjs` | 844×390・1280×720・1280×726 | PCの中央にスマホの縦画面を表示。起動・ロード、本編の詩・会話・カットイン・マップ・ミニゲームの構図と、横持ちスマホの回転案内（VPC01） | 環境固有。横長PCでも縦の列になること、横持ちスマホで回転案内に戻ること |
| `browser/visit_chains.mjs` | 既定・要確認 | real-engine | 縦の同等ケースは要照合 |
| `browser/visual_continuity_3203.mjs` | 844×390 | #3203 店の入口の写真を待ってから出す（遅い時は上限・下地）／背景の取得に失敗しても前の背景を残す | 縦の同等ケースは要照合 |
| `browser/vn_speaker_atomic_2190.mjs` | 1180×740 | Speaker and dialogue switch together after portrait entry | 縦の同等ケースは要照合 |
| `browser/vn_typed_html.mjs` | 既定・要確認 | Typewriter draws only added characters (same DOM as sliceHtml) and keeps the per-second rate (#3500) | 縦の同等ケースは要照合 |
| `browser/water_pour.mjs` | 844×390・1280×772 | Water pour preview | 縦の同等ケースは要照合 |
| `browser/worker_scenes.mjs` | 844×390 | Craft scene readiness and actions | 縦サイズ指定あり。ケース単位の重複は要照合 |
| `burnt_gameover.mjs` | 1280×720 | Continue captions, readiness and typing | 縦の同等ケースは要照合 |
| `ch1_cg_art.mjs` | 844×390・1920×1080 | Chapter 1 CG art | 縦サイズ指定あり。ケース単位の重複は要照合 |
| `ch1_facility_art.mjs` | 844×390・1920×1080 | Chapter 1 facility art | 縦の同等ケースは要照合 |
| `ch1_visual_quality.mjs` | 844×390・1920×1080 | Chapter 1 full visual quality across weather and devices | 縦サイズ指定あり。ケース単位の重複は要照合 |
| `choice_oneline.mjs` | 1280×720 | Natural wrapping with the real font | 縦の同等ケースは要照合 |
| `compact_gains_map.mjs` | 844×390・1331×760 | Store logos, map facilities and shop UI | 縦サイズ指定あり。ケース単位の重複は要照合 |
| `continue_classic_count.mjs` | 844×390・1280×720 | Continue captions, readiness and typing | 縦の同等ケースは要照合 |
| `continue_looks.mjs` | 844×390・1280×764 | Continue look candidates (#2524 CV58): A ember / C manga, touch sizes, retry, timeout, ?continueLook switch | 縦の同等ケースは要照合 |
| `continue_neon.mjs` | 667×375・844×390・1180×740・1280×720・1920×1080 | Continue captions, readiness and typing | 縦サイズ指定あり。ケース単位の重複は要照合 |
| `continue_output.mjs` | 既定・要確認 | Continue captions, readiness and typing | 縦の同等ケースは要照合 |
| `continue_readiness.mjs` | 844×390・1280×720 | Continue captions, readiness and typing | 縦の同等ケースは要照合 |
| `continue_screen.mjs` | 844×390・1280×720 | Continue captions, readiness and typing | 縦の同等ケースは要照合 |
| `continue_typing.mjs` | 844×390・1280×720 | Continue captions, readiness and typing | 縦の同等ケースは要照合 |
| `conversation_effects_demo.mjs` | 1280×804 | Conversation effects demo (#2732): 12 candidates and 6 new faces (#3417), ON/OFF, one at a time | 縦の同等ケースは要照合 |
| `craft_focus.mjs` | 844×390・1280×720 | Mix temperature and thermal regressions | 縦サイズ指定あり。ケース単位の重複は要照合 |
| `craft_templates_timing.mjs` | 844×390・1280×720 | Heat feedback and craft progress | 縦サイズ指定あり。ケース単位の重複は要照合 |
| `gameplay_polish.mjs` | 844×390・1280×720 | Visual readiness, opening and tutorial transition | 縦の同等ケースは要照合 |
| `heat_feedback.mjs` | 844×390・1280×720 | Heat feedback and craft progress | 縦サイズ指定あり。ケース単位の重複は要照合 |
| `hiyori.mjs` | 844×390・1280×720 | Hiyori, Samechan and relationship UI | 縦の同等ケースは要照合 |
| `hiyori_encounters.mjs` | 844×390・1280×720 | Hiyori, Samechan and relationship UI | 縦の同等ケースは要照合 |
| `hiyori_intro.mjs` | 844×390 | Hiyori, Samechan and relationship UI | 縦の同等ケースは要照合 |
| `intro_art.mjs` | 844×390・1280×720 | New cast introduction artwork and first-encounter state | 縦の同等ケースは要照合 |
| `intro_cutin.mjs` | 1280×720 | New cast introduction artwork and first-encounter state | 縦の同等ケースは要照合 |
| `intro_transition.mjs` | 844×474・852×393・1280×804 | Intro cut-in transformation transition (morph / card / slash) | 縦サイズ指定あり。ケース単位の重複は要照合 |
| `minto_cheki_cg.mjs` | 844×390・1920×1080 | Chapter 1 CG art | 縦の同等ケースは要照合 |
| `minto_progression.mjs` | 既定・要確認 | Minto identity and relationship progression | 縦の同等ケースは要照合 |
| `motion_endings.mjs` | 844×390・1280×720 | Motion endings and transitions | 縦サイズ指定あり。ケース単位の重複は要照合 |
| `navigation_transitions.mjs` | 844×390・1280×720 | Motion endings and transitions | 縦の同等ケースは要照合 |
| `notifications_layout.mjs` | 844×390・1280×720 | Text editor, wrapping, notifications and rewards | 縦の同等ケースは要照合 |
| `paid_action_growth.mjs` | 1280×720 | Action and night scene contexts | 縦の同等ケースは要照合 |
| `playtest_ui.mjs` | 844×390・1280×720 | Unified HUD and stamina | 縦の同等ケースは要照合 |
| `playthrough.mjs` | 1280×720 | Complete chapter 1 with direct pins | 縦の同等ケースは要照合 |
| `portrait_unify.mjs` | 1280×720 | Approved chapter 1 scenes and salaryman portraits | 縦サイズ指定あり。ケース単位の重複は要照合 |
| `pull_draw.mjs` | 844×390・1280×720 | Mix temperature and thermal regressions | 縦の同等ケースは要照合 |
| `reel_lifecycle.mjs` | 844×390・1280×720 | Pakki reel lifecycle | 縦の同等ケースは要照合 |
| `relationship_memories.mjs` | 1280×720 | Opening checkpoints and lover milestones | 縦の同等ケースは要照合 |
| `relationship_pace.mjs` | 844×390・1280×720 | Natural New Game relationship pace measurement (#1430) | 縦の同等ケースは要照合 |
| `rio_portraits.mjs` | 1280×720 | Approved chapter 1 scenes and salaryman portraits | 縦サイズ指定あり。ケース単位の重複は要照合 |
| `samechan_portrait.mjs` | 844×390・1280×720 | Hiyori, Samechan and relationship UI | 縦の同等ケースは要照合 |
| `stat_rewards.mjs` | 844×390・1280×720 | Text editor, wrapping, notifications and rewards | 縦の同等ケースは要照合 |
| `steam_forecast.mjs` | 844×390・1280×720 | Steam forecast | 縦の同等ケースは要照合 |
| `steam_refresh.mjs` | 784×414・844×390・1280×720 | Steam slash, recharge and thermometer | 縦の同等ケースは要照合 |
| `steam_slash.mjs` | 844×390・1280×720 | Steam slash, recharge and thermometer | 縦の同等ケースは要照合 |
| `store_logos.mjs` | 844×390・1331×760 | Store logos, map facilities and shop UI | 縦サイズ指定あり。ケース単位の重複は要照合 |
| `temporary_closures.mjs` | 1280×720 | Store logos, map facilities and shop UI | 縦の同等ケースは要照合 |
| `thermal_background.mjs` | 1280×720 | Mix temperature and thermal regressions | 縦サイズ指定あり。ケース単位の重複は要照合 |
| `title_arts.mjs` | 844×390・1280×720 | Title art rotation | 縦の同等ケースは要照合 |
| `tsumugi_story.mjs` | 既定・要確認 | Tsumugi fixed events and chapter days | 縦の同等ケースは要照合 |
| `ui_polish.mjs` | 844×390・1331×760 | Title layout, contacts, home shisha and practice | 縦サイズ指定あり。ケース単位の重複は要照合 |
| `ui_skin.mjs` | 740×320・844×390・1280×720 | Unified HUD and stamina | 縦の同等ケースは要照合 |
| `vn_accessibility_1914.mjs` | 既定・要確認 | VN seen-only skip, AUTO speed, and reduced motion settings | 縦の同等ケースは要照合 |
| `vn_visual_readiness.mjs` | 844×390・1280×720 | Visual readiness, opening and tutorial transition | 縦サイズ指定あり。ケース単位の重複は要照合 |
