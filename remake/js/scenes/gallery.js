// タイトルのコレクション。見たCG・受取写真と、章クリアで開く採用済み漫画。
import { parseCastSave } from "../core/legacy-cast-save.js";
import { el } from "../core/util.js";
import { DB, cgUrl, cgThumbUrl, realName } from "../core/data.js";
import { layers, loadingNotice } from "../core/ui.js";
import { withLoadingNotice } from "../core/module-loading.js";
import { state, SAVE_SLOTS, readSlot } from "../core/state.js";
import { SE } from "../core/audio.js";
import { readGalleryProgress, recordGalleryProgress, shouldAnnounceCompletion, markCompletionAnnounced } from "../core/gallery-progress.js";
import { CHAR_LABELS, GALLERY_TABS, galleryEntries, galleryStats, galleryHint } from "../core/gallery-catalog.js";
import { printedPurikura, doodledPhoto } from "../core/purikura-photo.js";
import { awardEntries, awardStats, scanAwards, awardKnownCharacters, readAwards } from "../core/awards.js";
import { AWARD_TIERS, AWARD_TIER_ORDER } from "../core/awards-data.js";
import { awardArt } from "../core/award-art.js";
import { rewardItems, claimStatus, claimableAwardIds, claimAward } from "../core/award-rewards.js";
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

function awardRewardLine(items, concealed) {
  if (concealed) return el("span.gal-award-reward", { text: "報酬：？？？" });
  return el("span.gal-award-reward", { "aria-label": "報酬" }, items.map(item =>
    el("span.gal-award-reward-item", [rewardIcon(item), item.text])));
}

const AWARD_FILTERS = [
  ["all", "すべて"], ["pending", "未受取"], ["earned", "獲得済"], ["locked", "未獲得"], ["people", "人ごと"],
];

// 最初に作った札を切り替えるだけにして、絵や開閉状態を使い回す。
function filterAwards(panel, filter) {
  panel.dataset.filter = filter;
  // 人物だけを見ているときに、表示外の報酬までまとめて受け取らないようにする。
  const claimAll = panel.querySelector(".gal-award-claim-all");
  if (claimAll) claimAll.hidden = filter === "people" || filter === "locked";
  for (const button of panel.querySelectorAll(".gal-award-filters button")) {
    button.setAttribute("aria-pressed", String(button.dataset.filter === filter));
  }
  let count = 0;
  for (const list of panel.querySelectorAll(".gal-award-list")) {
    const people = list.classList.contains("gal-award-people");
    let visible = 0;
    for (const row of list.children) {
      const show = filter === "all" || (filter === "people" && people) || (filter === "pending" && row.dataset.pending === "true")
        || (filter === "earned" && row.dataset.earned === "true") || (filter === "locked" && row.dataset.earned !== "true");
      row.hidden = !show;
      if (show) visible++;
    }
    list.hidden = !visible;
    if (people) panel.querySelector(".gal-award-section").hidden = !visible;
    count += visible;
  }
  const empty = panel.querySelector(".gal-award-empty");
  empty.hidden = count > 0;
  empty.textContent = count ? "" : filter === "pending" ? "未受取の報酬はありません。" : "該当するアワードはありません。";
}

export function galleryAwardsPanel(entries = awardEntries(), {
  known = new Set(), onClaim = null, saves = [], clearedChapters = [], expanded = new Set(),
} = {}) {
  const stats = awardStats(entries);
  const ledger = onClaim ? readAwards() : null;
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
    const concealed = stage === "concealed";
    // ゲーム中は開いた札だけ条件と受取ボタンを作る。読み取り専用の図鑑では全件の説明を持つ。
    const detailBody = () => {
      const condition = stranger ? "まだ出会っていない人のアワード。"
        : concealed ? "？？？"
        : stage === "hint" ? e.locked || `第${e.chapter}章の物語を進める。` : e.condition;
      return el("div.gal-award-detail-body", [
        el("div.gal-award-caption", [
          el("b", { text: stage === "hint" ? "ヒント" : "獲得条件" }),
          !concealed ? el("span.gal-award-tier", { text: tier.label }) : null,
        ]),
        el("p.gal-award-cond", { text: condition }),
        hasReward && concealed ? awardRewardLine(rewards, true) : null,
        pending ? claimLine(e) : null,
      ]);
    };
    const open = expanded.has(e.id);
    const toggle = ({ currentTarget }) => {
      if (!currentTarget.open) return;
      const first = currentTarget.childElementCount === 1;
      if (first) currentTarget.append(detailBody());
      // 画面下端で開いたときにも受取ボタンを見せる。受取後の再描画では位置を保つ。
      if (first || currentTarget.contains(document.activeElement)) currentTarget.scrollIntoView({ block: "nearest" });
    };
    return el(`li.gal-award.tier-${e.tier}${e.earned ? "" : ".locked"}`, { dataset: { test: "gal-award-" + e.id, earned: String(e.earned), pending: String(pending), stage } }, [
      el("details.gal-award-detail", { open, ontoggle: toggle, dataset: { awardId: e.id } }, [
        el("summary.gal-award-toggle", [
          // 伏せ・ヒントでは汎用の「？」。隠しアワードは条件段階でも獲得まで絵を伏せる。
          awardArt(e, "gal-award-icon", { lazy: true, secret: hide }),
          el("span.gal-award-body", [
            el("span.gal-award-heading", [
              el("strong.gal-award-name", { text: e.earned ? e.name : "？？？" }),
              claimed ? el("span.gal-award-claimed", { text: "受取済", dataset: { test: "gal-award-claimed-" + e.id } })
                : el("span.gal-award-status", { text: pending ? "未受取" : e.earned ? "獲得済" : "未獲得" }),
            ]),
            hasReward && !concealed ? awardRewardLine(rewards, false) : el("span.gal-award-tier", { text: tier.label }),
          ]),
        ]),
        !onClaim || open ? detailBody() : null,
      ]),
    ]);
  };
  // 受け取りの札。MENU から開いた時だけ押せる。タイトルでは受け取れる場所を書く
  const claimLine = e => {
    if (!onClaim) return el("span.gal-award-claim-note", { text: "ゲーム中の MENU →「アワード」で受け取れる" });
    const status = claimStatus(e.id, ledger);
    return el("button.gal-award-claim", { type: "button", text: status.ok ? "受け取る" : status.reason, disabled: !status.ok,
      dataset: { test: "gal-award-claim-" + e.id }, onclick: () => onClaim([e.id], e.id) });
  };
  const ready = onClaim ? claimableAwardIds(entries) : [];
  const filters = el("div.gal-award-filters", { role: "group", "aria-label": "アワードを絞り込む" },
    AWARD_FILTERS.map(([id, text]) => el("button", {
      type: "button", text, "aria-pressed": String(id === "all"), dataset: { filter: id, test: `award-filter-${id}` },
      onclick: () => {
        if (panel.dataset.filter === id) return;
        SE.select();
        filterAwards(panel, id);
        panel.scrollTop = 0;
      },
    })));
  const panel = el("section.gal-awards", { "aria-label": "アワード", dataset: { test: "gallery-awards", filter: "all" } }, [
    el("div.gal-award-summary", [
      el("div.gal-award-progress", [
        el("span", { text: "獲得数" }),
        el("strong", [String(stats.earned), el("small", { text: ` / ${stats.total}` })]),
        el("b", { text: `${stats.rate}%` }),
        el("div.gal-award-gauge", { "aria-hidden": "true" }, [el("i", { style: { width: `${stats.rate}%` } })]),
      ]),
      tiers,
    ]),
    ready.length ? el("button.gal-award-claim.gal-award-claim-all", {
      type: "button", dataset: { test: "gal-award-claim-all" }, onclick: () => onClaim(ready),
    }, ["まとめて受け取る", el("span", { text: `${ready.length}件` })]) : null,
    filters,
    el("ul.gal-award-list", main.sort(sortAwards).map(row)),
    people.length ? el("h3.gal-award-section", { text: `人ごと　${stats.byKind.character.earned} / ${stats.byKind.character.total}` }) : null,
    people.length ? el("ul.gal-award-list.gal-award-people", people.sort((a, b) => rank[a.tier] - rank[b.tier]).map(row)) : null,
    el("p.gal-award-empty", { hidden: true, role: "status" }),
  ]);
  return panel;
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
    const closeButton = el("button.gal-close", { type: "button", text: "メニューへ戻る", dataset: { test: "awards-close" }, onclick: () => close() });
    const box = el("div.gal.gal-award-book", [el("div.gal-head", [el("h2", { text: "アワード" }), closeButton])]);
    // 縦画面の一覧は本編の通知に重なるので、受取結果は一覧の上で知らせる。
    const receipt = el("div.gal-award-receipt", { role: "status" });
    let receiptTimer;
    const overlay = el("div.gal-overlay.gal-award-overlay", { role: "dialog", "aria-modal": "true", "aria-label": "アワード", dataset: { test: "awards-menu" } }, [box, receipt]);
    let panel = null;
    const draw = (focusAwardId = null) => {
      const keep = panel?.scrollTop || 0;
      const filter = panel?.dataset.filter || "all";
      const expanded = new Set(Array.from(panel?.querySelectorAll(".gal-award-detail[open]") || [], detail => detail.dataset.awardId));
      const next = galleryAwardsPanel(awardEntries(), {
        known, onClaim: claim, saves, expanded, clearedChapters: readGalleryProgress().clearedChapters,
      });
      if (filter !== "all") filterAwards(next, filter);
      if (panel) panel.replaceWith(next); else box.append(next);
      panel = next;
      panel.scrollTop = keep;
      if (focusAwardId) {
        const row = panel.querySelector(`[data-award-id="${CSS.escape(focusAwardId)}"] > summary`);
        const focus = row && !row.closest("[hidden]") ? row : panel.querySelector('.gal-award-filters [aria-pressed="true"]');
        focus.focus({ preventScroll: true });
        focus.scrollIntoView({ block: "nearest" });
      }
    };
    async function claim(ids, focusAwardId) {
      if (busy || closed) return;
      busy = true;
      try {
        const got = [];
        for (const id of ids) { const text = await claimAward(id); if (text) got.push(text); }
        if (got.length && !closed) {
          SE.get?.();
          const items = got.join("・");
          receipt.textContent = got.length > 1 && items.length > 40 ? `報酬を${got.length}件受け取りました` : `受け取った：${items}`;
          clearTimeout(receiptTimer);
          receiptTimer = setTimeout(() => { receipt.textContent = ""; }, 3200);
        }
      } finally { busy = false; }
      if (!closed) {
        draw(focusAwardId);
        if (!focusAwardId) panel.querySelector('.gal-award-filters [aria-pressed="true"]').focus({ preventScroll: true });
      }
    }
    function close() {
      if (closed) return;
      closed = true;
      clearTimeout(receiptTimer);
      document.removeEventListener("keydown", onKey);
      if (overlay.parentNode === layers.modal) { layers.modal.classList.remove("show"); layers.modal.replaceChildren(); }
      SE.cancel(); resolve();
    }
    function onKey(e) { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(); } }
    draw();
    layers.modal.replaceChildren(overlay); layers.modal.classList.add("show");
    document.addEventListener("keydown", onKey);
    closeButton.focus({ preventScroll: true }); SE.card();
  });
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
      el("i.gal-lock-art", { "aria-hidden": "true" }),
      el("span.gal-lock-label", [el("strong", { text: name }), el("small", { text: "解放のヒント" })]),
      el("span.gal-lock-count", { text: `未解放 ${locked.length}${kind === "comic" ? "話" : "枚"}` }),
    ]);
    const rows = Array.from(hints, ([hint, count]) => el("li", [
      el("span", { text: hint }), el("b", { text: `×${count}` }),
    ]));
    groups.push(el("details.gal-lock-group", { dataset: { kind } }, [summary, el("ul", rows)]));
  }
  return groups;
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
  const awardCount = awardStats(awards);
  const progress = readGalleryProgress();
  const entries = galleryEntries(DB.manifest, DB.gallery, progress, seen());
  const stats = galleryStats(entries);
  const announceComplete = shouldAnnounceCompletion(stats, progress);
  if (announceComplete) markCompletionAnnounced();
  const fraction = s => `${s.unlocked} / ${s.total}（${s.rate}%）`;
  // 中身が1つも無い札（採用前の漫画）は「0/0」でなく「準備中」と読ませる
  const tabCount = s => s.total === 0 ? "準備中" : `${s.unlocked}/${s.total}`;
  return new Promise(resolve => {
    let tab = "all", closed = false, active = null, page = 0, trigger = null, showAuto = false;
    let observer;
    let cancelImageLoad = null;
    const count = el("span.gal-count");
    const collection = el("div.gal-collection", [
      el("strong.gal-rate", { text: `収集率 ${stats.rate}%（${stats.unlocked}/${stats.total}）` }),
      stats.total > 0 && stats.rate === 100 ? el("span.gal-complete", { text: "★コンプリート" }) : null,
      announceComplete ? el("span.gal-complete-notice", { text: "収集率100%を達成しました" }) : null,
    ]);
    const characters = el("div.gal-characters", { "aria-label": "キャラ別収集率" },
      Object.entries(CHAR_LABELS).filter(([char]) => stats.byChar[char].total > 0).map(([char, label]) => {
        const s = stats.byChar[char];
        return el("span", { text: `${label} ${s.unlocked}/${s.total}（${s.rate}%）` });
      }));
    const recordedRoutes = Object.entries(progress.routeRecords);
    const routes = recordedRoutes.length ? el("section.gal-route-records", { "aria-label": "ルート記録" }, [
      el("h3", { text: "ルート記録" }),
      ...recordedRoutes.map(([char, record]) => el("div.gal-route-record", [
        // 収集率の行に無い恋人（ひより・サメちゃん・ヌール等）も、内部IDではなく名前で出す
        el("strong", { text: Object.hasOwn(CHAR_LABELS, char) ? CHAR_LABELS[char] : photoName(char) }),
        record.becameLover ? el("p", { text: "恋人成立" }) : null,
        record.eventsSeen.length ? el("p", { text: `閲覧した段階・派生：${record.eventsSeen.join("、")}` }) : null,
        record.trueEndAsLover ? el("p", { text: "真エンド同行" }) : null,
      ])),
    ]) : null;
    const grid = el("div.gal-grid", { id: "gallery-items", role: "tabpanel" });
    const note = el("p.gal-note", { text: "見た一枚や受け取った写真が残ります。漫画は章クリアで解放。" });
    const tools = el("div.gal-viewer-tools");
    const content = el("div.gal-viewer-content");
    const viewer = el("div.gal-viewer", { role: "dialog", "aria-modal": "true", "aria-label": "作品の閲覧", onclick: e => {
      // ページ送りで押したボタンが置換されても、元のイベント経路を使う。
      if (!e.composedPath().includes(tools) && !e.target.closest(".gal-comic-scroll")) closeViewer();
    } }, [tools, content]);
    const closeButton = el("button.gal-close", { text: "閉じる", dataset: { test: "gallery-close" }, onclick: () => close() });
    const tabs = el("div.gal-tabs", { role: "tablist", "aria-label": "コレクションの種類" }, GALLERY_TABS.map(([kind, name]) =>
      // 札は「名前 解放数/総数」だけ（割合は札の title と上の収集率で読む）。5枚の札が横1列に収まり、押せる大きさを保つ
      el("button.gal-tab", { text: `${name} ${tabCount(kind === "all" ? stats : stats.byKind[kind])}`, title: fraction(kind === "all" ? stats : stats.byKind[kind]), role: "tab", "aria-controls": "gallery-items", "aria-selected": kind === tab ? "true" : "false",
        dataset: { kind, test: "gallery-tab-" + kind }, onclick: () => { tab = kind; render(); SE.select(); } })));
    // 作品とアワード（#4619）の切り替え。アワードは一覧を開いた時の記録で描く
    let view = "works", awardsPanel = null;
    const works = [tabs, characters, routes, grid, note, collection, count].filter(Boolean);
    const switchButton = (id, text) => el("button", { type: "button", text, "aria-pressed": String(id === view),
      dataset: { view: id, test: "gallery-view-" + id }, onclick: () => setView(id) });
    const viewSwitch = el("div.gal-switch", { role: "group", "aria-label": "表示する記録" }, [
      switchButton("works", "作品"), switchButton("awards", `アワード ${awardCount.earned}/${awardCount.total}`),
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
    const box = el("div.gal", [
      el("div.gal-head", [el("h2", { text: "GALLERY" }), collection, count, closeButton]), viewSwitch, tabs, characters, routes, grid, note,
    ]);
    const overlay = el("div.gal-overlay", [box, viewer]);
    function closeViewer() {
      cancelImageLoad?.();
      active = null; content.replaceChildren(); tools.replaceChildren();
      viewer.classList.remove("show");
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
        const nodes = [...root.querySelectorAll("button:not(:disabled), summary, [tabindex='0']")].filter(n => n.getClientRects().length);
        const first = nodes[0], last = nodes.at(-1);
        if (first && (!root.contains(document.activeElement) || e.shiftKey && document.activeElement === first || !e.shiftKey && document.activeElement === last)) {
          e.preventDefault(); (e.shiftKey ? last : first).focus();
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
    function show(entry, button) {
      if (!entry.unlocked || closed) return;
      active = entry; page = 0; trigger = button; showAuto = false;
      viewer.classList.add("show"); drawViewer(); SE.select();
    }
    function drawViewer() {
      cancelImageLoad?.();
      content.replaceChildren();
      const back = el("button.btn", { text: "一覧へ戻る", dataset: { test: "gallery-viewer-close" }, onclick: closeViewer });
      const controls = [el("strong", { text: active.title }), back];
      if (active.kind === "comic") {
        const pages = active.pages;
        const previous = el("button.btn", { text: "前のページ", disabled: page === 0, dataset: { test: "gallery-page-prev" }, onclick: () => { page--; drawViewer(); } });
        const next = el("button.btn", { text: "次のページ", disabled: page === pages.length - 1, dataset: { test: "gallery-page-next" }, onclick: () => { page++; drawViewer(); } });
        const scroll = el("div.gal-comic-scroll", { tabindex: "0", "aria-label": "漫画。スクロールして読む" }, [image(pages[page], active.title + " " + (page + 1) + "ページ")]);
        const zoom = el("button.btn", { text: "拡大", "aria-pressed": "false", dataset: { test: "gallery-zoom" }, onclick: () => {
          const on = scroll.classList.toggle("zoomed"); zoom.textContent = on ? "全体表示" : "拡大"; zoom.setAttribute("aria-pressed", String(on));
        } });
        controls.splice(1, 0, previous, el("span", { text: (page + 1) + " / " + pages.length, dataset: { test: "gallery-page-count" } }), next, zoom);
        content.append(scroll);
      } else if (active.photo) {
        content.append(printedPurikura(active.photo, photoName));
      } else if (active.doodle && !showAuto && doodledPhoto(active.cg, active.doodle, active.title)) {
        // 自分でらくがきした写真（VPO22）。おまかせの落書きの絵にも切り替えられる
        content.append(doodledPhoto(active.cg, active.doodle, active.title + "（自分でらくがき）"));
        controls.splice(1, 0, el("button.btn", { text: "おまかせの落書きを見る", dataset: { test: "gallery-doodle-auto" }, onclick: () => { showAuto = true; drawViewer(); } }));
      } else {
        const url = cgUrl(active.cg);
        const img = image(url, active.title);
        content.append(img);
        trackImageLoad(img);
        if (active.doodle && doodledPhoto(active.cg, active.doodle, active.title)) {
          controls.splice(1, 0, el("button.btn", { text: "自分の落書きを見る", dataset: { test: "gallery-doodle-own" }, onclick: () => { showAuto = false; drawViewer(); } }));
        }
      }
      tools.replaceChildren(...controls); back.focus({ preventScroll: true });
    }
    function thumbnail(url) {
      return el("img", { src: url, alt: "", loading: "lazy", onerror: e => {
        e.target.replaceWith(el("span.gal-media-symbol", { text: "画像なし", "aria-hidden": "true" }));
      } });
    }
    function render() {
      const items = entries.filter(entry => tab === "all" || entry.kind === tab);
      count.textContent = fraction(tab === "all" ? stats : stats.byKind[tab]);
      tabs.querySelectorAll("button").forEach(button => button.setAttribute("aria-selected", String(button.dataset.kind === tab)));
      grid.dataset.kind = tab;
      const groupLocked = document.documentElement.dataset.look === "vertical";
      const cells = groupLocked ? items.filter(entry => entry.unlocked) : items;
      grid.replaceChildren(...cells.map(entry => {
        if (!entry.unlocked) return el("div.gal-cell.locked", [
          el("span", { text: "？？？" }), galleryHint(entry) ? el("small", { text: galleryHint(entry) }) : null,
        ]);
        const button = el("button.gal-cell", { title: entry.title, "aria-label": entry.title,
          dataset: { test: "gal-" + entry.id, cg: entry.cg, kind: entry.kind }, onclick: () => show(entry, button) });
        const own = entry.doodle ? doodledPhoto(entry.cg, entry.doodle, entry.title) : null;
        if (own) { own.classList.add("gal-photo-thumb", "gal-doodle-thumb"); button.append(own); }
        else if (entry.cg) button.append(thumbnail(cgThumbUrl(entry.cg) || cgUrl(entry.cg)));
        else if (entry.kind === "comic") button.append(thumbnail(entry.pages[0]));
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
      if (groupLocked) grid.append(...lockedGalleryGroups(items));
      if (!items.length) grid.append(el("p.gal-empty", { text: tab === "comic" ? "漫画は準備中です。" : "物語で出会った一枚が、ここに並びます。" }));
    }
    render(); layers.modal.replaceChildren(overlay); layers.modal.classList.add("show");
    document.addEventListener("keydown", onKey);
    observer = new MutationObserver(() => { if (!overlay.isConnected) close(); });
    observer.observe(layers.modal, { childList: true });
    closeButton.focus({ preventScroll: true }); SE.card(); // 開く音（LIMEの着信音は使わない）
  });
}
