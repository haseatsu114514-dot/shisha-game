import { el } from "./util.js";
import { buildVersioned } from "./asset-version.js";
import { prepareImage } from "./loading-prefetch.js";
import { addCityLights, prepareFlavor, recordFlavor, showFlavor, warmNextFlavor } from "./loading-flavor-view.js";
import { LOADING_COMICS, eligibleLoadingComics } from "./loading-comics.js";
import { LOADING_NOTICE_DELAY_MS } from "./module-loading.js";

const FLAVOR_ADVANCE_MS = 10000;
let active = null, previousComic = null, upcomingComic = null, preferredComic = null, lastReadAt = -Infinity, lastOptionalAt = -Infinity;
// Reading hold: a tap or key is accepted only after the art has been on screen this long and this long
// after preparation finished, so taps left over from the previous screen cannot skip an unread comic.
const READ_GUARD_SHOWN_MS = 700, READ_GUARD_READY_MS = 250;
// Right after a comic was read, a follow-up wait shows progress only, without a second reading hold.
const FIXED_GAP_MS = 2000;
// 任意の待ち（本編のミニゲーム開始＝activity）で解説を出したら、次の任意の解説まで最低この間隔を空ける（紫タイル廃止・B案）。
// 起動・章の開始/再開のような固定の場面は従来どおり毎回出す（オーナー指示）ので、この間隔の対象にしない。
// 対象を activity に限るのは、本編で任意表示になるのがミニゲーム開始だけのため（試遊プレビュー等の素の呼び出しは従来どおり）。
const OPTIONAL_INTERVAL_MS = 90000;
// Comic art is given this long. Missing or slower art leaves the plain gate, which never holds.
// For players the comic is a must (comicLoadingRequired): give its images more time on a slow line.
const ART_TIMEOUT_MS = 4000, REQUIRED_ART_TIMEOUT_MS = 15000;
const LOADING_COMICS_MODE_KEY = "suien_loading_comics";
// The next comic's art is fetched this long after a gate closes, behind the scene that just opened.
const WARM_DELAY_MS = 1500;
// 準備完了のあと、これだけ押されないと「進む」の札を指す矢印を動かす（2026-12-01 オーナー
// 「完了した後に数十秒あまりにも次へみたいなのタップしないと矢印とかとボタン押してねってアナウンス出るようにしたい」
// → 同日「タップで進むって書いてあるし矢印が動くだけでいいかも　触られてなかったら」で、文の案内はやめて矢印だけにした）。
const IDLE_HINT_MS = 20000;

function loadingComicsMode() {
  try {
    return localStorage.getItem(LOADING_COMICS_MODE_KEY);
  } catch { /* 保存を読めない環境はプレイヤーの既定で動く */ }
}

/**
 * 決まった場面（章の始め・セーブからの再開・起動）で、待ちがなくても全画面を出すか。
 * #4821 で設定「ロード画面の漫画」を廃止し、プレイヤーには常に出す（旧保存値は無視する）。
 * 自動操作のブラウザでは従来の既定（待ちが長いときだけ）のままにし、検査は
 * localStorage の suien_loading_comics を "always" / "wait" にして明示的に切り替える。
 */
export function comicLoadingRequired() {
  if (typeof navigator !== "undefined" && navigator.webdriver === true) {
    const mode = loadingComicsMode();
    if (mode === "always") return true;
    if (mode === "wait") return false;
    return false;
  }
  return true;
}

let stylesheet, chromeAssets, chromeSettled = false;
function loadStyle() {
  if (!stylesheet) stylesheet = new Promise((resolve, reject) => {
    // The game page (index.html) already has this sheet in css/bundle-2.css for its static boot screen.
    if (getComputedStyle(document.documentElement).getPropertyValue("--loading-sheet").trim() === "1") return resolve();
    const link = el("link", { rel: "stylesheet", href: buildVersioned(new URL("../../css/loading.css", import.meta.url).href) });
    link.onload = resolve;
    link.onerror = () => { link.remove(); stylesheet = null; reject(new Error("Loading stylesheet failed")); };
    document.head.append(link);
  });
  return stylesheet;
}

function ensureChromeAssets(flavor = false) {
  if (!chromeAssets || chromeAssets.flavor !== flavor) {
    const bootAssets = typeof window !== "undefined" ? window.SUIEN_BOOT_ASSETS : null;
    const decode = src => {
      if (typeof Image === "undefined") return { img: null, ready: Promise.resolve() };
      const img = new Image();
      img.decoding = "async";
      img.src = src;
      const ready = (typeof img.decode === "function"
        ? img.decode()
        : new Promise(resolve => { img.onload = img.onerror = resolve; })
      ).catch(() => {});
      return { img, ready };
    };
    const bg = bootAssets?.bg ? { img: bootAssets.bg, ready: bootAssets.ready } : decode(new URL(flavor ? "../../img/ui/loading/flavor-night.webp" : "../../img/ui/loading/loading_bg.webp", import.meta.url).href);
    const skyline = flavor && !bootAssets ? decode(new URL("../../img/ui/loading/sakae.webp", import.meta.url).href) : null;
    const logo = bootAssets?.logo ? { img: bootAssets.logo, ready: bootAssets.ready } : decode(new URL("../../img/ui/ui_title_logo_rich.webp", import.meta.url).href);
    const font = bootAssets || flavor ? "Suien Title" : "Suien Gothic";
    const fonts = typeof document !== "undefined" && document.fonts
      ? Promise.race([
          Promise.all(["500", "700"].map(w => document.fonts.load(`${w} 20px "${font}"`, "水煙前線似顔絵LOADING…準備完了クリックタップで進む"))),
          new Promise(resolve => setTimeout(resolve, REQUIRED_ART_TIMEOUT_MS)),
        ]).catch(() => {})
      : Promise.resolve();
    const imagesReady = bootAssets?.ready || Promise.race([
      Promise.all([bg.ready, skyline?.ready, logo.ready]),
      new Promise(resolve => setTimeout(resolve, REQUIRED_ART_TIMEOUT_MS)),
    ]);
    chromeAssets = {
      flavor, bg: bg.img, skyline: bootAssets?.skyline ?? skyline?.img,
      logo: logo.img,
      ready: Promise.all([imagesReady, fonts]).then(() => { chromeSettled = true; }),
    };
  }
  return chromeAssets.ready;
}

function validPanel(panel) {
  if (!panel.src || !panel.alt) return false;
  const r = panel.region;
  return !r || [r.x, r.y, r.width, r.height, r.sourceWidth, r.sourceHeight].every(Number.isFinite) &&
    r.x >= 0 && r.y >= 0 && r.width > 0 && r.height > 0 &&
    r.x + r.width <= r.sourceWidth && r.y + r.height <= r.sourceHeight;
}

function comicPool(comics, { context = "default", chapter = 1, isMet = null, isRead = null, shownHistory = null } = {}) {
  // isMet(id): the player has met that character. Comics list their cast; one is shown only after
  // meeting everyone in it (loading-comics.js). Without isMet (previews) the cast is not checked.
  const eligible = eligibleLoadingComics(comics, { context, chapter, isMet }).filter(comic => comic.panels.every(validPanel));
  if (shownHistory && eligible.length) {
    // Unseen episodes tie at -1. Once all have appeared, rotate the oldest eligible one to the back.
    const history = shownHistory();
    const alternatives = eligible.filter(comic => comic.id !== history.at(-1));
    const candidates = alternatives.length ? alternatives : eligible;
    const oldest = Math.min(...candidates.map(comic => history.indexOf(comic.id)));
    return candidates.filter(comic => history.indexOf(comic.id) === oldest);
  }
  const unread = isRead ? eligible.filter(comic => !isRead(comic.id)) : [];
  const candidates = unread.length ? unread : eligible;
  const fresh = candidates.filter(comic => comic.id !== previousComic);
  return fresh.length ? fresh : candidates;
}
// Presentation uses its own entropy; do not consume gameplay Math.random().
const draw = pool => pool.length ? pool[crypto.getRandomValues(new Uint32Array(1))[0] % pool.length] : null;

export function selectLoadingComic(comics, options = {}) {
  const eligible = eligibleLoadingComics(comics, options).filter(comic => comic.panels.every(validPanel));
  const pool = comicPool(comics, options);
  // A comic already chosen on the static boot screen (preferLoadingComic) continues as the same episode
  // whenever it is eligible, even if the player's save has other unread comics. A speculatively warmed
  // comic (warmNextLoadingComic) is used while it is still a fair pick in pool.
  const chosen = (preferredComic && eligible.find(comic => comic.id === preferredComic))
    || pool.find(comic => comic.id === upcomingComic)
    || draw(pool);
  preferredComic = upcomingComic = null;
  if (chosen) previousComic = chosen.id;
  return chosen;
}

/** 次のロード画面で、出せる話ならこの話を出す（起動直後の画面に先に出した漫画を、同じ話のまま続ける。index.html）。 */
export function preferLoadingComic(id) {
  if (typeof id === "string" && id) preferredComic = upcomingComic = id;
}

// carriedArt: reuse decoded images if the same episode is chosen again later.
let primedArt = null, carriedArt = null;
/**
 * その話の2コマに、もう読み込んだ画像（起動画面の <img>）をそのまま使う。取り直さないので、遅い回線でも
 * 起動画面と同じ漫画がすぐ出る（ロード画面が開いた時点で届いていなければ、その読み込みを待つ）。
 */
export function primeLoadingArt(id, images) {
  primedArt = typeof id === "string" && id && Array.isArray(images) && images.length === 2 ? { id, images } : null;
}

/**
 * 次に出す漫画を先に決めて、2コマの絵を裏で取得しておく（デコードした絵は持たない。取得だけなので軽い）。
 * 決まった場面のロード画面は待ちがなくても出るので、絵が先に届いていれば、出た瞬間から漫画が読める。
 */
export function warmNextLoadingComic(comics = LOADING_COMICS, options = {}) {
  const comic = draw(comicPool(comics, options));
  upcomingComic = comic?.id ?? null;
  for (const panel of comic?.panels || []) {
    try { const img = new Image(); img.decoding = "async"; img.src = panel.src; } catch { /* 先読みだけ。失敗してもよい */ }
  }
  return comic;
}

// 旧漫画プレビュー用の印。本編のロードでは作らない。
function comicEmblem() {
  const emblem = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  emblem.setAttribute("class", "loading-emblem");
  emblem.setAttribute("viewBox", "0 0 36 52");
  emblem.setAttribute("aria-hidden", "true");
  // A small shisha in the correct stack (docs/shisha_reference.md §4.1): base → stem (side hose port) →
  // tray → bowl on a thin leg → lidded HMD. One hose from the port, sagging to a rigid handle and tip.
  for (const [cls, d] of [
    ["emblem-lid", "M11 7.5h10v1.2H11z"],
    ["emblem-body", "M15 6h2v1.5h-2z M11 7.5h10l.5 1.2V12h-11V8.7z M10.8 12.4h10.4c0 2.7-1.7 4.6-3.4 5.4h-3.6c-1.7-.8-3.4-2.7-3.4-5.4z M15.2 17.8h1.6v2.8h-1.6z M4 20.6h24c-.6 1.4-3.6 2.1-12 2.1s-11.4-.7-12-2.1z M15.15 22.7h1.7V47h-1.7z M16.85 31h2.7v1.4h-2.7z M14.2 37H17.8V38.8C21.6 40 23.8 42.4 23.8 45.6C23.8 48 22.6 50 21.4 51H10.6C9.4 50 8.2 48 8.2 45.6C8.2 42.4 10.4 40 14.2 38.8Z M15.3 39.6C11.6 40.8 9.4 42.9 9.4 45.6C9.4 47.6 10.3 49.1 11.1 49.8H20.9C21.7 49.1 22.6 47.6 22.6 45.6C22.6 42.9 20.4 40.8 16.7 39.6Z M9.7 45.4H22.3C22.2 47.4 21.5 48.9 20.9 49.8H11.1C10.5 48.9 9.8 47.4 9.7 45.4Z M28.6 40.57l1.8.86 2.8-5.79-1.8-.87z M31.8 34.96l1 .48.8-1.7-1-.48z"],
    ["emblem-hose", "M19.5 31.7C24.5 32 26 42.6 29.5 41"],
  ]) {
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("class", cls); path.setAttribute("d", d); emblem.append(path);
  }
  return emblem;
}

/**
 * prepare({ signal, report }) must finish necessary work before resolving.
 * report(done, total) counts actual preparation units, never elapsed time.
 * Start gameplay/timers only AFTER awaiting this gate. No forced task timeout.
 */
export async function withLoading(prepare, {
  host = document.querySelector("#stage"), label = "場面を準備しています…",
  delayMs = 220, context = "default", chapter = 1, flavors = null, flavorPreview = false, comics = LOADING_COMICS, isMet = null,
  isRead = null, shownHistory = null, onShown = null, onRead = null, onProceed = null, onGesture = null, fixed = false, soft = false, autoAdvance = false, activity = false,
  idleHintMs = IDLE_HINT_MS, signal,
} = {}) {
  if (!host) throw new Error("Loading host is missing");
  // An automatic scene wait starts loading immediately and only claims the gate when it needs to show.
  while (active && !autoAdvance) {
    if (soft) {
      signal?.throwIfAborted();
      return await prepare({ signal: signal || new AbortController().signal, report() {} });
    }
    // 先行ゲートの準備がまだ終わっていない間は、従来どおり二重起動として弾く。
    // 先行ゲートの完了が後続の処理に依存する作りがあり得るため、ここで待つと
    // 互いに待ち合って止まる（loading_gate の検査が守る不変条件）。
    // soft な先行ゲートは従来どおり常に待つ（場面内の短い待ちは画面を占有しない）。
    if (!active.soft && !active.prepared) throw new Error("A loading gate is already active");
    // 準備が終わった先行ゲートは、絵の到着待ちか読み終わり待ちだけで閉じる。
    // デバッグパネルはローディング画面の上でも操作できるため、読み終わり待ちの間に
    // ミニゲーム開始が来うる（#5381）。その場合は閉じるのを待ってから自分のゲートを取る。
    await active.closed;
  }
  signal?.throwIfAborted();
  let closeGate;
  // prepared: 準備（prepare）が終わったかどうか。終わったゲートは呼び出し側の処理に
  // 依存せず閉じるので、後続の withLoading が閉じるのを待ってよい（上の while を参照）。
  const gate = { soft: soft || autoAdvance, prepared: false, closed: new Promise(resolve => { closeGate = resolve; }) };
  if (!autoAdvance) active = gate;
  // 起動・章の区切りでは絵を待ってから読めるようにする。
  // forced: a fixed point shows the gate at once even when nothing needs loading.
  // 直前に解説を読んだばかりなら、続く画面は進捗だけにする。
  const required = comicLoadingRequired();
  const continuing = required && !flavorPreview && performance.now() - lastReadAt <= FIXED_GAP_MS;
  // 任意の場面（activity）の解説は最低間隔の間は出さない（進み具合だけ出す）。固定の場面は対象外。
  const optionalCoolingDown = activity && !fixed && performance.now() - lastOptionalAt <= OPTIONAL_INTERVAL_MS;
  const forced = fixed && required && !continuing;
  if (forced) delayMs = 0;
  // 本編のミニゲームは長い待ちに限り、全画面に切り替える。
  if (activity) delayMs = 1500;
  const controller = new AbortController();
  let focus, locked, wasBusy;
  const overlay = el("section.loading-gate", { role: "dialog", "aria-modal": "true", "aria-label": "読み込み", tabindex: "-1" });
  const status = el("p.loading-status", { role: "status", "aria-label": label });
  const statusText = el("span", { text: flavors ? "読み込み中" : "LOADING…" });
  if (!flavors) status.append(comicEmblem());
  status.append(statusText);
  const logo = el("div.loading-logo", { "aria-hidden": "true" });
  const bar = el("div.loading-bar", { "aria-hidden": "true" }, [el("div.loading-bar-fill")]);
  const gauge = el("div.loading-gauge", { "aria-hidden": "true" }, [bar]);
  // The prompt names only what this device can do (a touch screen has no click or Enter key to offer).
  const proceed = el(flavors ? "button.loading-proceed" : "p.loading-proceed", { "aria-hidden": "true", text: "タップで進む" }); // キーの名前は出さない（スマホのゲーム。2026-11-27 オーナー）
  if (flavors) {
    proceed.type = "button";
    proceed.disabled = true;
  }
  const content = el("div.loading-comic");
  overlay.classList.add("has-logo");
  const bootNode = document.querySelector("#boot:not(.done)");
  // Over the static boot screen (the same stack at the same place) the gate takes over without entrance animations.
  if (bootNode) overlay.classList.add("is-takeover");
  const card = el("div.loading-card", [content]);
  overlay.append(logo, card, gauge, status, proceed);
  let settled = false, articleShown = false, articleShownAt = 0, maxProgress = 0, guardTimer = null, creepFrame = 0, awaitingProceed = false, resolveProceed;
  // 長く押されない時の案内: 「進む」の札の真上で、札を指す下向きの矢印が弾む（札に「タップで進む」と書いてあるので文は足さない）。
  // 押すのは今までどおり画面のどこでもよい（矢印は触れても素通しで、並び・大きさは動かさない）。札の位置は画面ごとに違うので、出す時に測って置く。
  let idleTimer = null, advanceTimer = null, nudge = null;
  const placeNudge = () => {
    if (!nudge) return;
    nudge.style.left = `${proceed.offsetLeft + proceed.offsetWidth / 2}px`;
    nudge.style.bottom = `${overlay.clientHeight - proceed.offsetTop}px`;
  };
  const showNudge = () => {
    if (!awaitingProceed || !overlay.isConnected || nudge) return;
    const arrow = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    arrow.setAttribute("class", "loading-nudge-arrow");
    arrow.setAttribute("viewBox", "0 0 24 24");
    arrow.setAttribute("aria-hidden", "true");
    for (const d of ["M5 5.5l7 6 7-6", "M5 12.5l7 6 7-6"]) {
      const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
      path.setAttribute("d", d); arrow.append(path);
    }
    nudge = el("div.loading-nudge", { "aria-hidden": "true" }, [arrow]);
    overlay.append(nudge);
    placeNudge();
    overlay.classList.add("is-idle");
    window.addEventListener("resize", placeNudge);
  };
  const proceeded = new Promise(resolve => { resolveProceed = resolve; });
  // Runs inside the tap or key event itself, so it may start sound that needs a user gesture (boot).
  const proceedNow = (manual = true) => {
    if (!awaitingProceed) return;
    awaitingProceed = false;
    try { if (manual) onProceed?.(); } catch { /* Display only. */ }
    resolveProceed();
  };
  const abort = () => controller.abort(signal.reason);
  signal?.addEventListener("abort", abort, { once: true });
  // Block gameplay input even before the overlay becomes visible. Once preparation is done and a
  // comic is on screen, Enter/Space advance past the reading hold (pointer handled below).
  const guard = event => {
    event.preventDefault(); event.stopImmediatePropagation();
    if (awaitingProceed && event.type === "keydown" && (event.key === "Enter" || event.key === " " || event.key === "Spacebar")) proceedNow();
  };
  const focusGuard = event => { if (!overlay.contains(event.target)) overlay.focus(); };
  const lockInput = () => {
    focus = document.activeElement;
    locked = [...host.children].map(node => [node, node.inert]);
    wasBusy = host.getAttribute("aria-busy");
    window.addEventListener("keydown", guard, true);
    window.addEventListener("keyup", guard, true);
    host.addEventListener("focusin", focusGuard);
    for (const [node] of locked) node.inert = true;
    host.setAttribute("aria-busy", "true");
  };
  if (!autoAdvance) lockInput();
  for (const type of ["pointerdown", "pointerup", "click"]) {
    overlay.addEventListener(type, event => {
      event.stopPropagation();
      // 読み込み中に画面に触れたら、呼び出し元に知らせる（起動画面では音の解禁。準備完了の音を鳴らせるように）
      if (type === "pointerdown") { try { onGesture?.(); } catch { /* Display only. */ } }
      // 指が離れた後の click をここで受け取ってから閉じる。同じタップを次の画面に渡さない。
      if (awaitingProceed && type === "click") proceedNow();
    });
  }
  let comic, flavor;
  let recordedShown = false;
  const recordIfVisible = () => {
    if (recordedShown || !articleShown || !overlay.isConnected) return;
    recordedShown = true;
    if (flavor) {
      if (!flavorPreview) recordFlavor(flavor);
      return;
    }
    try { onShown?.(comic); } catch { /* A failed record must not break the game. */ }
  };
  // The sheet (title, two 3:2 frames, note) is laid out as soon as a comic is chosen and kept hidden
  // (.is-waiting) until the art is decoded: the logo and gauge then never jump when the panels arrive.
  // Every sheet has the same height: a comic without a note still holds the note's line, and a gate with no
  // comic holds a blank sheet of the full size (not drawn, css .is-blank). The logo, gauge and status are
  // therefore at the same place on every loading screen (owner 2026-11-17: the stack must not move).
  let frames = [];
  const layout = shown => {
    frames = shown.panels.map(() => el("div.loading-panel-art"));
    card.classList.remove("is-blank");
    card.classList.add("is-waiting");
    content.removeAttribute("aria-hidden");
    content.setAttribute("role", "group");
    content.setAttribute("aria-label", shown.title);
    content.replaceChildren(el("h2.loading-comic-title", { text: shown.title }), el("div.loading-panels", frames.map(art => el("figure", [art]))),
      shown.caption ? el("p.loading-comic-caption", { text: shown.caption }) : el("p.loading-blank-caption", { "aria-hidden": "true" }));
  };
  const layoutBlank = () => {
    frames = [];
    card.classList.remove("is-waiting");
    card.classList.add("is-blank");
    content.removeAttribute("role"); content.removeAttribute("aria-label");
    content.setAttribute("aria-hidden", "true");
    content.replaceChildren(el("div.loading-blank-title"), el("div.loading-panels", [0, 1].map(() => el("figure", [el("div.loading-panel-art")]))),
      el("p.loading-blank-caption"));
  };
  const artTimeout = required && !activity && !autoAdvance ? REQUIRED_ART_TIMEOUT_MS : ART_TIMEOUT_MS;
  const takeReadyImages = shown => {
    if (!shown) return null;
    if (carriedArt?.comic === shown && carriedArt.images.every(img => img.complete && img.naturalWidth > 0)) {
      return carriedArt.images;
    }
    if (primedArt?.id === shown.id && primedArt.images.length === shown.panels.length &&
        primedArt.images.every(img => img.complete && img.naturalWidth > 0)) {
      const images = primedArt.images;
      primedArt = null;
      return images;
    }
    return null;
  };
  const mountArt = (shown, images) => {
    images.forEach((img, i) => {
      const panel = shown.panels[i], region = panel.region, art = frames[i];
      img.alt = panel.alt;
      const crop = el("div.loading-panel-crop", [img]);
      if (region) {
        // The crop box keeps the region's own ratio; the 3:2 frame letterboxes it without distortion.
        const ratio = region.width / region.height;
        crop.style.aspectRatio = `${region.width} / ${region.height}`;
        crop.style.width = `min(100%, ${ratio} * 100cqh)`;
        Object.assign(img.style, {
          position: "absolute", width: `${region.sourceWidth / region.width * 100}%`,
          height: `${region.sourceHeight / region.height * 100}%`, maxWidth: "none",
          left: `${-region.x / region.width * 100}%`, top: `${-region.y / region.height * 100}%`,
        });
      } else {
        crop.style.width = "100%"; crop.style.height = "100%";
      }
      art.append(crop);
      // Live text bubbles: shape is drawn in the art, words are DOM text so typos can be fixed.
      for (const bubble of panel.bubbles || []) {
        const node = el("p.loading-bubble", { text: bubble.text });
        node.style.left = `${bubble.x}%`; node.style.top = `${bubble.y}%`;
        if (bubble.width != null) node.style.width = `${bubble.width}%`;
        if (bubble.fontSize != null) node.style.fontSize = `${bubble.fontSize}cqw`;
        art.append(node);
      }
    });
    card.classList.remove("is-waiting");
    articleShown = true; articleShownAt = performance.now();
    if (activity && !fixed) lastOptionalAt = articleShownAt; // 任意の漫画の最低間隔は「実際に出た時」から数える
    recordIfVisible();
    carriedArt = { comic: shown, images };
  };
  const loadArt = shown => {
    let images = null;
    if (carriedArt?.comic === shown) images = carriedArt.images;
    else if (primedArt?.id === shown.id && primedArt.images.length === shown.panels.length) { images = primedArt.images; primedArt = null; }
    if (images) return Promise.all(images.map(img => (img.complete && img.naturalWidth > 0 ? Promise.resolve() : img.decode()).then(() => img)));
    return Promise.all(shown.panels.map(panel => prepareImage(panel.src, { timeoutMs: artTimeout, signal: controller.signal })));
  };
  const prepareComic = () => {
    comic = continuing || optionalCoolingDown ? null : selectLoadingComic(comics, { context, chapter, isMet, isRead, shownHistory });
    const bootAlreadyPainted = !!bootNode && !bootNode.classList.contains("is-preparing");
    if (bootAlreadyPainted) chromeSettled = true;
    const chromeReady = Promise.all([ensureChromeAssets(), bootNode ? window.SUIEN_BOOT_READY : null]);
    const readyImages = chromeSettled ? takeReadyImages(comic) : null;
    if (comic) layout(comic); else layoutBlank();
    if (readyImages) {
      mountArt(comic, readyImages);
    } else if (!chromeSettled || comic) {
      overlay.classList.add("is-preparing");
    }
    return readyImages
      ? Promise.resolve()
      : comic
        ? Promise.all([loadArt(comic), chromeReady]).then(([images]) => {
            if (settled || controller.signal.aborted) return;
            mountArt(comic, images);
            overlay.classList.remove("is-preparing");
            bootNode?.classList.remove("is-preparing");
          }).catch(() => {
            // Missing art: fall back to the plain gate (no sheet drawn, no reading hold). The blank sheet keeps the size.
            layoutBlank();
            overlay.classList.remove("is-preparing");
            bootNode?.classList.remove("is-preparing");
          })
        : chromeReady.then(() => {
            if (settled || controller.signal.aborted) return;
            overlay.classList.remove("is-preparing");
            bootNode?.classList.remove("is-preparing");
          });
  };
  // 起動直後に描いた一品は DOM ごと移す。ロードの途中で再抽選・再取得しない。
  const prepareFlavorScreen = async () => {
    overlay.classList.add("is-preparing", "flavor-scene");
    const entry = continuing || optionalCoolingDown ? null : bootNode ? window.SUIEN_BOOT_READY
      : prepareFlavor(flavors, { timeoutMs: ART_TIMEOUT_MS, signal: controller.signal }).catch(() => null);
    const [prepared] = await Promise.all([entry, ensureChromeAssets(true)]);
    if (settled || controller.signal.aborted) return;
    if (prepared) {
      flavor = prepared.item;
      showFlavor(overlay, prepared);
      articleShown = true;
      articleShownAt = prepared.shownAt ?? performance.now();
      if (activity && !fixed) lastOptionalAt = articleShownAt;
      recordIfVisible();
    } else {
      // 絵が届かないときは操作を要求しない。
      layoutBlank();
    }
    smallNotice?.remove();
    bootNode?.classList.add("is-covered");
    overlay.classList.remove("is-preparing");
  };
  let articleReady;
  let smallNotice;
  const smallTimer = activity ? setTimeout(() => {
    smallNotice = el("div.vn-loading", { role: "status", text: label });
    host.append(smallNotice);
  }, LOADING_NOTICE_DELAY_MS) : null;
  // Place the gate outside the scaled stage on phones and mouse-operated PCs. The latter uses
  // the same centered portrait column as the vertical game shell (css/loading.css).
  const viewportMqs = ["(orientation: portrait)", "(orientation: landscape) and (max-height: 500px)", "(orientation: landscape) and (pointer: fine)"]
    .map(query => window.matchMedia?.(query)).filter(Boolean);
  const columnMq = viewportMqs[2];
  const atViewportScale = () => viewportMqs.some(mq => mq.matches);
  const placeOverlay = () => {
    const viewport = atViewportScale();
    overlay.classList.toggle("is-viewport", viewport);
    overlay.classList.toggle("is-column", !!columnMq?.matches);
    const parent = viewport ? document.body : host;
    if (overlay.parentNode !== parent) parent.append(overlay);
  };
  const onOrient = () => { if (overlay.isConnected) { placeOverlay(); placeNudge(); overlay.focus(); } };
  for (const mq of viewportMqs) mq.addEventListener?.("change", onOrient);
  const show = async () => {
    if (settled || controller.signal.aborted) return;
    if (autoAdvance) {
      // A separate, longer load may still need feedback after the current gate closes.
      while (active) {
        await active.closed;
        if (settled || controller.signal.aborted) return;
      }
      active = gate;
    }
    // A fast preparation leaves both the stylesheet and the comic art untouched.
    try {
      const styleReady = loadStyle();
      articleReady = flavors ? prepareFlavorScreen() : prepareComic();
      await styleReady;
      if (autoAdvance) await articleReady;
    } catch (error) {
      if (!autoAdvance) controller.abort(error);
      return;
    }
    if (settled || controller.signal.aborted || (autoAdvance && !articleShown)) return;
    if (!flavors) smallNotice?.remove();
    if (autoAdvance) lockInput();
    placeOverlay(); overlay.focus();
    recordIfVisible();
    if (autoAdvance) articleShownAt = performance.now();
  };
  const timer = delayMs > 0 ? setTimeout(show, delayMs) : null;
  const aborted = new Promise((_, reject) => controller.signal.addEventListener("abort", () => reject(controller.signal.reason), { once: true }));
  try {
    if (delayMs <= 0) {
      await Promise.race([show(), aborted]);
      // 静的な起動画面から同じ解説を引き継げた場合は、再描画を待たず取得を始める。
      if (!flavors || !bootNode?.classList.contains("has-flavor") || bootNode.classList.contains("is-preparing")) {
        await Promise.race([new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))), aborted]);
      }
      controller.signal.throwIfAborted();
    }
    // Preparation must yield or use a Worker for expensive CPU work.
    const result = await Promise.race([
      Promise.resolve().then(() => prepare({ signal: controller.signal, report(done, total) {
        if (settled || gate.prepared || controller.signal.aborted || !Number.isFinite(done) || !Number.isFinite(total) || total <= 0) return;
        // The bar is indeterminate until this first real count arrives; only then does it
        // switch to showing the reported fraction (see .loading-bar in css/loading.css).
        bar.classList.add("is-determinate");
        const value = Math.max(0, Math.min(done, total));
        maxProgress = Math.max(maxProgress, value / total);
        // 数字は実測分だけ。準備が済んでも、入力を受け付けるまでは完了表示にしない。
        status.dataset.percent = `${Math.min(99, Math.round(maxProgress * 100))}%`;
        status.setAttribute("aria-label", `${label} ${value} / ${total}`);
        bar.style.setProperty("--loading-progress", maxProgress);
      } })),
      aborted,
    ]);
    // ここから先、このゲートは絵の到着待ちと読み終わり待ちだけで閉じる。
    gate.prepared = true;
    if (autoAdvance) {
      // Just like an activity, don't keep the player waiting for the comic art itself.
      if (overlay.isConnected) {
        const wait = Math.max(0, articleShownAt + READ_GUARD_SHOWN_MS - performance.now());
        if (wait) await Promise.race([new Promise(resolve => { guardTimer = setTimeout(resolve, wait); }), aborted]);
      }
      return result;
    }
    host.setAttribute("aria-busy", "false");
    // ミニゲームでは、絵を待つためだけに本体の待ち時間を延ばさない。
    if (required && !activity && overlay.isConnected && !controller.signal.aborted) await Promise.race([articleReady, aborted]);
    // 読める内容を表示できたときだけ、先へ進む操作を受け付ける。
    if (articleShown && overlay.isConnected && !controller.signal.aborted) {
      bar.classList.add("is-determinate");
      // Input is accepted only after the reading guard. The ready look (準備完了 and the prompt) appears
      // at that same moment, so what the screen says always matches what a tap does.
      const wait = Math.max(READ_GUARD_READY_MS, articleShownAt + READ_GUARD_SHOWN_MS - performance.now());
      // The bar used to snap to full the moment the comic appeared, then sit at 100% through the
      // whole guard (owner 2026-11-14: it looked finished while still waiting). Creep it from
      // wherever preparation left it to full across the guard instead; it lands on 1 when ready.
      const from = Math.max(0.12, Math.min(1, parseFloat(bar.style.getPropertyValue("--loading-progress")) || 0));
      // 最後に件数の報告がなかったときは、読む時間の演出に実測の数字を残さない。
      if (maxProgress < 1) delete status.dataset.percent;
      const creepStart = performance.now();
      const creep = () => {
        const t = Math.min(1, (performance.now() - creepStart) / Math.max(1, wait));
        bar.style.setProperty("--loading-progress", String(from + (1 - from) * t));
        if (t < 1 && !settled && !controller.signal.aborted) creepFrame = requestAnimationFrame(creep);
      };
      creep();
      await Promise.race([new Promise(resolve => { guardTimer = setTimeout(resolve, wait); }), aborted]);
      cancelAnimationFrame(creepFrame);
      bar.style.setProperty("--loading-progress", "1");
      overlay.classList.add("is-ready");
      delete status.dataset.percent;
      statusText.textContent = "準備完了";
      status.setAttribute("aria-label", flavor ? "準備完了。10秒後に自動で進みます" : "準備完了");
      proceed.setAttribute("aria-hidden", "false");
      if (flavor) proceed.disabled = false;
      awaitingProceed = true;
      // 準備完了の音（2026-12-01 オーナー「ロード完了したらちょっとした効果音流したい」）。ブラウザの決まりで、
      // 一度でも画面に触れた後だけ鳴る（起動直後の最初のロードは、読み込み中に触れていれば鳴る・onGesture）。音の部品は必要な時に読む
      import("./audio.js").then(({ SE }) => { if (awaitingProceed && !settled) SE.loadingReady?.(); }).catch(() => {});
      if (flavor) {
        overlay.style.setProperty("--advance-time", FLAVOR_ADVANCE_MS + "ms");
        advanceTimer = setTimeout(() => proceedNow(false), FLAVOR_ADVANCE_MS);
      } else if (idleHintMs > 0) idleTimer = setTimeout(showNudge, idleHintMs);
      await Promise.race([proceeded, aborted]);
      lastReadAt = performance.now();
      // 漫画を実際に読んだときだけ、従来のギャラリー用の記録を付ける。
      try { if (comic) onRead?.(comic); } catch { /* A failed record must not break the game. */ }
    }
    return result;
  } finally {
    settled = true; clearTimeout(timer); clearTimeout(guardTimer); clearTimeout(idleTimer); clearTimeout(advanceTimer); cancelAnimationFrame(creepFrame); controller.abort();
    window.removeEventListener("resize", placeNudge);
    clearTimeout(smallTimer); smallNotice?.remove();
    void articleReady;
    for (const mq of viewportMqs) mq.removeEventListener?.("change", onOrient);
    leaveLoading(overlay, { cancelled: !!signal?.aborted });
    signal?.removeEventListener("abort", abort);
    if (locked) {
      window.removeEventListener("keydown", guard, true);
      window.removeEventListener("keyup", guard, true);
      host.removeEventListener("focusin", focusGuard);
      for (const [node, inert] of locked) node.inert = inert;
      if (wasBusy === null) host.removeAttribute("aria-busy"); else host.setAttribute("aria-busy", wasBusy);
    }
    if (active === gate) active = null;
    closeGate();
    if (focus?.isConnected) focus.focus();
    if (required && !flavorPreview && flavor && recordedShown) setTimeout(warmNextFlavor, WARM_DELAY_MS);
    if (required && articleReady && comic && (!(activity || autoAdvance) || articleShown)) {
      setTimeout(() => warmNextLoadingComic(comics, { context, chapter, isMet, isRead, shownHistory }), WARM_DELAY_MS);
    }
  }
}

/**
 * ロード画面の出口（#2688 A14）。本物はすぐ外し、同じ色の霞の面（背景の絵つき）を残して、もやが晴れるように上へ薄れさせる。
 * 表示していなかった・中断された・動きを減らす設定では、今までどおりそのまま外す。
 */
function leaveLoading(overlay, { cancelled = false } = {}) {
  const parent = overlay.parentNode;
  const visible = !!parent && !cancelled && !overlay.classList.contains("is-preparing") && typeof matchMedia === "function" && !matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!visible) { overlay.remove(); return; }
  const haze = el("div.loading-exit-haze", { "aria-hidden": "true" });
  if (overlay.classList.contains("flavor-scene")) haze.classList.add("flavor-scene");
  if (overlay.classList.contains("has-flavor")) addCityLights(haze, overlay);
  if (overlay.classList.contains("is-viewport")) haze.classList.add("is-viewport");
  if (overlay.classList.contains("is-column")) haze.classList.add("is-column");
  overlay.replaceWith(haze);
  const centered = haze.classList.contains("is-column");
  haze.animate([{ opacity: 1, transform: centered ? "translateX(-50%)" : "none" },
    { opacity: 0, transform: centered ? "translate(-50%, -3%)" : "translateY(-3%)" }],
    { duration: 300, easing: "cubic-bezier(.4,0,.2,1)", fill: "forwards" }).finished.catch(() => {}).finally(() => haze.remove());
}
