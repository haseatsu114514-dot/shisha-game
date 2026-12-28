import { AFTERWORDS, afterwordCard } from "./afterword.js";
import { el } from "../core/util.js";
import { addActivityTutorial } from "../core/activity-tutorial.js";
import { openPractice } from "./practice.js";
import { TrpgSession, BOOKMARK_ACTIONS, HEAT, heatTier, DICE, STATS, PLAYER_SEAT, approachesOf, approachBase, buildPc, randomPc, grownStats, phasesOf, checkKindsOf, rewardKindOf, nearMissOf, tacticStakeOf, setupFor, interludeHistory, interludeCandidates } from "./session.js";
import { displayName, gmCostumeRole, GMPC_TITLE, isTrpgReading, npcIdFor, npcPortraitUrl, portraitBoxStyle, portraitUrl,
  portraitAx, portraitHeadTop, sceneUrl, trpgLineKind, trpgRoleName } from "./presentation.js";
import { incarnationPortrait } from "./incarnation-portrait.js";
import { costumeUrl, resolvedCostumeKey } from "./costumes.js";
import { BUST, bustFrameStyle, clipHairGaps, costumeIconStyle, faceIconStyle, npcBustStyle, portraitFaceFrame, standingFrameStyle } from "./face-crops.js";
import { createTrpgAudio } from "./audio.js";
import { CHANCE_LABEL, chanceRange, checkForecast, declarationChanceLabels, passChance, rerollOdds, rerollTarget, rerollChange, rollOdds } from "./feedback.js";
import { playTrpgEntrance } from "./entrance.js";
import { playIncarnation, playSceneCard, playResultCut, playClueCard, impact } from "./stage-fx.js";
import { playRollShow, rollShowArt, rollShowReady, showRollChoice, SKILL_LOGO } from "./roll-show.js";
import { createD20, restPose } from "./dice3d.js";
import { autoWrap } from "../vn/text.js";
import { hasPictureBook, playPictureBook } from "./picture-book.js";
import { createImageBank, TABLE_ART } from "./image-bank.js";

const LABELS = { success: "うまくいった", mixed: "ひと手間かかる", trouble: "思わぬ出来事" };
// じっくり調べる（TRF14）の結果は短い札に出すので、評価の言葉も短く。
const SEARCH_LABELS = { success: "成功！", mixed: "ひと手間", trouble: "空振り" };
const SPECIALS = { critical: "クリティカル！", fumble: "ファンブル……", double: "ゾロ目！" };
// 判定に賭けるもの（TRF02）: 成功すると何がもらえるかを、振る前にGMの裁定として見せる。
// 卓の上は短い札だけ（TRF07）。文の説明は「？」とチュートリアル、読み上げ・マウスを乗せた時の説明に置く。
const STAKES = {
  question: { stake: "質問 ＋1", long: "成功すると、聞き込みで聞けることが1つ増える" },
  hint: { stake: "GMのヒント", long: "成功すると、次の選択で合わない選択肢にGMが印をつける" },
  finale: { stake: "会心の印", long: "成功すると、結末に「会心のクライマックス」の印がつく" },
};
const STAR_MARKS = [["insight", "見立てが的中", ""], ["plan", "提案が届いた", "物語の本来の結末にたどり着いた"], ["dice", "サイコロが味方", "判定で2回以上うまくいった"]];
const ICONS = {
  ask: '<path d="M21 10.5a9 7.5 0 0 1-9 7.5l-2-.2L5 21l.9-5A7 7 0 0 1 3 10.5a9 7.5 0 0 1 18 0ZM8 10.5h.1m3.9 0h.1m3.9 0h.1"/>',
  replay: '<path d="M4 10a8 8 0 1 1 1 7M4 4v6h6"/><path d="m11 9 5 3-5 3z" fill="currentColor"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2"/>',
  sound: '<path d="M4 9v6h4l5 4V5L8 9H4Zm13-1a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',
  log: '<path d="M4 4h16v12H9l-5 4V4Zm4 4h8m-8 4h5"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 0 1 6 0c0 2-3 2-3 4m0 3v.2"/>',
  exit: '<path d="m10 5-7 7 7 7m-7-7h18"/>',
  notes: '<path d="M6 3h13v18H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm2 0v18m3-13h5m-5 4h5"/>',
  sheet: '<path d="M5 3h14v18H5zM8 7h8M8 11h8M8 15h5"/><circle cx="16.5" cy="16.5" r="1.5"/>',
};

/** Mounts one isolated session; finished resolves only after the player leaves the table. */
export function mountTrpg(host, { scenario, characters, manifest, tableTalk = null, tutorialLines = null, tutorial = false, practice = null, onTutorialDone = () => {},
  seed, profileId = null, pc = null, companions = {}, closeLabel = "卓を片付ける", audio: providedAudio = null, sampleCache, images: sharedImages = null, allowReplay = true, onComplete = () => {},
  warmStart = false, pictureBookRead = false, resume = null, onBookmark = null, costumeFrames = null, growth = 0, experience = 0, interludesSeen = [] }) {
  const memories = interludeHistory(scenario, interludesSeen);
  // しおり（TMX13）: the table is the seed plus the order of what was pressed. Every action is recorded, the caller keeps
  // the list at each resting point, and a later visit replays it to land on the same scene (dice included).
  let pressed = [];
  function recording(target) {
    for (const key of BOOKMARK_ACTIONS) {
      const original = target[key].bind(target);
      target[key] = (...args) => { const out = original(...args); pressed.push([key, ...JSON.parse(JSON.stringify(args))]); return out; };
    }
    return target;
  }
  // The player's character can be rebuilt on the cover; the session restarts from the same seed until the story begins.
  const makeSession = pc => recording(new TrpgSession(scenario, { seed, profileId, pc, companions, warmStart, growth, experience }));
  let build = pc, session = makeSession(build);
  let resumed = false;
  if (Array.isArray(resume?.actions) && resume.actions.length) {
    try {
      session.restore(resume.actions);
      const at = session.snapshot();
      if (at.phase === "cover" || at.phase === "ending" || at.pending) throw new Error("Bookmark is not a resting point");
      resumed = true;
    } catch {
      // A bookmark from an older version of the story: start again from the cover rather than guess.
      pressed = []; session = makeSession(build);
    }
  }
  const cast = Object.fromEntries(scenario.cast.map(c => [c.id, c]));
  const gmActor = scenario.cast.find(c => c.part === "GM");
  const gm = gmActor.id;
  const presentation = scenario.presentation;
  // Character sheets are keyed by the authored seat; a substitute player keeps the same PC.
  let sheets = session.sheets;
  const seatOf = id => cast[id]?.seat || id;
  const pcOf = id => sheets[seatOf(id)] || null;
  const statLabel = key => presentation.stats?.[key] || key;
  // Seats nobody filled tonight: the GM voices those PCs.
  const npcSeats = Object.keys(sheets).filter(seat => !scenario.cast.some(c => seatOf(c.id) === seat));
  // 本棚から来た時は本棚の置き場を使い回し、読み終えた絵を二度読まない。
  const images = sharedImages || createImageBank();
  function iconImage(src, alt, style) {
    if (style) return images.picture({ src, alt, style });
    // A missing calibration should still show this exact illustration without cropping to an unrelated face.
    return images.picture({ src, alt, title: "顔枠が未計測のため全身表示", style: {
      position: "static", width: "100%", height: "100%", objectFit: "contain", transform: "none",
    } });
  }
  function realFace(id, face = "normal", alt = "") {
    return iconImage(portrait(id, face), alt, faceIconStyle(id, undefined, manifest, face));
  }
  function missingCostume() {
    return el("span.trpg-missing-costume", { text: "衣装未収録" });
  }
  function pcFace(seat, playerId) {
    return incarnated ? roleFace(seat, playerId) : realFace(playerId);
  }
  function roleFace(seat, playerId) {
    if (playerId === gm || !pcOf(playerId)) return realFace(playerId);
    const role = sheets[seat]?.archetype || sheets[seat]?.option;
    const url = costumeUrl(scenario.id, playerId, role);
    if (!url) return missingCostume();
    const frame = costumeFrames?.[resolvedCostumeKey(scenario.id, playerId, role)];
    return iconImage(url, "", costumeIconStyle(frame));
  }
  // The role costume (same person, dressed as the PC) where we have one: sheets, cover, origins and declaration cards (TMX04).
  // "bust" zooms on the upper body for small cards; "full" shows the whole figure. Falls back to the round face.
  function pcFigure(seat, playerId, { role = sheets[seat]?.archetype || sheets[seat]?.option || null, shape = "bust", cutIn = false } = {}) {
    const url = costumeUrl(scenario.id, playerId, role);
    if (!url) return playerId !== gm && pcOf(playerId) ? missingCostume() : realFace(playerId);
    const key = resolvedCostumeKey(scenario.id, playerId, role);
    const face = costumeFrames?.[key]?.face;
    if (shape !== "bust") {
      return el("span.trpg-costume", { dataset: { shape } }, images.picture({
        src: url, alt: "", style: clipHairGaps({}, face),
      }));
    }
    // 全員の頭を同じ大きさ・同じ位置に（face-crops.js の BUST。測った頭は img/ui/trpg/costumes/frames.json）。
    if (face?.w > 0) {
      return el("span.trpg-costume", { dataset: { shape, framed: "face" } }, el("i", {
        style: { backgroundImage: `url("${url}")`, ...bustFrameStyle(face,
          cutIn ? { costumeKey: key, boxAspect: 1 } : undefined) } }));
    }
    // Without measurements: align using standing-portrait eye/cheek frame when available, else head top.
    const fallbackFace = portraitFaceFrame(playerId, undefined, manifest)?.face;
    if (fallbackFace?.w > 0) {
      return el("span.trpg-costume", { dataset: { shape, framed: "face" } }, el("i", {
        style: { backgroundImage: `url("${url}")`, ...standingFrameStyle({ cx: fallbackFace.cx, eyeY: fallbackFace.eye_y, w: fallbackFace.w }, { faceFrac: BUST.face, eyeFrac: BUST.eye, forImg: false }) } }));
    }
    const lift = Math.max(0, portraitHeadTop(manifest, playerId) - 0.03) * 100, ax = portraitAx(manifest, playerId) * 100;
    return el("span.trpg-costume", { dataset: { shape } }, el("i", { style: { backgroundImage: `url("${url}")`, transform: `translate(-${ax}%, -${lift}%)` } }));
  }
  const hasFigure = (seat, playerId, role = sheets[seat]?.archetype || sheets[seat]?.option || null) => !!costumeUrl(scenario.id, playerId, role);
  /** Authored text names the player's character with {pc}; the built name fills it in. */
  // {pc} is the player's character, {pc:seat} a companion's, {pcTitle} the player's origin and {gm} tonight's GM.
  const pcText = text => String(text ?? "").replace(/\{pc:([a-z]+)\}/g, (_, seat) => sheets[seat]?.name || "")
    .replace(/\{pc\}/g, sheets[PLAYER_SEAT]?.name || "").replace(/\{pcTitle\}/g, sheets[PLAYER_SEAT]?.title || "")
    .replace(/\{gm\}/g, name(gm));
  const PHASES = phasesOf(scenario), CHECKS = checkKindsOf(scenario);
  // A scenario with limited investigation spends "危機" (pressure): show it wherever the plan is weighed.
  const RISK = presentation.riskLabel || "危機";
  // Illustrated choices come from a tile atlas; a field without a row (or a scenario without art yet) uses text cards.
  const atlas = presentation.choiceArt || null;
  const tileStyle = (row, column) => atlas && Number.isInteger(row)
    ? { "--tile-x": column * 50 + "%", "--tile-y": (atlas.rowCount > 1 ? row * 100 / (atlas.rowCount - 1) : 0) + "%" } : null;
  const audio = providedAudio || createTrpgAudio(presentation.theme, sampleCache);
  audio.setTheme(presentation.theme);
  const scripts = Object.fromEntries(scenario.dialogues.map(d => [d.dialogue_id, d.lines]));
  const suggestions = new Map(scenario.dialogues.filter(d => d.metadata?.suggests).map(d => [d.dialogue_id, d.metadata.suggests]));
  const background = sceneUrl(scenario);
  const root = el("section.trpg-root.trpg-cinematic", {
    tabindex: "-1", dataset: { phase: "cover", theme: presentation.theme, art: background ? "scene" : "none" },
    style: background ? { "--scene-art": `url("${background.replace(/"/g, "%22")}")` } : {},
  });
  if (atlas) { root.style.setProperty("--choice-atlas", "url(" + new URL(atlas.src, import.meta.url).href + ")"); root.style.setProperty("--atlas-rows", String(atlas.rowCount || 3)); }
  const content = el("div.trpg-content");
  const art = el("div.trpg-speaker-art");
  const speaker = el("strong");
  const role = el("span");
  const speech = el("p", { "aria-live": "polite" });
  const next = button("次へ", "trpg-next", advanceDialogue, { class: "trpg-next" });
  // テンポ（#3199 C4）: 今の会話を最後まで飛ばす。読んだことにしてログに残し、続きの処理はふだんどおり。
  const skip = button("", "trpg-skip", skipTalk, { class: "trpg-skip", title: "飛ばした台詞も会話ログで読めます" });
  skip.hidden = true;
  const dock = el("div.trpg-dock", [art, el("div.trpg-speech", [
    el("div.trpg-speaker-label", [speaker, role]), speech,
  ]), skip, next]);
  const lineCount = el("small.trpg-line-count", { "aria-hidden": "true" });
  dock.append(lineCount);
  const log = [];
  const heardReviews = new Set();
  // 同じ卓で見立てを開き直しても、読み比べていた2枚を残す。しおりや乱数には触れない。
  const notePage = { clue: 0, talk: 0 };
  let frames = [], cursor = 0, afterTalk = null, afterFocus = null, busy = false, disposed = false, choiceField = null;
  let overlay = null, modalCloser = null, timer = null, rollTicker = null, settleGuard = false, searchTimer = null;
  let activeRollShow = null, activeRollChoice = null;
  let pictureBook = null;
  // 演出（TRF08〜10）: 転生は1卓に一度（しおりから再開した卓は、もう物語の中）。場面の題の札は場面ごとに一度。
  let incarnated = resumed, staging = null, endingRevealed = false, campaignEnding = null, sceneFx = null, clueFx = null, clubGained = null;
  const effects = [], carded = new Set();
  /** 重ねた演出を覚えておく（卓を片付ける時にまとめて止める）。終わったものは外す。 */
  function stageFx(...list) {
    for (let i = effects.length - 1; i >= 0; i--) if (!effects[i].playing) effects.splice(i, 1);
    effects.push(...list.filter(effect => effect?.playing));
  }
  let resolveFinished, completed = null, replayStatus = "";
  const finished = new Promise(resolve => { resolveFinished = resolve; });
  const progress = el("nav.trpg-journey", { "aria-label": "物語の進行" });
  const teamwork = el("div.trpg-teamwork", { dataset: { test: "trpg-teamwork" } });
  let shownTeamwork = null;
  const heatMeter = el("div.trpg-heat", { dataset: { test: "trpg-heat" }, role: "meter", "aria-valuemin": "0", "aria-valuemax": String(HEAT.max) });
  // 上の帯の印は絵だけ（#2839）。押すと、その印が何かを一行で出す（TMX05）。
  const chromeTip = el("p.trpg-chrome-tip", { role: "status", dataset: { test: "trpg-chrome-tip" } });
  chromeTip.hidden = true;
  let tipTimer = null;
  function showTip(text) {
    chromeTip.textContent = text; chromeTip.hidden = false;
    clearTimeout(tipTimer); tipTimer = setTimeout(() => { chromeTip.hidden = true; }, 3800);
  }
  teamwork.addEventListener("click", () => {
    const n = session.snapshot().teamwork;
    showTip("連携札 " + n + "/2：仲間のスキル（判定＋" + DICE.support + "）や、はじめの振り直しに1枚ずつ使う");
  });
  heatMeter.addEventListener("click", () => {
    const { heat } = session.snapshot(), nextTier = HEAT.tiers.find(t => t > heat);
    showTip("盛り上がり " + heat + "/" + HEAT.max + "：" + HEAT.tiers.join("・") + "に届くと勢い（次の判定に＋" + DICE.momentum + "）"
      + (nextTier ? "。あと" + (nextTier - heat) + "で次の勢い" : "。最高潮"));
  });
  let heatSeen = 0, heatChatter = [];
  const tableStatus = el("div.trpg-table-status", { dataset: { test: "trpg-table-status" }, "aria-label": "卓の進行と残りの札" });
  const table = el("div.trpg-table", { "aria-label": "卓の参加者" });
  const sound = button(audio.enabled ? "音 ON" : "音 OFF", "trpg-audio", async () => {
    sound.disabled = true;
    await audio.setEnabled(!audio.enabled);
    if (!disposed) { setToolLabel(sound, audio.enabled ? "音 ON" : "音 OFF"); sound.setAttribute("aria-pressed", String(audio.enabled)); sound.disabled = !audio.available; }
  }, { class: "small", "aria-pressed": String(audio.enabled), disabled: !audio.available });
  decorateTool(sound, "sound");
  const tools = el("div.trpg-tools", [sound,
    toolButton("会話ログ", "trpg-log", openLog, "log"),
    ...(Object.keys(sheets).length ? [toolButton("キャラクターシート", "trpg-sheets", openSheets, "sheet")] : []),
    toolButton("遊び方", "trpg-help", openHelp, "help"),
    toolButton("本棚へ戻る", "trpg-exit", exit, "exit"),
  ]);
  // 見出しの小札は、表紙では企画名だけ（作品番号は出さない・#2839）、卓が始まったら「1/7 今の工程」。
  const headingStep = el("small", { dataset: { test: "trpg-heading-step" }, text: "小さな卓の冒険" });
  const stepTrack = el("span.p-step", { "aria-hidden": "true", hidden: true });
  root.append(el("header.trpg-header", [
    el("div.trpg-heading", [headingStep, stepTrack,
      el("strong", { text: scenario.title }), teamwork, heatMeter, chromeTip]), tools,
  ]), progress, table, content, dock, tableStatus);
  host.replaceChildren(root);
  const entrance = playTrpgEntrance(host, { variant: "open" });
  // 台詞や立ち絵に触れても一行進む。席・道具・演出のボタンはそれぞれの操作だけを受ける。
  root.addEventListener("click", event => {
    if (!busy || overlay || event.target.closest("button, [role=dialog], .trpg-header, .trpg-table")) return;
    if (event.target.closest(".trpg-dock, .trpg-room")) {
      audio.play("tap");
      advanceDialogue();
    }
  });
  function button(label, test, action, attrs = {}) {
    return el("button.trpg-button", { type: "button", text: label, dataset: { test },
      onclick: () => { if (!disposed) { audio.play("tap"); action(); } }, ...attrs });
  }
  function icon(kind) {
    return el("span.trpg-tool-symbol", { "aria-hidden": "true", html: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' + ICONS[kind] + '</svg>' });
  }
  function setToolLabel(node, label) {
    node.setAttribute("aria-label", label); node.title = label;
    const caption = node.querySelector(".trpg-tool-label");
    if (caption) caption.textContent = label;
  }
  function decorateTool(node, kind) {
    const label = node.textContent;
    node.classList.add("trpg-icon-tool");
    node.replaceChildren(icon(kind), el("span.trpg-tool-label", { text: label }));
    setToolLabel(node, label);
    return node;
  }
  function toolButton(label, test, action, kind) { return decorateTool(button(label, test, action), kind); }
  /** 見出しが隠れる舞台（宣言など）の「？」。説明は開いた時だけ（#2719・ミニゲーム共通のUI方針）。 */
  function helpToggle(label, test, content) {
    return el("details.trpg-inline-help", [
      el("summary", { title: label, "aria-label": label, dataset: { test } }, [el("span", { text: "？", "aria-hidden": "true" })]),
      el("div.trpg-inline-help-body", content),
    ]);
  }
  function name(id) {
    return displayName(characters, id);
  }
  /** サメちゃんの腹話術（voice: korochan）の一言。名前欄はコロちゃんにする（本編の会話画面 vn/engine.js と同じ決まり）。 */
  const isPuppet = frame => frame.speaker === "samechan" && frame.voice === "korochan";
  function portrait(id, face = "normal") {
    return portraitUrl(manifest, id, face);
  }
  function standingSpeakerStyle(id, face = "normal", framing = "group") {
    const style = portraitBoxStyle(manifest, id, { face, fitStandingPortrait: true });
    // ひよりは右に髪が広がる。単独の立ち絵は顔を中央へ寄せ、
    // 左右に余白のある行動宣言以外は、毛先も枠に収まるよう少し引く。
    if (id === "hiyori" && framing === "declare") return { ...style, left: "64%" };
    if (id === "hiyori" && framing === "solo") return { ...style, left: "59%", top: "33%", scale: "0.85", transformOrigin: "0 0" };
    return style;
  }
  function pcSpeakerStyle(id, face = "normal", roleId = roleIdOf(id)) {
    const key = resolvedCostumeKey(scenario.id, id, roleId);
    const cFace = costumeFrames?.[key]?.face;
    if (cFace?.w > 0) return bustFrameStyle(cFace, { faceFrac: 0.24, forImg: true, costumeKey: key });
    return portraitBoxStyle(manifest, id, { face, faceFrac: 0.24, eyeFrac: 0.4, fallbackWidth: 520, fitStandingPortrait: true });
  }
  // The seat's chosen origin wears the role costume when we have one. The crop
  // matches the character's standing-portrait metrics (same head height / centre).
  function roleIdOf(id) {
    const sheet = pcOf(id);
    return sheet?.archetype || sheet?.option || null;
  }
  // The same seat mark follows a participant from the table to a spent ability.
  function seatMark(id) {
    return el("span.trpg-seat-mark", { text: String(scenario.cast.findIndex(c => c.id === id) + 1),
      "aria-label": "席" + (scenario.cast.findIndex(c => c.id === id) + 1) });
  }
  function syncSpeaker(id = null) {
    table.querySelectorAll("[data-speaker]").forEach(node => {
      const active = node.dataset.speaker === id;
      node.classList.toggle("active", active);
      node.querySelector(".trpg-seat-speaking").textContent = active ? "話者" : "";
    });
  }
  let chromePhase = null, seated = "";
  function syncChrome() {
    const state = session.snapshot();
    // 場面が進んだらページをめくる音（開幕は "open"、結末はジングルが鳴るので除く）。
    if (chromePhase && chromePhase !== "cover" && state.phase !== chromePhase && state.phase !== "ending" && state.phase !== "cover") audio.play("page");
    chromePhase = state.phase;
    root.dataset.phase = state.phase;
    root.dataset.risk = state.pressure >= 5 ? "high" : "calm";
    root.style.setProperty("--risk-level", state.pressure / session.rules.pressureMax);
    const current = PHASES.indexOf(state.phase);
    progress.replaceChildren(el("ol", PHASES.map((phase, i) => el("li", {
      class: i < current ? "done" : "", "aria-current": phase === state.phase ? "step" : null,
    }, [el("i", { text: i < current ? "✓" : String(i + 1), "aria-hidden": "true" }),
      el("span", { text: phase === "ending" ? "結末" : presentation.phases[phase].kicker.split(" / ").pop() })]))));
    const before = shownTeamwork ?? state.teamwork;
    // 連携札は🂠×2の札だけ（文字なし・#2839）。残りは読み上げ用のラベルに持たせる。
    teamwork.setAttribute("role", "img");
    teamwork.setAttribute("aria-label", "連携札 " + state.teamwork + "/2");
    teamwork.replaceChildren(
      ...[1, 2].map(n => el("i", { "aria-hidden": "true", text: "\u{1F0A0}", class: [n > state.teamwork ? "spent" : "",
        n > state.teamwork && n <= before ? "just-spent" : "", n <= state.teamwork && n > before ? "just-gained" : ""].filter(Boolean).join(" ") })));
    shownTeamwork = state.teamwork;
    // 席の顔ぶれは、役が決まった時と役の姿になった時にだけ作り直す。札の残りは syncResources が書き替える。
    const seats = JSON.stringify([incarnated, scenario.cast.map(c => [pcOf(c.id)?.name, roleIdOf(c.id)]), npcSeats.map(seat => sheets[seat].name)]);
    if (seats !== seated) table.replaceChildren(...scenario.cast.map(c => {
      const pc = c.part === "GM" ? null : pcOf(c.id);
      return el(pc ? "button.trpg-table-person" : "span.trpg-table-person", {
        ...(pc ? { type: "button", "aria-label": name(c.id) + "のキャラクターシートを開く",
          onclick: () => { if (!overlay) openSheets(seatOf(c.id)); } } : {}),
        dataset: { speaker: c.id, part: c.part === "GM" ? "gm" : "pl" }, title: c.part === "GM" ? GM_TITLE + " " + name(c.id) : null }, [
        // 座席は顔＋名前だけ。PL/GMの英字・席番号・能力値はキャラクターシートに任せ、話者だけ光らせる（#2839）。
        // GMも本人の顔。役割は顔に重ねた小さなGMバッジで示す（#3793）。
        el("span.trpg-seat-face", { "aria-hidden": "true", dataset: c.part === "GM" ? { gm: "true", test: "trpg-seat-gm" } : { gm: "false" } },
          c.part === "GM" ? gmFace() : pcFace(seatOf(c.id), c.id)),
        el("span.trpg-seat-head", [el("span.trpg-seat-name", { text: name(c.id) }), el("small.trpg-seat-speaking")]),
        pc ? el("span.trpg-seat-pc", { dataset: { test: "trpg-seat-pc-" + c.id } }, [el("strong", { text: pc.name })]) : null,
        c.part === "GM" && npcSeats.length ? el("span.trpg-seat-pc", { dataset: { test: "trpg-seat-npc" } },
          [el("strong", { text: "兼任 " + npcSeats.map(seat => sheets[seat].name).join("・") })]) : null,
        ...(c.part === "GM" ? [] : [el("small.trpg-seat-ability", { text: state.used[c.id] ? "札 使用済" : "札 未使用",
          dataset: { spent: String(!!state.used[c.id]) } })]),
      ].filter(Boolean));
    }));
    seated = seats;
    syncSpeaker(busy ? frames[cursor]?.speaker : gm);
    const covering = state.phase === "cover";
    dock.hidden = covering && !busy;
    table.hidden = covering;
    progress.hidden = covering;
    teamwork.hidden = covering;
    syncResources();
  }
  function currentStep() {
    const { phase } = session.snapshot();
    const step = Math.max(0, PHASES.indexOf(phase));
    const label = presentation.phases[phase]?.kicker.split(" / ").pop() || "卓の準備";
    return { step, label, text: `${step + 1}/${PHASES.length} ${label}` };
  }
  function syncStep() {
    const cover = session.snapshot().phase === "cover";
    const { step, label, text } = currentStep();
    headingStep.textContent = cover ? "小さな卓の冒険" : text;
    headingStep.classList.toggle("p-step-source", !cover);
    stepTrack.hidden = cover;
    if (!cover) stepTrack.replaceChildren(el("b", { text: label }),
      el("span.p-step-pips", PHASES.map((_, i) => el("i", { class: i < step ? "done" : i === step ? "now" : "" }))));
  }
  function resourceText() {
    const state = session.snapshot();
    return `${currentStep().text} · 判定 ${state.checks.length}/${CHECKS.length} · 連携札 ${state.teamwork}/2`
      + (session.rules.inspectionPressure ? ` · ${RISK} ${state.pressure}/${session.rules.pressureMax}` : "");
  }
  /** Header meter plus one short pop per new moment. Tier 2/3 queue GM chatter for the next talk. */
  function syncHeat() {
    const state = session.snapshot(), tier = heatTier(state.heat);
    heatMeter.hidden = state.phase === "cover";
    heatMeter.dataset.tier = String(tier);
    heatMeter.setAttribute("aria-valuenow", String(state.heat));
    heatMeter.setAttribute("aria-label", "卓の盛り上がり " + state.heat + "/" + HEAT.max + " · " + HEAT.names[tier]);
    // 盛り上がりは🔥のメーターだけ（文字なし・#2839）。段の名前は読み上げのラベルに残す。
    heatMeter.replaceChildren(...[el("span.trpg-heat-label", { text: "\u{1F525}", "aria-hidden": "true" }),
      el("span.trpg-heat-pips", { "aria-hidden": "true" }, Array.from({ length: HEAT.max }, (_, i) =>
        el("i", { class: [i < state.heat ? "lit" : "", HEAT.tiers.includes(i + 1) ? "tier" : ""].filter(Boolean).join(" ") }))),
      state.momentum && state.phase !== "ending" ? el("b.trpg-heat-momentum", { text: "勢い＋" + state.momentum * DICE.momentum, dataset: { test: "trpg-momentum" } }) : null].filter(Boolean));
    const fresh = state.heatLog.slice(heatSeen);
    heatSeen = state.heatLog.length;
    const top = Math.max(0, ...fresh.map(entry => entry.tier));
    if (fresh.length) {
      const upcoming = state.phase !== "ending" && state.pending?.kind !== "serve";
      heatPop({ tier: top, amount: fresh.reduce((n, entry) => n + entry.amount, 0),
        reason: top && upcoming ? "次の判定 ＋" + state.momentum * DICE.momentum : fresh.at(-1).reason });
    }
    if (top >= 2) {
      const lines = tableTalk?.["trpg_talk_" + gm + "_" + (top >= 3 ? "heat_max" : "heat_up")];
      if (lines?.every(line => cast[line.speaker])) heatChatter = lines;
    }
  }
  function heatPop(entry) {
    if (disposed) return;
    audio.play(entry.tier ? "success" : "clue");
    const pop = el("div.trpg-heat-pop", { "aria-hidden": "true", dataset: { tier: String(entry.tier) } }, [
      el("strong", { text: entry.tier ? HEAT.names[entry.tier] + "！" : "盛り上がり ＋" + entry.amount }),
      el("span", { text: entry.reason }),
    ]);
    root.querySelectorAll(".trpg-heat-pop").forEach(old => old.remove());
    pop.addEventListener("animationend", () => pop.remove());
    root.append(pop);
  }
  function syncResources() {
    syncHeat();
    tableStatus.hidden = session.snapshot().phase === "cover";
    tableStatus.textContent = resourceText();
    syncStep();
    root.querySelectorAll(".trpg-roll-context").forEach(node => { node.textContent = resourceText(); });
    table.querySelectorAll("[data-speaker]").forEach(node => {
      const ability = node.querySelector(".trpg-seat-ability");
      if (ability) {
        const spent = !!session.snapshot().used[node.dataset.speaker];
        ability.dataset.spent = String(spent); ability.textContent = spent ? "札 使用済" : "札 未使用";
      }
    });
  }
  /** Until a scenario's painted room exists, a tinted backdrop with the room's name stands in. */
  function sceneFallback(cls) {
    return el("div." + cls + ".trpg-scene-fallback", { role: "img", "aria-label": presentation.sceneAlt || presentation.location,
      style: { background: presentation.backdrop || "linear-gradient(160deg, #1d3a44, #0c1b22 70%)" } },
      el("span.trpg-scene-fallback-title", { text: presentation.location || "" }));
  }
  function sequence(...ids) { return ids.flatMap(id => typeof id === "string" ? scripts[id] || [] : id).filter(Boolean); }
  /**
   * 台詞の人物の絵。同じ人が続く間は枠も画像も使い回し、表情だけを替える（作り直すと、そのたびに出直して見える）。
   * wrap は GM の枠（バッジ付き）のように、絵を包む時だけ渡す。
   */
  let shownPerson = null;
  function showSpeakerImage(who, src, alt, style, wrap = null) {
    const dress = image => { image.removeAttribute?.("style"); Object.assign(image.style, style); };
    if (shownPerson?.who === who && art.firstChild === shownPerson.node) {
      const { image } = shownPerson;
      image.setAttribute("alt", alt);
      images.swap(image, src, () => dress(image));
      return;
    }
    const image = images.picture({ src, alt, style });
    shownPerson = { who, image, node: wrap ? wrap(image) : image };
    art.replaceChildren(shownPerson.node);
  }
  /** その台詞で出る人物の絵。絵の無い行（語り・貼り紙など）は空。 */
  function lineArt(frame, inRole) {
    const kind = trpgLineKind(frame, gm);
    if (kind === "narration") return "";
    if (kind === "npc") return npcSpeakerArt(frame, trpgRoleName(roleLabel(frame))).src;
    return inRole && frame.speaker !== gm && pcOf(frame.speaker)
      ? costumeUrl(scenario.id, frame.speaker, roleIdOf(frame.speaker)) : portrait(frame.speaker, frame.face);
  }
  function warmDialogue(lines, start, inRole = incarnated) {
    // 読んでいる台詞の次の2行は、順番待ちより先に読む。
    for (const frame of lines.slice(start, start + 2)) {
      inRole ||= trpgLineKind(frame, gm) !== "table" && root.dataset.phase !== "cover";
      images.load(lineArt(frame, inRole));
    }
  }
  const costumeArt = () => scenario.cast.map(c => costumeUrl(scenario.id, c.id, c.id === gm ? gmActor.costumeRole : roleIdOf(c.id)));
  /** この卓で出る絵を、出番の順に裏で読む: 卓の素材 → 選んだ役の衣装 → 台本に出る人物と表情 → 劇場の札。 */
  function warmTable() {
    images.warm([...new Set([...TABLE_ART, ...costumeArt(),
      ...scenario.dialogues.flatMap(d => d.lines.map(line => lineArt(line, trpgLineKind(line, gm) !== "table"))),
      ...rollShowArt()])]);
  }
  function talk(lines, callback, focusTest = null, skipLabel = "会話を飛ばす") {
    sceneFx?.cancel();
    syncHeat();
    frames = sequence(lines, heatChatter); heatChatter = []; cursor = 0; afterTalk = callback; afterFocus = focusTest; busy = true;
    root.classList.remove("trpg-idle"); root.classList.add("trpg-talking"); next.hidden = false; next.disabled = false;
    skip.hidden = frames.length < 3;
    skip.textContent = skipLabel;
    renderBody();
    showFrame();
    next.focus({ preventScroll: true });
  }
  const roleLabel = frame => pcText(frame.role).replace(/^(?:GM|PL|コロちゃん)／卓の会話$/, "");
  /** 舞台の層を切り替える: 物語の中では卓の縁（座席）を隠して人物を大きく、卓の会話では部屋の絵を少し沈める。 */
  function setLayer(kind) {
    const layer = kind === "idle" ? "idle" : kind === "table" ? "table" : "fiction";
    root.dataset.layer = layer; root.dataset.kind = kind;
    dock.dataset.layer = layer === "fiction" ? "fiction" : "table"; dock.dataset.kind = kind;
  }
  // 席と案内は本人の顔にGMバッジ。表紙と会話では立ち絵の目線に合わせる。
  const GM_TITLE = "ゲームマスター";
  function gmFrame(image) {
    return el("span.trpg-gm-avatar", [
      el("span.trpg-gm-crop", image), el("b.trpg-gm-badge", { text: "GM", "aria-label": GM_TITLE }),
    ]);
  }
  function gmFace(face = "normal", style = null) {
    return gmFrame(style ? iconImage(portrait(gm, face), name(gm), style) : realFace(gm, face, name(gm)));
  }
  /** GMの担当行。店長のチュートリアルは店長本人として話すので含めない。 */
  const gmVoice = frame => frame.speaker === gm && !/はじめての人へ/.test(String(frame.role ?? ""));
  const NPC_FIGURE = '<svg viewBox="0 0 120 150" aria-hidden="true" focusable="false"><path d="M60 12c-17 0-29 13-29 31 0 10 4 18 9 24-17 6-30 20-33 41l-2 42h110l-2-42c-3-21-16-35-33-41 5-6 9-14 9-24 0-18-12-31-29-31Z"/></svg>';
  // 人物ではないもの（予告状・招待状・手紙・貼り紙）を読む時は、紙の札。
  const NPC_PAPER = '<svg viewBox="0 0 120 150" aria-hidden="true" focusable="false"><path d="M22 18h60l22 22v92H22Z"/><path d="M82 18v22h22M38 62h48M38 80h48M38 98h34" fill="none"/></svg>';
  function recordLine(frame, kind) {
    // 卓の会話の肩書きは出さず、GMが演じる人物は役名を残す（#2839）。
    const role = roleLabel(frame), who = kind === "npc" ? trpgRoleName(role) : "";
    log.push({ speaker: frame.speaker, face: frame.face, puppet: isPuppet(frame), gm: gmVoice(frame),
      gmpc: who && !isTrpgReading(who) ? who : "", role, text: pcText(frame.text) });
  }
  function npcSpeakerArt(frame, who) {
    if (isTrpgReading(who)) return {};
    const costumeRole = gmCostumeRole(frame, gmActor);
    const costume = costumeUrl(scenario.id, gm, costumeRole);
    if (costume) return { src: costume, style: pcSpeakerStyle(gm, frame.face, costumeRole) };
    // 衣装が未登録の役でも、演者の顔を保つ。
    if (gmActor.costumeRole) return { src: portrait(gm, frame.face), style: standingSpeakerStyle(gm, frame.face, "solo") };
    const npcId = npcIdFor(frame, who), style = npcId ? npcBustStyle(npcId) : null;
    return { src: style ? npcPortraitUrl(npcId) : "", style };
  }
  function showFrame() {
    const frame = frames[cursor];
    if (!frame) { finishTalk(); return; }
    if (frame.interludeTitle) {
      clueFx?.cancel();
      audio.play("page");
      sceneFx = playSceneCard(root, { kicker: "幕 間", title: frame.interludeTitle, tone: "interlude" });
      stageFx(sceneFx);
    }
    const person = cast[frame.speaker], kind = trpgLineKind(frame, gm);
    // はじめて物語の中へ入る瞬間に、みんなが役の姿になる（TRF08）。送りの1押しめは、この演出を閉じるだけ。
    if (kind !== "table" && !incarnated && session.snapshot().phase !== "cover") {
      incarnated = true; syncChrome(); incarnate();
    }
    if (frame.fx) stageCue(frame.fx);
    const asGm = gmVoice(frame) && (kind === "table" || kind === "narration");
    delete art.dataset.portrait;
    if (kind === "npc") {
      const who = trpgRoleName(roleLabel(frame)), paper = isTrpgReading(who);
      const { src, style } = npcSpeakerArt(frame, who);
      if (src) {
        art.dataset.portrait = "npc";
        showSpeakerImage("npc:" + who, src, who, style);
      } else {
        art.replaceChildren(el("span.trpg-npc-figure", { html: paper ? NPC_PAPER : NPC_FIGURE, dataset: { shape: paper ? "paper" : "person" } }));
      }
      speaker.textContent = who;
      role.textContent = (paper ? GM_TITLE : GMPC_TITLE) + " " + name(gm);
    } else if (asGm) {
      // GM自身の声は本人の立ち絵。場面の語りだけ背景を見せる。
      if (kind === "narration") art.replaceChildren();
      else showSpeakerImage("gm", portrait(gm, frame.face), name(gm), standingSpeakerStyle(gm, frame.face, "solo"), gmFrame);
      speaker.textContent = GM_TITLE; role.textContent = name(gm);
      // サメちゃんがGMの卓でも、腹話術の一言はコロちゃんの名札で話す（演じているゲームマスターを添える。物語の人物と同じ形）。
      if (isPuppet(frame)) { speaker.textContent = "コロちゃん"; role.textContent = GM_TITLE + " " + name(gm); }
    } else if (kind === "narration") {
      art.replaceChildren();
      speaker.textContent = "語り"; role.textContent = name(frame.speaker);
    } else {
      const id = frame.speaker;
      if (incarnated && pcOf(id) && id !== gm) {
        const url = costumeUrl(scenario.id, id, roleIdOf(id));
        if (url) showSpeakerImage("pc:" + id, url, name(id), pcSpeakerStyle(id, frame.face));
        else art.replaceChildren(missingCostume());
      } else {
        showSpeakerImage(id, portrait(id, frame.face), name(id), standingSpeakerStyle(id, frame.face, "solo"));
      }
      if (kind === "pc") {
        speaker.textContent = pcOf(id)?.name || name(id);
        role.textContent = name(id);
      } else {
        speaker.textContent = isPuppet(frame) ? "コロちゃん" : name(id);
        role.textContent = roleLabel(frame);
      }
    }
    art.style.backgroundColor = person?.color || "#566053";
    setLayer(kind);
    dock.dataset.gm = String(asGm);
    setSpeech(pcText(frame.text));
    // 一行ごとに短く現れる（字は最初から全部入っている。読み上げと検査は待たない）。
    speech.dataset.tick = String(cursor % 2);
    showPanel(frame.panel || null);
    lineCount.textContent = (cursor + 1) + " / " + frames.length;
    next.textContent = cursor + 1 < frames.length ? "次へ" : "続ける";
    syncSpeaker(frame.speaker);
    warmDialogue(frames, cursor + 1);
    recordLine(frame, kind);
  }
  /** 転生の演出（TRF08）: 卓の顔ぶれの札が裏返り、本人から役の姿へ。操作は塞がず、送りの1押しで閉じられる。 */
  function incarnate() {
    function card(id, role, roleName, title) {
      const frame = costumeFrames?.[resolvedCostumeKey(scenario.id, id, role)];
      const figure = frame?.face?.w > 0
        ? incarnationPortrait(costumeUrl(scenario.id, id, role), frame,
          attrs => images.picture({ decoding: "async", ...attrs })) // 札の裏で待つ間に展開する
        : pcFigure(seatOf(id), id, { role });
      return { real: { name: id === gm ? "GM " + name(id) : name(id), face: realFace(id) },
        role: { name: roleName, title, figure } };
    }
    const cards = scenario.cast.filter(c => c.id !== gm && pcOf(c.id)).map(({ id }) => {
      const pc = pcOf(id);
      return card(id, roleIdOf(id), pc.name, pc.title);
    });
    if (gmActor.costumeSpeaker && costumeUrl(scenario.id, gm, gmActor.costumeRole)) {
      cards.push(card(gm, gmActor.costumeRole, gmActor.costumeSpeaker, GMPC_TITLE));
    }
    audio.play("open");
    staging = playIncarnation(root, { cards, place: presentation.location || scenario.title, teller: GM_TITLE + " " + name(gm),
      onFlip: () => audio.play("card"), onArrive: () => audio.play("page") });
    stageFx(staging);
  }
  /** 台詞の行に付いた合図（fx）で場面を動かす。twist＝思わぬ展開の入り、ending＝結末の入り、shake／flash は台本から。 */
  function stageCue(fx) {
    if (fx === "twist") {
      audio.play("trouble");
      sceneFx?.cancel();
      sceneFx = playSceneCard(root, { ...sceneName("twist"), tone: "alert" });
      stageFx(impact(root, "twist"), sceneFx);
      carded.add("twist");
    } else if (fx === "ending") stageFx(impact(root, "arrive"));
    else if (fx === "shake") stageFx(impact(root, "twist"));
    else if (fx === "flash") stageFx(impact(root, "arrive"));
  }
  /** 台本の最初の行に合図を付ける（台本のデータは書き換えない）。 */
  function withCue(id, fx) {
    const lines = typeof id === "string" ? scripts[id] || [] : id || [];
    return lines.map((line, i) => i || line.fx ? line : { ...line, fx });
  }
  /** 場面が切り替わって操作を待つ時に、場面の題の札を一度だけ出す（TRF10）。 */
  function sceneCard(phase) {
    if (carded.has(phase) || !["interview", "explore", "prepare", "serve"].includes(phase)) return;
    carded.add(phase);
    sceneFx?.cancel(); clueFx?.cancel();
    sceneFx = playSceneCard(root, sceneName(phase));
    stageFx(sceneFx);
  }
  /** 場面の題の札の文: 「場面 2 / 7」と場面の名前（問いかけの文は、その画面の見出しにある）。 */
  function sceneName(phase) {
    return { kicker: "場面 " + (PHASES.indexOf(phase) + 1) + " / " + PHASES.length,
      title: presentation.phases[phase]?.kicker?.split(" / ").pop() || presentation.phases[phase]?.title || "" };
  }
  function advanceDialogue() {
    if (!busy || overlay || disposed) return;
    if (frames[cursor]?.interludeTitle) sceneFx?.cancel();
    // 転生の演出の最中の1押しは、演出を閉じるだけ（下で出ている最初の一行を読み飛ばさない）。
    if (staging?.playing) { staging.cancel(); return; }
    cursor++;
    if (cursor < frames.length) showFrame(); else finishTalk();
  }
  function skipTalk() {
    if (!busy || overlay || disposed) return;
    if (frames[cursor]?.interludeTitle) sceneFx?.cancel();
    staging?.cancel();
    for (cursor++; cursor < frames.length; cursor++) {
      const frame = frames[cursor];
      const kind = trpgLineKind(frame, gm);
      // 飛ばした会話の中で物語に入っていたら、転生の演出は出さずに済ませる（後の場面で遅れて出さない）。
      if (kind !== "table" && session.snapshot().phase !== "cover") incarnated = true;
      recordLine(frame, kind);
    }
    finishTalk();
  }
  function finishTalk() {
    busy = false; frames = [];
    root.classList.remove("trpg-talking");
    showPanel(null);
    const callback = afterTalk, focusTest = afterFocus; afterTalk = null; afterFocus = null;
    next.hidden = true; skip.hidden = true; root.classList.add("trpg-idle");
    if (callback) callback(); else renderBody();
    if (!overlay && !busy) (focusTest && root.querySelector('[data-test="' + focusTest + '"]') || root).focus({ preventScroll: true });
  }
  /**
   * 台詞の折り返し（#3199）: 本編の会話と同じ組版（vn/text.js の autoWrap＝文節・禁則・語の保護）で、台詞欄の幅が全角何字分かに
   * 合わせて折る位置を決め、そこに <br> を入れる。ブラウザ任せ（文節折り＋balance）では、2行をそろえるために1行目が文の途中で
   * 早く切れ（「世界一普通の／一台を」）、文節折りの無い Safari では語の途中でも切れていた。文字は足さない・消さない
   * （textContent は台詞のまま）。測れない時（欄が隠れている・試験の仮のDOM）はブラウザの折り返しのまま。
   */
  function setSpeech(text) {
    delete speech.dataset.wrapped;
    speech.dataset.raw = text;
    speech.textContent = text;
    if (!wrapSpeech() && typeof requestAnimationFrame === "function") requestAnimationFrame(() => { if (!disposed) wrapSpeech(); });
  }
  function wrapSpeech() {
    const raw = speech.dataset.raw;
    if (raw == null || typeof getComputedStyle !== "function" || !speech.clientWidth) return false;
    const style = getComputedStyle(speech), size = parseFloat(style.fontSize);
    if (!(size > 0)) return false;
    const limit = Math.max(6, Math.floor(speech.clientWidth / (size + (parseFloat(style.letterSpacing) || 0))));
    if (speech.dataset.wrapped === raw && speech.dataset.limit === String(limit)) return true;
    let lines;
    try { lines = autoWrap(raw, limit).split("\n"); } catch { return false; }
    speech.dataset.wrapped = raw; speech.dataset.limit = String(limit);
    speech.replaceChildren(...lines.flatMap((line, i) => i ? [el("br"), line] : [line]));
    return true;
  }
  function idle(text) {
    if (busy) return;
    delete art.dataset.portrait;
    art.replaceChildren(gmFace());
    art.style.backgroundColor = cast[gm].color;
    speaker.textContent = GM_TITLE; role.textContent = name(gm);
    setLayer("idle");
    dock.dataset.gm = "true";
    syncSpeaker(gm);
    root.classList.add("trpg-idle"); next.hidden = true;
    setSpeech(text); // 待機の一言は字が小さい（.trpg-idle）ので、その大きさで測る
  }
  async function start() {
    if (busy || overlay || pictureBook || session.snapshot().phase !== "cover") return;
    // Session zero: everyone at the table says who they will play before the story begins.
    const zero = scenario.sessionZero ? [scenario.sessionZero.open, ...Object.values(session.companions).map(o => o.making), scenario.sessionZero.close] : [];
    const introductions = sequence(...zero);
    const opening = sequence(scenario.intro, scenario.listen, [{ speaker: gm, role: presentation.arrivalRole, text: session.profile.arrival }]);
    if (!resumed && !pictureBookRead && hasPictureBook(scenario)) {
      pictureBook = new AbortController();
      root.dataset.phase = "picturebook";
      const reading = playPictureBook(root, { scenario, audio, signal: pictureBook.signal });
      warmDialogue(introductions.length ? introductions : opening, 0);
      // 転生では選択済みの役だけを使う。絵本を読む時間に衣装を用意する。
      costumeArt().forEach(images.load);
      const read = await reading;
      pictureBook = null;
      if (disposed || !read) return;
    }
    session.start(); syncChrome();
    audio.play("open");
    // 配役の紹介だけ飛ばしても、物語の依頼と最初の手がかりから読める。
    const beginStory = () => talk(opening, () => { renderBody(); openDeclaration("listen"); }, null, "行動選択へ");
    if (introductions.length) talk(introductions, beginStory, null, "配役を飛ばす");
    else beginStory();
  }
  // 部屋の絵は卓の間ずっと同じ1枚。場面の札を作り直しても、絵の要素は使い回す（作り直すと一瞬抜けて見える）。
  let roomArt = null, roomArtMissing = false;
  function syncRoomArt() {
    const node = roomArt?.closest(".trpg-room");
    if (!node) return;
    roomArt.hidden = roomArtMissing;
    if (roomArtMissing) node.classList.add("art-unavailable"); else node.classList.remove("art-unavailable");
    node.querySelector(".trpg-scene-retry").hidden = !roomArtMissing;
  }
  function roomImage() {
    roomArt ||= images.picture({ src: background, alt: presentation.sceneAlt,
      onload: () => { roomArtMissing = false; roomArt.setAttribute("decoding", "sync"); syncRoomArt(); },
      onerror: () => { roomArtMissing = true; syncRoomArt(); } });
    return roomArt;
  }
  // 直近で相談した相手の提案だけを灯す。正解には触れず、しおりからも同じ目印に戻る。
  function investigationLead(state) {
    if (state.phase !== "explore" || state.clues.length >= session.rules.exploreLimit || !state.consulted.length) return null;
    const id = pressed.findLast(([key]) => key === "consult")?.[1];
    const spots = suggestions.get(scenario.consult[id])?.filter(spot => !state.clues.includes(spot));
    return spots?.length ? { id, spots } : null;
  }
  function room(interactive = false, lead = null) {
    const node = el("div.trpg-room", { class: interactive ? "interactive" : "" }, [
      background ? roomImage() : sceneFallback("trpg-scene-fallback"),
      el("div.trpg-scene-weather", { "aria-hidden": "true" }),
      el("div.trpg-room-title", { text: "物語の中 · " + presentation.location }),
      el("div.trpg-room-sub", { text: presentation.atmosphere }),
      button("背景をもう一度表示", "trpg-scene-retry", () => { roomArt.src = background + "?retry=" + Date.now(); },
        { class: "small trpg-scene-retry", hidden: true }),
    ]);
    if (roomArtMissing) syncRoomArt();
    if (interactive) {
      const state = session.snapshot();
      scenario.spots.forEach((spot, i) => {
        const checked = state.clues.includes(spot.id);
        const locked = !checked && state.clues.length >= session.rules.exploreLimit;
        const suggested = lead?.spots.includes(spot.id);
        node.append(el("button.trpg-spot", { type: "button",
          class: checked ? "checked" : suggested ? "suggested" : "", disabled: busy || locked,
          "aria-label": spot.label + (checked ? "、調査済み。もう一度読む" : locked ? "、調査回数の上限です" : "を調べる") + (suggested ? "。" + name(lead.id) + "の提案" : ""),
          style: { left: spot.x + "%", top: spot.y + "%" }, dataset: { test: "trpg-spot-" + spot.id, labelSide: spot.y >= 65 ? "above" : "below",
            // 画面の端に近い印は、名札を中央でなく内側へ寄せる（中央揃えだと、長い名札が画面の外へ切れた・#3199）。
            ...(spot.x < 12 ? { labelAlign: "start" } : spot.x > 88 ? { labelAlign: "end" } : {}) },
          onclick: () => {
            if (busy || overlay) return;
            const interlude = session.interludeFor(spot.id, memories);
            const clue = interlude ? session.inspect(spot.id, interlude.id) : session.inspect(spot.id);
            const from = clue.fresh ? root.querySelector('[data-test="trpg-spot-' + spot.id + '"]')?.getBoundingClientRect?.() : null;
            audio.play(clue.fresh ? "clue" : "tap");
            if (clue.fresh) { clueFx?.cancel(); clueFx = playClueCard(root, { kicker: "手がかり " + session.snapshot().clues.length, title: clue.evidence.title }); stageFx(clueFx); }
            const lines = sequence(clue.evidence.lines);
            if (interlude) lines.push(...scripts[interlude.intro].map((line, i) => i ? line : { ...line, interludeTitle: interlude.title }));
            talk(lines, () => { renderBody(); idle(presentation.exploreIdle); if (from) flySlip(spot.id, from); }, "trpg-spot-" + spot.id);
          },
        }, [locked ? el("i.trpg-closed-spot", icon("lock")) : el("i", { text: checked ? "✓" : String(i + 1) }), el("span.trpg-stage-hotspot-label", {
          text: spot.short + (!checked && !locked && session.rules.inspectionPressure ? " · " + RISK + "＋" + session.rules.inspectionPressure : ""),
        })]));
      });
    }
    return node;
  }
  function flySlip(id, from) {
    const slip = root.querySelector('.trpg-table-clue[data-clue="' + id + '"]');
    if (!slip?.animate || !slip.getBoundingClientRect || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const to = slip.getBoundingClientRect(), scale = (root.getBoundingClientRect().width / root.offsetWidth) || 1;
    const dx = (from.left + from.width / 2 - to.left - to.width / 2) / scale, dy = (from.top + from.height / 2 - to.top - to.height / 2) / scale;
    audio.play("slip");
    slip.animate([
      { transform: "translate(" + dx + "px," + dy + "px) rotate(-14deg) scale(1.5)", opacity: 0 },
      { transform: "translate(" + dx * .55 + "px," + (dy * .55 - 60) + "px) rotate(8deg) scale(1.25)", opacity: 1, offset: .45 },
      { transform: "none", opacity: 1 },
    ], { duration: 330, easing: "cubic-bezier(.3,.7,.3,1)" });
  }
  function investigation() {
    const count = session.snapshot().clues.length, { exploreLimit, inspectionPressure } = session.rules;
    const ready = count >= exploreLimit;
    const progress = count > exploreLimit ? count + "個" : count + "/" + exploreLimit;
    return el("p.trpg-stage-investigation", { dataset: { test: "trpg-investigation", ready: String(ready) }, role: "status",
      text: "手がかり " + progress + (ready ? " · 調査終了　" + presentation.phases.explore.button
        : " · 調査あと" + (exploreLimit - count) + "箇所" + (inspectionPressure ? " · " + RISK + "＋" + inspectionPressure : "")) });
  }
  function planSummary() {
    const state = session.snapshot();
    return el("div.trpg-plan-summary", { dataset: { test: "trpg-plan-summary" } }, [
      el("strong", { text: presentation.planTitle || (presentation.theme === "shark" ? "みんなの脱出プラン" : "旅人への提案") }),
      ...Object.entries(state.plan).map(([field, id]) => el("div", { class: id ? "chosen" : "pending" }, [
        el("small", { text: presentation.fields[field] }),
        el("span", { text: scenario.options[field].find(o => o.id === id)?.label || "これから選ぶ" }),
      ])),
    ]);
  }
  /** しおり（TMX13）: 休める所に着くたび、押した順番を呼び出し側へ渡す。 */
  function keepMark() {
    const state = session.snapshot();
    if (onBookmark && !busy && !completed && !state.pending && state.phase !== "cover" && state.phase !== "ending") {
      onBookmark({ actions: JSON.parse(JSON.stringify(pressed)), pc: build ? { ...build } : null, phase: state.phase,
        title: presentation.phases[state.phase]?.title || "" });
    }
  }
  function renderBody() {
    if (disposed) return;
    syncChrome();
    const state = session.snapshot();
    keepMark();
    content.hidden = state.phase === "cover";
    root.querySelector(".trpg-cover")?.remove();
    root.querySelector(".trpg-interlude-open")?.remove();
    if (state.phase === "cover") { cover(); return; }
    // 選択肢の絵（1枚0.3〜0.5MB）が要るのは最初の判定のあと。聞き込みと調査の間に読んでおく。
    if (atlas && state.phase !== "listen") images.warm([new URL(atlas.src, import.meta.url).href]);
    content.replaceChildren();
    const lead = investigationLead(state);
    const scene = room(state.phase === "explore", lead);
    const copy = presentation.phases[state.phase];
    const cue = el("div.trpg-stage-cue", [el("div.trpg-kicker", { text: presentation.location }),
      el("h2", { text: copy.title })]);
    const actions = el("div.trpg-stage-action");
    const pockets = el("div.trpg-stage-pockets", [button("メモ " + (state.clues.length + state.asked.length), "trpg-compare-notes", openNotes,
      { class: "trpg-notebook", "aria-label": "メモを開く。調査" + state.clues.length + "件、聞き込み" + state.asked.length + "件" })]);
    // One existing memo button owns the cards: no second memo or new state.
    if (state.clues.length) pockets.querySelector("button").prepend(el("span.trpg-table-clues", { "aria-hidden": "true" },
      state.clues.slice(0, 3).map((id, i) => el("span.trpg-table-clue", {
        text: String(i + 1), title: session.profile.evidence[id].title, dataset: { clue: id },
      }))));
    if (session.rules.inspectionPressure) cue.append(el("small.trpg-stage-risk", {
      text: RISK + " " + state.pressure + "/" + session.rules.pressureMax,
      dataset: { test: "trpg-risk" }, "aria-label": RISK + " " + state.pressure + "、最大" + session.rules.pressureMax,
    }));
    if (state.phase === "listen") {
      if (!busy) actions.append(button("判定へ", "trpg-listen-open", () => openDeclaration("listen"), { class: "primary" }));
      idle(presentation.listenIdle);
    } else if (state.phase === "explore") {
      cue.append(investigation());
      if (!busy && state.interlude) {
        const story = scenario.interludes.find(s => s.id === state.interlude.id);
        const done = !!state.interlude.choice;
        const label = done ? "幕間を読む" : "幕間に参加";
        const action = button(label, "trpg-interlude", () => openInterlude(story), {
          class: "trpg-interlude-open" + (done ? " answered" : ""),
          "aria-label": label + "。「" + story.title + "」",
        });
        action.prepend(el("i", { "aria-hidden": "true", text: done ? "✓" : "!" }));
        root.querySelector(".trpg-header").append(action);
      }
      const companions = el("div.trpg-stage-companions", Object.keys(scenario.consult).map(id => {
        const review = reviewFor(scenario.consult[id], state);
        const gain = !state.consulted.includes(id) && state.heat < HEAT.max;
        const action = review ? "推理" : "相談";
        const label = name(id) + (review ? "と" : "に") + action;
        const detail = review ? (heardReviews.has(review) ? "推理を再読" : "一緒に推理") : state.consulted.includes(id) ? "もう一度相談" : "相談する";
        const node = button("", "trpg-consult-" + id, () => consult(id), {
          class: "trpg-companion" + (lead?.id === id ? " suggested" : ""), disabled: busy,
          "aria-label": label + (review && heardReviews.has(review) ? "を再読" : "") + (gain ? "。盛り上がり＋1" : "") + "。調査回数は使いません", title: label + "（調査回数は使いません）",
        });
        node.append(el("span.trpg-companion-face", pcFace(seatOf(id), id)),
          el("span.trpg-consult-copy", [name(id), el("small", { class: gain ? "gain" : review ? "review" : "", text: gain ? action + " 🔥＋1" : detail })]));
        return node;
      }));
      scene.append(companions);
      if (state.clues.length >= session.rules.exploreLimit) actions.append(button(copy.button, "trpg-interpret", chooseHypothesis, { class: "primary", disabled: busy }));
      idle(presentation.exploreIdle);
    } else if (state.phase === "interview") {
      scene.append(interviewTopics());
      const asked = state.asked.length, picks = session.interviewPicks();
      if (asked) actions.append(button(asked >= picks ? copy.button : "残り" + (picks - asked) + "つを聞かずに進む", "trpg-interview-done", () => {
        if (busy || overlay) return;
        session.endInterview(); renderBody(); idle(presentation.exploreIdle);
      }, { class: asked >= picks ? "primary" : "", disabled: busy }));
      idle(interviewCopy(presentation.interviewIdle) || presentation.exploreIdle);
    } else if (state.phase === "twist") {
      scene.append(twistChoices());
      actions.append(button(copy.button, "trpg-twist-open", () => openDeclaration("twist"),
        { class: "primary", disabled: busy || session.flow.twist.some(f => !state.plan[f]) }));
      idle(presentation.twistIdle || presentation.prepareIdle);
    } else if (state.phase === "prepare") {
      scene.append(preparationChoices());
      actions.append(button(copy.button, "trpg-prepare-open", () => openDeclaration("prepare"),
        { class: "primary", disabled: busy || session.flow.prepare.some(f => !state.plan[f]) }));
      idle(presentation.prepareIdle);
    } else if (state.phase === "serve") {
      scene.append(servingChoices());
      actions.append(button(copy.button, "trpg-serve-open", () => openDeclaration("serve"),
        { class: "primary", disabled: busy || session.flow.serve.some(f => !state.plan[f]) }));
      idle(presentation.serveIdle);
    } else {
      const result = session.result(), ending = scenario.endings[result.ending];
      scene.append(el("div.trpg-ending", [
        el("div.trpg-kicker", { text: campaignEnding?.label || presentation.endingKicker, dataset: { test: "trpg-ending-kicker" } }), el("h2", { text: ending.title, dataset: { test: "trpg-ending-title" } }),
        el("p", { text: campaignEnding?.line || ending.line, dataset: { test: "trpg-ending-line" } }),
        replayStatus ? el("p.trpg-modal-intro", { role: "status", text: replayStatus, dataset: { test: "trpg-replay-saved-status" } }) : null,
        el("p.trpg-ending-heat", { dataset: { test: "trpg-ending-heat", tier: String(heatTier(result.heat.value)) } },
          [el("strong", { text: result.heat.night }), el("span", { text: "盛り上がり " + result.heat.value + "/" + result.heat.max }),
            result.finale ? el("b.trpg-ending-finale", { dataset: { test: "trpg-ending-finale" }, text: "会心のクライマックス" }) : null].filter(Boolean)),
        el("div.trpg-ending-rating", { dataset: { test: "trpg-ending-rating" }, title: STAR_MARKS.map(([key, label]) => (result.rating.marks[key] ? "★" : "☆") + label).join(" · ") },
          [stars(result.rating), el("strong", { text: result.rating.title })]),
        endingReason(result),
        clubGained?.gained > 0 || clubGained?.rankUp ? el("p.trpg-ending-club", { dataset: { test: "trpg-ending-club", up: String(!!clubGained.rankUp) } }, [
          el("b", { text: "部の実績 ＋" + clubGained.gained }),
          clubGained.rankUp ? el("strong", { text: "ランク " + clubGained.rank + " · " + clubGained.name }) : clubGained.next ? el("span", { text: "次のランクまで あと " + clubGained.next.need }) : null,
          clubGained.growthUp > 0 ? el("i", { text: "はじめの役 能力＋" + clubGained.growth }) : null,
        ].filter(Boolean)) : null,
        interludePreview(result),
      ].filter(Boolean)));
      actions.append(button(AFTERWORDS[scenario.id]?.[result.ending] ? "後日談と振り返り" : "この卓を振り返る", "trpg-recap", openRecap, { disabled: busy }), ...(allowReplay ? [button("もう一度、この物語", "trpg-replay", () => finish({ ...result, replayRequested: true }),
        { disabled: busy })] : []), button(closeLabel, "trpg-finish", () => finish(result), { class: "primary", disabled: busy }));
      idle(presentation.endingIdle);
    }
    if (["interview", "twist", "prepare", "serve", "ending"].includes(state.phase)) cue.hidden = true;
    scene.append(cue, actions, pockets);
    content.append(scene);
    if (!busy) {
      setLayer("idle");
      sceneCard(state.phase);
      // 結末の札は、はじめて出た時だけ一行ずつ現れる（振り返りから戻った時は動かさない）。
      if (state.phase === "ending" && !endingRevealed) { endingRevealed = true; scene.querySelector(".trpg-ending")?.setAttribute("data-reveal", "true"); }
    }
  }
  // 判定が会心でも、結末を決めるのは提案の組み合わせ。答えそのものは振り返りに残す。
  function endingReason(result) {
    const { marks } = result.rating;
    const successes = result.checks.filter(check => check.grade === "success").length;
    const { fit, threshold, pivot } = session.planReview();
    const last = result.checks.at(-1);
    const outcome = last?.grade === "success" ? "最後の判定は成功。" : "";
    const reason = marks.plan ? "作戦が結末を引き寄せた。"
      : pivot ? "「" + presentation.fields[pivot] + "」を変えると、別の結末も。"
      : "別の結末には、準備と最後の選択の両方が鍵。";
    const goals = [
      ["insight", "見立て", marks.insight ? "的中" : "外れ"],
      ["plan", "作戦", fit + "点／目標" + threshold + "点"],
      ["dice", "判定成功", successes + "回／目標2回"],
    ];
    return el("div.trpg-ending-reason", [
      el("strong", { text: outcome + reason }),
      el("div", goals.map(([key, label, value]) => el("span", { dataset: { lit: String(marks[key]) } }, [
        el("b", { text: (marks[key] ? "★ " : "☆ ") + label }), value,
      ]))),
    ]);
  }
  function reviewFor(script, state) {
    const review = script + "_review";
    if (!scripts[review]?.length) return null;
    const spots = suggestions.get(script);
    // 提案した場所を見終えた仲間とは、その時点で推理できる。
    const ready = state.clues.length >= session.rules.exploreLimit || (spots?.length && spots.every(id => state.clues.includes(id)));
    return ready ? review : null;
  }
  function consult(id) {
    if (busy || overlay) return;
    const script = session.consult(id);
    const review = reviewFor(script, session.snapshot());
    if (review) heardReviews.add(review);
    talk(review || script, () => { renderBody(); idle(presentation.exploreIdle); }, "trpg-consult-" + id);
  }
  function interludeProgress(played) {
    const history = interludeHistory(scenario, memories, played);
    const count = history.reduce((n, entry) => n + entry.choices.length, 0);
    const total = scenario.interludes.reduce((n, scene) => n + scene.options.length, 0);
    return { history, count, total };
  }
  // 本編の結末は明かさず、次の調査で出会える小さな出来事だけを予告する。
  function interludePreview(result) {
    if (!result.interlude) return null;
    const { history, count, total } = interludeProgress(result.interlude);
    const [story] = interludeCandidates(scenario, history);
    if (!story) return null;
    const seen = history.find(entry => entry.id === story.id);
    const other = story.options.find(option => !seen?.choices.includes(option.id));
    const complete = count === total;
    const hook = complete ? "この本の幕間で、すべての返事を聞いた。"
      : !seen?.choices.length || !other ? story.teaser || story.title
      : "今度は「" + other.label + "」を選んでみる？";
    return el("aside.trpg-next-story", { class: complete ? "complete" : "" }, [
      el("strong", { text: complete ? "幕間を読破" : "次の幕間" }),
      el("small", { text: "選んだ行動　" + count + " / " + total }),
      el("span", { text: hook }),
      !complete && !result.interlude.choice ? el("span", { text: "2か所調べたら、右上の「幕間に参加」へ。" }) : null,
    ].filter(Boolean));
  }
  /** 台詞を飛ばしても幕間を読み直せる。返事を決めるまで調査に戻ってよい。 */
  function openInterlude(story) {
    if (overlay || busy) return;
    const state = session.snapshot(), picked = story.options.find(o => o.id === state.interlude.choice);
    const { history, count, total } = interludeProgress(state.interlude);
    const seen = history.find(entry => entry.id === story.id).choices;
    const dialogue = id => scripts[id].map(frame => {
      const who = frame.speaker;
      const speaker = who === gm ? "GM" : isPuppet(frame) ? "コロちゃん" : name(who);
      return el("div.trpg-interlude-line", { class: who === gm ? "narrator" : "" }, [
        el("span.trpg-interlude-face", { "aria-hidden": "true" }, pcFace(seatOf(who), who)),
        el("p", [el("strong", { text: speaker }), pcText(frame.text)]),
      ]);
    });
    const body = [
      el("div.trpg-interlude-count", { text: "この本で選んだ行動　" + count + " / " + total }),
      ...dialogue(story.intro),
    ];
    if (picked) {
      body.push(el("p.trpg-interlude-pick", { text: "あなたの行動　" + picked.label }), ...dialogue(picked.dialogue));
    } else {
      body.push(el("p.trpg-interlude-prompt", { text: "どうする？" + (state.heat < HEAT.max ? "　参加で盛り上がり＋1" : "") }));
    }
    let pop;
    const choose = option => {
      if (!pop || busy || !pop.box.isConnected) return;
      const result = session.respond(option.id);
      pop.close();
      talk(result, () => { renderBody(); idle(presentation.exploreIdle); }, "trpg-interlude");
    };
    const actions = picked ? [] : story.options.map((option, i) => {
      const read = seen.includes(option.id);
      const row = button("", "trpg-interlude-" + option.id, () => choose(option), {
        class: "trpg-interlude-option" + (read ? " read" : ""),
      });
      row.append(el("b", { text: String.fromCharCode(65 + i) }), el("span", { text: option.label }),
        el("small", { text: read ? "既読" : "未読" }));
      return row;
    });
    actions.push(button("調査に戻る", "trpg-interlude-close", () => pop.close()));
    pop = modal(story.title, body, actions, { skin: "trpg-interlude-stage" });
  }
  function cover() {
    root.append(el("div.trpg-cover.trpg-cinematic-cover", [
      background ? el("img.trpg-cover-backdrop", { src: background, alt: presentation.sceneAlt }) : sceneFallback("trpg-cover-backdrop"),
      el("div.trpg-cover-copy", [
        el("small.trpg-kicker", { text: presentation.genre + " / 約10分" }),
        el("h1", { text: presentation.titleLines.join(""), dataset: { long: String(scenario.title.length > 12) } }),
        el("p", { text: scenario.premise }),
        el("div.trpg-cover-party", scenario.cast.map(c => {
          const isGm = c.part === "GM", who = name(c.id);
          const roleName = isGm ? GM_TITLE : pcOf(c.id)?.name ?? pcText(c.role).split("／")[0];
          const pose = portraitBoxStyle(manifest, c.id, { faceFrac: .43, eyeFrac: .36 });
          return el("div.trpg-cover-person", { style: { "--player": c.color } }, [
            el("span.trpg-cover-person-art", isGm ? gmFace("normal", pose) : iconImage(portrait(c.id), "", pose)),
            el("strong", { text: who, title: who }),
            el("small", { dataset: { part: isGm ? "gm" : "pl" }, text: roleName, title: roleName }),
          ]);
        })),
        // 遊び方は右上の「？」（#2719）。表紙には始める札と、はじめての人への案内だけ。
        el("div.trpg-cover-actions", [button("物語をはじめる", "trpg-start", start, { class: "primary" }),
          tutorialLines?.length ? button("はじめての人へ", "trpg-tutorial", playTutorial) : null].filter(Boolean)),
        scenario.builder ? pcCard() : null,
      ].filter(Boolean)),
    ]));
  }
  function optionButton(field, option, tactic = null) {
    const selected = session.snapshot().plan[field] === option.id;
    const column = scenario.options[field].findIndex(o => o.id === option.id);
    const art = tactic ? null : tileStyle(atlas?.rows?.[field], column);
    // GMのヒント（TRF02）: 判定の成功でもらえる。合わない選択肢に印がつくだけで、選ぶことはできる。
    const hinted = session.snapshot().hints[field] === option.id;
    const setup = option.setup;
    const next = setup ? approachBase(scenario, "serve", setup.approach, sheets) : null;
    const lead = next?.approach, seat = lead && (lead.sheet || lead.actor);
    const stakes = tactic ? ["成功で " + presentation.fields[tactic.hintField] + "のヒント", "失敗で " + tactic.setback]
      : lead ? [option.description, "脱出で" + sheets[seat].name + "の「" + setup.label + "」＋" + setup.bonus] : null;
    return el("button.trpg-button.trpg-object-choice", { type: "button", class: [selected ? "selected" : "", art ? "" : "trpg-text-choice", hinted ? "trpg-hinted" : ""].filter(Boolean).join(" "),
      disabled: busy, "aria-pressed": selected ? "true" : "false",
      "aria-label": [option.label, ...(stakes || [option.description]), lead ? statLabel(lead.stat) + "の補正が" + next.base + "から" + (next.base + setup.bonus) : null, hinted ? "GMのヒント：今夜は合わなそう" : null].filter(Boolean).join("。"),
      dataset: { test: "trpg-plan-" + field + "-" + option.id, hinted: String(hinted) },
      onclick: () => {
        if (busy || overlay) return;
        audio.play("tap"); session.plan(field, option.id);
        if (session.flow.prepare.includes(field)) choiceField = session.flow.prepare.find(f => !session.snapshot().plan[f]) || field;
        renderBody();
        (root.querySelector('[data-test="trpg-plan-' + field + "-" + option.id + '"]')
          || root.querySelector(".trpg-choice-cards button"))?.focus({ preventScroll: true });
      },
    }, [art ? el("span.trpg-object-art", { "aria-hidden": "true", style: art }) : lead
      ? el("i.trpg-setup-lead", { "aria-hidden": "true" }, [
        el("span.trpg-setup-face", pcFace(seat, lead.actor)),
        el("span", { text: statLabel(lead.stat) + " " + next.base + "→" + (next.base + setup.bonus) }),
      ]) : el("span.trpg-text-choice-mark", { "aria-hidden": "true", text: "ABC"[column] || "" }),
      el("strong.trpg-object-label", { text: option.label }),
      stakes ? el("span.trpg-object-detail.trpg-tactic-stakes", { dataset: { test: "trpg-tactic-stakes" } }, stakes.map(text => el("span", { text })))
        : el("span.trpg-object-detail", { text: option.description }),
      hinted ? el("i.trpg-hint-mark", { "aria-hidden": "true", dataset: { test: "trpg-hint-" + field }, text: "× 合わなそう", title: "GMのヒント" }) : null].filter(Boolean));
  }
  function choiceTabs(fields, interactive = true) {
    const state = session.snapshot();
    return el("div.trpg-choice-tabs", { dataset: { test: "trpg-plan-summary" } }, fields.map(field => {
      const value = scenario.options[field].find(o => o.id === state.plan[field])?.label;
      if (!interactive) return value ? el("span.trpg-choice-token", { text: value }) : null;
      const node = button("", "trpg-choice-tab-" + field, () => {
        if (busy || overlay) return;
        choiceField = field; renderBody();
        root.querySelector('[data-test="trpg-choice-tab-' + field + '"]')?.focus({ preventScroll: true });
      }, { class: "trpg-choice-tab", disabled: busy, "aria-pressed": String(choiceField === field) });
      node.append(el("small", { text: presentation.fields[field] }), el("span", { text: value || "選んでいない" }));
      return node;
    }));
  }
  // 方針を選ぶ間も、今回集まったメンバーを選択中の役衣装で並べる。
  function partyPortraits() {
    const players = scenario.cast.filter(c => c.part !== "GM");
    return el("div.trpg-party-portraits", { "aria-hidden": "true" }, players.map(({ id }) => {
      const costume = costumeUrl(scenario.id, id, roleIdOf(id));
      return el("span", { dataset: { player: id } },
        iconImage(costume || portrait(id), "", costume ? pcSpeakerStyle(id) : standingSpeakerStyle(id)));
    }));
  }
  function preparationChoices() {
    const fields = session.flow.prepare;
    if (!fields.includes(choiceField)) choiceField = fields.find(f => !session.snapshot().plan[f]) || fields[0];
    return el("div.trpg-selection", { dataset: { field: choiceField } }, [
      partyPortraits(),
      el("div.trpg-selection-title", [el("small", { text: (fields.indexOf(choiceField) + 1) + " / " + fields.length }),
        el("h2", { text: presentation.fields[choiceField] + "を選ぼう", "aria-live": "polite" })]),
      choiceTabs(fields), el("div.trpg-choice-cards", scenario.options[choiceField].map(option => optionButton(choiceField, option))),
    ]);
  }
  /** Questions for the story's character: a few picks, each answered in the GM's voice. */
  function interviewTopics() {
    const state = session.snapshot(), picks = session.interviewPicks();
    const left = Math.max(0, picks - state.asked.length);
    const bonus = picks > (scenario.interview.picks || 2);
    // 聞き込みの相手は、導入で依頼した人物（霧の王国では王ではなく侍従長）。
    const host = npcSpeakerArt({ speaker: gm, role: presentation.arrivalRole }, trpgRoleName(presentation.arrivalRole));
    return el("div.trpg-selection.trpg-interview", { dataset: { field: "interview", bonus: String(bonus) } }, [
      el("div.trpg-interview-host", { "aria-hidden": "true" }, iconImage(host.src || portrait(gm), "", host.style || standingSpeakerStyle(gm, "normal", "solo"))),
      el("div.trpg-selection-title", { role: "status" }, [
        el("small.trpg-questions-left", { dataset: { test: "trpg-interview-left" } }, [
          el("span.trpg-question-pips", { "aria-hidden": "true" },
            Array.from({ length: picks }, (_, i) => el("i", { class: i < left ? "lit" : "" }))),
          left ? "あと " + left + " つ" : "聞き込み完了",
          left && bonus ? el("span.trpg-question-bonus", { text: "成功分＋1込み" }) : null,
        ]),
        el("h2", { text: left ? scenario.interview.title : "聞いた話は、何度でも聞き直せる" })]),
      el("p.trpg-interview-prompt", { text: interviewCopy(scenario.interview.prompt) }),
      el("div.trpg-topic-list", scenario.interview.topics.map(topic => {
        const asked = state.asked.includes(topic.id), spent = !asked && !left;
        const answer = asked ? session.profile.answers[topic.id].title : "";
        return el("button.trpg-button.trpg-topic", { type: "button", class: asked ? "selected" : "", disabled: busy || spent,
          "aria-pressed": String(asked), dataset: { test: "trpg-topic-" + topic.id },
          "aria-label": topic.label + (asked ? "。" + answer + "。回数を使わず聞き直す" : spent ? "。質問は終了しました" : "。" + (topic.description || "")),
          onclick: () => {
            if (busy || overlay) return;
            const heard = session.ask(topic.id);
            audio.play(heard.fresh ? "clue" : "tap");
            if (heard.fresh) { clueFx?.cancel(); clueFx = playClueCard(root, { kicker: "聞いた話", title: heard.answer.title }); stageFx(clueFx); }
            talk(heard.answer.lines, () => renderBody(), "trpg-topic-" + topic.id);
          },
        }, [icon(asked ? "replay" : spent ? "lock" : "ask"), el("strong", { text: topic.label }),
          asked ? el("small", { text: answer }) : null, asked ? el("span.trpg-topic-repeat", { text: "聞き直す" }) : null]);
      })),
    ]);
  }
  function twistChoices() {
    const field = session.flow.twist[0];
    const stakes = scenario.twist?.stakes;
    const selected = session.snapshot().plan[field];
    // 過去のしおりで選んだ手は、差し替えるまでは表示してそのまま先へ進める。
    const options = scenario.options[field].filter(option => !stakes || stakes[option.id] || option.id === selected);
    return el("div.trpg-selection", { dataset: { field } }, [
      partyPortraits(),
      el("div.trpg-selection-title", [
        el("h2", { text: presentation.twistTitle || presentation.fields[field] }),
        stakes ? el("small", { text: "ひと手間・思わぬ出来事は失敗扱い" }) : null,
      ]),
      el("div.trpg-choice-cards", options.map(option => optionButton(field, option, stakes?.[option.id]))),
    ]);
  }
  function servingChoices() {
    const state = session.snapshot(), field = session.flow.serve[0], options = scenario.options[field];
    const escape = presentation.escape;
    const signal = options.find(o => o.id === state.plan[field]);
    const rough = state.pressure >= session.rules.detourThreshold;
    return el("div.trpg-selection", { dataset: { field } }, [
      partyPortraits(),
      el("div.trpg-selection-title", el("h2", { text: presentation.serveTitle })),
      escape ? el("div.trpg-escape", { role: "status", dataset: { rough: String(rough) } }, [
        el("strong", { text: RISK + " " + state.pressure + "/" + session.rules.pressureMax }),
        el("span", { text: signal?.preview || (rough ? escape.rough : escape.calm) }),
        choiceTabs(session.flow.prepare, false),
      ]) : choiceTabs(Object.keys(state.plan), false),
      el("div.trpg-choice-cards", options.map(option => optionButton(field, option))),
    ]);
  }
  function modal(title, body, actions, { dismiss = true, onDismiss = null, wide = false, skin = "" } = {}) {
    if (overlay || disposed) return null;
    staging?.cancel();
    const previousFocus = document.activeElement;
    const box = el("section.trpg-modal", { role: "dialog", "aria-modal": "true", "aria-label": title, tabindex: "-1", class: [wide ? "trpg-modal-wide" : "", skin].filter(Boolean).join(" ") },
      [el("h2", { text: title }), el("div.trpg-modal-body", { tabindex: "0", role: "region", "aria-label": title + "の内容" }, body), el("div.trpg-modal-actions", actions)]);
    overlay = el("div.trpg-overlay", box);
    if (skin === "trpg-roll-stage") box.insertBefore(el("p.trpg-roll-context", { text: resourceText() }), box.firstChild);
    if (skin === "trpg-declare-stage" || skin === "trpg-hypothesis-stage") {
      overlay.prepend(el("div.trpg-declare-host", { "aria-hidden": "true" },
        el("span", iconImage(portrait(gm), "", standingSpeakerStyle(gm, "normal", "declare")))));
    }
    root.append(overlay);
    const close = () => {
      overlay?.remove(); overlay = null; modalCloser = null;
      if (previousFocus?.isConnected) previousFocus.focus({ preventScroll: true }); else root.focus({ preventScroll: true });
    };
    modalCloser = dismiss ? onDismiss || close : null;
    (box.querySelector("button:not(:disabled), input") || box).focus({ preventScroll: true });
    return { close, box };
  }
  function askReplaySave(chooseReplay) {
    let pop;
    const decide = keep => {
      if (!pop || disposed) return;
      const current = pop;
      pop = null; // 二重タップやEscapeとボタンの競合で同じ卓を二度確定しない。
      replayStatus = chooseReplay(keep);
      current.close();
      renderBody();
      root.querySelector(".trpg-ending")?.setAttribute("data-details", "true");
      root.querySelector('[data-test="trpg-finish"]')?.focus({ preventScroll: true });
    };
    // ステージ縮小後も、保存・見送りのどちらにも44px以上の高さを残す。
    const touchTarget = { minHeight: "max(54px, calc(44px / var(--k, 1)))" };
    pop = modal("リプレイを保存しますか？", el("p.trpg-modal-intro", {
      text: "保存すると、この回の選択・出目・結末を本棚で見返せます。保存しなくても、本編の進行は残ります。",
    }), [
      button("保存する", "trpg-replay-save-yes", () => decide(true), { class: "primary", style: touchTarget }),
      button("保存しない", "trpg-replay-save-no", () => decide(false), { style: touchTarget }),
    ], { onDismiss: () => decide(false), skin: "trpg-save-stage" });
    if (pop) {
      pop.box.dataset.test = "trpg-replay-save-question";
      // 最後の台詞のEnterを持ち越しても、保存を確定しない。
      pop.box.focus({ preventScroll: true });
    }
  }
  // 手に入れたメモだけで、聞いた話と現場の様子を一つずつ照らし合わせる。
  function evidenceFold() {
    const { clues, asked } = session.snapshot();
    const groups = [
      { kind: "clue", label: "調査", notes: clues.map(id => session.profile.evidence[id]) },
      { kind: "talk", label: "聞き込み", notes: asked.map(id => session.profile.answers[id]) },
    ].filter(group => group.notes.length);
    if (!groups.length) return null;
    const summary = el("summary", [
      icon("notes"), el("strong", { text: groups.length > 1 ? "メモを見比べる" : "メモを見る" }),
      el("span", { text: groups.map(g => g.label + " " + g.notes.length).join(" · ") }),
    ]);
    return el("details.trpg-evidence-fold", [summary, ...groups.map(noteStrip)]);
  }
  function noteStrip({ kind, label, notes }) {
    // すべての紙を同じマスに重ね、文の長さが変わっても次の矢印が指の下から動かないようにする。
    const pages = notes.map((note, i) => el("article", { "aria-hidden": String(i !== notePage[kind]) }, [
      el("div", [el("b", { text: label + " " + (i + 1) + "/" + notes.length }), el("strong", { text: note.title })]),
      el("p", { text: note.text }),
    ]));
    const paper = el("div.trpg-note-pages", { "aria-live": "polite", "aria-atomic": "true" }, pages);
    function arrow(step) {
      if (pages.length === 1) return null;
      return el("button.trpg-note-turn", {
        type: "button", "aria-label": (step < 0 ? "前の" : "次の") + label + "メモ",
        onclick: () => {
          pages[notePage[kind]].setAttribute("aria-hidden", "true");
          notePage[kind] = (notePage[kind] + step + pages.length) % pages.length;
          pages[notePage[kind]].setAttribute("aria-hidden", "false");
          audio.play("page");
        },
      });
    }
    return el("div.trpg-note-strip", { dataset: { kind }, role: "group", "aria-label": label }, [
      arrow(-1), paper, arrow(1),
    ]);
  }
  function chooseHypothesis() {
    if (busy || overlay) return;
    let pop, fresh = false;
    const cards = el("div.trpg-choice-cards"), slot = el("span.trpg-search-slot");
    // じっくり調べる（TRF14）の結果で、違いそうな見立てに付箋が付く。付箋が付いても選ぶことはできる。
    const draw = () => {
      const search = session.snapshot().search;
      cards.dataset.fresh = String(fresh);
      cards.replaceChildren(...scenario.hypotheses.map((h, i) => {
        const art = tileStyle(atlas?.rows?.hypotheses, i), ruled = !!search?.ruled.includes(h.id);
        return el("button.trpg-button.trpg-object-choice", { type: "button",
          class: [art ? "" : "trpg-text-choice", ruled ? "trpg-hinted" : ""].filter(Boolean).join(" "),
          dataset: { test: "trpg-hypothesis-" + h.id, ruled: String(ruled) },
          "aria-label": h.label + "。" + h.description + (ruled ? "。じっくり調べた結果：違いそう" : ""),
          onclick: () => {
            if (!pop || busy) return;
            session.interpret(h.id); pop.close();
            // The table talks the guess over; a twist interrupts before the preparation when the scenario has one.
            const twistIntro = scenario.twist ? (scenario.twist.byProfile?.[session.profile.id] || scenario.twist.intro) : null;
            talk(sequence(h.discussion, twistIntro ? withCue(twistIntro, "twist") : scenario.preparation), () => renderBody());
          },
        }, [art ? el("span.trpg-object-art", { "aria-hidden": "true", style: art })
          : el("span.trpg-text-choice-mark", { "aria-hidden": "true", text: "ABC"[i] || "" }),
          el("strong.trpg-object-label", { text: h.label }), el("span.trpg-object-detail", { text: h.description }),
          ruled ? el("i.trpg-hint-mark", { "aria-hidden": "true", dataset: { test: "trpg-ruled-" + h.id }, text: "× 違いそう", title: "じっくり調べた結果" }) : null].filter(Boolean));
      }));
      const control = searchControl(search, fresh, () => { fresh = true; draw(); pop?.box.focus({ preventScroll: true }); });
      slot.replaceChildren(search ? el("div.trpg-search-summary", [
        el("span", { text: search.ruled.length ? "調査の結果 · ×は違いそうな見立て" : "調査の結果 · まだ絞り込めない" }),
        control,
      ]) : control);
    };
    draw();
    pop = modal(presentation.hypothesisTitle, el("div.trpg-hypothesis-board", [
      cards,
      evidenceFold(),
    ]), [button("調査に戻る", "trpg-hypothesis-back", () => pop.close()), slot], { wide: true, skin: "trpg-hypothesis-stage" });
  }
  /**
   * じっくり調べる（目星・TRF14）: 見立ての卓で一度だけ、自分の役の観察で 2d20。成功で2つ、ひと手間で1つ、違う見立てが分かる。
   * 振る前は札（押せる）、振った後は出目と結果の帯。決まりは「？」に書き、札には観察・回数・成功率を出す。
   */
  function searchControl(search, fresh, rolled) {
    const { seat, base } = session.searchBase(), who = sheets[seat]?.name || name(seat);
    const { experienceBonus } = session.snapshot();
    const modifiers = statLabel("eye") + " ＋" + base + (experienceBonus ? "・経験＋" + experienceBonus : "");
    if (!search) {
      const odds = rollOdds(base + experienceBonus);
      const node = button("", "trpg-search", () => {
        if (busy || disposed || session.snapshot().search) return;
        const result = session.search();
        syncResources(); keepMark(); rolled();
        // じっくり調べる、も同じ劇場で（TRF29）。下の卓はもう結果を出していて、劇場が閉じると見える。
        if (rollShow(result, { title: "じっくり調べる", who, statName: statLabel("eye"), labels: SEARCH_LABELS, onDone: () => {} })) return;
        audio.play("roll");
        const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
        clearTimeout(searchTimer);
        searchTimer = setTimeout(() => {
          searchTimer = null;
          if (disposed) return;
          audio.play(result.special === "critical" || result.special === "fumble" ? result.special : result.grade);
          if (result.special === "critical" || result.special === "fumble") stageFx(impact(root, result.special));
        }, reduced ? 0 : 820);
      }, { class: "trpg-search", title: "成功で2つ、ひと手間で1つ、違いそうな見立てが分かる",
        "aria-label": "じっくり調べる。" + who + "の" + statLabel("eye") + "で判定。一度だけ。" + CHANCE_LABEL + " 約" + passChance(odds) + "%。成功 約" + odds.success + "%で違う見立てが2つ、ひと手間 約" + odds.mixed + "%で1つ分かる。" + modifiers });
      node.append(el("strong", { text: "じっくり調べる", "aria-hidden": "true" }), el("small", { "aria-hidden": "true" }, [
        modifiers + (experienceBonus ? " · " : " · 1回 · "),
        el("span", { text: CHANCE_LABEL + " 約" + passChance(odds) + "%", style: { whiteSpace: "nowrap" } }),
      ]));
      return node;
    }
    const label = search.special === "critical" ? SPECIALS.critical : search.special === "fumble" ? SPECIALS.fumble : SEARCH_LABELS[search.grade];
    return el("p.trpg-search-result", { role: "status", dataset: { test: "trpg-search-result", grade: search.grade, special: search.special || "", fresh: String(fresh) },
      "aria-label": "じっくり調べた。出目 " + search.dice.join(" と ") + "、" + modifiers + "、合計 " + search.total + "。" + label
        + "。" + (search.ruled.length ? "違いそうな見立てが" + search.ruled.length + "つ分かった" : "決め手は見つからなかった") }, [
      el("span.trpg-search-die", { text: String(search.dice[0]), "aria-hidden": "true" }), el("span.trpg-search-die", { text: String(search.dice[1]), "aria-hidden": "true" }),
      el("span.trpg-search-sum", { text: "＋" + search.bonus + " ＝ " + search.total, "aria-hidden": "true" }),
      el("strong", { text: label, "aria-hidden": "true" }),
      el("small", { text: search.ruled.length ? "× " + search.ruled.length + "つ" : "決め手なし", "aria-hidden": "true" }),
    ]);
  }
  /**
   * ダイス劇場（TRF29）: 振った瞬間から評価が出るまでを画面いっぱいで見せる。出目・合計・評価は決まった値を渡すだけ。
   * 評価の音と光は、劇場の中で評価が出た瞬間（飛ばした時は閉じる時）に一度だけ。演出しない環境（動きを減らす設定・簡易DOM）では null。
   */
  /**
   * スキル（助力・振り直し）を、卓の窓ではなくダイス劇場の中で選ばせるか（VPG29。2026-11-27 オーナー決定で横の本編も既定でこの形）。
   * 劇場を出せない時（動きを減らす設定・単体試験の簡易DOM）は、今までどおり窓で選ぶ。
   */
  function skillsInShow() {
    return rollShowReady(root);
  }
  function rollShow(result, { title, who = "", statName = "", thrown = null, labels = LABELS, skill = null, rerollHint = "", seamless = false, keepUp = false, onDone }) {
    if (!overlay) return null;
    const special = result.special === "critical" || result.special === "fumble" ? result.special : "";
    const near = nearMissOf(result);
    const changed = rerollChange(result);
    activeRollShow = playRollShow(overlay, {
      title, who, rule: DICE.success + "以上で成功", dice: result.dice, thrown, bonus: result.bonus, bonusLabel: result.bonus === result.base && statName ? statName : "補正",
      total: result.total, goal: DICE.success, mixed: DICE.mixed, grade: result.grade, special: result.special || "",
      sound: kind => { if (!disposed) audio.play(kind); },
      skill, rerollHint, seamless, keepUp,
      // 劇場の中でスキルを選ぶ時は、補正の丸に何が足されたかも書く（VPG30。「振り直す？」の式と同じ内訳）
      bonusParts: skillsInShow() ? resultBonusParts(result) : null,
      label: special ? SPECIALS[special] : labels[result.grade] + (result.grade === "success" && !labels[result.grade].endsWith("！") ? "！" : ""),
      sub: special === "critical" ? "20の目 · 必ず成功" : result.special === "double" ? SPECIALS.double : near ? "あと" + near + "……！" : changed,
      onVerdict: () => {
        if (disposed) return;
        audio.play(special || result.grade);
        if (special) stageFx(impact(root, special));
      },
      onDone: () => {
        activeRollShow = null;
        if (!disposed) onDone();
      },
    });
    return activeRollShow;
  }
  /** 出た判定の補正の内訳（能力・助力・勢い・見立て）。session の bonus と同じ足し方（VPG30）。 */
  function resultBonusParts(result) {
    return [result.stat ? statLabel(result.stat) + "＋" + result.base : result.base ? "能力＋" + result.base : null,
      result.experienceBonus ? "経験＋" + result.experienceBonus : null,
      result.setupBonus ? "段取り＋" + result.setupBonus : null,
      result.helper ? "助力＋" + DICE.support : null,
      result.momentum ? "勢い＋" + result.momentum * DICE.momentum : null,
      result.hypothesisBonus ? "見立て＋" + result.hypothesisBonus : null].filter(Boolean);
  }
  /** 劇場の中で振り直しを選ぶ（VPG29）。押すと、その1個だけを劇場で投げ直す。「このまま続ける」で結果の窓へ。 */
  function offerReroll(pop, body) {
    if (disposed) return;
    const result = session.checkResult(), actor = session.rerollActor, copy = showCopy(result);
    const fumble = result.special === "fumble", targets = session.rerollTargets();
    // 小さい目だけを振る。ゾロ目でも残る目は同じなので、分布は共通。
    const odds = rerollOdds(result.dice, result.bonus, targets[0]);
    activeRollChoice = showRollChoice(overlay, {
      title: copy.title, who: copy.who, goal: DICE.success, dice: result.dice, total: result.total, bonus: result.bonus, bonusParts: resultBonusParts(result),
      label: fumble ? SPECIALS.fumble : LABELS[result.grade], tone: fumble ? "fumble" : result.grade,
      prompt: "振り直す？", forecast: odds, targets, target: rerollTarget(result.dice, result.bonus, targets[0]),
      teamwork: session.snapshot().teamwork,
      choices: targets.map(i => ({ face: roleFace(seatOf(actor), actor), owner: skillOwnerName(actor), name: cast[actor].ability,
        text: (i + 1) + "個目（" + result.dice[i] + "）を振り直す", odds: rerollText(odds, result.grade), test: "trpg-show-reroll-" + i })),
      keep: { text: "このまま続ける", test: "trpg-show-keep", pressure: pressureChange(result.grade) },
      onPick: choice => {
        activeRollChoice = null;
        if (disposed) return;
        const i = targets[choice];
        if (!session.rerollTargets().includes(i)) { showRollResult(pop, body, null, true); return; }
        const again = session.reroll(i);
        syncResources();
        if (rollShow(again, { ...showCopy(again), rerollHint: "", thrown: i, seamless: true,
          skill: skillOf(actor, "reroll", (i + 1) + "個目のサイコロを振り直す"), onDone: () => showRollResult(pop, body, i, true) })) return;
        audio.play("rethrow");
        showRollResult(pop, body, i);
      },
      onKeep: () => { activeRollChoice = null; if (!disposed) showRollResult(pop, body, null, true); },
    });
  }
  /** 判定の卓の題と、動く役（劇場の見出し）。仲間のスキルを使った判定は、そのカットインも。振り直せる時は、その知らせも。 */
  function showCopy(result) {
    const pc = sheets[result.sheet], actor = session.rerollActor;
    const canReroll = cast[actor] && session.rerollTargets().length;
    return { title: scenario.checks[result.kind].title, who: pc?.name || (result.actor && cast[result.actor] ? name(result.actor) : ""), statName: result.stat ? statLabel(result.stat) : "",
      skill: result.helper && cast[result.helper] ? skillOf(result.helper, "support", "＋" + DICE.support + "  成功しやすくなる") : null,
      rerollHint: canReroll ? skillLabel(actor) + " · 連携札1枚" : "" };
  }
  function skillOwnerName(id) {
    return pcOf(id)?.name || name(id);
  }
  function skillLabel(id) {
    return skillOwnerName(id) + "の「" + cast[id].ability + "」";
  }
  /** スキルのカットインに出す、使った人と技（TRF31）。 */
  function skillOf(id, kind, effect) {
    return { kind, who: skillOwnerName(id), name: cast[id].ability, effect, face: roleFace(seatOf(id), id) };
  }
  // The die travels and casts its shadow; the body inside spins, so the shadow stays on the felt.
  function die(value, rolling = false) {
    const node = el("div.trpg-die.trpg-d20", { class: rolling ? "rolling" : "", role: "img", "aria-label": "20面ダイス " + value },
      el("span.trpg-die-body", { "aria-hidden": "true",
        html: '<svg viewBox="0 0 100 100" aria-hidden="true" focusable="false"><polygon points="50,2 95,26 95,74 50,98 5,74 5,26"/><path d="M50 2 25 68 75 68 50 2M5 26 25 68 5 74M95 26 75 68 95 74M50 98 25 68M50 98 75 68M5 26 50 2 95 26"/></svg>' },
        el("span.trpg-d20-value", { text: String(value), "aria-hidden": "true" })));
    // 止まっているダイスは、劇場と同じ立体の絵（TRF36）。数字の要素は残す（読み上げの値・テスト・描けない時の表示）。
    if (!rolling) {
      const canvas = el("canvas.trpg-die-3d", { "aria-hidden": "true" }), d3 = createD20(canvas);
      if (d3) {
        d3.resize(150, 2);
        d3.draw(restPose(value));
        node.querySelector(".trpg-die-body").append(canvas);
        node.dataset.render = "3d";
      }
    }
    return node;
  }
  function showFace(node, value) {
    node.setAttribute("aria-label", "20面ダイス " + value);
    node.querySelector(".trpg-d20-value").textContent = String(value);
  }
  /** The declared PC and stat, shown wherever a roll is explained. */
  function actorPanel(approach, { compact = false } = {}) {
    if (!approach) return null;
    const pc = sheets[approach.sheet || approach.actor], actor = approach.actor;
    const rating = pc?.stats?.[approach.stat];
    return el("div.trpg-roll-actor", { dataset: { test: "trpg-roll-actor", actor, npc: String(!!approach.npc) } }, [
      el("span.trpg-roll-actor-face", { "aria-hidden": "true" }, pcFace(approach.sheet || approach.actor, actor)),
      el("span.trpg-roll-actor-copy", [
        el("small", { text: (approach.npc ? GM_TITLE : name(actor)) + " · " + (pc?.name || "") }),
        el("strong", { text: pcText(approach.label) }),
        compact ? null : el("span.trpg-roll-actor-stat", { text: statLabel(approach.stat) + " ＋" + (Number.isInteger(rating) ? rating : DICE.base) }),
      ].filter(Boolean)),
    ]);
  }
  /** 聞き込みの案内文は「二つまで」と書いてある。最初の判定の成功で1つ増えた夜は、その数だけ読み替える（TRF02）。 */
  function interviewCopy(text) {
    const base = scenario.interview?.picks || 2, picks = session.interviewPicks(), kanji = ["", "一", "二", "三", "四", "五"];
    return picks === base || !kanji[base] || !kanji[picks] ? text || "" : String(text || "").replace(kanji[base] + "つ", kanji[picks] + "つ");
  }
  /** 見込みに入っている補正の内訳（能力・選んだ助力・勢い）。checkForecast の baseBonus と同じ足し方。 */
  function bonusParts(predicted, approach, supported = false) {
    return [(approach ? statLabel(approach.stat) : "基本") + "＋" + predicted.base,
      predicted.experienceBonus ? "経験＋" + predicted.experienceBonus : null, supported ? "助力＋" + DICE.support : null,
      predicted.setupBonus ? "段取り＋" + predicted.setupBonus : null,
      predicted.momentum ? "勢い＋" + predicted.momentum * DICE.momentum : null].filter(Boolean);
  }
  /** The GM names the stake before the dice (TRF02): what a success on this check buys. */
  function checkStake(kind) {
    const tactic = kind === "twist" ? tacticStakeOf(scenario, session.snapshot().plan) : null;
    if (tactic) {
      const stake = presentation.fields[tactic.hintField] + "のヒント";
      return { stake, long: "成功すると、" + stake + "が得られる", tactic };
    }
    const prize = STAKES[rewardKindOf(scenario, kind)];
    return prize ? { ...prize, stake: scenario.checks[kind].stake || prize.stake } : null;
  }
  function stakeLine(kind) {
    const prize = checkStake(kind);
    if (!prize) return null;
    return el("p.trpg-stake", { dataset: { test: "trpg-stake", kind }, title: prize.long, "aria-label": prize.long }, [
      el("b", { text: "成功で", "aria-hidden": "true" }), el("span", { text: prize.stake, "aria-hidden": "true" }),
    ]);
  }
  /** A real table asks who acts and how before any die is touched. */
  function openDeclaration(kind) {
    if (busy || overlay || session.snapshot().pending) return;
    const approaches = approachesOf(scenario, kind);
    if (!approaches.length) { openCheck(kind); return; }
    const check = scenario.checks[kind], state = session.snapshot();
    let pop;
    // Beginners can follow the "おすすめ" mark: the approach with the best odds (the first one on a tie).
    // 仲間のスキル（助力・連携札1枚）をこの判定で使える時は、付けた時の見込みも札に並べる（2026-11-27 オーナー「補正で増えるパーセントも込みに」）。
    // 数字は助力を付けた時と同じ checkForecast から取る。付けるかどうかは、振った時に劇場の中で選ぶ（劇場を出せない時は判定の窓。ここでは見せるだけ）。
    const aidReady = !!(check.helper && !state.used[check.helper] && state.teamwork > 0);
    const choices = approaches.map(approach => ({
      approach, forecast: checkForecast(scenario, state, kind, { approach: approach.id, sheets }),
      aided: aidReady ? checkForecast(scenario, state, kind, { approach: approach.id, sheets, support: true }) : null,
    }));
    const best = choices.reduce((best, choice) => choice.forecast.odds.success > best.forecast.odds.success ? choice : best);
    const cards = choices.map(({ approach, forecast, aided }) => {
      const pc = sheets[approach.sheet || approach.actor];
      const { base, odds, bestOdds, potentialBonus } = forecast;
      const labels = declarationChanceLabels(forecast);
      const setup = setupFor(scenario, state.plan, kind, approach);
      const setupLabel = setup ? "段取り＋" + setup.bonus : "";
      const prizeOdds = el("em.trpg-choice-prize", { "aria-hidden": "true",
        text: (kind === "listen" && scenario.interview ? "質問＋1の確率　" : "成功 ") + "約" + chanceRange(forecast, "success"),
      });
      const recommended = approach === best.approach;
      const tied = !recommended && odds.success === best.forecast.odds.success;
      const showBesideName = !!(labels.insight || aided);
      const first = !state.acted[approach.actor] && !approach.npc && state.heat < HEAT.max;
      return el("button.trpg-button.trpg-approach", { type: "button", dataset: { test: "trpg-approach-" + approach.id, actor: approach.actor, best: String(recommended) },
        title: pcText(approach.detail),
        "aria-label": pcText(approach.label) + "。" + pcText(approach.detail) + "。" + (approach.npc ? "GMが演じる" : name(approach.actor) + "の") + (pc?.name || "") + "、" + statLabel(approach.stat) + "＋" + base + "。" + (setup ? setupLabel + "。" : "") + labels.success + "。内訳は成功 約" + odds.success + "%、ひと手間 約" + odds.mixed + "%"
          + (potentialBonus ? "。" + labels.insight + "。内訳は成功 約" + bestOdds.success + "%、ひと手間 約" + bestOdds.mixed + "%" : "")
          + (aided ? "。" + skillOwnerName(check.helper) + "の助力で成功 約" + chanceRange(aided, "success") + "、" + CHANCE_LABEL + " 約" + chanceRange(aided) : "")
          + (recommended ? "。おすすめ" : tied ? "。おすすめと同じ成功率" : "") + (first ? "。この役の初めての見せ場で盛り上がり＋1" : ""),
        onclick: () => {
          if (!pop || busy) return;
          pop.close();
          talk(sequence(setup?.dialogue, approach.declare), () => { renderBody(); openCheck(kind, approach.id); });
        },
      }, [
        el("span.trpg-approach-face", { "aria-hidden": "true", dataset: { costume: String(hasFigure(approach.sheet || approach.actor, approach.actor)) } }, pcFigure(approach.sheet || approach.actor, approach.actor)),
        el("span.trpg-approach-copy", [
          el("small", [(approach.npc ? GM_TITLE : name(approach.actor)) + " · " + (pc?.name || ""),
            showBesideName ? prizeOdds : null]),
          el("strong", [pcText(approach.label), setup ? el("b.trpg-setup", { text: setupLabel }) : null]),
        ]),
        el("span.trpg-approach-meta", [
          el("b", { text: statLabel(approach.stat) + " ＋" + base, dataset: { stat: approach.stat } }),
          // 金の成功だけがごほうびを得る確率。的中の行がある場合は役名の隣に範囲を表示する。
          el("span.trpg-odds-bar", { "aria-hidden": "true", dataset: { test: "trpg-approach-odds" }, style: { "--success": odds.success + "%", "--mixed": odds.mixed + "%" } }),
          el("small", { text: labels.success, dataset: { test: "trpg-choice-success" } }),
          showBesideName ? null : prizeOdds,
          labels.insight ? el("small", { text: labels.insight, dataset: { test: "trpg-choice-insight" } }) : null,
          aided ? el("small.trpg-choice-aid", { text: "助力で成功 約" + chanceRange(aided, "success"), title: skillLabel(check.helper) + "（連携札1枚）で" + CHANCE_LABEL + " 約" + chanceRange(aided), dataset: { test: "trpg-choice-aid" } }) : null,
          recommended || tied ? el("i.trpg-approach-best", { text: tied ? "同率" : "おすすめ", title: tied ? "おすすめと同じ成功率" : "いちばん成功しやすい",
            dataset: { test: tied ? "trpg-approach-tie" : "trpg-approach-best" } }) : null,
          first ? el("i.trpg-approach-first", { text: "🔥＋1", title: "この役が初めて前に出る。盛り上がり＋1" }) : null,
        ].filter(Boolean)),
      ]);
    });
    // 札の見込みの数字には、どの札にも同じく入る勢いが含まれている。札の能力の数字だけでは分からないので、題の行に書き添える（#3199）。
    const shared = choices[0].forecast;
    const included = [shared.experienceBonus ? "経験＋" + shared.experienceBonus + "込み" : null,
      shared.momentum ? "勢い＋" + shared.momentum * DICE.momentum + "込み" : null,
      shared.potentialBonus ? "見立て的中で＋" + shared.potentialBonus : null].filter(Boolean);
    pop = modal(presentation.declareTitle || "どうする？", el("div.trpg-declare-board", [
      el("div.trpg-declare-prompt", [el("strong", { text: check.title }), stakeLine(kind),
        helpToggle("宣言のしかた", "trpg-declare-help", [
          el("span", { text: presentation.declareHint || "" }),
          el("span.trpg-declare-rule", { text: presentation.target || ("目標値" + DICE.success) }),
          el("span.trpg-declare-rule", { text: "20の目が出たらクリティカル。必ず成功" }),
          el("span", { text: "札の下の帯は見込みを表す。金は成功、緑はひと手間。ごほうびは金の成功だけ。「同率」はおすすめと同じ成功率。「🔥＋1」は初めての見せ場。選ぶと盛り上がりが1上がる。" }),
          ...(STAKES[rewardKindOf(scenario, kind)] ? [el("span", { text: "「成功で ○○」は、成功した時のごほうび。" + STAKES[rewardKindOf(scenario, kind)].long + "。" })] : []),
        ]),
        included.length ? el("small.trpg-declare-included", { text: included.join("・"), dataset: { test: "trpg-declare-included" } }) : null,
      ].filter(Boolean)),
      el("div.trpg-approach-list", cards),
    ]), [button("卓に戻る", "trpg-declare-back", () => pop.close())], { wide: true, skin: "trpg-declare-stage" });
  }
  function openCheck(kind, approachId = null) {
    if (busy || overlay || session.snapshot().pending) return;
    const check = scenario.checks[kind], helper = check.helper || null;
    const declared = approachBase(scenario, kind, approachId, sheets).approach;
    const body = el("div", [el("p.trpg-roll-instruction", { text: DICE.success + "以上で成功" }), stakeLine(kind), actorPanel(declared), el("div.trpg-roll-scene",
      el("div.trpg-dice-row", [die(1), die(1), el("span.trpg-dice-bonus", { text: "＋" + DICE.base, dataset: { test: "trpg-bonus" } })]))].filter(Boolean));
    const forecast = el("div.trpg-forecast", { dataset: { test: "trpg-forecast" }, "aria-live": "polite" });
    // 成功と、ひと手間を含む見込みを、詳細を開かなくても補正込みで並べる（#3199）。数字は詳細の見通しと同じ checkForecast から取り、
    // 助力を付け外しすると一緒に変わる。見立ての正誤は振るまで分からないので、合っていた場合は「〜」の上限にだけ入れる。
    const chance = el("p.trpg-roll-chance", { dataset: { test: "trpg-roll-chance" }, "aria-live": "polite" });
    body.append(chance);
    function updateForecast() {
      const predicted = checkForecast(scenario, session.snapshot(), kind, { support: !!support?.checked, approach: declared?.id || null, sheets });
      body.querySelector(".trpg-dice-bonus").textContent = "＋" + predicted.baseBonus;
      // 助力を切り替えても、選択中の成功率ともう一方を同じ位置で比較できる。
      const comparison = support && !aidInShow ? checkForecast(scenario, session.snapshot(), kind, { support: !support.checked, approach: declared?.id || null, sheets }) : null;
      chance.replaceChildren(...[el("strong.trpg-chance-pair", [
        el("span", [el("b", { text: "成功" }), "約" + chanceRange(predicted, "success")]),
        el("span", [el("b", { text: CHANCE_LABEL }), "約" + chanceRange(predicted)]),
      ]),
        el("small", { text: bonusParts(predicted, declared, !!support?.checked).join("・") + " 込み"
          + (predicted.potentialBonus ? "（見立てが合えば＋" + predicted.potentialBonus + "）" : "") }),
        comparison ? el("small.trpg-roll-chance-aid", { dataset: { test: "trpg-roll-chance-aid", active: String(support.checked) } }, [
          el("span", { text: (support.checked ? "助力なし" : "助力あり") + "　成功 約" + chanceRange(comparison, "success") }),
          el("span", { text: "成功＋ひと手間 約" + chanceRange(comparison) }),
        ]) : null].filter(Boolean));
      forecast.replaceChildren(el("div.trpg-forecast-head", [
        el("strong", { text: "この判定の見通し" }), el("small", { text: "2d20 ＋ " + bonusParts(predicted, declared, !!support?.checked).join("・") }),
      ]), el("div.trpg-odds", [
        ["success", "30以上", "うまくいく"], ["mixed", "19〜29", "ひと手間"], ["trouble", "18以下", "思わぬ出来事"],
      ].map(([grade, threshold, label]) => el("div", { dataset: { grade } }, [
        el("strong", { text: "約" + chanceRange(predicted, grade),
          dataset: { test: "trpg-odds-" + grade } }),
        el("span", { text: label }), el("small", { text: threshold }),
      ]))), el("p", { text: predicted.potentialBonus
        ? "見立てが合っていれば、さらに＋" + predicted.potentialBonus + "。正誤は振ったあとに分かります。"
        : "20の目が出たら必ず成功（クリティカル）。どの出目でも物語は続きます。" }));
    }
    const state = session.snapshot();
    const support = helper && !state.used[helper] && state.teamwork > 0
      ? el("input", { type: "checkbox", dataset: { test: "trpg-support-" + helper } }) : null;
    // 劇場の中で選ぶ時（VPG29）は、窓に助力の札を出さない（振ると、劇場の幕の上で「使う／使わずに振る」を選ぶ）
    const aidInShow = !!support && skillsInShow();
    if (support) images.load(SKILL_LOGO);
    if (support && !aidInShow) {
      body.append(el("label.trpg-aid", [support, seatMark(helper),
        el("span.trpg-aid-art", { "aria-hidden": "true" }, roleFace(seatOf(helper), helper)), el("span", [
          el("strong", { text: skillLabel(helper) }),
          el("small", { text: "＋" + DICE.support + " · 連携札1枚（" + state.teamwork + " → " + (state.teamwork - 1) + "枚）" }),
        ])]));
    }
    if (support) support.addEventListener("change", () => { if (support.checked) audio.play("card"); updateForecast(); });
    if (helper && !support) {
      const status = state.used[helper] ? "のスキルは使用済み" : "の助力は使えない";
      const cards = state.teamwork === 0 ? "（連携札0枚）" : "";
      body.append(el("strong.trpg-aid-spent", { text: skillOwnerName(helper) + status + cards }));
    }
    body.append(el("details.trpg-roll-details", { dataset: { test: "trpg-roll-details" } }, [
      el("summary", { text: "判定の詳細", dataset: { test: "trpg-details-toggle" } }),
      el("p", { text: check.hint }), forecast,
    ])); updateForecast();
    let pop, asking = false;
    const roll = button(aidInShow ? "助力を選んで振る" : "サイコロを振る", "trpg-roll", () => {
      if (session.snapshot().pending || asking) return;
      // 劇場の中で助力を選ぶ（VPG29）: 投げる前に、劇場の幕の上で「使う／使わずに振る」。見込みは窓と同じ checkForecast
      if (aidInShow && !support.checked && skillsInShow()) {
        asking = true;
        roll.disabled = true;
        modalCloser = null;
        pop.box.querySelectorAll("input,button").forEach(n => { n.disabled = true; });
        const forecastOf = aid => checkForecast(scenario, session.snapshot(), kind, { support: aid, approach: declared?.id || null, sheets });
        const plain = forecastOf(false), aided = forecastOf(true);
        const pc = declared ? sheets[declared.sheet || declared.actor] : null;
        activeRollChoice = showRollChoice(overlay, {
          title: check.title, who: pc?.name || (declared?.actor && cast[declared.actor] ? name(declared.actor) : ""), goal: DICE.success,
          prompt: "スキルを使う？", teamwork: state.teamwork,
          choices: [{ face: roleFace(seatOf(helper), helper), owner: skillOwnerName(helper), name: cast[helper].ability,
            success: "成功 約" + chanceRange(plain, "success") + " → " + chanceRange(aided, "success"),
            text: "＋" + DICE.support + " · 連携札1枚", odds: CHANCE_LABEL + " 約" + chanceRange(plain) + " → " + chanceRange(aided), test: "trpg-show-support" }],
          keep: { text: "使わずに振る", success: "成功 約" + chanceRange(plain, "success"),
            total: CHANCE_LABEL, odds: "（約" + chanceRange(plain) + "）", test: "trpg-show-nosupport" },
          onPick: () => { activeRollChoice = null; support.checked = true; audio.play("card"); throwDice(true); },
          onKeep: () => { activeRollChoice = null; throwDice(true); },
        });
        return;
      }
      throwDice(false);
    }, { class: "primary" });
    function throwDice(seamless) {
      asking = false;
      if (disposed || session.snapshot().pending) return;
      const result = session.beginCheck(kind, { support: !!support?.checked, approach: declared?.id || null });
      syncResources();
      pop.box.dataset.rollState = "rolling";
      roll.disabled = true;
      modalCloser = null;
      pop.box.querySelectorAll("input,button").forEach(n => { n.disabled = true; });
      pop.box.focus({ preventScroll: true });
      settleGuard = false;
      // 画面いっぱいの劇場で見せられる時は、卓の窓は結果が出るまで下で待つ（TRF29）。音は劇場が着地に合わせて鳴らす。
      // 劇場の中で選ぶ時（VPG29）は、振り直せる出目なら劇場を閉じずに、そのまま劇場の中で振り直しを選ばせる。
      const offer = skillsInShow() && cast[session.rerollActor] && session.rerollTargets().length > 0;
      if (rollShow(result, { ...showCopy(result), seamless, ...(offer ? { rerollHint: "", keepUp: true } : {}),
        onDone: () => offer ? offerReroll(pop, body) : showRollResult(pop, body, null, true) })) return;
      const thrown = [die(1, true), die(1, true)];
      thrown.forEach((node, i) => { node.dataset.throw = "ab"[i]; });
      body.querySelector(".trpg-dice-row").replaceChildren(...thrown, el("span.trpg-dice-bonus", { text: "＋" + result.bonus }));
      audio.play("roll");
      const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (!reduced) {
        // Faces tumble while the dice are in the air, then each stops on its real value as it lands.
        const started = Date.now(), landing = [780, 850];
        rollTicker = setInterval(() => {
          const t = Date.now() - started;
          thrown.forEach((node, i) => showFace(node, t >= landing[i] ? result.dice[i] : Math.floor(Math.random() * DICE.sides) + 1));
        }, 70);
      }
      timer = setTimeout(() => {
        timer = null; clearInterval(rollTicker); rollTicker = null;
        if (!disposed) showRollResult(pop, body);
      }, reduced ? 40 : 1050);
    }
    pop = modal(check.title, body, [button("卓に戻る", "trpg-check-back", () => pop.close()), roll], { skin: "trpg-roll-stage" });
    // スマホでは判定の決まりの一文を題の行の右へ出す（本文の一文は隠す）。右の列でスキルの札を押し下げないため（TRF03）。
    pop.box.querySelector("h2").append(el("small.trpg-roll-rule", { text: DICE.success + "以上で成功" }));
    pop.box.append(el("div.trpg-spare-kit", { "aria-hidden": "true", role: "presentation" }));
  }
  function pressureChange(grade) {
    if (!session.rules.inspectionPressure) return null;
    const from = session.snapshot().pressure, to = session.pressureAfter(grade), max = session.rules.pressureMax;
    const range = (from === to ? "" : from + " → ") + to + "/" + max;
    return { full: String(to === max), text: RISK + " " + range + (to === max ? "（上限）" : from === to ? "（変化なし）" : "") };
  }
  function showRollResult(pop, body, rerolledDie = null, shown = false) {
    const result = session.checkResult();
    syncResources();
    pop.box.dataset.rollState = "settled";
    // 劇場で出目も評価も見せた後は、卓の上でダイスの着地・合計の出方・音・衝撃を繰り返さない（粒の余韻だけ残す）。
    if (shown) pop.box.dataset.shown = "true"; else delete pop.box.dataset.shown;
    pop.box.dataset.grade = result.grade;
    const prize = checkStake(result.kind);
    const change = rerollChange(result);
    const direction = change ? String(Math.sign(result.dice[result.rerollIndex] - result.previousFace)) : "";
    const setback = prize?.tactic?.outcomes[result.grade];
    const near = nearMissOf(result);
    // 宣言した本人と行動を結果の窓にも残す。振り直しても同じ役を使う。
    const actor = approachesOf(scenario, result.kind).find(a => a.id === result.approach);
    body.replaceChildren(
      ...(actor ? [actorPanel(actor, { compact: true })] : []),
      el("div.trpg-roll-scene", el("div.trpg-dice-row", [die(result.dice[0]), die(result.dice[1]), el("span.trpg-dice-bonus", { text: "＋" + result.bonus })])),
      el("div.trpg-dice-total", { role: "status", dataset: { test: "trpg-roll-total", grade: result.grade } }, [
        el("small.trpg-roll-equation", { text: result.dice[0] + " ＋ " + result.dice[1] + " ＋ 補正" + result.bonus + " ＝" }),
        el("strong", { text: "合計 " + result.total }), el("span.trpg-dice-grade", { text: LABELS[result.grade] }),
        shown && change ? el("span.trpg-roll-change", { dataset: { change: direction },
          text: (result.rerollIndex + 1) + "個目の振り直し　" + change }) : null,
        near ? el("em.trpg-dice-near", { dataset: { test: "trpg-roll-near" }, text: "あと" + near + "……！" }) : null,
      ].filter(Boolean)),
      rollGauge(result),
    );
    if (!shown && (result.special === "critical" || result.special === "fumble")) stageFx(impact(root, result.special));
    pop.box.dataset.special = result.special || "";
    if (result.special) body.append(el("p.trpg-roll-special", { dataset: { test: "trpg-roll-special", special: result.special } }, [
      el("strong", { text: SPECIALS[result.special] }),
      result.special === "critical" && session.snapshot().teamwork < 2 ? el("span", { text: "連携札 ＋1" }) : null,
    ].filter(Boolean)));
    if (result.grade === "success" && prize) body.append(el("p.trpg-roll-reward", { dataset: { test: "trpg-roll-reward", kind: rewardKindOf(scenario, result.kind) }, title: prize.long },
      [el("b", { text: "ごほうび" }), el("span", { text: prize.stake })]));
    // 補正の内訳（誰が・勢い・助力・振り直し）は1行に並べる。縦に積むと振り直しの札が卓の外へ押し出される。
    const receipts = el("div.trpg-roll-receipts");
    body.append(receipts);
    if (setback) receipts.append(el("p.trpg-ability-receipt.trpg-roll-consequence", { dataset: { test: "trpg-tactic-outcome" }, text: setback.summary }));
    if (result.approach) {
      const pc = sheets[result.sheet], actorText = (result.actor && cast[result.actor] ? name(result.actor) : GM_TITLE) + (pc ? "の" + pc.name : "");
      receipts.append(el("p.trpg-ability-receipt.trpg-actor-receipt", { dataset: { test: "trpg-actor-receipt" }, title: actorText },
        [(pc?.name || actorText) + " · " + statLabel(result.stat) + " ＋" + result.base]));
    }
    if (result.experienceBonus) receipts.append(el("p.trpg-ability-receipt", { text: "経験 ＋" + result.experienceBonus }));
    if (result.setupBonus) receipts.append(el("p.trpg-ability-receipt", { text: "段取り ＋" + result.setupBonus }));
    if (result.momentum) receipts.append(el("p.trpg-ability-receipt.trpg-momentum-receipt", { text: "勢い ＋" + result.momentum * DICE.momentum }));
    if (result.helper) receipts.append(el("p.trpg-ability-receipt", { dataset: { test: "trpg-helper-receipt" } },
      [seatMark(result.helper), skillOwnerName(result.helper) + " ＋" + DICE.support]));
    if (result.rerolled) {
      receipts.append(el("p.trpg-ability-receipt", { dataset: { test: "trpg-reroll-receipt" } },
        [seatMark(session.rerollActor), skillOwnerName(session.rerollActor) + "の振り直し"]));
      if (rerolledDie !== null) {
        const target = body.querySelectorAll(".trpg-die")[rerolledDie];
        target.classList.add("rethrown");
        const marked = el("div.trpg-rerolled-die");
        target.replaceWith(marked);
        marked.append(target, el("span.trpg-reroll-stamp", {
          dataset: { change: direction },
          "aria-label": "振り直し前は" + result.previousFace + "、振り直し後は" + result.dice[rerolledDie],
          text: change,
        }));
      }
    }
    const oldFx = pop.box.querySelector(".trpg-roll-fx"); oldFx?.remove();
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!reduced) {
      const fx = el("div.trpg-roll-fx", { "aria-hidden": "true" }, Array.from({ length: result.grade === "success" ? 22 : 10 }, (_, i) =>
        el("i", { style: { "--angle": i * 137.5 + "deg", "--distance": 90 + i % 5 * 22 + "px", "--delay": i % 3 * 20 + "ms" } })));
      pop.box.append(fx);
    }
    // クリティカル（20の目）とファンブル（1の目で思わぬ出来事）は専用のジングル。
    if (!shown) audio.play(result.special === "critical" || result.special === "fumble" ? result.special : result.grade);
    if (result.hypothesisBonus) receipts.append(el("p.trpg-ability-receipt.trpg-roll-insight", { text: "見立て的中 ＋" + result.hypothesisBonus }));
    const risk = pressureChange(result.grade);
    if (risk) body.append(el("p.trpg-pressure-change", { dataset: { full: risk.full }, text: risk.text }));
    // 振り直しは、成功しなかった出目（ひと手間・思わぬ出来事）にだけ出す。成功とクリティカルには出さない（2026-11-27 オーナー決定。劇場・縦と同じ）。
    // 使えない時も何も出さない（決まりは「？」に）。劇場の中で選んだ時は、窓には出さない。
    const targets = session.rerollTargets();
    if (targets.length && !(shown && skillsInShow())) {
      images.load(SKILL_LOGO);
      const odds = rerollOdds(result.dice, result.bonus, targets[0]);
      const target = rerollTarget(result.dice, result.bonus, targets[0]), cards = session.snapshot().teamwork;
      body.append(el("p.trpg-roll-trump", { text: skillLabel(session.rerollActor) + " · 連携札1枚" }),
        el("p.trpg-reroll-odds", [
          el("span", { text: (target === DICE.sides ? "20で成功 " : target + "以上で成功 ") + odds.success + "%" }),
          el("span", { text: "ひと手間 " + odds.mixed + "%" }),
          el("span", { text: "思わぬ出来事 " + odds.trouble + "%" }),
        ]));
      body.append(el("div.trpg-rerolls", targets.map(i => {
        const node = button("", "trpg-reroll-" + i, () => {
          if (settleGuard || !session.rerollTargets().includes(i)) return;
          // 振り直しも劇場で: 選んだ1個だけがもう一度投げ込まれ、合計と評価が出直す。その間、卓の札は押せない。
          const again = session.reroll(i);
          if (rollShow(again, { ...showCopy(again), thrown: i, skill: skillOf(session.rerollActor, "reroll", (i + 1) + "個目のサイコロを振り直す"), onDone: () => showRollResult(pop, body, i, true) })) {
            syncResources();
            pop.box.dataset.rollState = "rolling";
            // 使ったスキルの札はその場で片付ける（二度押しで二度振らない）。「物語を続ける」は、結果が出直してから置き直す。
            body.querySelectorAll(".trpg-rerolls, .trpg-roll-trump, .trpg-reroll-odds").forEach(n => n.remove());
            pop.box.querySelector(".trpg-modal-actions").replaceChildren();
            pop.box.focus({ preventScroll: true });
            return;
          }
          audio.play("rethrow");
          showRollResult(pop, body, i);
        }, { class: "trpg-reroll-choice" });
        node.append(
          seatMark(session.rerollActor),
          el("strong", { text: (i + 1) + "個目（" + result.dice[i] + "）を振り直す" }),
          el("small", { text: rerollText(odds, result.grade) + "　札 " + cards + " → " + (cards - 1) + "枚" }),
        );
        return node;
      })));
    }
    const actions = pop.box.querySelector(".trpg-modal-actions");
    actions.replaceChildren(button("物語を続ける", "trpg-settle", () => {
      if (settleGuard || disposed) return;
      settleGuard = true;
      const settled = session.settleCheck(); pop.close();
      const continuation = () => {
        if (settled.kind === "listen") {
          renderBody(); idle(scenario.interview ? interviewCopy(presentation.interviewIdle) || presentation.exploreIdle : presentation.exploreIdle);
        } else if (settled.kind === "twist") {
          talk(scenario.preparation, () => renderBody());
        } else if (settled.kind === "prepare") {
          talk(scenario.serving, () => renderBody());
        } else {
          const result = session.result(), ending = scenario.endings[result.ending];
          // A companion who brought a role against type (S17) says one line in that role before the ending,
          // and one line as themselves after the epilogue. Other roles have neither, so nothing is added.
          const own = key => Object.values(session.companions).map(o => o[key]);
          audio.play("ending");
          talk(sequence(...own("aside"), withCue(ending.dialogue, "ending"), scenario.debrief?.[result.variant], scenario.epilogue, ...own("after")), () => {
            completed = result;
            // 本編の卓は、今夜の卓で部の実績がどれだけ増えたかを返す（TRF13）。試遊の卓は何も返さない。
            const completion = onComplete(result);
            clubGained = completion?.club || null;
            campaignEnding = completion?.outcome || null;
            renderBody();
            if (completion?.chooseReplay) askReplaySave(completion.chooseReplay);
          });
        }
      };
      const responses = (session.flow[settled.kind] || []).map(field =>
        scenario.options[field].find(o => o.id === session.snapshot().plan[field])?.response);
      // 卓の掛け合い: 出目の出来事（クリティカル・ファンブル・ゾロ目・あと少し）は先に、ごほうびの一言は場面の描写のあとに。
      const tableLines = key => { const lines = tableTalk?.["trpg_talk_" + gm + "_" + key]; return lines?.every(line => cast[line.speaker]) ? lines : []; };
      const chatter = settled.special ? tableLines(settled.special === "critical" && !settled.inspired ? "critical_full" : settled.special)
        : settled.near ? tableLines("near" + settled.near)
        : settled.rerolled && settled.previousFace === settled.dice[settled.rerollIndex] ? tableLines("reroll_same")
        : settled.rerolled ? tableLines("reroll_" + settled.grade) : [];
      const rewarded = settled.reward ? tableLines("reward_" + settled.reward.type) : [];
      talk(sequence(chatter, ...responses, setback?.dialogue || scenario.checks[settled.kind][settled.grade], rewarded), continuation);
      // 判定の結果のカットイン（TRF09）: 動いた役の姿と結果が、場面を横切ってから物語が続く。
      const acted = settled.approach ? approachesOf(scenario, settled.kind).find(a => a.id === settled.approach) : null;
      if (acted) {
        const seat = acted.sheet || acted.actor;
        // 早送りで次の場面へ移ったら、場面名と同じく前の判定の帯も片付ける。
        sceneFx = playResultCut(root, { figure: pcFigure(seat, acted.actor, { cutIn: true }), who: sheets[seat]?.name || name(acted.actor), how: statLabel(acted.stat),
          label: settled.special === "critical" ? "クリティカル！" : settled.special === "fumble" ? "ファンブル……" : LABELS[settled.grade] + (settled.grade === "success" ? "！" : ""),
          grade: settled.grade, special: settled.special || "" });
        stageFx(sceneFx);
      }
    }, { class: "primary" }));
    actions.querySelector("button").focus({ preventScroll: true });
  }
  /**
   * 目標までの距離を見せる帯（TRF09）: 左が思わぬ出来事、中がひと手間、右が成功。出目の合計の位置まで印が走り、
   * 止まった所の色が結果。20の目（クリティカル）は、合計が届かなくても成功の側まで跳ぶ。
   */
  function rollGauge(result) {
    const lo = 2 + result.bonus, hi = 2 * DICE.sides + result.bonus, span = hi - lo;
    const at = value => Math.max(0, Math.min(100, (value - lo) / span * 100));
    const shown = result.special === "critical" ? Math.max(result.total, DICE.success + 2) : result.total;
    return el("div.trpg-roll-gauge", { "aria-hidden": "true", dataset: { grade: result.grade, special: result.special || "" },
      style: { "--mixed-at": at(DICE.mixed) + "%", "--success-at": at(DICE.success) + "%", "--mark-at": at(shown) + "%" } }, [
      el("span.trpg-roll-gauge-track"), el("b.trpg-roll-gauge-goal", { text: String(DICE.success) }), el("i.trpg-roll-gauge-mark"),
    ]);
  }
  /** 振り直しで今より良くなる見込み: 思わぬ出来事からは成功＋ひと手間、ひと手間からは成功だけ。 */
  function rerollText(odds, grade) {
    return grade === "mixed" ? "成功 約" + odds.success + "%" : CHANCE_LABEL + " 約" + passChance(odds) + "%";
  }
  function stars(rating) {
    return el("span.trpg-stars", { "aria-label": "卓の評価 星" + rating.stars + "つ", dataset: { test: "trpg-stars", stars: String(rating.stars) } },
      [0, 1, 2].map(i => el("i", { text: i < rating.stars ? "★" : "☆", class: i < rating.stars ? "lit" : "", "aria-hidden": "true" })));
  }
  function openNotes() {
    let pop;
    pop = modal("調査メモを読み比べる", [
      el("p.trpg-modal-intro", { text: "何を見て、何に気づいた？ メモの再読は調査回数も危機も使いません。" }),
      el("div.trpg-notes-grid", noteCards()),
    ], [button("卓に戻る", "trpg-notes-close", () => pop.close(), { class: "primary" })], { wide: true, skin: "trpg-notes-stage" });
  }
  function noteCards() {
    const { clues, asked } = session.snapshot();
    if (!clues.length && !asked.length) return [el("p", { text: "部屋を調べると、ここに手がかりが残ります。" })];
    return [...clues.map((id, i) => {
      const e = session.profile.evidence[id];
      return el("article.trpg-note-card", [
        el("small", { text: "調査 " + (i + 1) + " · " + scenario.spots.find(s => s.id === id).label }),
        el("h3", { text: e.title }), el("p", { text: e.text }),
      ]);
    }), ...asked.map((id, i) => {
      const a = session.profile.answers[id];
      return el("article.trpg-note-card", { dataset: { kind: "talk" } }, [
        el("small", { text: "聞き込み " + (i + 1) + " · " + scenario.interview.topics.find(t => t.id === id).label }),
        el("h3", { text: a.title }), el("p", { text: a.text }),
      ]);
    })];
  }
  function openRecap() {
    if (busy || !completed) return;
    const result = session.result(), state = session.snapshot();
    const hypothesis = scenario.hypotheses.find(h => h.id === result.hypothesis);
    let pop;
    pop = modal("この卓の記録", [
      el("div.trpg-recap-heading", [el("small", { text: scenario.title }),
        el("h3", { text: scenario.endings[result.ending].title }),
        el("div.trpg-recap-stats", [
          ["手がかり", result.clues.length, '<circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/>'],
          ["判定", result.checks.length, '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M7 7h.2M12 12h.2M17 17h.2"/>'],
          ["使用札", Object.values(state.used).filter(Boolean).length, '<path d="M5 18 2 5l12-3 1 3M8 7h13v15H8zM12 14l2.5-3 2.5 3-2.5 3z"/>'],
          ["盛り上がり", result.heat.value + "/" + result.heat.max, '<path d="M12 22C1 22 3 11 7 8q0 4 2 4 5-5 2-10 10 6 9 13 0 7-8 7Z"/>'],
        ].map(([label, value, shape]) => el("span", [
          el("b", [el("i", { "aria-hidden": "true", html: '<svg viewBox="0 0 24 24" class="trpg-icon">' + shape + '</svg>' }), String(value)]),
          label,
        ])))]),
      ...afterwordCard(session, result, presentation, background),
      ...(scenario.twist?.stakes ? [el("div.trpg-plan-summary", { dataset: { test: "trpg-recap-path" } }, [
        el("strong", { text: "聞き込みから結末まで" }),
        ...[
          ["聞いた話", result.asked.map(id => session.profile.answers[id].title).join("／")],
          ["見立て", hypothesis.label + (result.rating.marks.insight ? "（的中）" : "（真相は別）")],
          ["提案の結果", scenario.endings[result.ending].title + (result.rating.marks.plan ? "（提案が届いた）" : "（別の結末）")],
        ].map(([label, text]) => el("div", [el("small", { text: label }), el("span", { text })])),
      ])] : []),
      el("details.trpg-recap-rating", { dataset: { test: "trpg-recap-rating" } }, [
        el("summary", ["卓の評価　", stars(result.rating)]),
        el("h3", { text: result.rating.title + " · " + result.heat.night }),
        el("ul", STAR_MARKS.map(([key, label, detail]) => el("li", { dataset: { lit: String(result.rating.marks[key]) } }, [
          el("strong", { text: (result.rating.marks[key] ? "★ " : "☆ ") + label }),
          el("span", { text: key === "insight" ? "見立て「" + hypothesis.label + "」 · " + (result.rating.marks.insight ? "的中" : "真相は別にあった")
            : key === "plan" ? (result.rating.marks.plan ? detail : "別の結末へ。手がかりを読み直すと、もう一つの扉がある")
            : "成功 " + result.checks.filter(c => c.grade === "success").length + "/" + result.checks.length + (result.search ? "（追加調査の1回を除く）" : "") + (result.rating.marks.dice ? " · " + detail : "") }),
        ]))),
      ]),
      el("div.trpg-recap-grid", [
        el("section", [scenario.twist?.stakes ? null : el("p.trpg-recap-hypothesis", { text: "見立て：" + hypothesis.label }), planSummary()]),
        el("details.trpg-recap-more", [el("summary", { text: "サイコロが作った展開" }),
          ...result.checks.flatMap((check, i) => [el("article.trpg-recap-check", { dataset: { grade: check.grade } }, [
            el("strong", { text: scenario.checks[check.kind].title }),
            check.approach ? el("em", { text: (sheets[check.sheet]?.name || "") + (check.actor && cast[check.actor] ? "（" + name(check.actor) + "）" : "") + " · " + pcText(approachesOf(scenario, check.kind).find(a => a.id === check.approach)?.label || "") + " · " + statLabel(check.stat) + "＋" + check.base }) : null,
            el("span", { text: check.dice.join(" ＋ ") + " ＋ 補正" + check.bonus + " ＝ " + check.total + " · " + LABELS[check.grade] }),
            el("small", { text: [check.helper ? skillOwnerName(check.helper) + "の助力" : "",
              check.rerolled ? skillOwnerName(session.rerollActor) + "の振り直し " + rerollChange(check) : "", check.hypothesisBonus ? "見立て＋" + check.hypothesisBonus : "",
              check.special ? SPECIALS[check.special] + (check.inspired ? "連携札＋1" : "") : "", check.near ? "あと" + check.near : "",
              check.setupBonus ? "段取り＋" + check.setupBonus : "",
              check.reward ? "ごほうび：" + ({ question: "質問＋1", hint: "GMのヒント", finale: "会心のクライマックス" }[check.reward.type] || "") : ""].filter(Boolean).join(" · ") || "基本の判定" }),
          ]), i === 0 && result.search ? el("article.trpg-recap-check", { dataset: { grade: result.search.grade, test: "trpg-recap-search" } }, [
            el("strong", { text: "じっくり調べる（星の評価には含めません）" }),
            el("em", { text: (sheets[result.search.seat]?.name || "") + " · " + statLabel("eye") + "＋" + result.search.base }),
            el("span", { text: result.search.dice.join(" ＋ ") + " ＋ 補正" + result.search.bonus + " ＝ " + result.search.total + " · " + LABELS[result.search.grade] }),
            el("small", { text: result.search.ruled.length ? "違いそうな見立てが" + result.search.ruled.length + "つ分かった" : "決め手は見つからなかった" }),
          ]) : null].filter(Boolean)),
        ]),
      ]),
      el("p.trpg-recap-rule", { text: "選んだ提案が結末を、サイコロがそこまでの出来事と手がかりを作りました。" }),
      el("details.trpg-recap-more", [el("summary", { text: "手がかりを読み返す" }), el("div.trpg-notes-grid", noteCards())]),
    ], [button("結末に戻る", "trpg-recap-close", () => pop.close(), { class: "primary" })], { wide: true });
  }
  /** The shopkeeper explains the table to first-timers, with a small diagram for each idea. */
  let spotlight;
  function playTutorial() {
    if (busy || overlay || spotlight?.showing || !tutorialLines?.length || session.snapshot().phase !== "cover") return;
    if (portraitTutorial()?.open({
      finishLabel: practice ? "練習する" : "やってみる", onSkip: onTutorialDone,
    })) return;
    playIllustratedTutorial();
  }
  function playIllustratedTutorial() {
    talk(tutorialLines, () => {
      renderBody(); onTutorialDone();
    }, scenario.builder ? "trpg-build" : "trpg-start");
  }
  function portraitTutorial() {
    if (!tutorialLines?.length || typeof window === "undefined" || typeof window.matchMedia !== "function") return null;
    return spotlight ??= addActivityTutorial(root, {
      id: "trpg", speaker: "sai", name: name("sai"), auto: false, remember: false, isPortrait: () => true,
      face: new URL("../../img/ui/face_icons/new/face_sai.webp", import.meta.url).href,
      steps: [
        { target: '.trpg-cover-person:has([data-part="gm"])', text: gm === "sai"
          ? "この卓のGMは私です。場面をお話ししますから、どう動くか選んでください"
          : `この卓のGMは${name(gm)}さんです。場面を聞いて、どう動くか選んでください` },
        ...(scenario.builder ? [{ target: '[data-test="trpg-build"]', text: "演じる役はここで作れます。得意なことを選んでみましょう" }] : []),
        { target: '[data-test="trpg-sheets"]', text: "役の得意なことやスキルは、ここからシートを開くと読めます" },
        { target: '[data-test="trpg-help"]', text: "判定は出目二つと能力を足して、30以上で成功。細かい決まりはこの「？」でどうぞ" },
        { target: '[data-test="trpg-start"]', text: practice
          ? "本を開く前に、短いお話で一度振ってみましょう。練習はいつでもやめられますよ"
          : "さあ、物語をはじめましょう。どんな目が出ても、そこからお話は続きます" },
      ],
      onClose: () => {
        if (!practice || !sheets[PLAYER_SEAT]) { onTutorialDone(); return; }
        openPractice(practice, {
          stats: sheets[PLAYER_SEAT].stats, statLabel, name, button, modal, rollShow, onClose: onTutorialDone,
          portrait: (id, face) => iconImage(portrait(id, face), "", standingSpeakerStyle(id, face, "solo")),
        });
      },
    });
  }
  let panelNode = null, panelKind = null;
  function showPanel(kind) {
    if (kind === panelKind) return;
    panelNode?.remove(); panelNode = null; panelKind = kind;
    const build = kind && PANELS[kind];
    if (!build) return;
    panelNode = el("figure.trpg-tutorial-panel", { dataset: { panel: kind, test: "trpg-tutorial-panel" }, "aria-hidden": "true" }, build());
    root.append(panelNode);
  }
  const PANELS = {
    welcome: () => [el("strong.trpg-tutorial-big", { text: "TRPG" }), el("span", { text: "＝ みんなで物語を作る、ルールのあるごっこ遊び" }),
      el("div.trpg-tutorial-row", [el("i", { text: "話す" }), el("i", { text: "選ぶ" }), el("i", { text: "サイコロ" }), el("i", { text: "物語が進む" })])],
    table: () => [el("div.trpg-tutorial-seats", scenario.cast.map(c => el("div", { dataset: { part: c.part === "GM" ? "gm" : "pl" } }, [
      el("span.trpg-tutorial-face", c.part === "GM" ? gmFace() : realFace(c.id)),
      el("b", { text: c.part === "GM" ? "GM" : "PL" }), el("small", { text: name(c.id) })]))),
      el("p", { text: "GM＝ゲームマスター。お話を進める語り手 · PL＝役を演じて遊ぶ人" })],
    sheet: () => {
      const me = sheets[PLAYER_SEAT];
      return me ? [el("div.trpg-tutorial-sheet", [el("strong", { text: "PC ＝ " + me.name }), el("small", { text: me.title || "" }),
        el("dl", STATS.flatMap(k => [el("dt", { text: statLabel(k) }), el("dd", [el("i", Array.from({ length: 5 }, (_, i) => el("b", { class: i < me.stats[k] ? "lit" : "" }))),
          el("small", { text: (scenario.builder?.statHelp?.[k] || "").split(/[ 。]/u, 1)[0] })])]))])] : [];
    },
    declare: () => [el("strong", { text: "どうする？" }), el("div.trpg-tutorial-row.trpg-tutorial-cards", [
      el("i", { text: "話しかける · 話術" }), el("i", { class: "best", text: "様子を見る · 観察  おすすめ" }), el("i", { text: "準備する · 手際" })]),
      el("p", { text: "誰が、何をするかを選ぶだけ。数字が大きい能力ほど成功しやすい" })],
    roll: () => [el("div.trpg-tutorial-row.trpg-tutorial-dice", [el("b", { text: "14" }), el("span", { text: "＋" }), el("b", { text: "12" }),
      el("span", { text: "＋ 能力 4 ＝" }), el("strong", { text: "30" })]), el("p", { text: "30以上で成功 · 19〜29でひと手間 · 18以下は思わぬ出来事" }),
      el("p", { text: "20の目が出たらクリティカル＝必ず成功 · 成功にはごほうび" })],
    aid: () => [el("div.trpg-tutorial-row", [el("i", { text: "連携札 2枚" }), el("i", { class: "best", text: "仲間のスキル ＋" + DICE.support }), el("i", { text: "あなたのスキル 振り直し" })]),
      el("p", { text: "スキルは一人一度。使うたび、みんなの連携札を1枚使う" })],
    fail: () => [el("div.trpg-tutorial-row", [el("i", { text: "うまくいった" }), el("i", { text: "ひと手間かかる" }), el("i", { text: "思わぬ出来事" })]),
      el("p", { text: "どれでも物語は続く。失敗も、卓の楽しみ" })],
    build: () => [el("strong", { text: "あなたの役を作ろう" }), el("p", { text: "表紙の「キャラクターを作る」で、役どころを選ぶ。迷ったら、おすすめのままでOK" })],
  };
  /** 成長点の札（TRF13）: 部のランクで、はじめの役の能力が上がっている。 */
  function growthChip() {
    return session.growth ? el("i.trpg-growth-chip", { dataset: { test: "trpg-growth" }, text: "成長点 ＋" + session.growth, title: "部のランクで、はじめの役の能力が上がっている" }) : null;
  }
  /** The player's character on the cover: who you will play tonight, and the door to remake them. */
  function pcCard() {
    const me = session.pc;
    return el("div.trpg-cover-pc", { dataset: { test: "trpg-cover-pc" } }, [
      el("span.trpg-cover-pc-face", { "aria-hidden": "true", dataset: { costume: String(hasFigure(me.seat, PLAYER_SEAT)) } }, pcFigure(me.seat, PLAYER_SEAT)),
      el("div.trpg-cover-pc-copy", [
        el("small", { text: name(PLAYER_SEAT) + " が演じる" }),
        el("strong", { text: me.name, dataset: { test: "trpg-cover-pc-name" } }), el("span", { text: me.title }), growthChip(),
      ].filter(Boolean)),
      button("キャラクターを作る", "trpg-build", openBuilder, { class: "small" }),
    ]);
  }
  /** Character creation: an origin preset, a name and a point-buy of the four stats. The look is the player's own (#3050). */
  function openBuilder() {
    if (busy || overlay || session.snapshot().phase !== "cover") return;
    const builder = scenario.builder;
    if (!builder) return;
    const me = session.pc;
    const draft = { archetype: me.archetype, name: me.name, stats: { ...me.stats } };
    // Beginners pick a role and a name; free point-buy waits behind "自分で振る".
    let advanced = false, explain = false;
    const usedIn = key => [...new Set(Object.values(scenario.checks).filter(check => (check.approaches || [])
      .some(a => (a.sheet || a.actor) === PLAYER_SEAT && a.stat === key)).map(check => check.title))];
    const strengths = stats => STATS.slice().sort((a, b) => stats[b] - stats[a]).slice(0, 2).map(statLabel).join("・");
    const board = el("div.trpg-builder", { dataset: { test: "trpg-builder" } });
    let pop;
    const preset = () => builder.archetypes.find(a => a.id === draft.archetype);
    const spent = () => STATS.reduce((n, key) => n + draft.stats[key], 0);
    const refocus = test => { const node = pop?.box.querySelector('[data-test="' + test + '"]'); if (node && !node.disabled) node.focus({ preventScroll: true }); };
    function render(focusTest = null) {
      // 成長点（TRF13）: 部のランクの分だけ、振れる点が多い。役どころのままなら、いちばん得意な能力に足されている。
      const budget = builder.points + session.growth, left = budget - spent();
      // 能力の説明・計算の一言は「？」を押した時だけ（#2719）。数字と点の残りはいつも見える。
      board.dataset.help = explain ? "open" : "closed";
      board.replaceChildren(
        el("section.trpg-builder-origins", [el("h3", { text: "出自" }),
          el("div.trpg-builder-origin-list", builder.archetypes.map(a => el("button.trpg-button.trpg-builder-origin", { type: "button",
            class: draft.archetype === a.id ? "selected" : "", "aria-pressed": String(draft.archetype === a.id),
            "aria-label": a.title + "、" + a.name + "。" + a.trait, dataset: { test: "trpg-archetype-" + a.id },
            onclick: () => {
              draft.archetype = a.id; draft.stats = grownStats(builder, a.stats, session.growth);
              draft.name = a.name;
              audio.play("tap"); render("trpg-archetype-" + a.id);
            },
          }, [costumeUrl(scenario.id, PLAYER_SEAT, a.id) ? el("span.trpg-builder-origin-art", { "aria-hidden": "true" }, pcFigure(PLAYER_SEAT, PLAYER_SEAT, { role: a.id })) : null,
            el("strong", { text: a.title + " " + a.name }), a.recommended ? el("em.trpg-builder-recommend", { text: "はじめてならこれ" }) : null,
            el("span", { text: "得意 " + strengths(a.stats) }),
            el("small", { text: a.trait })].filter(Boolean))))]),
        el("section.trpg-builder-stats", [
          el("div.trpg-builder-head", [el("h3", { text: preset().name + "の能力", dataset: { test: "trpg-pc-name" } }),
            button("？", "trpg-builder-help", () => { explain = !explain; render("trpg-builder-help"); },
              { class: "small trpg-help-button", title: "能力の説明", "aria-label": "能力の説明", "aria-pressed": String(explain) })]),
          advanced ? el("p.trpg-builder-points", { dataset: { test: "trpg-stat-points", left: String(left) }, "aria-live": "polite" },
            [el("strong", { text: "残り " + left + " 点" }), el("span", { text: " · 合計 " + budget + " 点、各 " + builder.min + "〜" + builder.max }), growthChip()].filter(Boolean))
            : el("p.trpg-builder-easy", ["能力は、選んだ役どころで決まります。数字が大きいほど得意", growthChip()].filter(Boolean)),
          button(advanced ? "役どころのおすすめに戻す" : "能力を自分で割り振る（慣れてきたら）", "trpg-builder-advanced", () => {
            advanced = !advanced;
            if (!advanced) draft.stats = grownStats(builder, preset().stats, session.growth);
            render("trpg-builder-advanced");
          }, { class: "small trpg-builder-mode", "aria-pressed": String(advanced) }),
          el("dl.trpg-builder-stat-rows", { dataset: { mode: advanced ? "advanced" : "easy" } }, STATS.flatMap(key => [el("dt", { text: statLabel(key) }), el("dd", [
            advanced ? button("−", "trpg-stat-" + key + "-down", () => { draft.stats[key]--; render("trpg-stat-" + key + "-down"); },
              { class: "small", disabled: draft.stats[key] <= builder.min, "aria-label": statLabel(key) + "を下げる" }) : null,
            el("i", { "aria-hidden": "true" }, Array.from({ length: builder.max }, (_, i) => el("b", { class: i < draft.stats[key] ? "lit" : "" }))),
            el("span", { text: "＋" + draft.stats[key], dataset: { test: "trpg-stat-" + key } }),
            advanced ? button("＋", "trpg-stat-" + key + "-up", () => { draft.stats[key]++; render("trpg-stat-" + key + "-up"); },
              { class: "small", disabled: draft.stats[key] >= builder.max || left <= 0, "aria-label": statLabel(key) + "を上げる" }) : null,
            el("small.trpg-builder-stat-help", { text: (builder.statHelp?.[key] || "") + (usedIn(key).length ? " · この物語では「" + usedIn(key).join("」「") + "」" : "") }),
          ].filter(Boolean))])),
          el("p.trpg-builder-hint", { text: advanced ? (left > 0 ? "残りの点を振り分けよう。余らせても構わない" : "判定は20面ダイス2個の合計 ＋ その場面で使う能力値")
            : "判定は20面ダイス2個の合計 ＋ その場面で使う能力値。計算は画面がします" }),
        ]),
      );
      syncConfirm();
      if (focusTest) refocus(focusTest);
    }
    const confirm = button("この役で卓につく", "trpg-build-confirm", () => {
      let built;
      try { built = buildPc(scenario, draft, session.growth); } catch { syncConfirm(); return; }
      build = { archetype: built.archetype, name: built.name, stats: built.stats };
      pressed = []; session = makeSession(build);
      sheets = session.sheets;
      pop.close(); renderBody();
      root.querySelector('[data-test="trpg-build"]')?.focus({ preventScroll: true });
    }, { class: "primary" });
    function syncConfirm() {
      let ok = true;
      try { buildPc(scenario, draft, session.growth); } catch { ok = false; }
      confirm.disabled = !ok;
    }
    pop = modal(builder.title || "キャラクターを作る", [el("p.trpg-modal-intro", { text: builder.intro || "" }), board], [
      button("おまかせ", "trpg-build-random", () => {
        const rolled = randomPc(scenario, (seed ^ Date.now()) >>> 0, session.growth);
        Object.assign(draft, { archetype: rolled.archetype, name: rolled.name, stats: { ...rolled.stats } });
        audio.play("clue"); render("trpg-build-random");
      }),
      button("やめる", "trpg-build-back", () => pop.close()), confirm,
    ], { wide: true, skin: "trpg-builder-stage" });
    render();
  }
  function sheetCard(seat) {
    const pc = sheets[seat], player = scenario.cast.find(c => seatOf(c.id) === seat), state = session.snapshot();
    const portraitId = player ? player.id : gm;
    const figure = hasFigure(seat, portraitId);
    return el("article.trpg-sheet", { dataset: { test: "trpg-sheet-" + seat, npc: String(!player), costume: String(figure) } }, [
      figure ? el("span.trpg-sheet-costume", { "aria-hidden": "true" }, pcFigure(seat, portraitId, { shape: "full" })) : null,
      el("div.trpg-sheet-head", [
        el("span.trpg-sheet-face", { "aria-hidden": "true" }, pcFace(seat, portraitId)),
        el("div", [el("small", { text: player ? "PL " + name(player.id) : GM_TITLE + "（" + name(gm) + "）が兼任" }),
          el("h3", { text: pc.name }), el("span", { text: pc.title || "" })]),
      ]),
      el("dl.trpg-sheet-stats", STATS.flatMap(k => [el("dt", { text: statLabel(k) }), el("dd", { dataset: { value: String(pc.stats[k]) } }, [
        el("i", { "aria-hidden": "true" }, Array.from({ length: 5 }, (_, i) => el("b", { class: i < pc.stats[k] ? "lit" : "" }))),
        el("span", { text: "＋" + pc.stats[k] })])])),
      pc.trait ? el("p.trpg-sheet-trait", { text: pc.trait }) : null,
      pc.likes ? el("p.trpg-sheet-likes", { dataset: { test: "trpg-sheet-likes-" + seat } }, [el("strong", { text: "好きなもの " }), pc.likes]) : null,
      player?.ability ? el("p.trpg-sheet-ability", { dataset: { spent: String(!!state.used[player.id]) } },
        [el("strong", { text: "スキル「" + player.ability + "」" }), el("span", { text: player.abilityText + (state.used[player.id] ? " · 使用済" : "") })]) : null,
      el("small.trpg-sheet-acted", { text: player && state.acted[player.id] ? "この卓で " + state.acted[player.id] + " 回、前に出た" : "まだ前に出ていない" }),
    ].filter(Boolean));
  }
  function openSheets(seat = PLAYER_SEAT) {
    if (overlay) return;
    const seats = Object.keys(sheets);
    const grid = el("div.trpg-sheet-grid", seats.map(sheetCard));
    const initial = Math.max(0, seats.indexOf(seat));
    const tabs = seats.map((id, index) => {
      const player = scenario.cast.find(c => seatOf(c.id) === id);
      return button(player ? name(player.id) : sheets[id].name, "trpg-sheet-tab-" + id, () => select(index),
        { "aria-pressed": String(index === initial) });
    });
    function mark(index) {
      tabs.forEach((tab, i) => tab.setAttribute("aria-pressed", String(index === i)));
    }
    function select(index) {
      grid.scrollLeft = grid.children[index].offsetLeft - grid.children[0].offsetLeft;
      mark(index);
    }
    grid.addEventListener("scroll", () => {
      if (grid.clientWidth) mark(Math.round(grid.scrollLeft / grid.clientWidth));
    });
    const pop = modal(presentation.sheetTitle || "キャラクターシート", [
      el("p.trpg-modal-intro", { text: "判定は20面ダイス2個の合計 ＋ 宣言した行動の能力値。スキルは一人一度、連携札を1枚使います。" }),
      el("div.trpg-sheet-tabs", { role: "group", "aria-label": "役を選ぶ" }, tabs), grid,
    ], [button("卓に戻る", "trpg-sheets-close", () => pop.close(), { class: "primary" })], { wide: true, skin: "trpg-sheet-stage" });
    select(initial);
    tabs[initial].focus({ preventScroll: true });
  }
  function openLog() {
    const rows = log.length ? log.map(line => el("p.trpg-log-line", [
      el("strong", { text: line.gmpc ? line.gmpc + " · " + GMPC_TITLE + " " + name(line.speaker)
        : (line.puppet ? "コロちゃん" + (line.gm ? "（" + GM_TITLE + "）" : "") : line.gm ? GM_TITLE + "（" + name(line.speaker) + "）" : name(line.speaker)) + (line.role ? " · " + line.role : "") }),
      el("span.trpg-log-face", { "aria-hidden": "true" }, realFace(line.speaker, line.face)),
      line.text,
    ])) : [el("p", { text: "卓を始めると、ここに会話が残ります。" })];
    let pop;
    pop = modal("卓のログ", rows, [button("卓に戻る", "trpg-log-close", () => pop.close(), { class: "primary" })]);
    pop?.box.querySelector(".trpg-modal-body")?.scrollTo(0, 99999);
  }
  function openHelp() {
    let pop;
    const head = text => el("h3.trpg-help-head", { text });
    pop = modal("この卓の遊び方", [
      head("用語"),
      el("dl.trpg-help-glossary", [
        el("dt", { text: "GM" }), el("dd", { text: "ゲームマスター。場面を説明し、登場人物を演じる語り手。席にGMの印がついている人" }),
        el("dt", { text: "PL" }), el("dd", { text: "遊ぶ人。物語の中の役を一人ずつ演じる" }),
        el("dt", { text: "PC" }), el("dd", { text: "PLが演じる役。得意・不得意はキャラクターシートの能力値" }),
        el("dt", { text: "判定" }), el("dd", { text: "サイコロ二つ＋能力値。30以上で成功。失敗しても物語は続く" }),
        el("dt", { text: "クリティカル" }), el("dd", { text: "20の目が出ること。合計がいくつでも、必ず成功" }),
        el("dt", { text: "ファンブル" }), el("dd", { text: "1の目が出て、判定の結果が「思わぬ出来事」になったとき" }),
      ]),
      head("会話と調査"),
      el("p", { text: "配役を飛ばしても、物語の冒頭から読めます。飛ばした台詞は右上の会話ログに残ります。" }),
      ...(scenario.interludes?.length ? [el("p", { text: "2か所調べたら、見立てを決める前に右上の「幕間に参加」をどうぞ。調査回数は使いません。同じ本を遊ぶと、まだ見ていない幕間が優先されます。" })] : []),
      head("画面の印"),
      el("dl.trpg-help-glossary", [
        el("dt", { text: "成功で ○○" }), el("dd", { text: "その判定に成功した時のごほうび。振る前にGMが告げる" }),
        el("dt", { text: "見込みの帯" }), el("dd", { text: "行動のカードの帯。金＝成功、緑＝ひと手間、残り＝思わぬ出来事の見込み。「成功＋ひと手間」は金と緑の合計" }),
        el("dt", { text: "おすすめ" }), el("dd", { text: "いちばん成功しやすい行動" }),
        el("dt", { text: "見せ場 ＋1" }), el("dd", { text: "その役が初めて前に出る時。自分の役も仲間の役も、卓の盛り上がりが1上がる" }),
        el("dt", { text: "緑の星" }), el("dd", { text: "最後に相談した仲間が気にしている場所。星のついた場所を調べ終えたら、その仲間と推理できる。相談と聞き直しは回数を使わない" }),
        el("dt", { text: "× 合わなそう" }), el("dd", { text: "GMのヒント。今夜の事情に合わない選択肢。選ぶことはできる" }),
        el("dt", { text: "じっくり調べる" }), el("dd", { text: "見立てを選ぶ前に一度だけ、自分の役の" + statLabel("eye") + "で判定。勢いは使わず、星の評価にも含めない。成功で2つ、ひと手間で1つ、違う見立てに「× 違いそう」が付く" }),
        el("dt", { text: "あと1……！" }), el("dd", { text: "成功に1〜2足りなかった出目" }),
        el("dt", { text: "会心の印" }), el("dd", { text: "最後の判定に成功した卓。結末に「会心のクライマックス」と出る" }),
      ]),
      head("この物語の進め方"),
      el("p", { text: presentation.help }),
      head("判定"),
      el("p", { text: Object.keys(sheets).length
        ? "場面ごとに、誰が・どの能力で動くかを宣言します。判定は20面ダイス二つの合計に、そのキャラクターの能力値を足します。30以上は成功、19〜29はひと手間、18以下は思わぬ出来事。20の目が出たら、合計にかかわらず成功（クリティカル）。どの結果でも物語は続きます。"
        : "判定は20面ダイス二つの合計に＋3。30以上は成功、19〜29はひと手間、18以下は思わぬ出来事。20の目が出たら、合計にかかわらず成功（クリティカル）。どの結果でも物語は続きます。" }),
      ...(session.snapshot().experienceBonus ? [el("p", { text: "TRPGの経験で、全員の判定に＋" + session.snapshot().experienceBonus + "。「じっくり調べる」にも効きます。" })] : []),
      head("成功のごほうび"),
      el("p", { text: "判定の前に、GMが「成功すると何が起きるか」を告げます。" + (scenario.interview ? "最初の判定は、聞き込みで聞けることが1つ増えます。" : "")
        + "途中の判定は、次の選択でGMが「合わないもの」に印をつけます（選ぶこともできます）。最後の判定は、結末に「会心のクライマックス」の印がつきます。" }),
      ...(Object.keys(sheets).length ? [el("p", { text: "自分の役も仲間の役も、初めて前に出ると卓の盛り上がりが1上がります。能力値はキャラクターシートで見られます。" })] : []),
      ...(scenario.builder ? [el("p", { text: "表紙の「キャラクターを作る」で、自分が演じる役の出自と能力値（合計" + (scenario.builder.points + session.growth) + "点）を決められます。" + (session.growth ? "部のランクの成長点 ＋" + session.growth + " を含みます。" : "") })] : []),
      head("札と盛り上がり"),
      el("p", { text: "共有する連携札は2枚。スキルを使うたび1枚使います。クリティカル（20の目）が出ると、1枚戻ります。" }),
      el("p", { text: "卓の盛り上がりは、うまくいった判定・思わぬ出来事・クリティカル・ファンブル・ゾロ目・役の見せ場・初めての相談・見立ての話し合いで上がります。" + HEAT.tiers.join("・") + "に届くたび、次の判定に勢い1つ（補正＋" + DICE.momentum + "、最大" + HEAT.momentumMax + "つ）。" }),
      el("p", { text: "見立ての的中、事情に合う提案、判定で2回以上成功。それぞれ星が一つつきます。" }),
      ...scenario.cast.filter(c => c.part !== "GM").map(c => el("p.trpg-help-ability", { text: name(c.id) + "「" + c.ability + "」 · " + c.abilityText })),
      el("p", { text: "スキルは各人一度ずつ。先に使うか、最後まで残すか、相談して決めましょう。" }),
      el("p", { text: "仲間のスキルは、振る前に使うと決めれば判定に＋" + DICE.support + "。振り直しは、成功しなかった時だけ。小さい目のほうを振り直します（同じ目なら選べます）。新しい出目になるので、下がることもあります。" }),
      head("操作"),
      el("p", { text: "会話中は、立ち絵や台詞をタップすると次へ。仲間の席を押すと、役とスキルを確認できます。" }),
    ], [button("卓に戻る", "trpg-help-close", () => pop.close(), { class: "primary" })]);
  }
  function exit() {
    if (completed) { finish(completed); return; }
    if (session.snapshot().phase === "cover") { finish({ cancelled: true, scenarioId: scenario.id }); return; }
    let pop;
    pop = modal("卓を片付ける？", el("p", { text: presentation.exitText }), [
      button("続ける", "trpg-exit-back", () => pop.close()),
      button("卓を片付ける", "trpg-exit-confirm", () => finish({ cancelled: true, scenarioId: scenario.id }), { class: "primary" }),
    ]);
  }
  function finish(result) {
    if (disposed) return;
    dispose(); resolveFinished(result);
  }
  function dispose() {
    if (disposed) return;
    disposed = true;
    entrance.cancel();
    pictureBook?.abort();
    if (sharedImages) images.rest(); else images.close();
    activeRollShow?.cancel();
    activeRollShow = null;
    activeRollChoice?.cancel();
    activeRollChoice = null;
    for (const effect of effects) effect.cancel();
    if (timer) clearTimeout(timer);
    clearTimeout(tipTimer); clearTimeout(searchTimer);
    if (rollTicker) clearInterval(rollTicker);
    if (providedAudio) audio.silence(); else audio.destroy();
    document.removeEventListener("visibilitychange", visibility);
    root.removeEventListener("keydown", keys);
    if (typeof window !== "undefined") window.removeEventListener?.("resize", wrapSpeech);
    spotlight?.destroy();
    root.remove();
  }
  function keys(event) {
    if (event.repeat && (event.key === "Enter" || event.key === " ") && event.target.closest(".trpg-object-choice")) {
      event.preventDefault(); return;
    }
    if (event.repeat && !overlay && busy && (event.key === "Enter" || event.key === " ")
      && (event.target === next || !event.target.closest("button,input,select,textarea"))) {
      event.preventDefault();
      return;
    }
    if (overlay) {
      if (event.key === "Escape" && modalCloser) { event.preventDefault(); modalCloser(); }
      if (event.key === "Tab") {
        const nodes = [...overlay.querySelectorAll("button:not(:disabled),input:not(:disabled),select:not(:disabled),summary,[tabindex='0']")].filter(node => node.getClientRects().length);
        if (!nodes.length) { event.preventDefault(); overlay.querySelector(".trpg-modal").focus(); return; }
        const first = nodes[0], last = nodes[nodes.length - 1];
        if (!nodes.includes(document.activeElement)) { event.preventDefault(); (event.shiftKey ? last : first).focus(); }
        else if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
      }
      return;
    }
    if (busy && (event.key === "Enter" || event.key === " ")
      && (event.target === next || !event.target.closest("button,input,select,textarea"))) {
      event.preventDefault(); advanceDialogue();
    }
  }
  root.addEventListener("keydown", keys);
  function visibility() { root.dataset.paused = String(document.hidden); }
  document.addEventListener("visibilitychange", visibility);
  // 画面の向き・スマホ用の文字拡大が変わると台詞欄の字数も変わるので、折り直す（stage-fit が先に data-density を立てる）。
  if (typeof window !== "undefined") window.addEventListener?.("resize", wrapSpeech);
  visibility();
  renderBody(); root.focus({ preventScroll: true });
  // 表紙の絵を先に出し、幕が開くころに残りを裏で読み始める。
  if (typeof window !== "undefined") setTimeout(() => { if (!disposed) warmTable(); }, 500);
  if (resumed) log.push({ speaker: gm, text: "（しおりから、前回の続き）" });
  else if (tutorial && tutorialLines?.length) {
    if (typeof window !== "undefined" && typeof window.matchMedia === "function") {
      entrance.finished.then(() => {
        if (!disposed) playTutorial();
      });
    } else playIllustratedTutorial();
  }
  return { finished, snapshot: () => session.snapshot(),
    destroy: () => finish(completed || { cancelled: true, scenarioId: scenario.id }), get disposed() { return disposed; } };
}

