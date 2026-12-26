// 水着回の試写（Issue #4481）。2026-12-02 オーナー（t499u・t500u・t501u）のグループ版を、来る人・恋人を切り替えて通して読む。
// 入口は main.js の `?trial=beach`（タイトルの代わりに、本編と同じ画面・同じ会話エンジンで開く）。
// - 中身は使い捨ての状態（newState）。セーブは読み書きせず、水着回を済ませた記録も付けない。
// - 台本のつなぎ方・衣装・誘える人は本編と同じ関数（chapterFourBeachScript・chapterFourBeachGroupCostume・chapterFourBeachInvitees・
//   chapterFourBeachLoverScene・chapterFourBeachCostume）。本編では好感度・到着で決まる「来る人」と「恋人」を、ここでは押しボタンで選ぶ。
// - 流れ: 導入 → みんなで遊ぶ一本の場面（来た人の追加セリフだけ）→ 解散 →（来ている恋人がいれば「誰か誘う？」→ 二人の時間）→ 締め
//   （二人の時間のあとは夕日の続き、誘わなかった・恋人がいない時はそのまま宿へ）。
import { DB, bgUrl, displayName, realName } from "../core/data.js";
import { el } from "../core/util.js";
import { setState, state } from "../core/state.js";
import { showScreen, enterScene, setBg } from "../core/ui.js";
import { playBgm } from "../core/audio.js";
import { play } from "../vn/engine.js";
import { readDialogues } from "../core/chapter-data.js";
import { CH4_DEFAULT_BGM } from "./ch4-progress.js";
import { CH4_BEACH_SCENE_FILES, CH4_BEACH_BG, CH4_BEACH_PEOPLE, chapterFourBeachScript, chapterFourBeachGroupCostume,
  chapterFourBeachInvitees, chapterFourBeachLoverScene, chapterFourBeachCostume, chapterFourBeachCloseScene } from "./ch4-beach.js";
import { CH4_BEACH_TRIAL_CAST, CH4_BEACH_TRIAL_LOVERS, CH4_BEACH_TRIAL_PRESETS, beachTrialState } from "./ch4-beach-trial-cast.js";

export { CH4_BEACH_TRIAL_CAST, CH4_BEACH_TRIAL_LOVERS, CH4_BEACH_TRIAL_PRESETS, beachTrialState };

const test = name => `beach-trial-${name}`;
// ボタンを1画面に詰める（本編の砂浜は場面だけなので、ここだけの見た目）。
const STYLE = `.beach-trial .beach-trial-grid{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px}
.beach-trial .beach-trial-grid .btn{min-width:0;padding-inline:6px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.beach-trial .btn[aria-pressed="true"]{border-color:#f5c26b;color:#f5c26b}
.beach-trial .btn[aria-pressed="false"]{opacity:.6}`;

/** 試写を開く。返り値の finished は「タイトルへ戻る」で解決する。 */
export async function openBeachTrial({ exitLabel = "タイトルへ戻る" } = {}) {
  const ids = CH4_BEACH_SCENE_FILES.ch4_beach;
  const dialogues = await readDialogues("ch4_beach", ids);
  for (const id of ids) DB.dialogues[id] = dialogues[id];
  const options = { present: new Set(["tsumugi", "mashiro", "naru"]), lovers: new Set(), swimKnown: false };
  const log = [];
  let busy = false;
  let finish;
  const finished = new Promise(resolve => { finish = resolve; });
  if (!document.getElementById("beach-trial-style")) document.head.append(el("style", { id: "beach-trial-style", text: STYLE }));
  const reset = () => setState(beachTrialState({ lovers: [...options.lovers], swimKnown: options.swimKnown }), null);
  reset();
  document.body.classList.add("ch4-intro");
  playBgm(CH4_DEFAULT_BGM);

  const name = (id, context) => id === "mashiro" ? realName(id) : displayName(id, state, { context });
  const cast = () => CH4_BEACH_PEOPLE.filter(id => options.present.has(id));
  async function readScene(dialogue, costume) {
    showScreen("none", null);
    await setBg(bgUrl(CH4_BEACH_BG));
    const result = await play({ ...dialogue, metadata: { ...dialogue.metadata, bg: "" } }, { portraitCostume: costume });
    log.push(dialogue.dialogue_id);
    return !!result && !result.cancelled;
  }
  // 解散のあと「誰か誘う？」。本編（ch4.js の renderBeachInvite）と同じ文言・同じ並び（4人までは全員、5人以上は3人ずつ）。押すまで待つ。
  async function invite(invitees, page = 0) {
    await enterScene(bgUrl(CH4_BEACH_BG));
    const paged = invitees.length >= 5;
    const size = 3;
    const start = paged ? page * size : 0;
    const shown = paged ? invitees.slice(start, start + size) : invitees;
    return new Promise(resolve => {
      const actions = [
        ...shown.map(id => el(`button.btn${invitees.length === 1 ? ".primary" : ""}`, { type: "button", text: `${name(id, "private")}を誘う`,
          dataset: { test: test(`invite-${id}`) }, onclick: () => resolve(id) })),
      ];
      if (paged && page > 0) actions.push(el("button.btn", { type: "button", text: "前の人を見る", dataset: { test: test("invite-prev") },
        onclick: () => { invite(invitees, page - 1).then(resolve); } }));
      if (paged && start + size < invitees.length) actions.push(el("button.btn", { type: "button", text: "ほかの人を見る", dataset: { test: test("invite-more") },
        onclick: () => { invite(invitees, page + 1).then(resolve); } }));
      actions.push(el("button.btn", { type: "button", text: "誰も誘わずに宿へ戻る", dataset: { test: test("invite-none") }, onclick: () => resolve(null) }));
      const panel = el("main.ch2-contest.beach-trial", { dataset: { test: test("invite") } }, [
        el("header.ch2-contest-header", [el("div", [el("p", { text: "第四章 ／ 水着回の試写" }), el("h1", { text: "解散のあと" })])]),
        el("p.ch2-contest-description", { text: "ひとまず解散になった。前夜祭まで、もう少しだけ時間がある。誰か誘う？" }),
        el("div.ch2-contest-actions", actions),
        el("p.ch2-contest-note", { text: "誘っても誘わなくても、好感度や明日の大会には影響しません。" }),
      ]);
      showScreen("ch4", panel);
    });
  }
  // 本編と同じ流れを通して読む。セーブ・確定はしない。
  async function playThrough() {
    const present = cast();
    if (!await readScene(chapterFourBeachScript(present, DB.dialogues), chapterFourBeachGroupCostume(present))) return;
    const invitees = chapterFourBeachInvitees(state, present);
    let picked = null;
    if (invitees.length) {
      picked = await invite(invitees);
      log.push(`invite:${picked || "none"}`);
      const scene = picked && chapterFourBeachLoverScene(state, picked);
      if (scene && !await readScene(DB.dialogues[scene], chapterFourBeachCostume(picked, scene))) return;
    }
    // 締め: 二人の時間のあとは夕日の続き、誘わなかった・恋人がいない時はそのまま宿へ（本編と同じ。BCH01）
    await readScene(DB.dialogues[chapterFourBeachCloseScene(picked)]);
  }
  const act = action => async () => {
    if (busy) return;
    busy = true;
    try { await action(); } catch (error) { console.error("[beach-trial]", error); }
    finally { busy = false; }
    if (state) await hub();
  };
  const change = update => () => { if (busy) return; update(); reset(); hub(); };
  // 切り替えも押しボタンにする（縦持ちの外枠は、場面カードのボタンだけを写すため）。
  const toggle = (label, pressed, testName, onclick) => el("button.btn", { type: "button", text: label, "aria-pressed": String(pressed),
    dataset: { test: test(testName) }, onclick });
  const flip = (set, id) => change(() => { if (set.has(id)) set.delete(id); else set.add(id); });

  async function hub() {
    await enterScene(bgUrl(CH4_BEACH_BG));
    const present = cast();
    const invitees = chapterFourBeachInvitees(state, present);
    const summary = `来ている人 ${present.length}人。` + (invitees.length
      ? `解散のあとに誘える恋人: ${invitees.map(id => name(id, "private")).join("・")}（一人だけ選べる）`
      : "来ている恋人はいないので、解散のあと「誰か誘う？」は出ません。");
    const panel = el("main.ch2-contest.beach-trial", { dataset: { test: test("hub") } }, [
      el("header.ch2-contest-header", [el("div", [el("p", { text: "第四章 ／ 水着回の試写（みんなで行く版）" }), el("h1", { text: "宿の裏の砂浜" })])]),
      el("p.ch2-contest-description", { text: summary, dataset: { test: test("summary") } }),
      el("div.ch2-contest-actions", [
        el("button.btn.primary", { type: "button", text: "通して読む", dataset: { test: test("play") }, disabled: !present.length, onclick: act(playThrough) }),
      ]),
      el("div.ch2-contest-actions.beach-trial-grid", CH4_BEACH_TRIAL_PRESETS.map(preset => el("button.btn", { type: "button", text: preset.label,
        dataset: { test: test(`preset-${preset.id}`) }, onclick: change(() => {
          options.present = new Set(preset.present); options.lovers = new Set(preset.lovers);
        }) }))),
      el("div.ch2-contest-actions.beach-trial-grid", CH4_BEACH_PEOPLE.map(id => toggle(`${options.present.has(id) ? "来る" : "来ない"}：${name(id)}`, options.present.has(id), `present-${id}`,
        flip(options.present, id)))),
      el("div.ch2-contest-actions.beach-trial-grid", CH4_BEACH_TRIAL_LOVERS.map(id => toggle(`恋人：${name(id, "private")}`, options.lovers.has(id),
        `lover-${id}`, flip(options.lovers, id)))),
      el("div.ch2-contest-actions", [
        toggle(`サメちゃんの泳ぎの秘密：${options.swimKnown ? "知っている" : "知らない"}`, options.swimKnown, "toggle-swimKnown",
          change(() => { options.swimKnown = !options.swimKnown; })),
        el("button.btn", { type: "button", text: exitLabel, dataset: { test: test("exit") }, onclick: () => {
          if (busy) return;
          document.body.classList.remove("ch4-intro");
          setState(null, null);
          finish();
        } }),
      ]),
      el("p.ch2-contest-note", { text: "上から、組み合わせ・来る人（押すと切り替え）・恋人（来ている人だけ誘える）。試写用の使い捨ての状態です。本編のセーブ・好感度・進行には触れません。" }),
    ]);
    showScreen("ch4", panel);
  }
  await hub();
  window.__beachTrial = Object.freeze({ cast: CH4_BEACH_TRIAL_CAST, log: () => [...log],
    options: () => ({ present: cast(), lovers: [...options.lovers], swimKnown: options.swimKnown }) });
  return { finished };
}
