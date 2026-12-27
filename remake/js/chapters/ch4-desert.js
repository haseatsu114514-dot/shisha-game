// 第4章ドバイ・砂丘のサンドボード（DESERT RIDE）の本編接続。
// カフェ・オアシスでヌールに誘われると、昼に砂丘へ向かう集合場所が地図に出る。
// 外出は昼の行動枠を1つ使う（value.slot を 1 にする。ラクダレースと同じで、同じ日の昼にもう一方へは行けない）。
// 同じ外出の中の再挑戦は追加の行動を使わない。記録は state.desert、進み具合は flags._ch4_desert。
// 報酬は初回完走の経験値（core/growth.js の awardActionExp。心得の盤が有効な時だけ入る）と、
// Aランク以上で寝る前の「遊びのご褒美」（growth-board-data.js の PLAY_REWARDS "desert-a"）。能力値の直接加算はしない。
// 三段階（#3779・core/play-tiers.js）: ヌールとの勝負に初級・中級・上級。段の解放はここで state から読んでゲームへ渡す（第5章も同じ入口）。
// 上級を初めてクリアすると経験値（PLAY_REWARDS "desert-hard"）。初級の結果は自己ベスト・Aランクのご褒美・達人認定に数えない（ch4-desert-progress.js）。
// ゲーム本体は minigames/sandboard.js（保存を読まない）。台詞は data/dialogue/ch4_desert.json。
import { state, save, config } from "../core/state.js";
import { DB, loadConfessionDialogue } from "../core/data.js";
import { showScreen, setBg, layers, toast } from "../core/ui.js";
import { readDialogues } from "../core/chapter-data.js";
import { play } from "../vn/engine.js";
import { awardActionExp } from "../core/growth.js";
import { syncPlayTiers, openTiers, defaultTier, rememberTier, tierRecord, tierUnlockNote } from "../core/play-tiers.js";

export * from "./ch4-desert-progress.js";
import { addMoney, gainAffinity, visitAffinity, prepareLoveAffinity, privateBondScope } from "../core/stats.js";
import { spendableMoney } from "../core/travel-budget.js";
import { questionDoneKey } from "../core/affinity-stages.js";
import { DESERT_TALKS, DESERT_INVITE_STAGE, NOOR_QUESTION_CHOICE, NOOR_FARIS_SCENES, noorFarisDue, completeNoorFaris, NOOR_CONFESSION, NOOR_OTHER_LOVER_FLAG, NOOR_VISIT_CONFESSION_FLAG, noorConfessionWaiting, noorStoryDue, completeNoorStory, DESERT_SCENES, DESERT_CAFE_PRICE, desertCafeVisit, completeDesertCafeVisit, DESERT_RACE_WIN_LINE, DESERT_NARU_LINES, DESERT_DIALOGUE_IDS, NOOR_STORY_FILE, NOOR_STORY_DIALOGUE_IDS, NOOR_CONFESSION_DIALOGUE_IDS, desertRivals, markNaruMet, DESERT_DIALOGUE_FILE, DESERT_GUIDE, desertTalkScene, completeDesertTalk,
  desertOutingStatus, beginDesertOuting, desertRecords, recordDesertResult, desertProgress } from "./ch4-desert-progress.js";
import { SANDBOARD_RULES_VERSION } from "../minigames/desert-ride-model.js";
import { bondAfterNext, markBondAfterRead, loadBondAfterScenes } from "../core/bond-after.js";

let dialogueTask = null;
export function loadDesertDialogues() {
  if (!dialogueTask) dialogueTask = Promise.all([
    readDialogues(DESERT_DIALOGUE_FILE, DESERT_DIALOGUE_IDS),
    readDialogues(NOOR_STORY_FILE, [...NOOR_STORY_DIALOGUE_IDS, ...Object.values(NOOR_FARIS_SCENES)]),
  ]).then(([dialogues, stories]) => {
    for (const id of DESERT_DIALOGUE_IDS) DB.dialogues[id] = dialogues[id];
    for (const id of [...NOOR_STORY_DIALOGUE_IDS, ...Object.values(NOOR_FARIS_SCENES)]) DB.dialogues[id] = stories[id];
    return { ...dialogues, ...stories };
  }).catch(error => { dialogueTask = null; throw error; });
  return dialogueTask;
}

export async function loadNoorConfession() {
  await loadConfessionDialogue();
  for (const id of NOOR_CONFESSION_DIALOGUE_IDS) {
    if (!DB.dialogues[id]?.lines?.length) throw new Error(`台本がありません: ${id}`);
  }
}

const firstLine = id => DB.dialogues[id]?.lines?.[0]?.text || "";
let active = false;

/**
 * 地図からの入口。kind "desert_talk" はカフェ・オアシスで会話を1つ読んで確定（paid なら一台の代金 3,000円）、
 * kind "desert" は砂丘へ出かけて遊ぶ（2回目からツアー代）。会話のたびにヌールの好感度が上がる（段階 +16・雑談 +8）。
 * 読了・完走の確定と保存はここで行う。中断（signal・LOAD・タイトル）は確定済みの分だけ残す。
 * scene: 読む台詞 id の差し替え（第5章の書き出し。段階の数え方・報酬は元の id のまま。第4章は渡さない）。
 * 戻り値: 何かを確定したら true。
 */
export async function visitDesert(destination, { day, isCurrent = () => true, signal = null, host = null, paid = false, naru = true, scene = id => id } = {}) {
  if (active || !state || !destination || destination.ok === false || signal?.aborted || !isCurrent()) return false;
  active = true;
  const owner = state;
  const current = () => !signal?.aborted && state === owner && isCurrent();
  const prepare = async bg => {
    showScreen("none", null);
    layers.hud.replaceChildren(); layers.hud.classList.remove("show");
    if (bg) await setBg(bg, { fast: true });
    return current();
  };
  const read = async (id, bg) => {
    if (!await prepare(bg)) return false;
    const result = await play(DB.dialogues[id], { signal });
    return current() && !!result && !result.cancelled;
  };
  let changed = false;
  try {
    await loadDesertDialogues();
    if (!current()) return false;
    const { bgUrl } = await import("../core/data.js");
    // 一台の来店の続きとして、段階に合う物語を順に読む。中断した場面だけ未読のまま残す。
    const readStories = async (limit = 3) => {
      for (let count = 0; count < limit; count++) {
        const id = noorStoryDue(owner);
        if (!id) return true;
        if (!await read(id, bgUrl("bg_dubai_cafe_salim_day")) || !completeNoorStory(owner, id)) return false;
        save();
      }
      return true;
    };
    if (destination.kind === "desert_talk") {
      const legacy = destination.legacy === true;
      const visit = desertCafeVisit(owner, day, { legacy });
      if (!visit) return false;
      if (paid && DESERT_CAFE_PRICE > spendableMoney(owner)) { toast(`お金が足りない（${DESERT_CAFE_PRICE.toLocaleString("ja-JP")}円）`, { se: "error" }); return false; }
      // ♥5の締めくくり（DSR20）: 再生・ルートの記録・マウスピースは bonds.js の playFinale。読み終えたら今日の来店として確定する
      if (visit.kind === "finale") {
        const { finaleDue, playFinale } = await import("../daily/bonds.js");
        // この物語を読み始めた進行なら、読み残しを締めくくりの前に読む。旧セーブは新しい前振りで告白を待たせない。
        if (owner.flags._noor_story_seat_edge && !await readStories(Infinity)) return false;
        if (!current() || !finaleDue(DESERT_GUIDE) || !await prepare(bgUrl("bg_dubai_cafe_salim_day"))) return false;
        if (!await playFinale(DESERT_GUIDE, { bg: bgUrl("bg_dubai_cafe_salim_day"), signal, deferSave: true }) || !current()) return false;
        if (!completeDesertCafeVisit(owner, visit, day, { legacy })) return false;
        if (paid) addMoney(-DESERT_CAFE_PRICE);
        save(); changed = true;
        if (noorConfessionWaiting(owner)) toast("次の砂丘で、ヌールが待っている（ツアー代はいらない）", { kind: "good" });
        return changed;
      }
      const id = visit.id;
      // #3468 D案: ヌール×ファーリス。名乗りの来店では出さないよう、来店の前に決める。♥3の問いの日は重ねない
      const pair = id === "ch4_noor_bond_question" ? null : noorFarisDue(owner, day);
      // ♥5の締めくくりの後（#3693）: 雑談の代わりに♥5後の場面を一度ずつ、読み終えたら短い汎用（core/bond-after.js）。
      // 今日の来店の記録・代金・好感度は雑談と同じ。台本を読めなければ雑談のまま
      let after = visit.kind === "talk" ? bondAfterNext(owner, DESERT_GUIDE) : null;
      if (after) {
        try { await loadBondAfterScenes(DB); } catch { after = null; }
        if (!current()) return false;
      }
      if (!await read(after?.scene || scene(id), bgUrl("bg_dubai_cafe_salim_day"))) return false;
      if (!completeDesertCafeVisit(owner, visit, day, { legacy })) return false;
      markBondAfterRead(owner, DESERT_GUIDE, after);
      if (paid) addMoney(-DESERT_CAFE_PRICE);
      // ♥3の問いに答えた（選択は engine の onChoice → bonds.js の recordRomanceChoice が記録済み）
      if (id === "ch4_noor_bond_question" && owner.romanceChoices?.[NOOR_QUESTION_CHOICE]) owner.flags[questionDoneKey(DESERT_GUIDE)] = true;
      gainAffinity(DESERT_GUIDE, visitAffinity(visit.kind));
      save(); changed = true;
      // 初対面の登場カットイン（名乗った後に一度だけ。立ち絵が無い間も名前と一言は出す）
      if (id === DESERT_TALKS[0] && !owner.flags._intro_noor) {
        const { playIntro } = await import("../vn/intro.js");
        if (current()) await playIntro(DESERT_GUIDE);
      }
      if (id === DESERT_TALKS[DESERT_INVITE_STAGE - 1] && current()) {
        toast(paid ? "マップに「サンドボード集合場所」が追加された" : "昼の行き先に「ヌールと砂丘へ」が加わった", { kind: "good" });
      }
      if (!await readStories() || !pair || !current()) return changed;
      // 段階の物語の後に、その日の数分の休憩として一度。好感度は動かさない
      if (await read(pair, bgUrl("bg_dubai_cafe_salim_day")) && completeNoorFaris(owner, pair, day)) save();
      return changed;
    }
    if (destination.kind !== "desert") return false;
    const status = desertOutingStatus(owner, day);
    if (!status.ok) return false;
    const confessionDay = status.invited === true;
    if (confessionDay) {
      try { await loadNoorConfession(); } catch {
        if (current()) toast("会話を読み込めませんでした。もう一度お試しください");
        return false;
      }
    } else if (!owner.flags._story_shuraba_unresolved && owner.lovers?.includes(DESERT_GUIDE)) await prepareLoveAffinity([DESERT_GUIDE], { signal });
    if (!current()) return false;
    const [{ runSandboard }, { DESERT_BG, DESERT_DUSK_BG }] = await Promise.all([
      import("../minigames/sandboard.js"), import("../minigames/desert-ride-art.js")]);
    if (!current()) return false;
    if (!await read(scene(status.first ? DESERT_SCENES.arrive : DESERT_SCENES.again), bgUrl(DESERT_BG))) return false;
    // ここで昼の行動枠を使う（2回目からはツアー代も）。以降の滑り直しは何度でも、追加の消費なし。
    if (!beginDesertOuting(owner, day)) return false;
    if (status.price) addMoney(-status.price);
    // ヌールと一緒に過ごす外出なので、好感度も少し上がる（雑談と同じ +8）
    if (!owner.flags._story_shuraba_unresolved) {
      const restorePrivate = (owner.lovers || []).includes(DESERT_GUIDE) ? privateBondScope() : null;
      try { gainAffinity(DESERT_GUIDE, visitAffinity("talk")); } finally { restorePrivate?.(); }
    }
    save(); changed = true;
    showScreen("none", null);
    const before = desertRecords(owner);
    const name = DB.characters[DESERT_GUIDE]?.display_name || "ヌール", naruName = DB.characters.naru?.display_name || "なる";
    // 締めくくりで「二人で見たい」と答えた後の砂丘: 滑ったあと夕日で告白（DSR20）。この日はなるを呼ばない
    // 第5章（帰国後にまたドバイへ来た日・naru: false）は、なるは地元の KEMURIYA にいるので砂丘に来ない。ヌールとだけ滑る
    const rivals = !naru || (confessionDay && !before.naruMet) ? ["noor"] : desertRivals(owner);
    // 解放した外出中にEXへ進む場合も、初対戦より先に登場を読む。
    // 滑走画面の親を置き換えないよう、外出中は prepare（showScreen）を通さない。
    const meetNaru = async () => {
      if (!current()) return false;
      if (desertRecords(owner).naruMet) return true;
      await setBg(bgUrl(DESERT_BG), { fast: true });
      if (!current()) return false;
      const result = await play(DB.dialogues[DESERT_SCENES.naruArrive], { signal });
      if (!current() || !result || result.cancelled) return false;
      if (markNaruMet(owner)) save();
      return true;
    };
    if (rivals.includes("naru") && !before.naruMet) {
      if (!await meetNaru()) return changed;
      showScreen("none", null);
    }
    let firstWin = false, firstNaruWin = false, thirdWin = false;
    // 段の解放（旧保存のヌールへの勝ち＝中級クリアを先に取り込む。何度呼んでも同じ）。上級の札には、まだなら経験値の案内
    syncPlayTiers(owner);
    const tierState = () => ({ tiers: openTiers(owner, "desert"), cleared: tierRecord(owner, "desert").cleared });
    void import("../core/extra-games.js").then((m) => m.recordExtraPlay("desert")).catch(() => {}); // タイトルの EXTRA（EXT01）
    const { results } = await runSandboard({
      host: host || document.getElementById("stage") || layers.screen, signal, tutorial: status.first,
      bests: before.sandboardBests, legacyBest: before.best?.rulesVersion === SANDBOARD_RULES_VERSION ? before.legacyBest : before.best,
      ...tierState(), tier: defaultTier(owner, "desert"),
      tierNotes: tierRecord(owner, "desert").cleared.includes("hard") ? null : { hard: "初クリアで経験値" },
      onTier: tier => { if (current() && rememberTier(owner, "desert", tier)) save(); },
      reducedMotion: (typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches) || !!config.reduceShake,
      rivals,
      // なるの札（段の札の4枚目。開くまでは「？？？」）: 第5章はなるが砂丘に来ないので、札ごと出さない
      naruSlot: naru, beforeNaruRace: meetNaru,
      onResult: result => {
        if (!current()) return null;
        const xpBefore = owner.growth?.xp ?? 0;
        const saved = recordDesertResult(owner, result, { awardExp: awardActionExp });
        if (!saved) return null;
        save();
        if (saved.firstWin) firstWin = true;
        if (saved.firstNaruWin) firstNaruWin = true;
        if (saved.thirdWin) thirdWin = true;
        const best = saved.newBest && !saved.firstClear ? saved.tier === "easy" ? " 初級の自己ベスト更新" : " 自己ベスト更新" : "";
        if (saved.who === "naru") toast(`${naruName}「${firstLine(saved.won ? DESERT_NARU_LINES.win : DESERT_NARU_LINES.lose)}」${best}`, { kind: "good" });
        else toast(`${name}「${firstLine(saved.won ? DESERT_RACE_WIN_LINE : `venue_noor_result_${result.rank}`)}」${best}`, { kind: "good" });
        if (saved.firstClear) toast("初めての完走。砂丘の写真を、ヌールが撮ってくれた", { kind: "good" });
        // 初完走・上級・達人など、今回の記録時に実際に加算された経験値だけを見せる。
        const xp = (owner.growth?.xp ?? 0) - xpBefore;
        const note = [tierUnlockNote("desert", saved.tierAdded), xp > 0 && "合計経験値\u00a0+" + xp].filter(Boolean).join("　");
        return { ...tierState(), note,
          rivals: naru && (!confessionDay || before.naruMet) ? desertRivals(owner) : rivals };
      },
    });
    if (!current()) return changed;
    // 夕日の砂丘で話す（完走の有無にかかわらず、下りてきたら）。中断しても外出の記録は残っている。
    void results;
    // 初めて競走でヌールに勝った日は、ゴールの旗の下で短く話してから夕日へ
    if (firstWin && !await read(DESERT_SCENES.raceFirstWin, bgUrl(DESERT_BG))) return changed;
    // 初めてなるに勝った日も、夕日の前に一言
    if (firstNaruWin && !await read(DESERT_SCENES.naruFirstWin, bgUrl(DESERT_BG))) return changed;
    // ヌールに3回目に勝った日は、夕日の写真をもらう（一区切り・SPC26。勝ち数で一度だけ決まるので既読の旗は要らない）
    if (thirdWin && !await read(DESERT_SCENES.raceThirdWin, bgUrl(DESERT_BG))) return changed;
    // 修羅場が未解決の間も競走はできる。二人きりの夕日と絆の節目は話し直してから。
    if (owner.flags._story_shuraba_unresolved) return changed;
    // 第5章のテレビ電話で選んだパン。滑った後に一度だけ。選ばなかった保存では何も挟まない。
    const calls = owner.flags._ch5_noor_calls;
    const picnic = calls?.filling === "ch5_noor_pick_cheese" ? "ch5_noor_dunes_cheese"
      : calls?.filling === "ch5_noor_pick_honey" ? "ch5_noor_dunes_honey" : null;
    if (owner.chapter === 5 && picnic && owner.lovers?.includes(DESERT_GUIDE) && DB.dialogues[picnic]?.lines?.length) {
      if (!await read(picnic, bgUrl(DESERT_DUSK_BG))) return changed;
      calls.filling = "done";
      save();
    }
    if (confessionDay) {
      const { romanceRouteOpen } = await import("../daily/romance.js");
      if (current() && romanceRouteOpen(DESERT_GUIDE)) {
        // 返事の直前の迷いは共通VNへ。旧一段警告と二重に表示しない。
        owner.flags[NOOR_OTHER_LOVER_FLAG] = false;
        // 第5章で締めくくりを迎えた人（遊びに来ている間の告白・2026-11-07 オーナー決定）は「また日本に帰る」の言い方（台本の visiting）
        owner.flags[NOOR_VISIT_CONFESSION_FLAG] = (owner.finales?.[DESERT_GUIDE]?.chapter || 0) >= 5;
        let completed = false;
        try { completed = await read(NOOR_CONFESSION, bgUrl(DESERT_DUSK_BG)); }
        finally { delete owner.flags[NOOR_OTHER_LOVER_FLAG]; delete owner.flags[NOOR_VISIT_CONFESSION_FLAG]; }
        // 付き合うか、友だちで着地すると LIME を交換する（台本の _lime_contact_noor）。以後、離れていても朝のLIMEが届く
        if (owner.flags[`_lime_contact_${DESERT_GUIDE}`] && !(owner.contacts || []).includes(DESERT_GUIDE)) (owner.contacts ||= []).push(DESERT_GUIDE);
        if (state === owner) save();
        if (completed && current() && (owner.lovers || []).includes(DESERT_GUIDE)) {
          const { playLoverMilestone } = await import("../daily/romance.js");
          if (current()) await playLoverMilestone(DESERT_GUIDE, { signal, home: false });
        }
        return changed;
      }
    }
    const sunsetRead = await read(scene(status.first ? DESERT_SCENES.sunsetFirst : DESERT_SCENES.sunsetAgain), bgUrl(DESERT_DUSK_BG));
    if (sunsetRead && current() && (owner.lovers || []).includes(DESERT_GUIDE)) {
      const { playLoverMilestone } = await import("../daily/romance.js");
      if (current()) await playLoverMilestone(DESERT_GUIDE, { signal, home: false });
    }
    return changed;
  } finally { active = false; }
}

/**
 * 日常ループ（版2）の行き先の処理。戻り値は calendar の performSpot の形 { used, exerted, slotsUsed }。
 * カフェに入ると日常側で1コマ進む。砂丘は visitDesert の中で昼の行動（slot）を使うので slotsUsed: 0。
 * 体力は使わない（砂丘は気分転換。日常ループが外出のたびに経験値を足さないようにし、育成は初回完走の分だけにする）。
 * naru: false は第5章（なるを砂丘に呼ばない）。scene は第5章の書き出しの差し替え（visitDesert）。
 */
export async function performDesertSpot(entry, { day, showHud = null, naru = true, scene } = {}) {
  const owner = state;
  const cafe = entry.place === "tour_desk";
  const before = desertProgress(owner);
  const hudRoot = layers.hud.firstElementChild;
  let changed = false;
  try {
    changed = await visitDesert({ kind: cafe ? "desert_talk" : "desert", ok: true }, { day, paid: cafe, naru, scene });
  } finally {
    if (hudRoot && !hudRoot.isConnected) layers.hud.replaceChildren(hudRoot);
    showHud?.(true);
  }
  if (state !== owner) return { used: false, exerted: false, slotsUsed: 0 };
  // カフェは一台吸う来店なので、ほかのカフェと同じく行動を1つ使う（体力は使わない）。砂丘は外出の確定で slot を使い済み
  if (cafe) return { used: !!changed, exerted: false };
  const went = desertProgress(owner).outings > before.outings;
  return { used: went, exerted: false, slotsUsed: 0 };
}


