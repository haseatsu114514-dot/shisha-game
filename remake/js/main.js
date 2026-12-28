// 起動: ステージの拡縮 → データ読込 → タイトル。
import { portraitOnly, usePortraitRenderer } from "./core/portrait-mode.js";
import { installNoZoom } from "./core/no-zoom.js";
import { installDoubleTapGuard } from "./core/double-tap-guard.js";
import { installPcMode } from "./core/pc-mode.js";
import { installPhraseWrap } from "./core/phrase-wrap.js";
import { TOURNAMENT_DAY } from "./core/rules.js";
import { $, sleep } from "./core/util.js";
import { initStageFit } from "./core/stage-fit.js";
import { initCraftStage } from "./craft/stage-layout.js";
import { loadAll, loadTitleData, loadDeferredDialogues, DB, bgUrl, setDotArtSource } from "./core/data.js";
import { on } from "./core/bus.js";
import { initLayers, imageReady, FRAME_ART, fadeRecoveryBgm, toast, withFirstChapterLoading, withSceneLoading } from "./core/ui.js";
import { installAwardNotice } from "./core/award-notice.js";
import { loadConfig, saveConfig, state, load, peekSave, peekResumeSaveEntry, peekResumeOnBoot, consumeResumeOnBoot, requestResumeOnBoot, tickPlayTime, useBedtimeSaves, flushPendingSave } from "./core/state.js";
import { shareLine, preloadBgm, unlockAudio } from "./core/audio.js";
import { applyUiTheme, uiThemeFrame } from "./core/ui-theme.js";
import { initLook, migrateLook, normalizeLook } from "./core/look.js";
import { installLooks, loadLookScenes } from "./looks/index.js";
import { withMinigameStyles } from "./minigames/minigame-styles.js";
import { installRotateGuard } from "./core/rotate-guard.js";
import { imgFileUrl } from "./core/img-file.js";
import { lineFree, lineQuiet, needNow, warmInBackground } from "./core/loading-prefetch.js";
import { loadRestOfVnFonts, loadVnFonts } from "./core/vn-fonts.js";
import { mapArtFor } from "./daily/next-map.js";
import { withLoading, comicLoadingRequired } from "./core/loading.js";
import { LOADING_FLAVORS } from "./core/loading-flavors.js";
import { vnTest, enableSeenLinePersistence, enableLogReload, tapAdvance } from "./vn/engine.js";
import { initSideArea } from "./core/side-area.js";
import { installSaveFailedNotice } from "./core/save-failed-notice.js";
import { installAutosaveNotice } from "./core/autosave-notice.js";
import { installStaleModuleRecovery, isDynamicImportFailure } from "./core/stale-module-recovery.js";
import { createDevInspector } from "./core/dev-inspector.js";
import { createEventPreview } from "./core/dev-event-preview.js";
import { createIsolatedEventPlayer } from "./core/dev-isolated-player.js";
import { craftTest } from "./craft/test-controls.js";
import { showTitle, setTitlePreparation } from "./scenes/title.js";
import { pickTitleArt, prepareTitleArt } from "./scenes/title-art.js";
import { gainExp, growthView } from "./core/growth.js";
installNoZoom(); // ダブルタップとピンチによる拡大を止める（#2826・#5383）
installPcMode(); // PCモードの判定（#4867）: <html data-pc data-input>
installPhraseWrap(); // 画面の文字を語の途中で折らない（#6356）
installDoubleTapGuard(); // ダブルタップ拡大の保険（#2852）。no-zoom が入っていれば __suienNoZoom を見て自動で何もしない
enableSeenLinePersistence();
enableLogReload();
// デバッグ用の道具（URL に ?debug=1 で左下に「DBG」・?debug=0 で消す。速さ・シーシャ作りの自動など）。
// リリース前に、この1行・下の mountDebugTools・remake/js/dev/ のフォルダを消す（remake/README.md「デバッグ用の道具」）
try { const q = new URLSearchParams(location.search).get("debug"); if (q !== null) localStorage.setItem("suien_debug", q === "1" ? "1" : "0"); } catch {}

/** 廃止したDS風表示の選択（"normal"/"ds"）を保存していたキー。起動時に消す。 */
export const LEGACY_TITLE_LAYOUT_KEY = "suien_title_layout";

export { fadeRecoveryBgm };

export function resumeAfterUpdate({ request = false } = {}) {
  const canResume = state && document.body.dataset.screen !== "title" &&
    new URLSearchParams(location.search).get("trial") !== "trpg" && !!peekSave()?.day;
  if (canResume && request) {
    // 寝る時のオートセーブで書かずにおいたその日の途中の区切りを書いてから読み直す（#4716 OPF01）。プレイヤーが選ばない読み直しで進み具合を失わない
    flushPendingSave();
    requestResumeOnBoot();
  }
  return !!canResume;
}

/**
 * タイトルを、要る物だけで先に開くか（#6012）。残り（台本・本編の画面）はタイトルを見ている間に読む。
 * 自動操作のブラウザの検査は開いた直後から好きな場面を直接動かすので、全部そろうまで待つ。先に開く起動の検査は suien_boot=title で行う（loading_game.mjs）。
 */
function opensTitleFirst() {
  if (!portraitOnly()) return false;
  try { if (localStorage.getItem("suien_boot") === "title") return true; } catch { /* 保存を読めない環境は既定で動く */ }
  return !navigator.webdriver;
}

// タイトルの後に使う物（残りのデータ・縦の場面・本編の共通CSS）。失敗したら、次に呼んだ時に足りない分だけ取り直す。
const GAME_STYLES = ["venue", "1", "craft", "daily", "tournament", "ui", "layout"].map(name => `game-${name}`);
let rest = null;
const loadRest = (onProgress) => rest ??= Promise.all([
  loadAll(onProgress), loadLookScenes(), withMinigameStyles(GAME_STYLES),
]).then(mountDebugTools, error => {
  rest = null;
  throw error;
});

/** 左下の DBG。台本や場面をその場で動かすので、全部読み終えてから出す。 */
function mountDebugTools() {
  try { if (localStorage.getItem("suien_debug") !== "1") return; } catch { return; }
  import("./dev/debug-panel.js").then(m => m.mountDebugPanel()).catch(e => console.error(e));
}

export async function boot() {
  if (usePortraitRenderer()) document.documentElement.dataset.vtOnly = "on";
  initStageFit($("#stage")); // 画面の当て方は共通部品（core/stage-fit.js・#3076）
  installRotateGuard(); // 横持ちの回転ガード中は、制作の時計と音を止める（#2941）
  initLayers();
  installAwardNotice(); // アワード獲得の知らせ（#4619）
  installAutosaveNotice();
  installSaveFailedNotice(); // 端末で保存できるようになるまで未保存の印を出す。
  // 以前に「DS風」を選んだ端末に残る表示設定は読まずに消すだけ（セーブ・設定には触れない）。
  try { localStorage.removeItem(LEGACY_TITLE_LAYOUT_KEY); } catch { /* 保存できない環境は何もしない */ }
  initCraftStage(); // シーシャ作りの新しい配置（?craftStage=1 で入・CSL）
  const cfg = loadConfig();
  // ドット絵の設定をその都度読み、デバッグメニューでの変更を反映する。
  setDotArtSource(() => ({ portraits: cfg.dotPortraits === true, backgrounds: cfg.dotBackgrounds === true }));
  applyUiTheme(cfg.uiTheme);
  const oldLook = cfg.look, oldVersion = cfg.lookVersion;
  migrateLook(cfg);
  // 旧描画の自動検査は同じ本編 DOM を直接操作する。プレイヤーの入口は常に縦版。
  const lookParam = navigator.webdriver && new URLSearchParams(location.search).get("look");
  if (lookParam && normalizeLook(lookParam) === lookParam) cfg.look = lookParam;
  if (cfg.look !== oldLook || cfg.lookVersion !== oldVersion) saveConfig();
  initLook({ look: cfg.look, chapter: () => (document.body.dataset.screen === "title" ? 1 : state?.chapter || 1) });
  const lookReady = installLooks({ titleFirst: true });
  // 縦専用では会話送りも作業台の説明も縦の外枠が扱う。旧舞台の余白ボタンと監視は作らない。
  if (!portraitOnly()) initSideArea({ stage: $("#stage"), advance: tapAdvance });
  // 設定「揺れ・閃光を減らす」を CSS からも見えるようにする（場面の演出の閃光を省く・#2688 F11）
  document.body.classList.toggle("reduce-shake", !!cfg.reduceShake);
  shareLine({ lineFree, needNow }); // 効果音・曲の読み込みは、いま要る絵や台本に回線を譲る
  // 自動再生制限: 最初の操作で音を解禁（以後も操作のたびに保険で呼ぶ・軽い）
  window.addEventListener("pointerdown", unlockAudio);
  window.addEventListener("keydown", unlockAudio);
  document.addEventListener("visibilitychange", tickPlayTime); // タブが隠れている間はプレイ時間を数えない（#2902）
  // 第3〜5章は離脱時に操作を取り消す。履歴から復元されたら、最後に保存した場面から再開する。
  window.addEventListener("pageshow", event => {
    if (event.persisted && state?.chapter >= 3 && state.chapter <= 5 && document.body.dataset.screen !== "title") {
      flushPendingSave(); // 寝る時のオートセーブで書かずにおいた、最後に保存した場面（#4716 OPF01）
      requestResumeOnBoot();
      location.reload();
    }
  });

  // 起動の待ち時間も、ゲーム内と同じ共通ロード画面（背景イラスト案B・ロゴ・発光ゲージ）で見せる。
  // 静的な #boot はモジュール読込前と起動失敗時の受け皿として残し、ゲートが閉じた後に役目を終える。
  // 初回の操作で音を解禁。自動送りではユーザー操作を装わない。
  const bootOptions = comicLoadingRequired()
    ? { flavors: LOADING_FLAVORS, fixed: true, onProceed: unlockAudio, onGesture: unlockAudio }
    : { context: "boot", chapter: 1 };
  const trialMode = new URLSearchParams(location.search).get("trial");
  const titleNext = !peekResumeOnBoot() && trialMode !== "trpg" && trialMode !== "beach";
  const titleFirst = titleNext && opensTitleFirst();
  let titleArt, titleReady;
  if (titleFirst) loadBehindTitle(new Promise(resolve => { titleReady = resolve; }));
  await withLoading(async ({ report }) => {
    // ゲージは読み終えた数にだけ追従させる。表示の進捗で起動を止めない。
    const progress = (done, total) => { try { report(done, total); } catch { /* 表示だけの進捗で起動を止めない */ } };
    // データと一緒に書体も待つ（読み込み前の代わりの字で一瞬崩れて見えないように）。遅い回線では4秒で先へ
    const fonts = Promise.race([
      Promise.all(["500", "700"].map((w) => document.fonts.load(`${w} 20px "Suien Title"`, "水煙前線あA7"))),
      new Promise((r) => setTimeout(r, 4000)),
    ]).catch(() => {});
    // ロゴと抽選した1枚は DB に依存しないので、データ・書体と同時に取り始める（#3500 A-19）。ここでは待たない。
    // 下の imageReady・prepareTitleArt が同じ読み込みを共有し、待つ上限はほかがそろった後の3〜3.5秒。
    // 起動の見張り（index.html の30秒）より先に時間切れの印を付けないよう、こちらの待ちは30秒にする。
    const logo = imgFileUrl("ui/ui_title_logo_rich.webp");
    // 再開・試遊ではタイトルを通らない。戻った時や再開できなかった時は showTitle が絵を選ぶ。
    const art = titleNext ? pickTitleArt() : null;
    // 画面に出すまで手放さない（keep）。手放すと、解説を読んでいる間に片づけられ、タイトルを開く時に読み直していた。
    const images = (art ? [logo, art.url] : [logo]).map(url => imageReady(url, 30000, { keep: true }));
    const parts = [fonts, lookReady, loadTitleData({ bonds: !!peekResumeSaveEntry()?.data?.relationshipDigests?.length })];
    if (titleFirst) {
      let done = 0;
      for (const part of [...parts, ...images]) part.then(() => progress(++done, parts.length + images.length), () => {});
    } else parts.push(lookReady.then(() => loadRest((p) => progress(Math.round(p * 100), 100))));
    await Promise.all(parts);
    // 絵の通信が遅くてもタイトルを先に操作できるよう、短時間だけ待つ。全候補を起動時にダウンロードしない。
    [titleArt] = await Promise.all([art ? prepareTitleArt(art) : null, imageReady(logo, 3000)]);
    // タイトル曲の先読みは、起動に必要な通信と競合しないように最後に始める。
    // 解説を読んでいる間に準備し、タイトルを開く操作で同じプレイヤーを再生する。
    if (titleNext) void preloadBgm("title", { stream: titleFirst });
    else if (peekResumeOnBoot()) void warmInBackground(savedGameJobs()); // すぐ続きへ進む時は、この画面を閉じるまでの間に読み始める
  }, { label: "ゲームを準備しています…", ...bootOptions });
  // 寝る時のオートセーブ（#4716 OPF01）: 同じ日の途中は中断用の控えだけを書く（core/state.js useBedtimeSaves）。
  // 自動操作のブラウザ（navigator.webdriver）の検査は、どの時点の保存からも再開できることを調べるため、今までどおり save() のたびに書く。
  // 保存の時機そのものを調べる検査は suien_save_timing=bedtime で本番と同じにする（look_vertical.mjs の map-save-button-and-bedtime-autosave）。
  try {
    const timing = localStorage.getItem("suien_save_timing");
    useBedtimeSaves(timing === "bedtime" || (timing !== "every" && !navigator.webdriver));
  } catch { useBedtimeSaves(true); }
  // 省データ時やすぐに開始した時は、タイトルの先読みがひよりの台本まで届かない。
  // 第1・2章の開始／再開時にも取得する。先読み中なら同じ通信を共有し、開始演出は待たせない。
  let warmAfterTitle = titleFirst;
  on("state-replaced", () => {
    // 作業台・家の背景・全部入りの書体は、実際に開始／再開してから裏で読む。
    if (warmAfterTitle && state) {
      warmAfterTitle = false;
      void warmUp();
    }
    if (state?.chapter === 1 || state?.chapter === 2) void loadDeferredDialogues().catch(() => {});
  });
  // ゲーム中にロードした直後は、タイトルを飛ばしてそのデータから再開する
  const resumeRequested = consumeResumeOnBoot();
  let trial;
  if (resumeRequested && load()) {
    // 起動直後の解説を閉じた後は #boot の見張りも終わっている。
    // 取得失敗時に「もう一度読み込む」を押しても、選んだセーブから再開する。
    const chapter = await withFirstChapterLoading(import("./chapters/ch1.js")).catch(error => {
      requestResumeOnBoot();
      throw error;
    });
    chapter.resumeGame();
  }
  // TRPGの試遊（TRF21）: ?trial=trpg で、タイトルの代わりに本編と同じボドゲカフェを使い捨ての状態で開く。
  // セーブは読み書きしない。「タイトルへ戻る」でふだんのタイトルへ。
  else if (trialMode === "trpg") {
    try {
      trial = await (await import("./daily/trpg-trial.js")).openTrpgTrial();
    } catch { showTitle(titleArt); } // 試遊を用意できなかった時は、ふだんのタイトルへ
  }
  // 水着回の試写（Issue #4481）: ?trial=beach で、来る人・恋人を切り替えて、グループ場面→解散→「誰か誘う？」→締めを使い捨ての状態で通して読む。
  // セーブは読み書きしない。本編の水着回は変えない（同じ台本・同じつなぎ方を使うだけ）。「タイトルへ戻る」でふだんのタイトルへ。
  else if (trialMode === "beach") {
    try {
      trial = await (await import("./chapters/ch4-beach-trial.js")).openBeachTrial();
    } catch (error) { console.error("[beach-trial]", error); showTitle(titleArt); }
  }
  else showTitle(titleArt);
  // 縦タイトルの登場演出中は台本の展開・本編CSSの再計算を避ける。
  // 行を先に押したときはこのタイマーを待たず、同じ loadRest を直接呼ぶ。
  if (titleReady) setTimeout(titleReady, 1150);
  // 起動後の動的 import 取得失敗（公開更新で旧版チャンクが消えた場合）への復帰導線（#3463）。
  // 起動中の失敗は index.html の受け皿が担うので、接続は起動が済んでからにする。
  installStaleModuleRecovery({
    canResume: () => resumeAfterUpdate(),
    requestResume: () => resumeAfterUpdate({ request: true }),
    reload: async () => {
      await fadeRecoveryBgm();
      location.reload();
    },
  });
  // タイトルを描けたことを確認してから、読み込み画面を閉じる。
  delete window.SUIEN_BOOT_FLAVOR;
  delete window.SUIEN_BOOT_READY;
  const bootScreen = $("#boot");
  // 解説の下で既に隠れた起動画面にはフェードがない。見えている場合だけ従来通り待つ。
  bootScreen.classList.add("done");
  if (bootScreen.classList.contains("is-covered")) bootScreen.remove();
  else setTimeout(() => bootScreen.remove(), 700);
  if (trial) {
    trial.finished.finally(() => {
      showTitle(titleArt); warmUp();
    });
  } else if (!titleFirst) warmUp();
}

/** タイトルを開いたら（titleReady）、残りをタイトルの裏で読む。終わる前に行を押したら、残りがそろってから進める。 */
function loadBehindTitle(titleReady) {
  let ready = false;
  const load = async () => {
    await loadRest();
    if (ready) return;
    ready = true;
    setTitlePreparation(null);
    // 続き・初めの会話だけを先読み。選ばれた場面の読み込みは各入口でも保証する。
    void warmInBackground([
      ...savedGameJobs(),
      { light: true, run: () => import("./chapters/ch1.js") },
      () => loadVnFonts(),
      { light: true, run: () => loadDeferredDialogues() },
      () => imageReady(uiThemeFrame(document.documentElement.dataset.uiTheme), 15000, { keep: true }),
    ], { isCurrent: () => !state });
  };
  setTitlePreparation(() => withSceneLoading(load(), "本編を読み込んでいます…").then(() => true, error => {
    toast("本編を読み込めませんでした。通信を確認して、もう一度お試しください。");
    if (isDynamicImportFailure(error)) throw error; // 公開の更新で部品が消えていた時は、再読み込みの案内も出す（stale-module-recovery）
    return false;
  }));
  // 失敗したら行を押した時に読み直す。第1章の先読みは残りのデータに回線を譲る。
  needNow(titleReady.then(load).catch(() => {}));
}

const SAVED_CHAPTERS = { 2: () => import("./chapters/ch2.js"), 3: () => import("./chapters/ch3.js"), 4: () => import("./chapters/ch4.js"), 5: () => import("./chapters/ch5.js") };

/** 「つづきから」で最初に要る物（その章のコードと、書体と、地図の絵）。押してから読むと、暗い背景に看板だけの地図がしばらく続いていた（#6012）。 */
function savedGameJobs() {
  const save = peekResumeSaveEntry()?.data;
  if (!save?.day) return [];
  const chapter = SAVED_CHAPTERS[save.chapter];
  return [...(chapter ? [{ light: true, run: chapter }] : []), () => loadVnFonts(), ...mapArtFor(save).map(url => () => imageReady(url, null))];
}

/** タイトルを見ている間に、日常でよく出る絵を裏で読んでおく（初めて出る場面で絵が遅れないように） */
async function warmUp() {
  const owner = state;
  const chapter = state?.chapter || 1;
  const isCurrent = () => state === owner && (state?.chapter || 1) === chapter;
  // Foreground scene entry already requests its own fonts/data/images. Speculation
  // must yield before each job, and stop if START/LOAD changes its owner.
  const jobs = [
    ...(owner ? [] : savedGameJobs()), // タイトルでは、続きの物から
    // 第1章のモジュールも先読みする（「はじめから」を押した時に読み込み待ちでタイトルが残らないように。#4804）
    // 小さいデータの2件は light: 省データ（saveData）でも先読みする（#5636・2026-12-19 オーナー再確認）。
    // 画像の先読みは省データでは止める。先読みが落ちても、各入口が自分で読み込む（core/ui.js・chapters/ch3.js）。
    { light: true, run: () => import("./chapters/ch1.js") },
    () => loadVnFonts(), // 会話と地図の2書体の、小さい方（計約370KB）
    { light: true, run: () => loadDeferredDialogues() },
    () => Promise.all(FRAME_ART.map((u) => imageReady(u, 15000, { keep: true }))),
    // 店ロゴ・顔アイコンは、地図を開くときにその地図に出る分を読む。
    () => imageReady(uiThemeFrame(document.documentElement.dataset.uiTheme), 15000, { keep: true }),
    // 制作の枠・札・ゲージの絵（CSSの背景）。初めての作業台で枠が遅れて出ないように（CRN）
    () => import("./craft/skin.js").then(m => m.warmCraftStyleImages()),
  ];
  if (chapter === 1) {
    // 最初の地図の絵は、手ほどきを終えた所で読む（chapters/ch1.js）
    const bgs = ["bg_tonari_inside_day", "bg_home_day"];
    jobs.push(...bgs.map(bg => () => imageReady(bgUrl(bg), 8000)));
  }
  // Cinema/tournament data and distant chapter art remain demand-loaded at their
  // existing entrances. No all-chapter download on title or a late-game resume.
  // 本編ごと起動した場合は、設定や会話に使う字を作業台の素材待ちにしない。
  // タイトル先行時は、実際に開始した時の絵と台本を先に通す。どちらも回線が空いてから1つずつ読む。
  if (!owner) void loadRestOfVnFonts(lineQuiet);
  await warmInBackground(jobs, { isCurrent });
  if (owner) await loadRestOfVnFonts(lineQuiet);
}

// テスト・デバッグ用フック（見た目を変えてもテストが壊れないよう、ここだけに依存させる）
window.__remake = {
  get state() { return state; },
  DB,
  vnTest,
  craftTest,
  // Read-only inspection: __remake.inspect.snapshot(), .events('ch1'), .eventInfo(id)
  inspect: createDevInspector(() => state, () => DB.dialogues),
  preview: createEventPreview(() => DB.dialogues, document),
  rehearsal: createIsolatedEventPlayer(() => DB.dialogues, document),
  // ポワッとココタン: 分布確認 __remake.reel.simulate(100000) ／演出だけ見る __remake.reel.force("big", "before"|"after")
  reel: {
    async simulate(n = 100000) { return (await import("./daily/reel.js")).simulate(n); },
    async force(role = "big", variant = "after") { return (await import("./daily/reel.js")).force(role, variant); },
  },
  // 開発用ジャンプ（コンソールから: __remake.dev.tournament() など）。※今のセーブを上書きする
  dev: {
    // 成長の確認のみ。表示中のゲームの育成方式は変更しない。
    growth() { return state ? structuredClone(growthView()) : null; },
    // 経験値を足す（その場で習得）。例: __remake.dev.addExp(400)
    addExp(n = 200) { return gainExp(n); },
    // マップ→場所の移動トランジションの比較用（zoom / lights / pin / steps / walk / door / noren / walkdoor。本編の既定は帰宅が lights、ほかは zoom）。URLの ?move=pin でも切り替わる
    async moveStyle(style) {
      const moves = await import("./core/transition-moves.js");
      if (style) moves.setMoveStyle(style);
      return moves.moveStyle();
    },
    // 扉・場面の演出の配色（mono＝紫1色／free＝場面ごとの色）。URLの ?mopal=free でも切り替わる
    async motionPalette(name) {
      const kit = await import("./core/mg-kit.js");
      if (name) kit.setMotionPalette(name);
      return kit.motionPalette();
    },
    // 場面ごとの動きのパターン（a／b。作り直した場面は c も）。本編は採用（mg-kit.js の ADOPTED_VARIANT）。"auto" で採用に戻す。URLの ?movar=b でも切り替わる
    async motionVariant(name) {
      const kit = await import("./core/mg-kit.js");
      if (name) kit.setMotionVariant(name);
      return Object.fromEntries(Object.keys(kit.ADOPTED_VARIANT).map((k) => [k, kit.motionVariant(k)]));
    },
    // 場面ごとのモーショングラフィックスを本来の背景・会話つきで見る（cheki / gift / shift / shark / sketch / taste / hush / unveil）。
    // 夜明けの天気は dawn-sun / dawn-cloud / dawn-rain / dawn-sick（DAY3→4）。くじのガラガラは garagara-S / -A / -B / -C、ラストワン賞は garagara-LAST（C賞のあとに続けて見るなら garagara-C+LAST）。連続は garagara-10 / -10A / -10S / -10LAST（5回なら garagara-5S）。章題は chapter-1 / -2 / -4 / -5。※今のセーブを上書きする
    async motion(name = "cheki") {
      const core = await import("./core/state.js");
      const { play } = await import("./vn/engine.js");
      const { setBg } = await import("./core/ui.js");
      const { sceneBg, bgUrl } = await import("./core/data.js");
      const { bgRef } = await import("./daily/spots.js");
      const motions = await import("./core/scene-motions.js");
      core.newGame();
      const state = core.state; // newGame() で作り直した状態
      Object.assign(state, { phase: "daily", day: 12, slot: 1 });
      for (const id of ["sumi", "tsumugi", "naru", "minto", "adam", "rio"]) state.met[id] = true;
      document.getElementById("screen").replaceChildren();
      const tonariNight = "res://assets/backgrounds/bg_tonari_inside_night.png";
      if (name === "cheki") {
        const scene = DB.dialogues.ch1_minto_first;
        return play({ dialogue_id: "dev_cheki", metadata: {}, lines: scene.branches.cheki_taken }, { bg: bgRef("peppermint") });
      }
      // LIME交換: lime（なる）／lime-adam／lime-minto-private（栞の私用アカウント）
      if (name.startsWith("lime")) {
        const [, id = "naru", context = null] = name.split("-");
        state.contacts = ["sumi", "tsumugi", "minto", "adam", "naru"].filter((c) => c !== id || context === "private");
        if (context === "private") Object.assign(state.flags, { _minto_name_known: true, _lime_exchange_shown_minto_private: true });
        state.flags[`_lime_contact_${id}`] = true;
        await setBg(bgUrl("bg_tonari_inside", "night"));
        return motions.limeExchange(id, context);
      }
      if (name === "gift") {
        await setBg(bgUrl("bg_tonari_inside", "night"));
        return motions.giftOpen("suyaki_tsumugi");
      }
      if (name === "shift") {
        Object.assign(state, { slot: 0 });
        await play("remake_baito_start", { bg: "res://assets/backgrounds/bg_tonari_inside.png" });
        await motions.shiftClose();
        return play("remake_baito_end", { bg: "res://assets/backgrounds/bg_tonari_inside.png" });
      }
      if (name.startsWith("train")) {
        const tone = name.split("-")[1] === "night" ? "night" : "day";
        await setBg(bgUrl("bg_tonari_inside", tone));
        const { PRIVATE_PASSENGERS } = await import("./motions/train-passengers.js");
        const tokens = name.split("-").slice(1);
        const passenger = tokens.find(id => Object.hasOwn(PRIVATE_PASSENGERS, id));
        const destination = tokens.find(id => ["home", "widehanga"].includes(id));
        return motions.trainRide(() => setBg(bgUrl("bg_street", tone), { instant: true }), { tone,
          ...(passenger ? { cameo: passenger } : {}),
          ...(destination ? { to: destination } : {}),
        });
      }
      if (name.startsWith("shinkansen")) {
        const destination = name.split("-")[1] === "home" ? "home" : "tokyo";
        await setBg(bgUrl(destination === "home" ? "bg_mukai_shop" : "bg_tonari_inside", "day"));
        return motions.shinkansenRide(() => setBg(bgUrl(destination === "home" ? "bg_tonari_inside" : "bg_ch3_train_arrival"), { instant: true }),
          { from: destination === "home" ? "tokyo" : "home", to: destination });
      }
      if (name === "shark") {
        await setBg(bgUrl("bg_street", "night"));
        return (await import("./daily/samechan.js")).playSamechanEncounter();
      }
      if (name.startsWith("chapter")) {
        const n = Number(name.split("-")[1] || 1);
        const { CHAPTER_TITLE_ART } = await import("./core/chapter-title-art.js");
        const { chapterTitle } = await import("./core/ui.js");
        const entry = CHAPTER_TITLE_ART.find((c) => c.chapter === n) || { no: `第${n}章`, name: "", read: "" };
        await setBg(null);
        return chapterTitle(entry);
      }
      if (name.startsWith("garagara")) {
        const rank = name.split("-")[1] || "S";
        await setBg(bgUrl("bg_shop"));
        return (await import("./daily/kuji.js")).previewReveal(rank);
      }
      if (name.startsWith("dawn")) {
        const kind = name.split("-")[1] || "sun";
        const { dayTurn } = await import("./core/ui.js");
        state.weatherSeed = { rain: 1, sun: 2, cloud: 10, sick: 2 }[kind] ?? 2; // DAY4 がその天気になる種
        Object.assign(state, { day: 3, slot: 2 });
        await setBg(bgUrl("bg_home", "night"));
        await sleep(700);
        return dayTurn(async () => {
          state.day = 4;
          state.slot = 0;
          await setBg(bgUrl("bg_home", "day"), { instant: true });
          const weather = (await import("./daily/weather.js")).weatherOf();
          return { fromDay: 3, day: 4, fromLeft: TOURNAMENT_DAY - 3, left: TOURNAMENT_DAY - 4, rain: weather === "rain", weather, sick: kind === "sick" };
        });
      }
      // プリクラ（#939）: purikura は演出だけ、purikura-scene はあげはのギャル友の回を通しで
      if (name.startsWith("purikura")) {
        const { ROOMS } = await import("./chapters/ch2-city-data.js");
        const { readDialogues } = await import("./core/chapter-data.js");
        Object.assign(state, { chapter: 2, slot: 0 });
        state.met.ageha = true;
        await setBg(ROOMS.ageha);
        if (name !== "purikura-scene") return motions.purikuraShot();
        Object.assign(DB.dialogues, await readDialogues("ch2_ageha_story", ["remake_ch2_ageha_gyaru"]));
        return play("remake_ch2_ageha_gyaru", { bg: ROOMS.ageha });
      }
      // 章の山場（#3965）: taste＝第2章の味が遠のく夜、hush＝第3章の結果発表の前、unveil＝第4章の四つ目の台に立つ男
      if (name === "taste" || name === "unveil") {
        const { readDialogues } = await import("./core/chapter-data.js");
        const [file, id] = name === "taste" ? ["ch2_main", "ch2_slump_taste"] : ["ch4_main", "ch4_tournament_start"];
        Object.assign(DB.dialogues, await readDialogues(file, [id]));
        Object.assign(state, { chapter: name === "taste" ? 2 : 4, slot: name === "taste" ? 2 : 0 });
        for (const who of ["pakki", "master_hookah", "da_silva"]) state.met[who] = true;
        return play(id, name === "taste" ? {} : { bg: "res://assets/backgrounds/bg_dubai_grand_smoke_stage.png" });
      }
      if (name === "hush") {
        await setBg(bgUrl("bg_tournament_stage", "day"));
        const screen = document.getElementById("screen");
        screen.replaceChildren(Object.assign(document.createElement("p"), { textContent: "（結果発表の前）", style: "position:absolute;left:0;right:0;top:46%;text-align:center;color:#fff" }));
        return motions.sceneMoment("stageHush", () => { screen.firstChild.textContent = "（ここに結果の画面が出る）"; });
      }
      if (name === "sketch") {
        const art = sceneBg(tonariNight, "night");
        await setBg(null);
        await motions.sketchIn(async () => { await setBg(art.url, { tint: art.tint }); }, art.url);
        return play("ch1_tsumugi_sketch", { bg: tonariNight });
      }
      return null;
    },
    // 大会のショー演出（TSH・2026-11-20）を、試合を進めずに見る: vote-1〜3（中間投票）／count・count-lose（結果発表のカウント）／
    // final（最後の投票）／champion・lose（大見出しと順位表）／interval（合間のアイキャッチと中継の枠）／result・result-lose（通し）。※今のセーブを上書きする
    async show(name = "vote-2") {
      return (await import("./craft/tournament-show-dev.js")).playShow(name);
    },
    async tournament() {
      const { newGame } = await import("./core/state.js");
      const ch1 = await import("./chapters/ch1.js");
      newGame();
      window.__remake.state.phase = "tournament";
      window.__remake.state.day = TOURNAMENT_DAY;
      // 開発ジャンプは日常の仕入れ案内を省き、検証用の持ち込みを用意する。
      window.__remake.state.flavorStock = { double_apple: 50, mint: 50, blueberry: 50, lemon: 50 };
      window.__remake.state.flavors = ["double_apple", "mint", "blueberry", "lemon"];
      return ch1.devTournament();
    },
    // リザルトを待たずに3種類のコンティニュー演出を確認（0〜2を指定）。
    async gameOver(reason = "rank", variant = 0) {
      const { devGameOver } = await import("./chapters/ch1.js");
      return devGameOver(reason, reason === "rank" ? 2 : 0, variant);
    },
    async drill(kind = "heat") {
      const { newGame } = await import("./core/state.js");
      const { runDrill } = await import("./craft/session.js");
      newGame();
      return runDrill(kind);
    },
  },
};


