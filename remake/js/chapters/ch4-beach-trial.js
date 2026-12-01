// 水着回の「全員バージョン」試写（Issue #4481・2026-12-02 オーナー「全員バージョンで　今なんか来るキャラとか好感度とかで変わるけど　プレビューしたい」）。
// 入口は main.js の `?trial=beach`（タイトルの代わりに、本編と同じ画面・同じ会話エンジンで開く）。本編の水着回（ch4.js の renderBeach・ch4-beach.js の顔ぶれと回数）は変えない。
// - 中身は使い捨ての状態（newState）。セーブは読み書きしない。好感度・恋人・同行・到着の条件を満たさなくても、砂浜に来られる15人を全員並べ、全員の個別会話を何度でも読める。
// - 個別会話の衣装・背景・曲は本編と同じ（chapterFourBeachCostume・CH4_BEACH_BG・第4章の既定曲）。水着の絵が無い人は通常の立ち絵、ヌールは仕事服。
// - 本編では恋人の時だけ読む続き（CH4_BEACH_LOVER_SCENES）と、サメちゃんの泳ぎの秘密の分岐は、切り替えで両方読める。
import { DB, bgUrl, displayName } from "../core/data.js";
import { el } from "../core/util.js";
import { newState, setState, state } from "../core/state.js";
import { showScreen, enterScene, setBg } from "../core/ui.js";
import { playBgm } from "../core/audio.js";
import { play } from "../vn/engine.js";
import { readDialogues } from "../core/chapter-data.js";
import { CH4_DEFAULT_BGM } from "./ch4-progress.js";
import { OVERSEAS_HEROINES } from "../core/overseas-companion.js";
import { CH4_BEACH_SCENES, CH4_BEACH_SCENE_FILES, CH4_BEACH_BG, CH4_BEACH_LOVER_SCENES, chapterFourBeachCostume } from "./ch4-beach.js";

/** 砂浜に来られる人の全員（本編の並び: 渡航してくるヒロイン → ドバイに住むヌール → なる → ♥5の男の友人）。 */
export const CH4_BEACH_TRIAL_CAST = Object.freeze(Object.keys(CH4_BEACH_SCENES.people));
const SWIM_FLAG = "_samechan_swimming_known";
const test = name => `beach-trial-${name}`;
// 15人のボタンを1画面に収める（本編の砂浜は最大で数人なので、ここだけ並びを詰める）。
const STYLE = `.beach-trial .beach-trial-cast{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:8px}
.beach-trial .beach-trial-cast .btn{min-width:0;padding-inline:6px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.beach-trial .beach-trial-read{opacity:.72}
.beach-trial .beach-trial-toggles .btn[aria-pressed="true"]{border-color:#f5c26b;color:#f5c26b}`;

/** 使い捨ての状態。全員と面識があり、第4章の前夜にいる扱い。恋人として読むかは切り替えで変える。 */
export function beachTrialState({ lovers = false, swimKnown = false } = {}) {
  const value = newState();
  value.chapter = 4;
  value.slot = 0;
  for (const id of [...CH4_BEACH_TRIAL_CAST, "hajime"]) value.met[id] = true;
  value.lovers = lovers ? [...OVERSEAS_HEROINES] : [];
  value.flags._samechan_nickname_known = true; // 第4章の時点では「サメちゃん」と呼べている
  if (swimKnown) value.flags[SWIM_FLAG] = true;
  return value;
}

/** 試写を開く。返り値の finished は「タイトルへ戻る」で解決する。 */
export async function openBeachTrial({ exitLabel = "タイトルへ戻る" } = {}) {
  const ids = CH4_BEACH_SCENE_FILES.ch4_beach;
  const dialogues = await readDialogues("ch4_beach", ids);
  for (const id of ids) DB.dialogues[id] = dialogues[id];
  const options = { lovers: false, swimKnown: false };
  const read = new Set();
  let busy = false;
  let finish;
  const finished = new Promise(resolve => { finish = resolve; });
  if (!document.getElementById("beach-trial-style")) document.head.append(el("style", { id: "beach-trial-style", text: STYLE }));
  setState(beachTrialState(options), null);
  document.body.classList.add("ch4-intro");
  playBgm(CH4_DEFAULT_BGM);

  const name = id => id === "mashiro" ? "ましろちゃん"
    : displayName(id, state, { context: (state.lovers || []).includes(id) ? "private" : undefined });
  async function readScene(id, costume) {
    const source = DB.dialogues[id];
    if (!source) throw new Error(`台本がありません: ${id}`);
    showScreen("none", null);
    await setBg(bgUrl(CH4_BEACH_BG));
    const result = await play({ ...source, metadata: { ...source.metadata, bg: "" } }, { portraitCostume: costume });
    read.add(id);
    return !!result && !result.cancelled;
  }
  const act = action => async () => {
    if (busy) return;
    busy = true;
    try { await action(); } catch (error) { console.error("[beach-trial]", error); }
    finally { busy = false; }
    if (state) await hub();
  };
  // 切り替えも押しボタンにする（縦持ちの外枠は、場面カードのボタンだけを写すため）。
  const toggle = (key, label) => {
    const button = el("button.btn", { type: "button", text: `${label}：${options[key] ? "オン" : "オフ"}`,
      "aria-pressed": String(options[key]), dataset: { test: test(`toggle-${key}`) },
      onclick: () => { if (busy) return; options[key] = !options[key]; setState(beachTrialState(options), null); hub(); } });
    return button;
  };
  const person = id => el(`button.btn${read.has(CH4_BEACH_SCENES.people[id]) ? ".beach-trial-read" : ""}`, {
    type: "button", text: `${name(id)}と遊ぶ${read.has(CH4_BEACH_SCENES.people[id]) ? " ✓" : ""}`, dataset: { test: test(id) },
    onclick: act(async () => {
      const scene = CH4_BEACH_SCENES.people[id];
      if (!await readScene(scene, chapterFourBeachCostume(id, scene))) return;
      const lover = options.lovers && CH4_BEACH_LOVER_SCENES[id];
      if (lover) await readScene(lover, chapterFourBeachCostume(id, lover));
    }) });

  async function hub() {
    await enterScene(bgUrl(CH4_BEACH_BG));
    const panel = el("main.ch2-contest.beach-trial", { dataset: { test: test("hub") } }, [
      el("header.ch2-contest-header", [el("div", [el("p", { text: "第四章 ／ 水着回の試写（全員バージョン）" }), el("h1", { text: "宿の裏の砂浜" })])]),
      el("p.ch2-contest-description", { text: `砂浜に来られる${CH4_BEACH_TRIAL_CAST.length}人を全員出しています。本編では、来た人の中から3か所だけ遊べます。` }),
      el("div.ch2-contest-actions", [
        el("button.btn.primary", { type: "button", text: "導入を読む", dataset: { test: test("open") }, onclick: act(() => readScene(CH4_BEACH_SCENES.open)) }),
      ]),
      el("div.ch2-contest-actions.beach-trial-cast", CH4_BEACH_TRIAL_CAST.map(person)),
      el("div.ch2-contest-actions.beach-trial-toggles", [
        el("button.btn", { type: "button", text: "締めを読む", dataset: { test: test("close") }, onclick: act(() => readScene(CH4_BEACH_SCENES.close)) }),
        toggle("lovers", "恋人として読む（呼び名・凛想の続き）"),
        toggle("swimKnown", "サメちゃんの泳ぎの秘密を知っている"),
        el("button.btn", { type: "button", text: exitLabel, dataset: { test: test("exit") }, onclick: () => {
          if (busy) return;
          document.body.classList.remove("ch4-intro");
          setState(null, null);
          finish();
        } }),
      ]),
      el("p.ch2-contest-note", { text: "試写用の使い捨ての状態です。本編のセーブ・好感度・進行には触れません。" }),
    ]);
    showScreen("ch4", panel);
  }
  await hub();
  window.__beachTrial = Object.freeze({ cast: CH4_BEACH_TRIAL_CAST, read: () => [...read], options: () => ({ ...options }) });
  return { finished };
}
