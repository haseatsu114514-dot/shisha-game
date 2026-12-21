// 縦画面: はじめてアワードを取った後の案内（スポットライト式。方式は craft/tutorial.js の createSpotlight・地図の案内 map-tutorial.js と同じ）。
// 2026-12-04 オーナー「初アワード獲得したときにいつものチュートリアルでアワードについて説明したい　ご褒美が受け取れるとか確認方法やヒントの話とか」
// 案内役はココタン（同日「アワード説明のチュートリアルはココタンにやらせたい」）。口調は地図のスロットの MOKUMOKUココタン（daily/reel.js）と同じ「ぷぷぷっ！」。
// 本物の画面で押す場所を指しながら、3つの画面で順に出す:
//   ① 地図: MENU の赤丸（まだ受け取っていないご褒美の数）。「やってみる」で MENU を開く
//   ② MENU: アワードの札。「やってみる」でアワードの一覧を開く
//   ③ アワードの一覧: 「受け取る」・まだのアワードのヒント・集めた数（周回しても消えない）
// きっかけは、はじめてのアワード「エントリー完了」（core/awards-data.js の FIRST_AWARD）を知らせを出して取った時。
// C.STATION で大会に登録し、ココタンのアプリが入った後、はじめて地図に戻った時に出る（daily/calendar.js の chooseSpot）ので、
// シーシャ作りなどの場面の途中では始まらない（同日「初アワードは他のシーンを邪魔しないやつを入れたい」「スロットが解禁されてからがいい
// ココタンのアプリを入れたから出てくる感じで」「最初のアワードはスロット関連は嫌だ」AWD31）。
// 進み具合は state.flags._award_tutorial（1: 獲得した・①待ち 2: ①済み 3: ②済み 4: 全部済み・スキップ）。
// core/carry.js で次の周回へ引き継ぐ（ui）。①は地図の案内（_vertical_map_tutorial_done）の後で、獲得の知らせが消えてから出す。
// 途中で閉じた時（MENU を閉じた・一覧を閉じた）は、次にその画面を開いた時に続きを出す。横画面では出さない（地図の案内と同じ）。
import { imgFileUrl } from "../../core/img-file.js";
import { save, state } from "../../core/state.js";
import { el } from "../../core/util.js";
import { on } from "../../core/bus.js";
import { useHudAction } from "../../daily/hud.js";
import { createSpotlight } from "./craft/tutorial.js";
import { FIRST_AWARD } from "../../core/awards-data.js";

export const AWARD_TUTORIAL_FLAG = "_award_tutorial";
export const AWARD_TUTORIAL_DONE = 4;
const MAP_TUTORIAL_FLAG = "_vertical_map_tutorial_done";
const FACE = "ui/face_icons/new/face_pakki.webp";

/** 段（target は下の pick の名前）。ココタンの台詞は2行まで・文末に「。」を付けない。ボタンの表記（MENU・アワード・受け取る）と合わせる */
export const AWARD_TUTORIAL_STEPS = Object.freeze({
  map: Object.freeze([
    { target: "menu", label: "アワード", say: "ぷぷぷっ！ 大会にエントリーしたキミに、はじめてのアワードッ！" },
    { target: "menu", say: "これからはキミのがんばりを、オレがアワードにして記録するぜ♪" },
    { target: "menu", say: "MENUの赤い数字は、まだ受け取ってないご褒美の数ッ" },
    { target: "menu", say: "さあ、MENUを開いてご褒美をもらいに行くぜッ！" },
  ]),
  menu: Object.freeze([
    { target: "awards", label: "アワード", say: "ここでアワードの一覧とご褒美が見られるぜッ" },
  ]),
  list: Object.freeze([
    { target: "claim", label: "ご褒美", say: "「受け取る」を押せば、ご褒美はキミのものッ！" },
    { target: "summary", label: "集めた数", say: "アワードは周回しても消えないぜ。ぜんぶ集められるかな〜？" },
  ]),
});

const stage = () => Number(state?.flags?.[AWARD_TUTORIAL_FLAG]) || 0;
function advance(to) {
  if (!state?.flags) return;
  state.flags[AWARD_TUTORIAL_FLAG] = Math.max(stage(), to);
}

// はじめてのアワード（ココタンのアプリ）を知らせを出して取ったら、案内を待ちにする（地図で知らせが消えてから①を出す）
on("award-earned", (event) => { if (event?.id === FIRST_AWARD && state?.flags && stage() === 0) advance(1); });

/** 案内の一枚（スポットライト・つぎへ・スキップ）。go: 最後の「やってみる」、skip: 「スキップ」 */
function createCoach({ test, pick, go, skip }) {
  const spotlight = createSpotlight({ face: imgFileUrl(FACE), pick, onClose: () => go() });
  const { root } = spotlight;
  root.classList.add("vt-award-tutorial");
  root.dataset.test = test;
  root.setAttribute("aria-label", "ココタンのアワードの説明");
  const next = root.querySelector(".vtc-tut-next");
  const goButton = root.querySelector(".vtc-tut-go");
  next.textContent = "つぎへ";
  next.setAttribute("aria-label", next.textContent);
  const skipButton = el("button.vt-award-tutorial-skip", {
    type: "button", text: "スキップ", dataset: { test: `${test}-skip` },
    onclick: (event) => { event.stopPropagation(); skip(); },
  });
  next.before(skipButton);
  root.addEventListener("keydown", (event) => {
    // 下の画面（MENU・一覧）の Esc などへ渡さない
    event.stopPropagation();
    if (event.key !== "Tab") return;
    event.preventDefault();
    (document.activeElement === skipButton ? (next.hidden ? goButton : next) : skipButton).focus({ preventScroll: true });
  });
  return spotlight;
}

let instance = null;
/** 縦の外枠ごとに1つ。地図（map.js）・MENU（sheet.js）・一覧（vertical.js の確認）から同じものを呼ぶ。 */
export function awardTutorial(frame) {
  if (instance?.frame === frame) return instance;
  instance = createAwardTutorial(frame);
  return instance;
}

function createAwardTutorial(frame) {
  // ---------------------------------------------------------------- ①地図・②MENU: 外枠の上に重ねる
  const chip = (id) => frame.chips.querySelector(`[data-id="${id}"]`);
  let where = "", owner = null, blocked = [];
  function blockKeys(event) {
    // 本編の HUD は M キーでも MENU を開く。案内が画面を覆っている間は止める
    if (event.key !== "m" && event.key !== "M") return;
    event.preventDefault();
    event.stopImmediatePropagation();
  }
  const frameCoach = createCoach({
    test: "vt-award-tutorial",
    pick: (target) => target === "menu" ? chip("menu") : target === "awards" ? chip("tab-awards") : null,
    go: () => {
      const was = where, played = owner;
      hideFrame();
      if (!played || played !== state) return;
      if (was === "map") {
        advance(2);
        save(); // 地図で行き先を選んでいる時（手動セーブと同じ所）だけ保存する
        useHudAction("menu");
      } else if (was === "menu") {
        advance(3);
        const menu = document.querySelector("#modal .dmenu");
        if (menu?.verticalMenu) menu.verticalMenu.keys.find(key => key.id === "tab-awards")?.run();
        else menu?.querySelector(".dm-awards")?.click();
      }
    },
    skip: () => {
      const was = where, played = owner;
      hideFrame();
      if (!played || played !== state) return;
      advance(AWARD_TUTORIAL_DONE);
      if (was === "map") save();
    },
  });

  function hideFrame() {
    if (!where) return;
    frameCoach.hide();
    frameCoach.root.remove();
    for (const node of blocked) node.inert = false;
    blocked = [];
    where = ""; owner = null;
    window.removeEventListener("keydown", blockKeys, true);
  }

  function openFrame(name) {
    where = name; owner = state;
    frame.root.append(frameCoach.root);
    // MENU の段では本編の #viewport を止めない（止めると、開いている MENU が当たり判定から消え、
    // 外枠が MENU を写せない画面とみなして覆いへ切り替わる・looks/vertical/detect.js の topLayer）。
    // 押す操作は案内の全面が受け、キー操作は案内のボタンに留める（createCoach）
    const viewport = name === "map" ? document.getElementById("viewport") : null;
    blocked = [frame.picture, frame.telop, frame.ctrl, frame.over, viewport].filter((node) => node && !node.inert);
    for (const node of blocked) node.inert = true;
    window.addEventListener("keydown", blockKeys, true);
    frameCoach.open(name, AWARD_TUTORIAL_STEPS[name]);
  }

  function syncFrame(name, want) {
    if (!want) { if (where === name) hideFrame(); return; }
    if (where === name && owner === state) { frameCoach.place(); return; }
    hideFrame();
    openFrame(name);
  }

  // ---------------------------------------------------------------- ③アワードの一覧: 本編の舞台の上に重ねる
  // 一覧は縮めた #stage の中にあるので、案内は body に置き、一覧の見えている四角（画面の座標）へ合わせる
  const listHost = el("div.vt-award-list-host", { hidden: true });
  let listOwner = null;
  const listRoot = () => listOwner?.isConnected ? listOwner : null;
  /** 一覧の中の部品。見えていない所にあれば、一覧をその所まで送る */
  function inList(selector) {
    const node = listRoot()?.querySelector(selector);
    node?.scrollIntoView({ block: "nearest" });
    return node || null;
  }
  const listCoach = createCoach({
    test: "vt-award-list-tutorial",
    pick: (target) => {
      if (target === "claim") return inList('[data-test="gal-award-claim-all"]') || inList(".gal-award-claimed") || inList(".gal-award:not(.locked) .gal-award-toggle");
      if (target === "summary") return inList(".gal-award-summary");
      return null;
    },
    go: () => { hideList(); advance(AWARD_TUTORIAL_DONE); },
    skip: () => { hideList(); advance(AWARD_TUTORIAL_DONE); },
  });
  listHost.append(listCoach.root);

  function hideList() {
    if (!listOwner) return;
    listCoach.hide();
    listHost.hidden = true;
    listHost.remove();
    listOwner = null;
  }

  function fitList() {
    const box = listOwner.getBoundingClientRect();
    if (!box.width || !box.height) return false;
    const origin = document.body.getBoundingClientRect();
    Object.assign(listHost.style, { left: `${box.left - origin.left}px`, top: `${box.top}px`, width: `${box.width}px`, height: `${box.height}px` });
    listHost.style.setProperty("--u", `${box.width / 39}px`);
    return true;
  }

  return {
    frame,
    /** ①地図。ready: 地図で行き先を選べる時（map.js の地図の案内と同じ条件） */
    syncMap(ready) {
      const want = !!ready && !!state?.flags?.[MAP_TUTORIAL_FLAG] && stage() === 1
        && !document.documentElement.dataset.awardNotice && !!chip("menu");
      syncFrame("map", want);
    },
    /** ②MENU。ready: 全画面 MENU を写している時（sheet.js） */
    syncMenu(ready) {
      syncFrame("menu", !!ready && stage() === 2 && !!chip("tab-awards"));
    },
    /** ③アワードの一覧（vertical.js の定期の確認から）。一覧が開いていなければ片付ける */
    syncList() {
      const overlay = document.querySelector('#modal.show > .gal-overlay[data-test="awards-menu"]');
      if (!overlay || stage() !== 3) { hideList(); return; }
      if (listOwner !== overlay) {
        hideList();
        listOwner = overlay;
        if (!fitList()) { listOwner = null; return; }
        document.body.append(listHost);
        listHost.hidden = false;
        listCoach.open("list", AWARD_TUTORIAL_STEPS.list);
        return;
      }
      if (fitList()) listCoach.place();
    },
    /** 場面を離れた時（地図・MENU の leave）。name を渡すと、その場面の案内だけ片付ける */
    hide(name) { if (!name || where === name) hideFrame(); },
    relayout() { if (where) frameCoach.relayout(); if (listOwner) { fitList(); listCoach.relayout(); } },
    get showing() { return where || (listOwner ? "list" : ""); },
  };
}
