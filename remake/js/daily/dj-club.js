import { masteryLine, masteryRecord } from "../core/play-mastery.js";
import { tierLine, TIER_LABEL } from "../core/play-tiers.js";
// 東京の路地の地下のクラブ「SEAM」（第3章の夜の自由時間・DJS10/DJS12。第5章の東京に泊まっている夜も同じ・#2033）。店主は針間ヨル（characters.json の yoru）。
// 初めて入る夜だけ出会いの場面（名乗るまで → 登場カットイン → ch3_club_first_after）、初めてAランク以上を出した夜だけヨルとの会話（ch3_club_a_talk）、通算3セット目の常連のリクエスト（ch3_club_request）、全セットA以上の夜の閉店前の交代（ch3_club_last_set）を一度ずつ流す（dj.js の djTalkAfterSet・SPC26）。
// 1回の来店で1行動（2026-12-19 オーナー「入る時に1行動・中は何度でも」MGX04）。一度でもセットを回し終えて帰ると行動を使い、
// その夜は何度でも回せる。回さずに帰れば何も使わない。お金・体力・好感度は変えない（#2113）。記録（state.dj）と既読フラグだけを保存する。
// お金が動くのは、メニューでモニターヘッドホン（VOL07）を買うときだけ。
// 入口は chapters/ch3.js の freeTimeChoices（djNightChoices）と openTokyoMap（action.dj → visitDjClub）、
// 日常ループの東京の地図（第3章 ch3-tokyo-daily.js・第5章 ch5-tokyo.js の「地下の店」）。
// 第3章で会っていない人が第5章で初めて入る夜は、第5章の出会い ch5_club_first（はじめは mukai の屋根裏に泊まっている。
// 第3章を思い出す形にしない・2026-11-07 オーナー判断。旧方針「同じ出会いの場面」#2700 を置き換える）。
// 名乗った後の続き（DJの教え方）は章を問わず ch3_club_first_after。
// 二度目からは、メニューの前にヨルとのやり取りを一本読む（VAR03。daily/venue-arrivals.js。同じ夜に入り直した時は読まない）。
// 店内のひとこま ch3_club_floor_edge・ch3_club_low_corner もその束に入る。
import { state, save, config } from "../core/state.js";
import { participationTicket } from "../core/participation.js";
import { el } from "../core/util.js";
import { DB, bgUrl } from "../core/data.js";
import { layers, showScreen, setBg, toast } from "../core/ui.js";
import { playBgm, stopBgm, currentBgm } from "../core/audio.js";
import { withMinigameStyles } from "../minigames/minigame-styles.js";
import { flyerButton } from "../../previews/dj/flyers.mjs";
import { venueHost } from "../core/venue-host.js";
import { readDialogues } from "../core/chapter-data.js";
import { play } from "../vn/engine.js";
import { playIntro } from "../vn/intro.js";
import { CLUB_MET_FLAG, CLUB_A_TALK_FLAG, DJ_COURSES, DJ_SETS, djRecords, djOpening, saveDjOpening, djSetOpen, djTalkAfterSet, recordDjResult, runDjSet } from "../minigames/dj.js";
import { gearOffer, ownsGear } from "../core/hobby-gear.js";
import { VENUE_ARRIVALS, arrivalGreeted, arrivalSeenKey, arrivalTurnKey, markArrival, playArrival } from "./venue-arrivals.js";

export { DJ_NIGHT, DJ_NIGHT_FIRST, djNightChoices, clubKnown } from "../minigames/dj.js";
export { CLUB_A_TALK_FLAG };
const DIALOGUE_IDS = ["ch3_club_first", "ch5_club_first", "ch3_club_first_after", "ch3_club_a_talk", "ch3_club_request", "ch3_club_last_set", "venue_yoru_greet", "venue_yoru_return",
  "venue_yoru_set_S", "venue_yoru_set_A", "venue_yoru_set_B", "venue_yoru_set_C", "ch3_club_shoes", "ch3_club_floor_edge", "ch3_club_low_corner"];
// 入店時に靴の話を聞いた後、ほかの節目と重ならないセットの終わりに一度だけ。
const shoes = { scene: "ch3_club_shoes", flag: arrivalSeenKey("ch3_club_shoes") };
const floorEdge = VENUE_ARRIVALS.club_seam.pool.indexOf("ch3_club_floor_edge");
/** 初めて入る夜の、ヨルが名乗るまでの場面。第5章で初めて会うなら第5章の場面（2026-11-07 オーナー）。 */
export const clubFirstScene = value => value?.chapter === 5 ? "ch5_club_first" : "ch3_club_first";
// 背景（Issue #2199）: 初回の階段の上は入口、名乗った後に階段を下りると店内（台詞の bg 行）、メニューとAの会話は店内。
const ENTRANCE = () => bgUrl("bg_club_seam_entrance", "night");
const INSIDE = () => bgUrl("bg_club_seam", "night");
let active = false;
let dialogueTask = null;

export function loadClubDialogues() {
  if (!dialogueTask) dialogueTask = readDialogues("ch3_club", DIALOGUE_IDS).then(dialogues => {
    for (const id of DIALOGUE_IDS) DB.dialogues[id] = dialogues[id];
    return dialogues;
  }).catch(error => { dialogueTask = null; throw error; });
  return dialogueTask;
}

const firstLine = (dialogues, id) => dialogues[id]?.lines?.[0]?.text || "";
const bestText = (s, id) => {
  const item = djRecords(s).sets[id];
  // 開き方は全ミニゲーム共通（ひとつ下の段のクリア・#4195 M-35）。閉じたセットに開き方は書かない（2026-12-19 オーナー）
  if (!djSetOpen(s, id)) return "";
  return item.best ? `自己ベスト ${item.best.rank}・${item.best.total}点 · ${item.plays}回` : "まだ記録なし";
};

/** 入ってセットを選ぶ。一度でもセットを回し終えて帰ると true（1行動。何度回しても1回分）。回さずに帰れば false。 */
export async function visitDjClub({ isCurrent = () => true, signal = null, usesAction = true } = {}) {
  if (active || !state || ![3, 5].includes(state.chapter) || signal?.aborted || !isCurrent()) return false;
  active = true;
  const owner = state, controller = new AbortController();
  let playedTonight = false;
  const current = () => !controller.signal.aborted && state === owner && isCurrent();
  const cancel = () => controller.abort();
  signal?.addEventListener("abort", cancel, { once: true });
  window.addEventListener("pagehide", cancel, { once: true });
  const bgmBefore = currentBgm();
  let dialogues = null;
  // VN は正常に読み終えた時だけ既読にする。中断は同じ夜の地図へ戻る。
  const read = async id => {
    showScreen("none", null);
    layers.hud.replaceChildren(); layers.hud.classList.remove("show");
    // 来店のやり取りの台本（venue_arrivals.json）は DB にある
    const result = await play(dialogues[id] || DB.dialogues[id], { signal: controller.signal });
    return current() && !!result && !result.cancelled;
  };
  const done = flag => { owner.flags[flag] = true; save(); return true; };
  // 初回: ヨルが名乗るまで（名前は「？？？」）→ 登場カットイン（面識もここで付く。斧投げBarのマキと同じ）→ 続き。
  const meet = async () => {
    if (!await read(clubFirstScene(owner))) return false;
    await playIntro("yoru");
    if (!current() || !await read("ch3_club_first_after")) return false;
    return done(CLUB_MET_FLAG);
  };
  try {
    [dialogues] = await Promise.all([loadClubDialogues(), withMinigameStyles("dj-club", controller.signal)]);
    if (!current()) return false;
    const first = owner.flags[CLUB_MET_FLAG] !== true;
    await setBg(first ? ENTRANCE() : INSIDE(), { fast: true });
    if (!current()) return false;
    if (first) {
      if (!await meet()) return false;
      markArrival("club_seam", owner);
    } else {
      await playArrival("club_seam", { read, save: owner });
      if (!current()) return false;
    }
    while (current()) {
      const records = djRecords(owner), played = Object.values(records.sets).some(item => item.plays > 0);
      const showActionCost = usesAction && !playedTonight;
      const host = el("div.sub-menu.dj-club-menu", { dataset: { test: "dj-club-menu" } });
      const pick = await new Promise(resolve => {
        controller.signal.addEventListener("abort", () => resolve(null), { once: true });
        const bills = el("div.seam-bills", DJ_COURSES.map(course => {
          const { id, tier, party } = course;
          const guest = party.id === "festival";
          const button = flyerButton(party, {
            set: id, count: course.tracks, level: TIER_LABEL[tier], locked: !djSetOpen(owner, id),
            note: guest ? "記録・クリアはSET 1と共通" : bestText(owner, id),
          });
          button.dataset.test = guest ? "dj-festival" : `dj-set-${id}`;
          button.dataset.tier = tier;
          button.onclick = () => { if (djSetOpen(owner, id)) resolve(course); };
          return button;
        }));
        host.append(el("header.dj-bill-head", [
          el("button.sub-back", { type: "button", text: usesAction && playedTonight ? "今夜のDJを終える" : "‹ 地図に戻る", dataset: { test: "dj-club-back" }, onclick: () => resolve(null) }),
          el("span", { text: "クラブSEAM" }),
        ]), el("h2", { text: "パーティを選ぶ" }), bills,
          participationTicket("ch3_club", playedTonight ? "今夜の追加プレイ" : "DJプレイ", { action: showActionCost ? "夜1回" : "なし" }),
          // さっき話したばかりの夜は「おかえり」を繰り返さず、セットを尋ねる一言にする
          venueHost("yoru", played && arrivalGreeted("club_seam", owner) && firstLine(DB.dialogues, "venue_yoru_menu")
            || firstLine(dialogues, played ? "venue_yoru_return" : "venue_yoru_greet"), DB),
          el("p.sub-lead", { text: showActionCost ? "1行動で、今夜は何度でも回せる。選曲はパーティごと。完走せず帰れば時間消費なし。" : "パーティごとに選曲できます。今夜は何度でも回せる" }),
          // モニターヘッドホン（VOL07）: ヨルの店で一度だけ買える。▶の判定の幅が前後¼拍広くなる（DJK07）。
          gearOffer(owner, "gear_headphones", { isCurrent: current, onBought: item => {
            save(); toast(`「${item.name}」を買った。${item.effect}`, { kind: "good" });
          } }),
          el("p", { text: (masteryRecord(owner, "dj").done ? "" : "認定条件　") + masteryLine(owner, "dj"), dataset: { test: "dj-mastery" } }),
          // 三段階（#3779）: SET 1・2・3＝初級・中級・上級。B 以上で回しきるとその段をクリア、上級クリアで火種1つ
          el("p", { text: tierLine(owner, "dj"), dataset: { test: "dj-tiers" } }));
        showScreen("dj-club", host);
      });
      if (!pick || !current()) break;
      host.hidden = true;
      stopBgm(0.4);
      void import("../core/extra-games.js").then((m) => m.recordExtraPlay("dj")).catch(() => {}); // タイトルの EXTRA（EXT01）
      const { results } = await runDjSet({ host: document.getElementById("stage") || layers.screen, set: pick.id, party: pick.party.id, signal: controller.signal,
        muted: !!config.mute, volume: config.bgmVolume, phones: ownsGear(owner, "gear_headphones"), best: djRecords(owner).sets[pick.id]?.best?.total ?? null,
        opening: djOpening(owner, pick.party),
        onOpening: pair => { if (current() && saveDjOpening(owner, pick.party, pair)) save(); },
        onResult: result => {
          if (!current()) return;
          const next = result.set + 1;
          const wasLocked = next <= DJ_SETS.length && !djSetOpen(owner, next);
          const saved = recordDjResult(owner, result);
          if (!saved) return;
          playedTonight = true;
          save();
          if (saved.newBest) toast(`${DJ_SETS[result.set - 1].name} 自己ベスト ${result.rank}・${result.total}点`, { kind: "good" });
          // 解放の有無は旧セーブも含めて本編の判定に従う。知らせは結果に一度だけ出す。
          if (wasLocked && djSetOpen(owner, next)) return { unlockedSet: next };
        } });
      if (!current()) break;
      if (bgmBefore) playBgm(bgmBefore);
      const last = results.at(-1);
      if (last) toast(`針間ヨル「${firstLine(dialogues, `venue_yoru_set_${last.rank}`)}」`);
      // セットの後のヨルとの会話（初めてのA・常連のリクエスト・閉店前の交代。一度ずつ、1回に一つまで・SPC26）
      const heard = owner.flags[arrivalTurnKey("club_seam")] > floorEdge;
      const talk = djTalkAfterSet(owner, results) || (last && heard && !owner.flags[shoes.flag] && shoes);
      if (talk) {
        await setBg(INSIDE(), { fast: true });
        if (!current() || !await read(talk.scene)) break;
        done(talk.flag);
      }
    }
    return playedTonight && state === owner;
  } finally {
    signal?.removeEventListener("abort", cancel);
    window.removeEventListener("pagehide", cancel);
    controller.abort(); active = false;
    if (bgmBefore && state === owner && currentBgm() !== bgmBefore) playBgm(bgmBefore);
  }
}
