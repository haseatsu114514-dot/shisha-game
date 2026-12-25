import { el } from "../core/util.js";
import { storeLogo } from "../core/store-logos.js";
import { TOURNAMENT_PANELS, UNANNOUNCED_SEAT, stationJudgeSeats, tournamentSeats } from "../core/judge-preferences.js";
import { tournamentFinished } from "../core/story-context.js";
import { portraitStyle } from "../core/portrait-style.js";
import { verticalPortraits } from "../core/portrait-resolver.js";

/** 審査員の立ち絵は会話と同じ画風で出す。縦画面の会話は従来版を選んでいても新版になる（characterPortraitStyle と同じ） */
function cardPortraitStyle() {
  const style = portraitStyle(true);
  return style === "classic" && verticalPortraits() ? "new" : style;
}

const TABLET_BODY = new URL("../../img/ui/transitions/c-station-tablet/tablet.webp", import.meta.url).href;
// 点灯の段取り（ms）。初回は消灯した画面からロゴが灯るまでを見せ、再訪は短く点ける。
const BOOT = { first: { dark: 520, logo: 1250 }, again: { dark: 140, logo: 520 } };
// 水煙VSで、読み込みがこれより長引いたら枠と「閉じる」を先に見せる（ms）。
const SLOW_MS = 350;

/** 消灯した表示面 → C.STATION のロゴが点灯 → 審査員一覧。表示面と同じ位置に重ね、一覧が読み込めてから退く。 */
function bootScreen(frame, timing) {
  const screen = el("div.station-tablet-boot", { "aria-hidden": "true", dataset: { phase: "dark" } }, [
    el("span.boot-plate", [storeLogo("c_station", { width: 150, height: 138 })]), el("i.boot-line"),
  ]);
  const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  const loaded = new Promise(resolve => frame.addEventListener("load", resolve, { once: true }));
  let skipped;
  const skip = new Promise(resolve => { skipped = resolve; });
  screen.addEventListener("pointerup", () => skipped());
  (async () => {
    await Promise.race([wait(reduced ? 0 : timing.dark), skip]);
    screen.dataset.phase = "logo";
    await Promise.race([Promise.all([wait(reduced ? 500 : timing.logo), loaded]), skip.then(() => loaded)]);
    screen.dataset.phase = "done";
    await wait(reduced ? 0 : 380);
    screen.remove();
  })();
  return screen;
}

/** 審査員データの画面を入れた枠（dialog）。まだ開かない。panel は水煙VSの一戦ぶんの中身（versus/introduction.js）。 */
function judgeDialog(query, { title, label, rules, boot, panel }) {
  const tablet = !!rules;
  const source = new URL("../../judge-introduction-preview.html", import.meta.url);
  source.search = new URLSearchParams(query);
  const frame = el("iframe", { title, src: source.href });
  if (panel) frame.judgePanel = panel; // 紹介のページが読み始める時に受け取る。
  const view = tablet ? el("div.station-tablet-device", [
    el("img", { src: TABLET_BODY, alt: "", draggable: "false" }), frame, boot ? bootScreen(frame, boot) : null,
  ]) : frame;
  const close = () => dialog.close();
  const kind = tablet ? "station-judge-tablet" : "judge-intro-screen";
  const dialog = el(`dialog.judge-guide.${kind}`, { "aria-label": title }, [
    view,
    el("button.judge-guide-close", { type: "button", text: label, onclick: close, dataset: { test: `close-${kind}` } }),
  ]);
  let bar, scene;
  // 本戦の紹介は枠を中身の高さに合わせ、一覧の下に空きを残さない。閉じている間は高さが無いので測らない。
  // 一覧から詳細へ進めば画面の高さまで伸び、続きは中でスクロールする。店頭は端末の大きさのまま。
  function fit() {
    const height = bar ? bar.offsetHeight + scene.offsetHeight : 0;
    if (height) dialog.style.setProperty("--fit", `${height}px`);
  }
  // 中身が読めなかった時も、枠と「続ける」は既定の高さで見せる。
  function ready() {
    if (dialog.dataset.fitted !== undefined) return;
    const page = frame.contentDocument;
    scene = !tablet && page?.getElementById("scene");
    bar = scene && page.querySelector(".bar");
    if (bar) new frame.contentWindow.ResizeObserver(fit).observe(scene);
    fit();
    dialog.dataset.fitted = "";
    page?.addEventListener("keydown", event => {
      if (event.key === "Escape") close();
    });
  }
  frame.addEventListener("judgesready", ready); // 水煙VSは、絵が届く前でも一覧が組めた時に見せる
  frame.addEventListener("load", () => {
    if (rules) frame.contentDocument?.getElementById("tablet-rules")?.replaceChildren(rules);
    ready();
  });
  return { dialog, frame, close, fit };
}

function openJudgeGuide(chapter, seats, { rules, signal, boot, focus }) {
  if (signal?.aborted) return Promise.resolve();
  const { dialog, close } = judgeDialog({ chapter, seats: seats.join(","), portrait: cardPortraitStyle(),
    view: rules ? "tablet" : "screen", ...(focus ? { focus } : {}) }, {
    title: rules ? "C.STATION 店頭タブレット" : "審査員紹介", label: rules ? "閉じる" : "続ける", rules, boot,
  });
  return new Promise(resolve => {
    dialog.addEventListener("close", () => {
      signal?.removeEventListener("abort", close);
      dialog.remove();
      resolve();
    }, { once: true });
    signal?.addEventListener("abort", close, { once: true });
    document.body.append(dialog);
    dialog.showModal();
  });
}

export async function showStationJudges(state, signal) {
  const chapter = Number(state?.chapter);
  if (!TOURNAMENT_PANELS[chapter] || signal?.aborted) return;
  const seats = stationJudgeSeats(chapter, tournamentSeats(chapter, state), tournamentFinished(state, chapter));
  const { ruleSheetPanel } = await import("../scenes/rule-sheet.js");
  const rules = ruleSheetPanel(chapter, { guestAnnounced: !seats.includes(UNANNOUNCED_SEAT) });
  // 参加登録の場面（会長が端末を向ける）だけが登録前に開く。そこを初回として点灯を長めに見せる。
  const boot = state?.flags?._c_station_registered ? BOOT.again : BOOT.first;
  return openJudgeGuide(chapter, seats, { rules, signal, boot });
}

/** 本戦の審査員紹介。名前を呼ばれた人のカード（id なしなら審査席の一覧）を、会場の背景で同じデザインのまま映す。 */
export function showJudgeIntroduction(state, id, signal) {
  const chapter = Number(state?.chapter);
  if (!TOURNAMENT_PANELS[chapter] || signal?.aborted) return Promise.resolve();
  const seats = tournamentSeats(chapter, state);
  return openJudgeGuide(chapter, seats, { signal, focus: seats.includes(id) ? id : null });
}

/**
 * 水煙VSの審査員データ。本戦と同じ一覧とカードに、その一戦の審査員を並べる。
 * 作業中にもすぐ開けるよう、先に読み込んでおき（prepare）、閉じても捨てずに使い回す。
 */
export function versusJudgeGuide(panel) {
  let guide = null;
  function dispose() {
    guide?.close();
    guide?.dialog.remove();
    guide = null;
  }
  function prepare() {
    // 前に中身を読めていなければ、開き直しで読み直す。
    if (guide?.dialog.dataset.fitted !== undefined && !guide.frame.contentDocument?.querySelector(".lineup")) dispose();
    if (guide) return;
    guide = judgeDialog({ view: "versus", portrait: "latest" }, { title: "審査員データ", label: "閉じる", panel });
    const { dialog } = guide;
    dialog.classList.add("versus-judge-data");
    dialog.addEventListener("click", event => { if (event.target === dialog) dialog.close(); });
    dialog.addEventListener("keydown", event => event.stopPropagation()); // 作業台のキー操作へ渡さない
    document.body.append(dialog);
  }
  return {
    prepare,
    /** 開いて、閉じるまで待つ。working は作業中（作業台を止めている）。 */
    async open({ working = false } = {}) {
      prepare();
      const { dialog, frame, fit } = guide;
      dialog.toggleAttribute("data-working", working);
      dialog.querySelector(".judge-guide-close").textContent = working ? "作業に戻る" : "閉じる";
      const slow = setTimeout(() => { dialog.dataset.slow = ""; }, SLOW_MS);
      dialog.showModal();
      frame.dispatchEvent(new Event("judgesopen")); // 前に誰かのカードを見ていても、一覧から
      fit();
      await new Promise(resolve => dialog.addEventListener("close", resolve, { once: true }));
      clearTimeout(slow);
    },
    dispose,
  };
}
