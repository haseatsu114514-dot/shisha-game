import { withMinigameStyles } from "../minigames/minigame-styles.js";
import { recordPlayMastery, syncPlayMastery, masteryLine, masteryRecord, PLAY_MASTERY } from "../core/play-mastery.js";
// 自由来店の斧投げ。正式なひよりイベントの読了・関係には触れない。
import { state, save } from "../core/state.js";
import { spendableMoney } from "../core/travel-budget.js";
import { on } from "../core/bus.js";
import { participationTicket } from "../core/participation.js";
import { el, yen } from "../core/util.js";
import { DB, bgUrl } from "../core/data.js";
import { layers, showScreen, setBg, toast } from "../core/ui.js";
import { refreshPlaceCue } from "../core/transitions.js";
import { guardCompletionCardInput } from "../chapters/completion-card-input.js";
import { makiTitle } from "../axe-rush/title.js";
import { addMoney, addStamina, earnStat, staminaAfter } from "../core/stats.js";
import { showHud } from "./hud.js";
import { AXE_BAR } from "./axe-bar-data.js";
import { runAxeThrow } from "../minigames/axe.js";
import { DIVISIONS } from "../minigames/axe-model.js";
import { axeBarDiscovered, axeBarSightingDue } from "../core/axe-bar-discovery.js";
import { playAxeBarSighting } from "./axe-bar-discovery.js";
import { playBgm, currentBgm } from "../core/audio.js";
import { TIERS, TIER_LABEL, tierOpen, tierCleared, defaultTier, rememberTier, recordTierClear, tierLine, tierUnlockNote, syncPlayTiers } from "../core/play-tiers.js";
import { AXE_TIER_DIVISION, axeTierClear, axeTierBests } from "./axe-bar-tiers.js";
import { gearOffer } from "../core/hobby-gear.js";
import { arrivalsOff, arrivalGreeted, markArrival, leaveArrivalNote, readyArrivals, playArrival, playVenueTurn } from "./venue-arrivals.js";

import { HOUSE_AXE, PERSONAL_AXES, bestOwnedAxe, ownsAxe, axeEffect } from "../minigames/axe-equipment.js";

const modes = { practice: "3投練習", league: "10投ゲーム" };
let active = false;
/** 通算の成績。投数・得点・ブル・キル・落下だけを足す（ランクの判定は best を読む growth.js と無関係）。 */
function addCareer(records, result) {
  const c = records.career ||= { games: 0, throws: 0, points: 0, bulls: 0, kills: 0, calls: 0, drops: 0 };
  c.games++; c.throws += result.throws.length; c.points += result.total;
  for (const shot of result.throws) { c.bulls += Number(shot.outcome === "bull"); c.kills += Number(shot.outcome === "killshot"); c.calls += Number(Boolean(shot.called)); c.drops += Number(!shot.stuck); }
}
export const careerLine = career => !career?.throws ? "" : `通算 ${career.games}ゲーム · 平均 ${(career.points / career.throws).toFixed(2)}点/投 · ブル率 ${Math.round(career.bulls / career.throws * 100)}% · キル ${career.kills}/${career.calls} · 落下 ${career.drops}`;

/**
 * 入店・記録閲覧・中断は無料。最初の完走で料金1回分と行動1つを使い、その夜は何度でも投げられる（MGX04・MGX05）。
 * 行動と保存はcalendarが確定する。
 * メニューの前に、店主マキとのやり取りを読む（VAR01。daily/venue-arrivals.js）: 初めての来店は名乗るまで → 登場カットイン →
 * 決まりと案内、二度目からは来店のたびに一本（同じ夜に入り直した時は読まない）。投げてから帰る時は、その夜の結果に合った締めの会話。
 */
export function visitAxeBar(options = {}) {
  return withMinigameStyles("axe", options.signal, () => openAxeBar(options));
}

async function openAxeBar({ staminaGuard = async () => true, signal } = {}) {
  if (active || !state || !axeBarDiscovered(state) || state.chapter < 1 || state.phase !== "daily" || state.slot !== 1 || signal?.aborted) return false;
  active = true;
  const owner = state, day = state.day, slot = state.slot, chapter = state.chapter;
  let gearId = bestOwnedAxe(owner).id; // Selection lasts for this visit, not a new save flag.
  const abort = new AbortController();
  const current = () => !abort.signal.aborted && state === owner && state.day === day && state.slot === slot && state.chapter === chapter;
  const cancel = () => abort.abort();
  const unsubscribe = on("hud", () => { if (!current()) cancel(); });
  signal?.addEventListener("abort", cancel, { once: true });
  window.addEventListener("pagehide", cancel, { once: true });
  const hadHud = document.getElementById("hud")?.classList.contains("show");
  const host = el("div.sub-menu.axe-bar-menu", { dataset: { test: "axe-bar-menu" } });
  host.hidden = true; // 目撃VNの間は空の枠を見せない。メニュー構築時に表示する。
  showScreen("axe-bar", host); showHud(false);
  const bgmBefore = currentBgm() || "kansetsu_shomei_to_black_coffee"; playBgm("bgm_axe"); // #788 入店中は斧投げ曲
  const observer = new MutationObserver(() => { if (!host.isConnected) cancel(); });
  observer.observe(layers.screen, { childList: true });
  const canPay = () => spendableMoney(owner) >= AXE_BAR.playCost;
  // 1回の来店で行動1つと料金1回分（2026-12-19 オーナー「入る時に1行動・中は何度でも」「店の料金は残す・1回分だけ」）。
  // 最初の完走で精算し、あとはお金や体力が減っていても、その夜は何度でも投げられる
  let paid = false;
  const available = () => current() && (paid || owner.visitedDay.axe_bar !== day && canPay() && owner.stamina > 0);
  try {
    refreshPlaceCue("axe_bar");
    await setBg(bgUrl(AXE_BAR.preview), { fast: true });
    if (!current()) return false;
    // 実来店の無料目撃。プレイ／レッスンの完走や精算とは独立して完読だけを保存する。
    if (axeBarSightingDue(owner)) {
      if (!await playAxeBarSighting({ signal: abort.signal }) || !current()) return false;
    }
    const { play } = await import("../vn/engine.js");
    await readyArrivals();
    if (!current()) return false;
    // 会話は正常に読み終えた時だけ true。中断・LOAD は false（呼び出し側が current() で止まる）。
    const read = async scene => {
      const result = await play(scene, { signal: abort.signal });
      return current() && !!result && !result.cancelled;
    };
    if (!owner.flags._intro_maki) {
      const { playIntro } = await import("../vn/intro.js");
      if (!current()) return false;
      // 台本を読めなかった時は、これまでどおり一言だけで紹介へ進む
      const first = DB.dialogues.axe_bar_first_visit?.lines?.length ? "axe_bar_first_visit"
        : { lines: [{ speaker: "hajime", text: "あの、ここで投げてみたくて" }] };
      if (!await read(first)) return false;
      await playIntro("maki");
      if (!current()) return false;
      if (DB.dialogues.axe_bar_first_visit_after?.lines?.length && !await read("axe_bar_first_visit_after")) return false;
      markArrival("axe_bar", owner);
    } else {
      await playArrival("axe_bar", { read, save: owner, ctx: { idle: !available() } });
      if (!current()) return false;
    }
    // 段を知らない旧保存の実績を取り込んでから札を作る（core/play-tiers.js。何も無ければ書かない）
    syncPlayTiers(owner);
    let tier = defaultTier(owner, "axe");
    // 会話・結果の確定を送った指の click が有料プレイに届かないよう、章クリア時と同じくメニュー上で押したボタンだけを受け付ける。
    guardCompletionCardInput(host);
    // 店のメニュー。投げ終えた後・中止した後も、ここへ戻ってくる（戻った時は「来たね」と迎え直さない）
    let menuShown = false, lastResult = "", lastUnlock = "";
    const chooseMode = () => new Promise(resolve => {
      host.replaceChildren(); host.scrollTop = 0;
      host.hidden = false;
      let lessonOpen = false, gearOpen = false, picked = false;
      const pick = value => { if (!lessonOpen && !gearOpen && !picked) { picked = true; resolve(value); } };
      abort.signal.addEventListener("abort", () => { picked = true; resolve(null); }, { once: true });
      const records = owner.flags._axe_bar_records || {};
      // さっき話したばかりの夜は、挨拶を繰り返さずにメニューを渡す一言にする
      const played = Object.keys(records).length > 0;
      const menuLine = played ? "venue_maki_menu" : "venue_maki_menu_first";
      const welcome = (menuShown || arrivalGreeted("axe_bar", owner)) && DB.dialogues[menuLine] ? menuLine : played ? "venue_maki_return" : "venue_maki_greet";
      menuShown = true;
      const status = el("div.axe-participation");
      const updateStatus = () => {
        if (paid) {
          status.replaceChildren(participationTicket("axe_bar", "今夜の追加プレイ"),
            el("p.sub-lead", { role: "status" }, [
              ...(lastUnlock ? [el("strong", { text: lastUnlock }), el("br")] : []),
              lastResult || "今夜は何度でも投げられる",
            ]));
          return;
        }
        const reason = owner.visitedDay.axe_bar === day ? "今日はもう投げ終えた。記録を見ていこう。"
          : !canPay() ? `参加費${yen(AXE_BAR.playCost)}が足りない。記録を見るだけなら無料。` : owner.stamina <= 0 ? "今日は体を休めよう。記録を見るだけなら無料。" : "";
        const ticket = reason ? participationTicket("axe_bar", "記録閲覧・無料練習")
          : participationTicket("axe_bar", "初回確定時", {
            fee: AXE_BAR.playCost, action: "夜1回", usesStamina: owner.stamina > staminaAfter(AXE_BAR.stamina),
          });
        status.replaceChildren(ticket, el("p.sub-lead", { text: reason || "3投練習も対象。今夜は以降無料。レッスン・自由練習・記録閲覧・途中終了は消費なし。" }));
      };
      updateStatus();
      const practiceButton = (freePractice, label) => el("button.btn.ghost.axe-bar-lesson", { type: "button",
        dataset: { test: freePractice ? "axe-bar-free" : "axe-bar-lesson" }, onclick: async event => {
        if (lessonOpen || gearOpen || picked || !current()) return;
        const opener = event.currentTarget;
        lessonOpen = true; host.hidden = true; host.inert = true;
        try {
          void import("../core/extra-games.js").then((m) => m.recordExtraPlay("axe")).catch(() => {}); // タイトルの EXTRA の解禁（EXT01）
          const lesson = await runAxeThrow({ host: document.getElementById("stage"), tutorial: !freePractice, freePractice,
            gearId: freePractice ? gearId : "house", opponent: null, signal: abort.signal, allowRetry: true });
          // A finished lesson counts as the owner's first-play tutorial, so the first paid game does not repeat it.
          if (!freePractice && lesson.completed && current()) owner.flags._axe_lesson_done = true;
        }
        catch (error) { if (current()) { console.error(error); toast("練習を開けませんでした。もう一度お試しください。"); } }
        finally {
          lessonOpen = false;
          if (current() && host.isConnected) { host.hidden = false; host.inert = false; opener.focus(); }
        }
      } }, [label, el("small", { text: freePractice ? "何投でも無料" : "無料で1投" })]);
      // #3779 10投の難しさ: 段は部門そのもの（初級 レク・中級 アマ・上級 プロ。axe-bar-tiers.js）。閉じた段は押せない。
      // 開き方は書かない（2026-12-19 オーナー「初級からやっていけばあくって分かる」）。部門の名前（レク・アマ・プロ）も画面に出さない。
      // 既定は前に選んだ段（無ければ開いている中でいちばん上）。選び直しは覚えるだけで、保存は来店の確定（calendar）に任せる。
      const divisionNote = el("span.axe-bar-division-note", { dataset: { test: "axe-bar-division-note" } });
      // 10投の自己ベストは段ごと（#4195 M-35）。選んでいる段の記録を10投の札に出す。
      const leagueBests = axeTierBests(records.league);
      const leagueBest = el("small", { dataset: { test: "axe-bar-league-best" } });
      const showTier = () => {
        for (const button of tierButtons) button.setAttribute("aria-pressed", String(button.dataset.tier === tier));
        divisionNote.textContent = DIVISIONS[AXE_TIER_DIVISION[tier]].note;
        const top = leagueBests[tier], plays = records.league?.plays;
        leagueBest.textContent = top ? `${TIER_LABEL[tier]}の自己ベスト ${top.total}点${plays ? ` · 全級計${plays}回` : ""}`
          : plays ? `${TIER_LABEL[tier]}はまだ記録なし · 全級計${plays}回` : "まだ記録なし";
      };
      const tierButtons = TIERS.map(id => {
        const open = tierOpen(owner, "axe", id);
        return el("button.btn.ghost.small.axe-bar-tier", { type: "button", disabled: !open, ...(open ? { title: DIVISIONS[AXE_TIER_DIVISION[id]].note } : {}),
          dataset: { test: "axe-bar-tier-" + id, tier: id, division: AXE_TIER_DIVISION[id], cleared: String(tierCleared(owner, "axe", id)) }, onclick: () => {
            if (picked || lessonOpen || gearOpen || !tierOpen(owner, "axe", id)) return;
            tier = id; rememberTier(owner, "axe", id); showTier();
          } }, [el("span.axe-bar-tier-name", [el("b", { text: TIER_LABEL[id] })])]);
      });
      showTier();
      // Equipment has its own bounded view: keep the main venue's playable controls on screen.
      // Every tier is optional; purchases never exchange or refund existing ownership.
      const gear = el("section.axe-bar-gear", { "aria-label": "マイ斧の購入と選択", dataset: { test: "axe-bar-gear" } });
      let menuNodes = [];
      const currentAxe = () => [HOUSE_AXE, ...PERSONAL_AXES].find(item => item.id === gearId) || HOUSE_AXE;
      const gearButton = el("button.btn.ghost.axe-bar-gear-open", { type: "button", dataset: { test: "axe-bar-gear-open" }, onclick: () => {
        if (!current() || picked || lessonOpen || gearOpen) return;
        gearOpen = true; host.dataset.view = "gear"; renderGear(); host.replaceChildren(gear); host.scrollTop = 0;
        gear.querySelector("button")?.focus();
      } });
      const updateGearButton = () => { gearButton.textContent = `斧を選ぶ（${currentAxe().short || currentAxe().name}）`; };
      const closeGear = () => {
        if (!gearOpen || !current() || picked) return;
        gearOpen = false; delete host.dataset.view; updateGearButton();
        host.replaceChildren(...menuNodes); host.scrollTop = 0; gearButton.focus();
      };
      const renderGear = () => {
        const cards = [HOUSE_AXE, ...PERSONAL_AXES].map(item => {
          const owned = ownsAxe(owner, item.id);
          const content = owned ? [
            item.id !== "house" ? el("p.gear-offer.owned", { text: `${item.short}：所持済み`, dataset: { test: `gear-owned-${item.id}` } }) : null,
            el("button.btn.ghost.axe-bar-gear-select", { type: "button", text: `${item.short || item.name}${gearId === item.id ? "を使用中" : "を使う"}（${axeEffect(item)}）`,
              "aria-pressed": String(gearId === item.id), dataset: { test: `axe-select-${item.id}` }, onclick: () => {
                if (!current() || picked || lessonOpen || !gearOpen || !ownsAxe(owner, item.id)) return;
                gearId = item.id; renderGear(); gear.querySelector(`[data-test="axe-select-${item.id}"]`)?.focus();
              } }),
          ] : [gearOffer(owner, item.id, { isCurrent: () => current() && !picked && !lessonOpen && gearOpen, onBought: bought => {
            gearId = bought.id; save(); toast(`「${bought.name}」を買った。${bought.effect}`, { kind: "good" });
            renderGear();
            for (const button of playButtons) button.disabled = !available();
            updateStatus();
            gear.querySelector(`[data-test="axe-select-${bought.id}"]`)?.focus();
          } })];
          return el("div.axe-bar-gear-card", { title: item.description || "無料の店の斧でも満点を狙える。" }, content);
        });
        gear.replaceChildren(el("h2.sub-title", { text: "マイ斧" }),
          el("p.axe-bar-gear-note", { text: `所持金 ${yen(owner.money)}。購入は任意で、上位の斧からでも買える。購入すると自動で選択。自由練習でも使える。レッスンだけは店の斧。` }),
          el("div.axe-bar-gear-grid", { role: "group", "aria-label": "購入または今回使う斧を選択" }, cards),
          el("button.btn.ghost.sub-back", { type: "button", text: "← 店に戻る", dataset: { test: "axe-bar-gear-back" }, onclick: closeGear }));
      };
      gear.addEventListener("keydown", event => {
        if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); closeGear(); }
      }, { signal: abort.signal });
      updateGearButton();
      const playButtons = Object.entries(modes).map(([id, label]) => el("button.big-choice", {
        disabled: !available(), dataset: { test: "axe-bar-" + id }, onclick: () => { if (available()) pick(id); },
      }, [el("b", { text: label }), id === "league" ? leagueBest
        : el("small", { text: records[id] ? `練習の自己ベスト ${records[id].best.total}点 · ${records[id].plays}回プレイ` : "まだ記録なし" })]));
      playButtons.unshift(el("button.big-choice.axe-bar-versus", {
        disabled: !available(), dataset: { test: "axe-bar-versus" }, onclick: () => { if (available()) pick("versus"); },
      }, [el("b", { text: "マキと対戦" }), el("small", { text: "初級・10投勝負" })]));
      const divisions = el("div.axe-bar-divisions", { role: "group", "aria-label": "10投ゲームの難しさ" },
        [el("span.axe-bar-division-label", { text: "10投の難しさ" }), ...tierButtons, divisionNote]);
      const history = el("details.axe-bar-history", [
        el("summary", { text: "ひとりプレイの記録" }),
        el("p.axe-bar-tier-line", { text: tierLine(owner, "axe"), dataset: { test: "axe-bar-tier-line" } }),
        el("p", { text: (masteryRecord(owner, "axe").done ? "" : PLAY_MASTERY.axe.title + "まで　") + masteryLine(owner, "axe"), dataset: { test: "axe-mastery" } }),
        el("div.axe-bar-records", [Object.keys(records).some(key => key !== "career") ? el("strong", { text: "マキがつけた、はじめの記録" }) : null, ...Object.entries(modes).map(([id, label]) => {
          const last = records[id]?.last;
          return el("p", { text: last ? `${label}の前回：${last.total}点（各投 ${last.throws.map(shot => shot.score).join(" / ")}${last.division ? " · " + DIVISIONS[last.division]?.name : ""}）` : `${label}：結果を確定すると各投の点が残る。` });
        }), careerLine(records.career) ? el("p.axe-bar-career", { text: careerLine(records.career), dataset: { test: "axe-bar-career" } }) : null]),
      ]);
      history.addEventListener("toggle", () => {
        host.scrollTop = history.open ? history.offsetTop : 0;
      });
      host.append(makiTitle({ label: AXE_BAR.label, greeting: DB.dialogues[welcome]?.lines?.[0]?.text || "" }), status,
        el("div.sub-choices", playButtons), divisions, el("div.axe-bar-tools", [
          practiceButton(false, "マキに教わる"), practiceButton(true, "自由練習"), gearButton]), history,
        el("button.btn.ghost.small.sub-back", { text: "← マップに戻る", dataset: { test: "axe-bar-back" }, onclick: () => pick(null) }));
      menuNodes = [...host.childNodes];
    });
    const settleVisit = () => {
      if (paid) return;
      paid = true; addMoney(-AXE_BAR.playCost); addStamina(AXE_BAR.stamina); earnStat("guts", 1);
    };
    // この夜の締め: 自己ベスト ＞ いつもの完走 ＞ 一本も刺さらなかった（ソロの完走だけ。マキ戦は対戦の結果画面で完結する）
    const OUTCOME_ORDER = { miss: 0, finish: 1, record: 2 };
    let nightOutcome = null;
    for (;;) {
      const mode = await chooseMode();
      if (!mode || !current()) break;
      if (!available() || !paid && (!await staminaGuard(AXE_BAR.stamina) || !available())) {
        if (!current()) break;
        continue;
      }
      host.hidden = true;
      void import("../core/extra-games.js").then((m) => m.recordExtraPlay("axe")).catch(() => {}); // タイトルの EXTRA の解禁（EXT01）
      // The first paid throw at the bar starts with the owner's free one-throw lesson. Skipping it leads straight on.
      if (!owner.flags._axe_lesson_done) {
        const lesson = await runAxeThrow({ host: document.getElementById("stage"), tutorial: true, opponent: null, lessonContext: "first", nextMode: mode, allowRetry: false, signal: abort.signal });
        if (!current() || lesson.loadFailed) break;
        owner.flags._axe_lesson_done = true;
        if (!available()) continue;
      }
      // 3投練習は段の外（レクの決まり）。10投は選んだ段の部門。メニューの後に段が閉じることは無いが、念のため開いている段に戻す
      if (!tierOpen(owner, "axe", tier)) tier = defaultTier(owner, "axe");
      const saved = owner.flags._axe_bar_records;
      const best = mode === "league" ? axeTierBests(saved?.league)[tier]?.total : saved?.[mode]?.best?.total;
      const result = await runAxeThrow({ host: document.getElementById("stage"), mode, best, visitFee: paid ? null : yen(AXE_BAR.playCost), opponent: mode === "versus" ? "maki" : null,
        difficulty: "normal", bestOf: 1, allowRetry: false, signal: abort.signal, division: mode === "league" ? AXE_TIER_DIVISION[tier] : "rec",
        gearId: ownsAxe(owner, gearId) ? gearId : "house" });
      if (!current()) break;
      // 中止したゲームは何も記録せず、店のメニューへ戻る
      if (!result.completed || !available()) continue;
      // マキ戦は対戦の結果画面で完結し、ソロの記録・段・達人には含めない。
      if (mode === "versus") { lastUnlock = lastResult = ""; settleVisit(); continue; }
      syncPlayMastery(owner);
      const records = owner.flags._axe_bar_records ||= {};
      const entry = { chapter, day, total: result.total, maximum: result.maximum, ruleset: result.ruleset, division: result.division, throws: result.throws,
        inputVersion: result.inputVersion, equipment: result.equipment ? { ...result.equipment } : undefined };
      addCareer(records, result);
      const previous = records[mode];
      const newBest = !previous?.best || result.total > previous.best.total;
      // 10投は段（部門）ごとの自己ベストも残す（#4195 M-35）。best は部門を問わない最高のまま（旧保存・ご褒美の互換）
      const tierBests = mode === "league" ? axeTierBests(previous) : null;
      const tierBestKey = mode === "league" ? TIERS.find(t => AXE_TIER_DIVISION[t] === result.division) : null;
      const priorTierBest = tierBestKey ? tierBests[tierBestKey] : null;
      if (tierBestKey && (!priorTierBest || result.total > priorTierBest.total)) tierBests[tierBestKey] = entry;
      // マキの「自己ベスト」の締めは、前の記録を越えた時だけ（その段の初めての10投は数えない）
      const tierRecordBeaten = !!priorTierBest && result.total > priorTierBest.total;
      records[mode] = { plays: (previous?.plays || 0) + 1, last: entry,
        best: newBest ? entry : previous.best,
        ...(tierBests && Object.keys(tierBests).length ? { bests: Object.fromEntries(Object.entries(tierBests).map(([t, e]) => [AXE_TIER_DIVISION[t], e])) } : {}) };
      // #3779 段のクリア: その部門の10投で、初級は B・中級と上級は A 以上だけ。初めての段なら一言（上級なら growth.js が火種を精算して知らせる）。
      // 達人の記録（精算を呼ぶ）より先に確定する
      const clearedTier = axeTierClear(result);
      const unlock = tierUnlockNote("axe", clearedTier ? recordTierClear(owner, "axe", clearedTier) : []);
      const beforeMastery = masteryRecord(owner, "axe");
      recordPlayMastery(owner, "axe", result, `${owner.cycle || 1}:${chapter}:${day}:${mode}:${records[mode].plays}`);
      settleVisit();
      const outcome = result.total === 0 ? "miss" : previous && (newBest || tierRecordBeaten) ? "record" : "finish";
      if (!nightOutcome || OUTCOME_ORDER[outcome] > OUTCOME_ORDER[nightOutcome]) nightOutcome = outcome;
      // 次の来店で、マキがこの夜の結果に触れる（自己ベスト・一本も刺さらなかった夜だけ）
      if (!arrivalsOff()) leaveArrivalNote("axe_bar", nightOutcome === "finish" ? null : nightOutcome, owner);
      const goals = (result.challenges || []).filter(goal => goal.state === "done").length;
      const recordLabel = modes[mode] + (newBest && previous?.best ? " ベスト更新！" : " 確定");
      lastResult = result.rank
        ? `${recordLabel}　${result.total}点・${result.rank}　チャレンジ ${goals}/${result.challenges.length}`
        : "";
      const mastery = masteryRecord(owner, "axe");
      const progress = mastery.done && !beforeMastery.done ? masteryLine(owner, "axe")
        : !mastery.done && mastery.count > beforeMastery.count ? `達人まで A以上 ${mastery.count}/${PLAY_MASTERY.axe.goal}` : "";
      lastUnlock = [unlock, progress].filter(Boolean).join("　");
    }
    // 締めの会話（VAR01）。記録と精算は済んでいるので、読み切れなくても行動は使ったまま。
    if (nightOutcome && current()) {
      if (!arrivalsOff() && DB.dialogues.axe_finish_a?.lines?.length) {
        host.hidden = true;
        const closing = { miss: "axe_finish_miss", record: "axe_finish_record" }[nightOutcome];
        if (closing && DB.dialogues[closing]?.lines?.length) await read(closing);
        else await playVenueTurn("axe_bar_finish", { read, save: owner });
      } else toast(`斧崎マキ「${DB.dialogues[`venue_maki_${nightOutcome}`]?.lines?.[0]?.text || ""}」`, { kind: "good" });
    }
    return paid && state === owner;
  } finally {
    observer.disconnect(); unsubscribe(); window.removeEventListener("pagehide", cancel);
    signal?.removeEventListener("abort", cancel); abort.abort(); active = false;
    if (state === owner && host.isConnected) showHud(hadHud);
    if (state === owner && currentBgm() === "bgm_axe") playBgm(bgmBefore); // #788 退店・中断で元の曲へ
  }
}

