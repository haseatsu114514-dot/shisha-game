// タイトルのコレクション。見たCG・受取写真とアワード。
import { parseCastSave } from "../core/legacy-cast-save.js";
import { el } from "../core/util.js";
import { svg } from "../core/transition-kit.js";
import { DB, cgUrl, cgThumbUrl, realName } from "../core/data.js";
import { portraitStillUrl } from "../looks/vertical/stills.js";
import { layers, loadingNotice, toast } from "../core/ui.js";
import { withLoadingNotice } from "../core/module-loading.js";
import { state, SAVE_SLOTS, readSlot } from "../core/state.js";
import { SE } from "../core/audio.js";
import { readGalleryProgress, recordGalleryProgress, shouldAnnounceCompletion, markCompletionAnnounced } from "../core/gallery-progress.js";
import { CHAR_LABELS, GALLERY_TABS, galleryEntries, galleryStats, galleryHint } from "../core/gallery-catalog.js";
import { printedPurikura, doodledPhoto } from "../core/purikura-photo.js";
import { awardEntries, awardStats, scanAwards, awardKnownCharacters } from "../core/awards.js";
import { AWARD_TIERS, AWARD_TIER_ORDER } from "../core/awards-data.js";
import { awardArt } from "../core/award-art.js";
import { rewardItems, claimStatus, claimableAwardIds, claimAward } from "../core/award-rewards.js";
import { hasVersusGift, redeemGiftCode } from "../core/gift-code.js";
import { VS_SKINS, VS_BLACK_SKINS, VS_SET_NAME, VS_RAMUNE_IDS } from "../core/versus-gift.js";
import { RAMUNE } from "../core/ramune.js";
import { rigPreview } from "../looks/vertical/rig-preview.js";
import { hosePreview } from "../looks/vertical/hose-preview.js";
import { tongPreview } from "../looks/vertical/tong-preview.js";
import { hidaneIcon } from "../daily/growth-fx.js";
import { flavorPackageArt } from "../daily/shop-product-art.js";

const KEY = "suien_remake_gallery";
const photoName = id => id === "samechan" ? "サメちゃん" : id === "minto" ? "みんと" : realName(id);
function seen() {
  try {
    const value = parseCastSave(localStorage.getItem(KEY) || "[]");
    return new Set(Array.isArray(value) ? value.filter(id => typeof id === "string") : []);
  } catch { return new Set(); }
}
export function recordCg(id) {
  const s = seen();
  if (s.has(id)) return;
  s.add(id);
  try { localStorage.setItem(KEY, JSON.stringify([...s])); } catch { /* 記録できなくても遊べる */ }
}

/**
 * アワード（#4619）の一覧。等級はブロンズから。等級内では受け取り待ち、獲得済み、未獲得の順。
 * 獲得日は出さない（記録は周回・セーブをまたいで残るので。2026-12-03 オーナー「アワードも次の週に引き継ぐので獲得日はいらない」）。
 * 人ごとのアワードは下の「人ごと」に等級順、同じ等級内は人の順で並べる。まだ出会っていない人（known に無い人）は顔とヒントも伏せる。
 * どの札にも報酬を書く（まだ会っていない人の推しフレーバーは伏せる）。onClaim を渡すと（ゲーム中の MENU から開いた時）、
 * 獲得済みで未受け取りの札に「受け取る」と、上に「まとめて受け取る」を出す。渡さない時（タイトルのギャラリー）は見るだけ。
 */
const AWARD_PHASE_ORDER = Object.freeze({ opening: 0, daily: 1, tournament: 2, aftermath: 3, cleared: 4 });
/** 保存済みのどれかで到達した章。章クリア記録はその章までとし、次章への到達とはみなさない。 */
export function awardReachedChapter(saves = [], clearedChapters = []) {
  return Math.max(1, ...saves.map(s => Number(s?.chapter) || 1), ...clearedChapters.map(Number));
}
/** 伏せ→ヒント→条件→獲得済み。章の段階は、同じセーブで条件を見せる phase に達した時だけ進める。 */
export function awardRevealStage(e, { saves = [], reachedChapter = awardReachedChapter(saves), known = new Set() } = {}) {
  if (e.earned) return "earned";
  if (e.charId && !known.has(e.charId)) return "concealed";
  if (e.chapter && reachedChapter < e.chapter) return "concealed";
  if (e.revealPhase) {
    const needed = AWARD_PHASE_ORDER[e.revealPhase];
    const available = saves.some(s => Number(s?.chapter) > e.chapter
      || Number(s?.chapter) === e.chapter && (AWARD_PHASE_ORDER[s?.phase] ?? -1) >= needed);
    return available ? "available" : "hint";
  }
  return e.locked ? "hint" : "available";
}

const REWARD_ICON_DIR = new URL("../../img/ui/awards/", import.meta.url).href;

function rewardImage(kind) {
  return el("img.gal-award-reward-icon", {
    alt: "", loading: "lazy", decoding: "async", src: `${REWARD_ICON_DIR}reward-${kind}.webp`,
  });
}

function rewardIcon({ kind, flavorId, amount, image }) {
  if (kind === "purikura") {
    return el("img.gal-award-reward-icon", {
      src: "img/ui/awards/reward-purikura.svg", alt: "", loading: "lazy", decoding: "async",
    });
  }
  if (kind === "flavor") {
    return flavorPackageArt(flavorId, 1.1, { unit: "em", lazy: true, fallback: () => rewardImage("flavor") });
  }
  if (kind === "exp") {
    if (amount >= 2000) return rewardImage("exp-platinum");
    if (amount >= 500) return rewardImage("exp-gold");
    if (amount >= 200) return rewardImage("exp-blue");
    return rewardImage("exp");
  }
  if (kind === "ramune") return el("img.gal-award-reward-icon", { src: image, alt: "", loading: "lazy", decoding: "async" });
  if (kind === "money") {
    if (amount >= 300000) return rewardImage("money-bundle");
    if (amount >= 50000) return rewardImage("money-stack");
    return rewardImage("money");
  }
  if (kind === "kuji") return rewardImage(kind);
  return hidaneIcon(kind);
}

// 報酬は絵と中身だけを見せる。「報酬：」は読み上げにだけ残す。
function awardRewardLine(items, concealed) {
  if (concealed) return el("span.gal-award-reward", { text: "報酬：？？？" });
  return el("span.gal-award-reward", [el("span.sr-only", { text: "報酬：" }),
    ...items.map(item => el("span.gal-award-reward-item", [rewardIcon(item), item.text]))]);
}

export function galleryAwardsPanel(entries = awardEntries(), {
  known = new Set(), onClaim = null, saves = [], clearedChapters = [], expanded = new Set(),
} = {}) {
  const stats = awardStats(entries);
  const time = e => (e.at ? Date.parse(e.at) : 0);
  const main = entries.filter(e => e.kind !== "character");
  const people = entries.filter(e => e.kind === "character");
  const rank = Object.fromEntries(AWARD_TIER_ORDER.map((tier, index) => [tier, index]));
  const sortAwards = (a, b) => rank[a.tier] - rank[b.tier]
    || Number(b.earned && !b.claimed) - Number(a.earned && !a.claimed)
    || Number(b.earned) - Number(a.earned)
    || (a.earned && b.earned ? time(b) - time(a) : 0);
  const reachedChapter = awardReachedChapter(saves, clearedChapters);
  const tiers = el("div.gal-award-tiers", AWARD_TIER_ORDER.filter(tier => stats.byTier[tier]).map(tier =>
    el(`span.tier-${tier}`, { title: AWARD_TIERS[tier].label }, [
      el("img", { src: AWARD_TIERS[tier].cup, alt: AWARD_TIERS[tier].label, decoding: "async" }),
      el("b", { text: `${stats.byTier[tier].earned}/${stats.byTier[tier].total}` }),
    ])));
  const row = e => {
    const stage = awardRevealStage(e, { saves, reachedChapter, known });
    const stranger = e.charId && !e.earned && !known.has(e.charId);
    const hide = !e.earned && (e.hidden || stage === "concealed" || stage === "hint");
    const tier = AWARD_TIERS[e.tier];
    const rewards = rewardItems(e.reward);
    const hasReward = rewards.length > 0;
    const pending = e.earned && hasReward && !e.claimed;
    const claimed = e.earned && hasReward && e.claimed;
    const status = !e.earned ? el("span.sr-only", { text: "未獲得" })
      : pending ? el("span.gal-award-state", { text: "未受取" })
      : claimed ? el("span.gal-award-claimed", { "aria-label": "受け取り済み", title: "受け取り済み", role: "img", text: "✓", dataset: { test: "gal-award-claimed-" + e.id } }) : null;
    const condition = stranger ? "まだ出会っていない人のアワード。"
      : stage === "concealed" ? "？？？"
      : stage === "hint" ? e.locked || `第${e.chapter}章の物語を進める。` : e.condition;
    return el(`li.gal-award.tier-${e.tier}${e.earned ? "" : ".locked"}`, { dataset: { test: "gal-award-" + e.id, earned: String(e.earned), stage } }, [
      el("details.gal-award-detail", { open: expanded.has(e.id), dataset: { awardId: e.id } }, [
        el("summary.gal-award-toggle", [
          // 伏せ・ヒントでは汎用の「？」。隠しアワードは条件段階でも獲得まで絵を伏せる。
          awardArt(e, "gal-award-icon", { lazy: true, secret: hide }),
          el("span.gal-award-body", [
            el("strong.gal-award-name", { text: e.earned ? e.name : "？？？" }), status,
            el("span.gal-award-facts", [
              el("span.gal-award-tier", [el("img", { src: tier.cup, alt: "", loading: "lazy", decoding: "async" }), tier.label]),
              hasReward ? awardRewardLine(rewards, stage === "concealed") : null,
            ]),
          ]),
        ]),
        el("div.gal-award-detail-body", [
          el("p.gal-award-cond", { text: condition }),
          pending ? claimLine(e) : null,
        ]),
      ]),
    ]);
  };
  // 受け取りの札。MENU から開いた時だけ押せる。タイトルでは受け取れる場所を書く
  const claimLine = e => {
    if (!onClaim) return el("span.gal-award-claim-note", { text: "ゲーム中の MENU →「アワード」で受け取れる" });
    const status = claimStatus(e.id);
    return el("button.gal-award-claim", { type: "button", text: status.ok ? "受け取る" : status.reason, disabled: !status.ok,
      dataset: { test: "gal-award-claim-" + e.id }, onclick: () => onClaim([e.id], e.id) });
  };
  const ready = onClaim ? claimableAwardIds(entries) : [];
  return el("section.gal-awards", { "aria-label": "アワード", dataset: { test: "gallery-awards" } }, [
    el("div.gal-award-summary", [
      el("strong", { "aria-label": `アワード ${stats.earned} / ${stats.total}` }, [el("b", { text: String(stats.earned) }), ` / ${stats.total}`]), tiers,
      ready.length ? el("button.gal-award-claim.gal-award-claim-all", { type: "button", text: `まとめて受け取る（${ready.length}）`,
        dataset: { test: "gal-award-claim-all" }, onclick: () => onClaim(ready) }) : null,
    ]),
    el("ul.gal-award-list", main.sort(sortAwards).map(row)),
    people.length ? el("h3.gal-award-section", { text: `人ごと ${stats.byKind.character.earned} / ${stats.byKind.character.total}` }) : null,
    people.length ? el("ul.gal-award-list.gal-award-people", people.sort((a, b) => rank[a.tier] - rank[b.tier]).map(row)) : null,
  ]);
}

function giftFinish([rig, hose, tongs]) {
  return el("div.gal-gift-finish", { dataset: { finish: rig.finish } }, [
    el("b", rig.finish),
    el("i.gal-gift-rig", { html: rigPreview(rig, hose) }),
    el("i.gal-gift-hose", { html: hosePreview(hose) }),
    el("i.gal-gift-tongs", { html: tongPreview(tongs) }),
  ]);
}

// あいことばは本編の今のセーブ向け。アワードの集計・一括受取とは分ける。
function giftCard() {
  const label = el("span", { text: "あいことばで特典を受け取る" });
  const summary = el("summary", [el("span.gal-lock-art", [galleryIcon("gift")]), label]);
  const input = el("input", {
    type: "text", "aria-label": "あいことば", placeholder: "あいことばを入力", autocomplete: "off",
    enterkeyhint: "done", spellcheck: "false", "aria-describedby": "gift-message",
  });
  const button = el("button.gal-award-claim", { type: "button", text: "受け取る", onclick: receive });
  const fields = el("div.gal-gift-fields", [input, button]);
  const message = el("p#gift-message", { role: "status" });
  const card = el("details.gal-gift", [summary, el("div.gal-gift-body", [fields, message])]);
  function received() {
    label.textContent = "あいことば";
    summary.append(el("span.gal-award-state", { text: "受け取り済み" }));
    fields.hidden = true;
    // 正解するまで中身を伏せる。持ち物と同じ絵で、道具ごとの名前も見せる。
    const [rig, hose, tongs] = VS_SKINS;
    message.before(el("div.gal-gift-preview", [
      el("strong", [el("small", "水煙VS特典"), el("b", VS_SET_NAME), "スキンセット"]),
      giftFinish(VS_SKINS), giftFinish(VS_BLACK_SKINS),
      el("span", [`台「${rig.name}」　ホース「${hose.name}」　トング「${tongs.name}」`]),
    ]));
    message.textContent = "持ち物 → シーシャ用品で着せ替えできます";
    message.after(el("div.gal-gift-extra", VS_RAMUNE_IDS.map(id => {
      const { name, image } = RAMUNE[id];
      return el("span", [rewardIcon({ kind: "ramune", image }), name + " ×1"]);
    })));
  }
  function receive() {
    if (fields.hidden || button.disabled) return;
    const result = redeemGiftCode(input.value);
    if (result.ok || result.reason === "owned") {
      received();
      summary.focus({ preventScroll: true });
      if (result.ok) SE.get?.();
      return;
    }
    const errors = {
      invalid: "あいことばが違います",
      inactive: "ゲーム中のメニューで受け取れます",
      conflict: "最新のセーブを読み込んでから、もう一度入力してください",
      save: "保存できませんでした。空き容量や保存設定を確認してください",
    };
    message.textContent = errors[result.reason];
    if (result.reason === "invalid") {
      input.setAttribute("aria-invalid", "true");
      input.focus();
      input.select();
    }
  }
  function edit() {
    message.textContent = "";
    input.removeAttribute("aria-invalid");
    button.disabled = !input.value.trim();
  }
  input.addEventListener("input", edit);
  input.addEventListener("keydown", e => {
    if (e.key !== "Enter" || e.isComposing || e.keyCode === 229) return;
    e.preventDefault();
    if (!e.repeat) receive();
  });
  card.addEventListener("toggle", () => { if (card.open && !fields.hidden) input.focus(); });
  edit();
  if (hasVersusGift(state)) received();
  return card;
}

/**
 * アワードのメニュー（ゲーム中の MENU →「アワード」。daily/menu.js の MENU_AWARDS）。ギャラリーと同じ一覧に「受け取る」を付けて開く。
 * 縦画面でもギャラリーと同じ縦長の舞台に出る（looks/vertical/live-stage.js の .gal-overlay）。閉じたら解決する。
 */
export function openAwards() {
  if (!state) return Promise.resolve();
  const saves = [state, ...SAVE_SLOTS.map(slot => readSlot(slot.key))];
  saves.forEach(value => scanAwards(value));
  const known = awardKnownCharacters(saves);
  return new Promise(resolve => {
    let closed = false, busy = false;
    const closeButton = el("button.gal-close", { text: "閉じる", dataset: { test: "awards-close" }, onclick: () => close() });
    const box = el("div.gal.gal-awards-menu", [el("div.gal-head", [el("h2", [el("b", { text: "AWARDS" }), el("small", { text: "アワード" })]), closeButton])]);
    const overlay = el("div.gal-overlay", { dataset: { test: "awards-menu" } }, [box]);
    const gift = giftCard();
    let panel = null;
    const draw = (focusAwardId = null) => {
      const keep = panel?.scrollTop || 0;
      const expanded = new Set(Array.from(panel?.querySelectorAll(".gal-award-detail[open]") || [], detail => detail.dataset.awardId));
      const next = galleryAwardsPanel(awardEntries(), {
        known, onClaim: claim, saves, expanded, clearedChapters: readGalleryProgress().clearedChapters,
      });
      next.querySelector(".gal-award-summary").after(gift);
      if (panel) panel.replaceWith(next); else box.append(next);
      panel = next;
      panel.scrollTop = keep;
      if (focusAwardId) panel.querySelector(`[data-award-id="${CSS.escape(focusAwardId)}"] > summary`)?.focus();
    };
    async function claim(ids, focusAwardId) {
      if (busy || closed) return;
      busy = true;
      try {
        const got = [];
        for (const id of ids) { const text = await claimAward(id); if (text) got.push(text); }
        if (got.length) { SE.get?.(); toast(`受け取った：${got.join("・")}`, { kind: "good", ms: 3600 }); }
      } finally { busy = false; }
      if (!closed) draw(focusAwardId);
    }
    function close() {
      if (closed) return;
      closed = true;
      document.removeEventListener("keydown", onKey);
      if (overlay.parentNode === layers.modal) { layers.modal.classList.remove("show"); layers.modal.replaceChildren(); }
      SE.cancel(); resolve();
    }
    function onKey(e) {
      if (e.key !== "Escape" || e.isComposing || e.keyCode === 229) return;
      e.preventDefault();
      e.stopPropagation();
      if (e.repeat) return;
      if (!gift.open) return close();
      gift.open = false;
      gift.querySelector("summary").focus();
    }
    draw();
    layers.modal.replaceChildren(overlay); layers.modal.classList.add("show");
    document.addEventListener("keydown", onKey);
    closeButton.focus({ preventScroll: true }); SE.card();
  });
}

const GALLERY_ICONS = {
  gift: "M3 10H29V16H3Z M5 16V28H27V16 M16 10V28 M16 10C4 10 4 3 9 3Q13 3 16 10C28 10 28 3 23 3Q19 3 16 10Z",
  still: "M3 6H29V26H3Z M3 22L11 14L18 21L22 17L29 24 M24 12a2 2 0 1 1-4 0a2 2 0 1 1 4 0",
  cheki: "M8 5H28V30H8Z M11 8H25V23H11Z M5 25L2 3L22 1 M13 21L17 17L20 20L22 18L25 21",
  purikura: "M9 2H23V30H9Z M9 11H23M9 20H23 M16 9L13 6Q13 3 16 5Q19 3 19 6Z M14 15H18M16 13V17 M14 25H18",
  awards: "M8 4H24V11Q24 19 16 21Q8 19 8 11Z M8 7H3Q3 16 10 16 M24 7H29Q29 16 22 16 M16 21V27M10 28H22",
  character: "M22 10a6 6 0 1 1-12 0a6 6 0 1 1 12 0 M5 28Q5 20 16 20Q27 20 27 28Z",
  prev: "M20 6L10 16L20 26", next: "M12 6L22 16L12 26",
};
function galleryIcon(name) {
  return svg("svg", { viewBox: "0 0 32 32", width: "1.3em", height: "1.3em", "aria-hidden": "true", class: "gal-icon", fill: "none",
    stroke: "currentColor", "stroke-width": "1.7", "stroke-linejoin": "round", "stroke-linecap": "round" },
  [svg("path", { d: GALLERY_ICONS[name] })]);
}

// 未解放の絵を出さず、元の札にある種別とヒントだけを集計する。
function lockedGalleryGroups(items) {
  const groups = [];
  for (const [kind, name] of GALLERY_TABS.slice(1)) {
    const locked = items.filter(entry => !entry.unlocked && entry.kind === kind);
    if (!locked.length) continue;
    const hints = new Map();
    for (const entry of locked) {
      const hint = galleryHint(entry) || "ヒント未公開";
      hints.set(hint, (hints.get(hint) || 0) + 1);
    }
    const summary = el("summary", [
      el("i.gal-lock-art", { "aria-hidden": "true" }, [galleryIcon(kind)]),
      el("strong.gal-lock-label", { text: name }),
      el("span.gal-lock-count", { text: `${locked.length}枚` }),
    ]);
    const rows = Array.from(hints, ([hint, count]) => el("li", [
      el("span", { text: hint }), el("b", { text: `×${count}` }),
    ]));
    groups.push(el("details.gal-lock-group", { dataset: { kind }, ontoggle: e => {
      // 画面下端で開いても、見出しと最初のヒントを一緒に読める位置へ。
      if (e.target.open) e.target.scrollIntoView({ block: "nearest" });
    } }, [summary, el("ul", rows)]));
  }
  return groups.length ? [el("h3.gal-heading", { text: "未解放のヒント" }), ...groups] : groups;
}

export function openGallery() {
  // 旧保存もロード/上書きせず、明示的な実績だけを取り込む。
  recordGalleryProgress(state);
  SAVE_SLOTS.forEach(slot => recordGalleryProgress(readSlot(slot.key)));
  // アワードも同じく、各枠で満たした条件を「過去の記録」として静かに足す（獲得の知らせは出さない）
  const saves = [state, ...SAVE_SLOTS.map(slot => readSlot(slot.key))];
  saves.forEach(value => scanAwards(value));
  const awards = awardEntries();
  const knownPeople = awardKnownCharacters(saves);
  const progress = readGalleryProgress();
  const entries = galleryEntries(DB.manifest, progress, seen());
  const stats = galleryStats(entries);
  const announceComplete = shouldAnnounceCompletion(stats, progress);
  if (announceComplete) markCompletionAnnounced();
  return new Promise(resolve => {
    let tab = "all", closed = false, active = null, trigger = null, showAuto = false;
    let observer;
    let cancelImageLoad = null;
    // 収集率の対象はスチル。各タブでは写真も含め、実際に並ぶ件数を示す。
    const characterLabel = el("span", { text: "キャラ別" });
    const character = el("select", { "aria-label": "キャラ別に絞り込む", dataset: { test: "gallery-character" },
      onchange: () => { render(); SE.select(); } }, [
      el("option", { value: "", text: "すべてのキャラ" }),
      ...Object.entries(CHAR_LABELS).map(([char, name]) => {
        const s = stats.byChar[char];
        return el("option", { value: char, text: s.total ? `${name}　収集率 ${s.rate}%（${s.unlocked}/${s.total}）` : name });
      }),
    ]);
    const characters = el("label.gal-characters", [galleryIcon("character"), characterLabel, character]);
    const rate = el("strong.gal-rate");
    const fraction = el("span");
    const meter = el("i.gal-meter", { "aria-hidden": "true" });
    const collection = el("div.gal-collection", [
      el("div.gal-progress", { "aria-live": "polite" }, [rate, fraction, meter]),
      characters,
      stats.total > 0 && stats.rate === 100 ? el("span.gal-complete", { text: "★コンプリート" }) : null,
      announceComplete ? el("span.gal-complete-notice", { text: "収集率100%を達成しました" }) : null,
    ]);
    const recordedRoutes = Object.entries(progress.routeRecords);
    const routes = recordedRoutes.length ? el("details.gal-route-records", [
      el("summary", { text: `ルート記録　${recordedRoutes.length}人` }),
      ...recordedRoutes.map(([char, record]) => el("div.gal-route-record", [
        // 収集率の行に無い恋人（ひより・サメちゃん・ヌール等）も、内部IDではなく名前で出す
        el("strong", { text: Object.hasOwn(CHAR_LABELS, char) ? CHAR_LABELS[char] : photoName(char) }),
        record.becameLover ? el("p", { text: "恋人成立" }) : null,
        record.eventsSeen.length ? el("p", { text: `閲覧した段階・派生：${record.eventsSeen.join("、")}` }) : null,
        record.trueEndAsLover ? el("p", { text: "真エンド同行" }) : null,
      ])),
    ]) : null;
    const grid = el("div.gal-grid", { id: "gallery-items", role: "tabpanel" });
    const note = el("p.gal-note", { text: "見た一枚や受け取った写真が残ります。" });
    const tools = el("div.gal-viewer-tools");
    const content = el("div.gal-viewer-content");
    const position = el("span", { "aria-live": "polite" });
    const nav = el("div.gal-viewer-nav", [
      el("button", { dataset: { test: "gallery-prev" }, onclick: () => step(-1) }, [galleryIcon("prev"), "前の作品"]),
      position,
      el("button", { dataset: { test: "gallery-next" }, onclick: () => step(1) }, ["次の作品", galleryIcon("next")]),
    ]);
    const viewer = el("div.gal-viewer", { role: "dialog", "aria-modal": "true", "aria-label": "作品の閲覧", onclick: e => {
      if (content.contains(e.target)) closeViewer();
    } }, [tools, content, nav]);
    const closeButton = el("button.gal-close", { text: "閉じる", dataset: { test: "gallery-close" }, onclick: () => close() });
    const tabs = el("div.gal-tabs.gal-album-tabs", { role: "tablist", "aria-label": "コレクションの種類" }, GALLERY_TABS.map(([kind, name]) =>
      el("button.gal-tab", { role: "tab", id: "gallery-tab-" + kind, "aria-controls": "gallery-items",
        dataset: { kind, test: "gallery-tab-" + kind }, onclick: () => { tab = kind; render(); SE.select(); } },
      [name, " ", el("small")])));
    // 作品とアワード（#4619）の切り替え。アワードは一覧を開いた時の記録で描く
    let view = "works", awardsPanel = null;
    const works = [collection, tabs, grid];
    const switchButton = (id, text) => el("button", { type: "button", "aria-pressed": String(id === view),
      dataset: { view: id, test: "gallery-view-" + id }, onclick: () => setView(id) },
    [galleryIcon(id === "works" ? "still" : "awards"), text]);
    const viewSwitch = el("div.gal-switch", { role: "group", "aria-label": "表示する記録" }, [
      switchButton("works", "作品"), switchButton("awards", "アワード"),
    ]);
    function setView(id) {
      if (view === id) return;
      view = id;
      viewSwitch.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.view === view)));
      if (view === "awards" && !awardsPanel) { awardsPanel = galleryAwardsPanel(awards, { known: knownPeople, saves, clearedChapters: progress.clearedChapters }); box.append(awardsPanel); }
      for (const node of works) node.hidden = view !== "works";
      if (awardsPanel) awardsPanel.hidden = view !== "awards";
      SE.select();
    }
    const box = el("div.gal", { role: "dialog", "aria-modal": "true", "aria-label": "ギャラリー" }, [
      el("div.gal-head", [el("h2", [el("b", { text: "GALLERY" }), el("small", { text: "ギャラリー" })]), closeButton]), viewSwitch, ...works,
    ]);
    const overlay = el("div.gal-overlay.gal-album", [box, viewer]);
    function closeViewer() {
      cancelImageLoad?.();
      active = null; content.replaceChildren(); tools.replaceChildren();
      viewer.classList.remove("show"); box.inert = false;
      trigger?.scrollIntoView({ block: "nearest" });
      trigger?.focus({ preventScroll: true }); SE.cancel();
    }
    function close() {
      if (closed) return;
      cancelImageLoad?.();
      closed = true; observer?.disconnect();
      document.removeEventListener("keydown", onKey);
      if (overlay.parentNode === layers.modal) { layers.modal.classList.remove("show"); layers.modal.replaceChildren(); }
      resolve(); SE.cancel();
    }
    function onKey(e) {
      if (e.key === "Tab") {
        const root = active ? viewer : box;
        const nodes = [...root.querySelectorAll("button:not(:disabled):not([tabindex='-1']), select:not(:disabled), summary, [tabindex='0']")].filter(n => n.getClientRects().length);
        const first = nodes[0], last = nodes.at(-1);
        if (first && (!root.contains(document.activeElement) || e.shiftKey && document.activeElement === first || !e.shiftKey && document.activeElement === last)) {
          e.preventDefault(); (e.shiftKey ? last : first).focus();
        }
        return;
      }
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        const direction = e.key === "ArrowLeft" ? -1 : 1;
        if (active) {
          e.preventDefault(); step(direction);
        } else if (tabs.contains(e.target)) {
          e.preventDefault();
          const buttons = [...tabs.children];
          const target = buttons[(buttons.indexOf(e.target) + direction + buttons.length) % buttons.length];
          target.focus(); target.click();
        }
        return;
      }
      if (e.key !== "Escape") return;
      e.preventDefault(); e.stopPropagation();
      if (active) closeViewer(); else close();
    }
    function image(url, name) {
      return el("img.gal-media-image", { src: url, alt: name, onerror: e => {
        if (!e.target.isConnected || !content.contains(e.target)) return;
        e.target.hidden = true;
        content.append(el("p.gal-media-error", { text: "画像を読み込めませんでした。閉じて、もう一度開いてください。" }));
      } });
    }
    // CGの実際のimgを待つ。失敗表示はimage()の既存ハンドラに任せる。
    function trackImageLoad(img) {
      if (img.complete) return;
      const notice = loadingNotice("画像を読み込んでいます…", { inline: true }); // 一覧の中の絵の待ち（場面の切り替えではない）は小さな表示のまま
      let finish;
      const task = new Promise(resolve => {
        finish = () => {
          img.removeEventListener("load", finish);
          img.removeEventListener("error", finish);
          if (cancelImageLoad === finish) cancelImageLoad = null;
          // 閉じる・差し替え時はfinallyのマイクロタスクを待たずに消す。
          notice.onHide();
          resolve();
        };
        img.addEventListener("load", finish);
        img.addEventListener("error", finish);
      });
      cancelImageLoad = finish;
      void withLoadingNotice(task, {
        onShow: () => {
          if (cancelImageLoad === finish && img.isConnected && content.contains(img)) notice.onShow();
        },
        onHide: notice.onHide,
      });
    }
    let visible = [];
    function step(direction) {
      if (!active || visible.length < 2) return;
      const index = (visible.indexOf(active) + direction + visible.length) % visible.length;
      show(visible[index], grid.querySelectorAll("button.gal-cell")[index]);
    }
    // 複数指の操作では送らない。
    let swipe = null;
    content.addEventListener("touchstart", e => {
      swipe = e.touches.length === 1 ? e.touches[0] : null;
    }, { passive: true });
    content.addEventListener("touchend", e => {
      if (!swipe) return;
      const dx = e.changedTouches[0].clientX - swipe.clientX;
      const dy = e.changedTouches[0].clientY - swipe.clientY;
      swipe = null;
      if (Math.abs(dx) > Math.max(45, Math.abs(dy) * 1.5)) step(dx > 0 ? -1 : 1);
    }, { passive: true });
    function show(entry, button) {
      if (!entry.unlocked || closed) return;
      active = entry; trigger = button; showAuto = false;
      nav.hidden = visible.length < 2;
      position.textContent = `${visible.indexOf(active) + 1} / ${visible.length}`;
      box.inert = true;
      viewer.classList.add("show"); drawViewer(); SE.select();
    }
    function drawViewer() {
      cancelImageLoad?.();
      content.replaceChildren();
      const back = el("button.btn", { text: "一覧へ戻る", dataset: { test: "gallery-viewer-close" }, onclick: closeViewer });
      const controls = [el("strong", { text: active.title }), back];
      if (active.photo) {
        content.append(printedPurikura(active.photo, photoName));
      } else if (active.doodle && !showAuto && doodledPhoto(active.cg, active.doodle, active.title)) {
        // 自分でらくがきした写真（VPO22）。おまかせの落書きの絵にも切り替えられる
        content.append(doodledPhoto(active.cg, active.doodle, active.title + "（自分でらくがき）"));
        controls.splice(1, 0, el("button.btn", { text: "おまかせの落書きを見る", dataset: { test: "gallery-doodle-auto" }, onclick: () => { showAuto = true; drawViewer(); } }));
      } else {
        // 縦画面のスチルは、本編で見たのと同じ縦の絵で開く。写真（チェキ・プリクラ）は横長の絵のまま（ART62）
        const tall = active.kind === "still" && document.documentElement.dataset.vt === "on" && portraitStillUrl(active.cg);
        const img = image(tall || cgUrl(active.cg), active.title);
        content.append(img);
        trackImageLoad(img);
        if (active.doodle && doodledPhoto(active.cg, active.doodle, active.title)) {
          controls.splice(1, 0, el("button.btn", { text: "自分の落書きを見る", dataset: { test: "gallery-doodle-own" }, onclick: () => { showAuto = false; drawViewer(); } }));
        }
      }
      tools.replaceChildren(...controls);
      if (!nav.contains(document.activeElement)) back.focus({ preventScroll: true });
    }
    function thumbnail(url) {
      return el("img", { src: url, alt: "", loading: "lazy", onerror: e => {
        e.target.replaceWith(el("span.gal-media-symbol", { text: "画像なし", "aria-hidden": "true" }));
      } });
    }
    function render() {
      const char = character.value;
      characterLabel.textContent = CHAR_LABELS[char] || "キャラ別";
      characters.classList.toggle("filtered", Boolean(char));
      const current = stats.byChar[char] || stats;
      rate.replaceChildren("収集率 ", el("b", { text: `${current.rate}%` }));
      fraction.textContent = `スチル ${current.unlocked} / ${current.total}`;
      meter.style.setProperty("--rate", current.rate + "%");
      const filtered = entries.filter(entry => {
        const guest = entry.photo?.people[1];
        const person = entry.char || (Object.hasOwn(CHAR_LABELS, guest) ? guest : "other");
        return !char || person === char;
      });
      const byKind = kind => kind === "all" ? filtered : filtered.filter(entry => entry.kind === kind);
      const items = byKind(tab);
      visible = items.filter(entry => entry.unlocked);
      for (const button of tabs.children) {
        const kind = button.dataset.kind;
        const group = byKind(kind);
        button.querySelector("small").textContent = group.length ? `${group.filter(e => e.unlocked).length}/${group.length}`
          : "対象なし";
        button.setAttribute("aria-selected", String(kind === tab));
        button.tabIndex = kind === tab ? 0 : -1;
      }
      grid.dataset.kind = tab;
      grid.setAttribute("aria-labelledby", "gallery-tab-" + tab);
      grid.scrollTop = 0;
      const groupLocked = document.documentElement.dataset.look === "vertical";
      const cells = groupLocked ? visible : items;
      grid.replaceChildren(...cells.map(entry => {
        if (!entry.unlocked) return el("div.gal-cell.locked", [
          el("span", { text: "？？？" }), galleryHint(entry) ? el("small", { text: galleryHint(entry) }) : null,
        ]);
        const button = el("button.gal-cell", { title: entry.title, "aria-label": entry.title,
          dataset: { test: "gal-" + entry.id, cg: entry.cg, kind: entry.kind }, onclick: () => show(entry, button) });
        const own = entry.doodle ? doodledPhoto(entry.cg, entry.doodle, entry.title) : null;
        if (own) { own.classList.add("gal-photo-thumb", "gal-doodle-thumb"); button.append(own); }
        else if (entry.cg) button.append(thumbnail(cgThumbUrl(entry.cg) || cgUrl(entry.cg)));
        else if (entry.photo) {
          const thumb = printedPurikura(entry.photo, photoName);
          thumb.classList.add("gal-photo-thumb");
          if (thumb.dataset.doodle === "own") thumb.classList.add("gal-doodle-thumb");
          button.append(thumb);
        }
        else button.append(el("span.gal-media-symbol", { text: "PHOTO" }));
        button.append(el("span.gal-caption", { text: entry.title }));
        return button;
      }));
      if (routes && tab === "all" && !char) grid.prepend(routes);
      if (!items.length) {
        grid.append(el("p.gal-empty", { text: "該当する作品はありません。" }));
        if (char) grid.append(el("button.gal-reset", { text: "絞り込みを解除", onclick: () => {
          character.value = ""; render(); character.focus(); SE.select();
        } }));
      } else {
        if (!visible.length) grid.append(note);
        if (groupLocked) grid.append(...lockedGalleryGroups(items));
        if (visible.length) grid.append(note);
      }
    }
    render(); layers.modal.replaceChildren(overlay); layers.modal.classList.add("show");
    document.addEventListener("keydown", onKey);
    observer = new MutationObserver(() => { if (!overlay.isConnected) close(); });
    observer.observe(layers.modal, { childList: true });
    closeButton.focus({ preventScroll: true }); SE.card(); // 開く音（LIMEの着信音は使わない）
  });
}
