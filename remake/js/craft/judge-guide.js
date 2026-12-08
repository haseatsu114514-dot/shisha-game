import { el } from "../core/util.js";
import { storeLogo } from "../core/store-logos.js";
import { TOURNAMENT_PANELS, UNANNOUNCED_SEAT, drawPreferenceSummary, stationJudgeSeats } from "../core/judge-preferences.js";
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

function tournamentSeats(chapter, state) {
  const votes = chapter === 2 ? state?.flags?._ch2_tournament?.votes
    : chapter === 3 ? state?.flags?._ch3_tournament?.votes : chapter === 4 ? state?.flags?._ch4?.match?.votes : null;
  const saved = Object.keys(votes || {});
  return saved.length ? saved : TOURNAMENT_PANELS[chapter].seats;
}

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

function openJudgeGuide(chapter, seats, { rules, signal, boot, intro } = {}) {
  if (signal?.aborted) return Promise.resolve();
  const tablet = !!rules;
  const title = tablet ? "C.STATION 店頭タブレット" : intro ? "審査員紹介" : "今大会の審査員データ";
  const source = new URL("../../judge-introduction-preview.html", import.meta.url);
  source.search = new URLSearchParams({ chapter, seats: seats.join(","), portrait: cardPortraitStyle(),
    ...(tablet ? { view: "tablet" } : intro ? { view: "screen", ...(intro.focus ? { focus: intro.focus } : {}) } : {}) });
  const frame = el("iframe", { title, src: source.href });
  const view = tablet ? el("div.station-tablet-device", [
    el("img", { src: TABLET_BODY, alt: "", draggable: "false" }), frame, boot ? bootScreen(frame, boot) : null,
  ]) : frame;
  const close = () => dialog.close();
  const kind = tablet ? "station-judge-tablet" : intro ? "judge-intro-screen" : "water-judge-guide";
  const dialog = el(`dialog.judge-guide.${kind}`, { "aria-label": title }, [
    view,
    el("button.judge-guide-close", { type: "button", text: tablet ? "閉じる" : intro ? "続ける" : "水入れに戻る", onclick: close,
      dataset: { test: `close-${kind}` } }),
  ]);
  frame.addEventListener("load", () => {
    const frameDocument = frame.contentDocument;
    if (rules) frameDocument?.getElementById("tablet-rules")?.replaceChildren(rules);
    // 大会当日（水入れ前・本戦の紹介）は枠を中身の高さに合わせ、一覧の下に空きを残さない。
    // 一覧から詳細へ進めば画面の高さまで伸び、続きは中でスクロールする。店頭は端末の大きさのまま。
    // 中身が読めなかった時も、枠と「閉じる」は既定の高さで見せる。
    const scene = !tablet && frameDocument?.getElementById("scene");
    const bar = scene && frameDocument.querySelector(".bar");
    if (bar) {
      const fit = () => dialog.style.setProperty("--fit", `${bar.offsetHeight + scene.offsetHeight}px`);
      new frame.contentWindow.ResizeObserver(fit).observe(scene);
      fit();
    }
    dialog.dataset.fitted = "";
    frameDocument?.addEventListener("keydown", event => {
      if (event.key === "Escape") close();
    });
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
  return openJudgeGuide(chapter, seats, { signal, intro: { focus: seats.includes(id) ? id : null } });
}

export function judgeGuideButton(cs, state) {
  const chapter = cs.chapter ?? state?.chapter;
  if (cs.mode !== "tournament" || !TOURNAMENT_PANELS[chapter]) return null;
  const seats = tournamentSeats(chapter, state);
  return el("button.btn.water-judges", { type: "button", dataset: { test: "water-judges" },
    text: `審査員データ　${drawPreferenceSummary(seats)}　›`, onclick: () => openJudgeGuide(chapter, seats) });
}
