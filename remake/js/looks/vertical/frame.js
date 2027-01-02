import { addStoreView, storeView } from "./store-view.js";
import { addBackgroundDetail, backgroundDetail, tonariRoom } from "./background-details.js";
// 縦画面「煙の舞台」（C案）の外枠。土台は上画面6：下画面4（VPN09）。上画面＝絵（背景・立ち絵・地図・盤）と、その下端に重ねる
// テロップ・札・返事。下画面＝補助ボタンの段と輪の十字キー・丸ボタンで、どの場面でも同じ位置に置く（指を置いたまま遊べるように）。
// 見た目は css/look-vertical.css（下画面の高さは --ctrl-h。試作の会話画面と同じ・VPN16）。寸法は試作（remake/previews/portrait-stage/）と同じ比で、スマホの幅 39 を 1 単位（--u）として組む。
// 中身（どの絵・どの文・どのボタン）は場面ごとの部品（looks/vertical/*.js）が入れる。ここは置き場所と押した時の振り分けだけ。
import { UI_ICONS, uiIcon } from "../../core/ui-icons.js";
import { state } from "../../core/state.js";
import { currentCity } from "../../core/city-locations.js";
import { equippedSkin } from "../../core/tool-skins.js";
import { bindSmokeMirror } from "../../core/transitions.js";
import { stageParked, sourceVisible } from "../../core/portrait-mode.js";
import { el } from "../../core/util.js";
import { dotVerticalFocus } from "../../core/dot-art.js";
import { addHomeWindowRain, frameHeldRig, lightHomeRig } from "./home-light.js";
import { installPressFeel } from "./press-feel.js";

/** 文字の代わりに使う絵記号（core/ui-icons.js の印）。表に無い名前は「…」で出す。 */
export const icon = (name) => uiIcon(UI_ICONS[name] ? name : "dots", "vt-ic");
const TRI = uiIcon("tri", "vt-tri");
// 丸ボタンの顔（試作の BTN と同じ。決める時は漢字の「決定」、送る時は下向きの山）
const FACES = {
  ok: { label: "決定", text: "決定" },
  go: { label: "行く", text: "決定" },
  next: { label: "次へ", icon: "down" },
  rest: { label: "選べない", icon: "rest" },
  close: { label: "閉じる", text: "閉じる" },
};

/** 外枠を作る。handlers: { dir(dir), a(), chip(id), tapPicture(), tapTelop() } は場面の振り分け（vertical.js）が受ける。 */
export function createFrame(handlers) {
  const amb = el("img.vt-amb", { alt: "", "aria-hidden": "true", draggable: "false" });
  const picture = el("div.vt-pic", { dataset: { test: "vt-picture" } });
  const veil = el("i.vt-veil", { "aria-hidden": "true" });
  const hud = el("div.vt-hud", { dataset: { test: "vt-hud" } });
  const telop = el("div.vt-telop", { dataset: { test: "vt-telop" } });
  const chips = el("div.vt-chips", { dataset: { test: "vt-chips" } });
  const dpad = el("div.vt-dpad.idle", { role: "group", "aria-label": "十字キー", dataset: { test: "vt-dpad" } });
  const buttonA = el("button.vt-a", { type: "button", dataset: { test: "vt-a" } });
  const ctrl = el("div.vt-ctrl", [chips, dpad, buttonA]);
  const body = el("div.vt-body", [telop, ctrl]);
  const over = el("div.vt-over", { hidden: true, dataset: { test: "vt-over" } });
  const notices = el("div.vt-notices", { role: "status", dataset: { test: "vt-notices" } });
  // 外枠が転換中に隠れても、専用通知の要素は外したり作り直したりしない。
  const affinityLayer = el("div.vt-affinity-layer", { "data-paused": true });
  const root = el("div.vt-shell", { hidden: true, lang: "ja", dataset: { test: "vt-shell", scene: "", kind: "" } },
    [amb, picture, veil, hud, body, over, notices]);
  // 押した手応え（指を置いた瞬間に沈み、軽いタップでも一拍残る）。作る場面のボタンも .vt-over の中なので同じに効く
  installPressFeel(root);

  // 十字キー: 4つの扇の形の押し場所。押せる向きだけ明るく、役割の絵記号を小さく添える
  const keys = {};
  for (const dir of ["up", "left", "right", "down"]) {
    keys[dir] = el(`button.vt-dp.vt-dp-${dir}`, { type: "button", dataset: { dir, test: `vt-dp-${dir}` }, "aria-label": dir });
    keys[dir].addEventListener("click", (event) => { event.stopPropagation(); if (keys[dir].classList.contains("live")) handlers.dir?.(dir); });
    dpad.append(keys[dir]);
  }
  buttonA.addEventListener("click", (event) => { event.stopPropagation(); if (!buttonA.disabled) handlers.a?.(); });
  chips.addEventListener("click", (event) => {
    const chip = event.target.closest(".vt-chip");
    if (!chip || chip.disabled) return;
    event.stopPropagation();
    handlers.chip?.(chip.dataset.id);
  });
  picture.addEventListener("click", () => handlers.tapPicture?.());
  telop.addEventListener("click", (event) => {
    if (event.target.closest("button, a, input, select, textarea")) return;
    handlers.tapTelop?.();
  });

  let ambSrc = "", chipSigs = null, padSig = "", hudSig = "";
  const toastRows = new WeakMap();
  let previousNotices = [];

  /** 外枠全体の背景（ぼかした場の絵）。 */
  function setAmbient(url) {
    if (url === ambSrc) return;
    ambSrc = url || "";
    if (ambSrc) amb.src = ambSrc; else amb.removeAttribute("src");
    amb.hidden = !ambSrc;
  }

  /** 補助ボタンの段（案1「名前つきの段」）。items: [{ id, icon, label, name, badge, fire, on, disabled }]
   *  badge は右上の赤丸（LIME の未読・受け取れるアワードの数など）、fire は左上の火の印（MENU の未使用の火種の数）。 */
  function setChips(items, keepId) {
    const sigs = items.map((item) => JSON.stringify([item.id, item.icon, item.label, item.name || "", item.badge || "", item.fire || "", item.on ?? null, !!item.disabled]));
    const sameLength = sigs.length === chipSigs?.length;
    if (sameLength && sigs.every((sig, i) => sig === chipSigs[i])) return;
    const keepIndex = keepId == null ? -1 : items.findIndex((item) => item.id === keepId);
    const kept = chips.children[keepIndex];
    const chipHtml = (item) => `${icon(item.icon)}<span>${escapeHtml(item.label)}</span>${item.badge ? `<em>${escapeHtml(String(item.badge))}</em>` : ""}${item.fire ? `<em class="fire">${escapeHtml(String(item.fire))}</em>` : ""}`;
    // 地図の切替はラベルと絵だけが替わる。ボタン本体を残して軽いタップの沈みとキーボードのフォーカスを保つ。
    if (sameLength && keepIndex >= 0 && kept?.dataset.id === keepId && sigs.every((sig, i) => i === keepIndex || sig === chipSigs[i])) {
      const item = items[keepIndex];
      kept.disabled = !!item.disabled;
      kept.classList.toggle("on", !!item.on);
      kept.setAttribute("aria-label", item.name || item.label);
      if (item.on == null) kept.removeAttribute("aria-pressed"); else kept.setAttribute("aria-pressed", String(!!item.on));
      kept.innerHTML = chipHtml(item);
    } else {
      const focusId = chips.contains(document.activeElement) ? document.activeElement.dataset.id : null;
      chips.replaceChildren(...items.map((item) => el(`button.vt-chip${item.on ? ".on" : ""}`, {
        type: "button", disabled: !!item.disabled, dataset: { id: item.id, test: `vt-chip-${item.id}` }, "aria-label": item.name || item.label,
        "aria-pressed": item.on == null ? null : String(!!item.on),
        html: chipHtml(item),
      })));
      if (focusId) [...chips.children].find(chip => chip.dataset.id === focusId)?.focus({ preventScroll: true });
    }
    chipSigs = sigs;
    root.dataset.chips = String(items.length);
  }

  /**
   * 十字キーと丸ボタン。dirs: 押せる向き（["up","down"] など）。marks: { up: ["wide","全体"] } 役割の絵記号と読み上げ名。
   * a: { face: "ok"|"go"|"next"|"rest"|"close", label, disabled, hot }。a が null なら丸ボタンを押せない形（薄く）にする（隠さない）。
   */
  function setPad({ dirs = [], marks = {}, a = null } = {}) {
    const sig = JSON.stringify([dirs, marks, a]);
    if (sig === padSig) return;
    padSig = sig;
    dpad.classList.toggle("idle", !dirs.length);
    for (const [dir, key] of Object.entries(keys)) {
      const live = dirs.includes(dir);
      key.classList.toggle("live", live);
      key.tabIndex = live ? 0 : -1;
      key.setAttribute("aria-hidden", String(!live));
      const mark = marks[dir];
      key.innerHTML = `${TRI}${mark ? icon(mark[0]) : ""}`;
      key.setAttribute("aria-label", mark?.[1] || { up: "上", down: "下", left: "左", right: "右" }[dir]);
    }
    // 丸ボタンは消さない（押せない時は薄く残す）。どの場面でも同じ所に指を置いておけるように（VPN09）
    const face = FACES[a?.face] || FACES.ok;
    buttonA.disabled = !a || !!a.disabled;
    buttonA.classList.toggle("idle", !a);
    buttonA.classList.toggle("hot", !!a?.hot);
    buttonA.setAttribute("aria-label", a?.label || face.label);
    buttonA.dataset.face = a ? (a.face || "ok") : ""; // キーボードの Esc は「閉じる」の時だけ丸ボタンを押す（vertical/keyboard.js）
    const label = a?.text || face.text;
    buttonA.innerHTML = !a ? ""
      : face.text
      ? `<span class="vt-a-t${[...label].length > 2 ? " small" : ""}" style="--letters: ${[...label].length}">${escapeHtml(label)}</span>`
      : `<span class="vt-a-t">${uiIcon(face.icon, "vt-glyph")}</span>`;
  }

  /**
   * 上の表示。kind "map": 左に章と日付、右に一列でレベル・体力・お金（試作 VPL16）。kind "place": 場所の名前だけ。"none": 出さない。
   * model: { place, sub, level, xp, stamina, track, health, money, effects }
   */
  function setHud(kind, model = {}) {
    const sig = JSON.stringify([kind, model]);
    if (sig === hudSig) return;
    hudSig = sig;
    root.dataset.hud = kind;
    if (kind === "none" || (!model.place && kind === "place")) { hud.replaceChildren(); return; }
    const where = el("div.vt-where", [el("b", { text: model.place || "" }), model.sub ? el("small", { text: model.sub, dataset: model.sub.length > 8 ? { long: "" } : {} }) : null]);
    if (kind !== "map") { hud.replaceChildren(where); return; }
    const stats = el("span.vt-pill", { dataset: { test: "vt-stats" } }, [
      model.level ? el("span.vt-lv", { "aria-label": `レベル${model.level}` }, [el("small", { text: "Lv" }), el("b", { text: String(model.level) })]) : null,
      model.level ? el("span.vt-bar.xp", { style: { "--v": `${Math.round((model.xp ?? 0) * 100)}%` } }, [el("i")]) : null,
      model.hasStamina ? el("i.vt-sep") : null,
      model.hasStamina ? el("span", { html: icon("heart"), class: "vt-heart" }) : null,
      model.hasStamina ? el("span.vt-bar.st", {
        style: { "--v": `${Math.round(model.stamina ?? 0)}%`, "--track": String(model.track ?? 1) }, dataset: { health: model.health || "" },
        role: "img", "aria-label": `体力 ${Math.round(model.stamina ?? 0)}%`,
      }, [el("i")]) : null,
      model.money ? el("i.vt-sep") : null,
      model.money ? el("span", { html: icon("coin"), class: "vt-coin" }) : null,
      model.money ? el("b.vt-money", { text: model.money }) : null,
    ]);
    const effects = model.effects?.length ? el("div.vt-map-effects", { role: "group", "aria-label": "効果中" },
      model.effects.map(({ id, label, image, remaining, show }) => el("button.vt-map-effect", {
        type: "button", "aria-label": label, dataset: { test: `vt-effect-${id}`, remaining }, onclick: show,
      }, [el("img", { src: image, alt: "" }), el("b", { text: String(remaining), "aria-hidden": "true" })]))
    ) : null;
    hud.replaceChildren(where, el("div.vt-stats", [stats, effects]));
  }

  /** 上に重ねる知らせ（トースト・報酬の札）。 */
  function setNotices(lines) {
    const list = lines.filter(Boolean).slice(-3);
    const rows = list.map(item => {
      if (typeof item === "string") return item;
      let row = toastRows.get(item);
      if (row) return row;
      if (item.receipt) {
        const { art, icon: mark, name, stamp } = item.receipt;
        row = el("div.vt-notice.vt-receipt", [
          art || mark ? el("i.vt-receipt-art", [art ? art() : el("span", { html: icon(mark) })]) : null,
          el("div", [name ? el("b", { text: name }) : null, el("span", { text: item.textContent })]),
          stamp ? el("strong.vt-done", { text: "達成" }) : null,
        ]);
      } else {
        const kind = item.classList.contains("good") ? "good" : item.classList.contains("warn") ? "warn" : "";
        const content = item.classList.contains("toast-summary")
          ? [...item.children].map(node => node.cloneNode(true))
          // 効果の目印（「魅」「察」）は元の札だけの飾り。文の頭に続けて読ませない
          : (item.querySelector(".toast-badge + span") || item).textContent.trim();
        row = el("div.vt-notice", { dataset: kind ? { kind } : {} }, [
          kind ? el("span.vt-notice-mark", { text: kind === "good" ? "✓" : "！", "aria-hidden": "true" }) : null,
          el("span.vt-notice-text", content),
        ]);
      }
      toastRows.set(item, row);
      return row;
    });
    if (rows.length === previousNotices.length && rows.every((row, i) => row === previousNotices[i])) return;
    previousNotices = rows;
    // 同時に届いた別の通知が消えても、残っている判子は押し直さない。
    const nodes = rows.map(row => typeof row === "string" ? el("div.vt-notice", { text: row }) : row);
    for (const child of [...notices.children]) if (!nodes.includes(child)) child.remove();
    nodes.forEach((node, i) => {
      if (notices.children[i] !== node) notices.insertBefore(node, notices.children[i] || null);
    });
  }

  /** 場面の色（名前の線・押せる所の光）。 */
  function setAccent(color) {
    if (root.style.getPropertyValue("--acc") !== color) root.style.setProperty("--acc", color || "#c3b0ff");
  }

  /** 場面の切り替えで、前の場面が残した物を片付ける。 */
  function reset() {
    // 各画面が保持する空の背景枠に、前の場面の画像や動画を残さない。
    const bg = picture.querySelector(":scope > .vt-bg[data-sig]");
    if (bg) {
      bg.replaceChildren();
      delete bg.dataset.sig;
    }
    picture.replaceChildren();
    telop.replaceChildren();
    over.replaceChildren();
    over.hidden = true;
    delete picture.dataset.kind;
    chipSigs = null;
    padSig = hudSig = "";
    setChips([]);
    setPad({});
    setHud("none");
  }

  return {
    root, picture, telop, over, hud, ctrl, chips, dpad, buttonA, affinityLayer,
    setAmbient, setChips, setPad, setHud, setNotices, setAccent, reset,
    mount() { document.body.append(root, affinityLayer); },
    unmount() { affinityLayer.remove(); root.remove(); },
  };
}

export function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
}

/** 本編の画面の要素へタップを中継する（pointerdown → pointerup → click）。 */
export function relayTap(target) {
  if (!target) return;
  const rect = target.getBoundingClientRect();
  const x = rect.left + rect.width / 2, y = rect.top + rect.height / 2;
  const init = { bubbles: true, cancelable: true, view: window, clientX: x, clientY: y };
  const pointer = (type) => (typeof PointerEvent === "function"
    ? new PointerEvent(type, { ...init, pointerId: 1, pointerType: "touch", isPrimary: true }) : new MouseEvent(type, init));
  target.dispatchEvent(pointer("pointerdown"));
  target.dispatchEvent(pointer("pointerup"));
  target.dispatchEvent(new MouseEvent("click", init));
}

// 長押しの中継に使う指の番号（本物の指・マウスの番号とぶつからない数）
const HOLD_POINTER = 0x7654;
/**
 * 本編の要素へ長押しを中継する（押した時に pointerdown を送り、返す関数を呼ぶと pointerup を送る。click は送らない）。
 * 本編のボタンは押された指を自分へ捕まえる（setPointerCapture）ことがあるが、外枠の指は外枠のボタンが捕まえているので、
 * 送る間だけ捕まえる口を空にする（本物の指が見えない本編のボタンへ移ると、指の動きで「ボタンの外へ出た」と判断されて止まる）。
 */
export function relayPress(target) {
  if (!target) return () => {};
  const send = (type) => {
    const rect = target.getBoundingClientRect();
    const init = { bubbles: true, cancelable: true, view: window, clientX: rect.left + rect.width / 2, clientY: rect.top + rect.height / 2, button: 0, buttons: type === "pointerdown" ? 1 : 0 };
    const event = typeof PointerEvent === "function"
      ? new PointerEvent(type, { ...init, pointerId: HOLD_POINTER, pointerType: "touch", isPrimary: true }) : new MouseEvent(type, init);
    const own = Object.prototype.hasOwnProperty.call(target, "setPointerCapture");
    if (!own) target.setPointerCapture = () => {};
    try { target.dispatchEvent(event); } finally { if (!own) delete target.setPointerCapture; }
  };
  send("pointerdown");
  let released = false;
  return () => {
    if (released) return;
    released = true;
    send("pointerup");
  };
}

/** 本編の背景の層（#bg の .bg-img）のうち、いちばん上に見えているもの。 */
export function liveBackground() {
  const layers = [...document.querySelectorAll("#bg > .bg-img")].filter((node) => (parseFloat(getComputedStyle(node).opacity) || 0) > 0.01);
  return layers.at(-1) || null;
}

// 縦画面の切り抜き位置。原画の中央から外れた見せ場に合わせる。
const SCENE_FOCUS = {
  "bg_ch2_kumicho_landing.png": 68, // 侠煙堂の表札・防犯カメラと右の鉄扉
  "bg_ch2_rei_entry.png": 60, // クラウドの店の赤い幕を中央に、両脇のギターまで
};

// 原画の中央を切ると外窓が画面の外になる店・部屋。雨の日だけ窓側を少し広く見せる。
// 画面側が指定する構図（制作中の台など）は常に優先し、別の画風には適用しない。
const RAIN_WINDOW_FOCUS = {
  yuzugaya_aquarium: 34, yuzugaya_c_station: 65, yuzugaya_shop: 24, yuzugaya_sento: 18,
  ageha_cafe: 14, axe_lounge: 13, ch3_saku_video: 73, doctor_lab: 35, kumogama_studio: 81,
  longlong_shop: 62, ramen_counter: 18, shisha9000: 27, smoke_lab: 26, smoke_lab_duel: 26,
  steve_shop: 84, volk_shop: 22,
};

/** 背景の層を、縦の絵の場所へ写す（絵を覆う大きさに置き直す。店の台を重ねた SVG もそのまま写す）。
 * focusX を渡さない時は、ドット絵・雨天の外窓・背景固有の位置の順に使い、無ければ中央。 */
export function mirrorBackground(host, scene = {}, node = liveBackground()) {
  const { focusX: askedX = null, focusY = 40, dialogueId = "" } = scene;
  // 冒頭の2場面は背景画像ではなく、手元・煙・店内を重ねた舞台。
  if (node?.matches(".cold-open, .tonari-opening")) {
    const kind = node.matches(".cold-open") ? "cold-open" : "tonari-opening";
    if (host.dataset.sig !== kind) {
      const copy = node.cloneNode(true);
      copy.removeAttribute("data-test");
      copy.classList.remove("bg-img");
      copy.classList.add("vt-opening");
      host.replaceChildren(copy);
      if (kind === "tonari-opening") host.append(tonariRoom("tonari-dusk"));
      host.dataset.sig = kind;
    }
    const copy = host.firstElementChild;
    const shot = node.dataset.portraitShot || node.dataset.shot;
    if (copy.dataset.shot !== shot) copy.dataset.shot = shot;
    // コールドオープンの録画のカットは、後から src が入る（scenes/coldopen.js）
    const arts = node.querySelectorAll("img");
    copy.querySelectorAll("img").forEach((img, i) => { if (!img.src && arts[i]?.src) img.src = arts[i].src; });
    copy.classList.toggle("out", node.classList.contains("out"));
    copy.style.setProperty("--opening-scale", Math.max(host.clientWidth / 1280, host.clientHeight / 720));
    return "";
  }
  // 台詞待ちの覆いに移ると会話の背景は外れる。現在の表示先で幕を受け取る。
  if (node && stageParked() && host.parentElement?.classList.contains("vt-pic")) {
    bindSmokeMirror(node, (source, haze) => {
      if (!host.isConnected || host.hidden || !host.firstElementChild || source !== liveBackground()) return null;
      const old = el("div.vt-bg");
      old.append(...host.childNodes);
      host.after(old);
      if (haze) old.after(haze);
      source.remove();
      host.dataset.sig = "";
      mirrorBackground(host, scene);
      return old;
    });
  }
  const cs = node ? getComputedStyle(node) : null;
  const art = node?.querySelector(":scope > svg.scene-art");
  const kemuriya = node?.dataset.sceneBg === "kemurikusa.png" && (dialogueId === "ch1_naru_first" || dialogueId === "ch1_naru_promise");
  // 共通の静止背景と地図の下地は絵ではない。紋様の data URI を絵として写さず、共通の暗色として写す（紫タイル廃止）。
  const plain = node?.classList.contains("common") ? "common" : node?.classList.contains("map-fallback") ? "map-fallback" : "";
  const url = plain ? "" : cssUrl(cs?.backgroundImage);
  // SVG で重ねた絵（台・映画館のスクリーン）は、いちばん下の背景の絵の URL で切り抜き位置を決める
  const baseUrl = url || art?.querySelector("image")?.getAttribute("href") || "";
  const black = !node || node.classList.contains("black");
  const holdingHose = dialogueId === "home_shisha_night";
  const hose = holdingHose && equippedSkin(state, "hose");
  const finish = holdingHose && equippedSkin(state, "rig");
  // 縦専用では #viewport ごと非表示なので、背景と一緒に雨も写す。暗転・旧背景には重ねない。
  const weather = !black && !plain && node?.matches("#bg > .bg-img:last-child")
    ? document.getElementById("weather") : null;
  const showRain = weather?.childElementCount && !weather.hidden
    && !(weather.dataset.mode === "indoor" && /\/(?:dot|photo2?)\//.test(baseUrl));
  const windowFocus = showRain && weather.dataset.mode === "indoor"
    ? RAIN_WINDOW_FOCUS[node.dataset.sceneBg?.replace(/^bg_/, "").replace(/(?:_day|_night)?\.png$/, "")] : null;
  const sceneFocus = SCENE_FOCUS[node?.dataset.sceneBg] ?? 50;
  const detail = backgroundDetail(node?.dataset.sceneBg, baseUrl, scene, state);
  // 食事と計器が主題の時は雨の日もカウンターと壁の中央を見せる。
  const centered = /^(noodles|cloth-|dials-)/.test(detail);
  const focusX = askedX ?? dotVerticalFocus(baseUrl) ?? (centered ? sceneFocus : windowFocus ?? sceneFocus);
  const artX = kemuriya && !/\/backgrounds\/dot\//.test(url) ? 79 : focusX;
  // 切り抜き位置を SVG の viewBox で決める時は、絵の場所の大きさが変わったら置き直す
  const boxSig = art && (holdingHose || focusX !== 50) ? `${host.clientWidth}x${host.clientHeight}:${hose?.id || ""}:${finish?.id || ""}` : "";
  const rainSig = showRain ? weather.dataset.view + weather.dataset.sky : "";
  const screenSig = art?.querySelector("g.cinema-screen")?.dataset.scene || ""; // 映画館の紙芝居の場面が替わったら写し直す
  // 店内は空の色に合わせた縦の原画。元の背景も読み込み中・失敗時に残す。
  const room = /^bg_tonari_inside(?:_overcast)?(?:_(day|night))?\.(?:png|webp)$/.exec(node?.dataset.sceneBg || "");
  const time = room?.[1] || (state?.slot ? "night" : "day");
  const interior = room && !art && !black && !/\/(dot|photo2?)\//.test(url)
    ? "tonari-" + (showRain && time === "day" ? "rain" : time) : "";
  const store = !black && !plain && storeView(node?.dataset.sceneBg, baseUrl, {
    // 丼・計器のときも窓側には雨用の絵を使い、カメラは小物の中央に保つ。
    rain: windowFocus != null && (artX === windowFocus || centered), kemuriya, time,
  });
  const sig = `${store}|${detail}|${interior}|${baseUrl}|${art ? art.outerHTML.length : 0}|${node?.dataset.homeRigs || ""}|${cs?.filter || ""}|${black}|${plain}|${focusX},${focusY}|${kemuriya},${holdingHose}|${boxSig}|${screenSig}|${rainSig}`;
  if (host.dataset.sig === sig) return url;
  host.dataset.sig = sig;
  const layer = el("div.vt-bgimg");
  layer.classList.toggle("kemuriya", kemuriya);
  layer.classList.toggle("common", plain === "common");
  layer.classList.toggle("map-fallback", plain === "map-fallback");
  if (url) {
    layer.style.backgroundImage = `url("${url}")`;
    // ドット絵の背景は縦の構図を中央に描いてあるので、ケムリヤの右寄せ（79%）は元の絵のときだけ
    layer.style.backgroundPosition = `${artX}% ${focusY}%`;
  }
  if (art) {
    const copy = art.cloneNode(true);
    copy.setAttribute("preserveAspectRatio", "xMidYMid slice");
    // 手に持った吸い口が卓上にも残らないよう、会話に写す台だけを手持ち版にする。
    const body = holdingHose && copy.querySelector("image[data-held]");
    if (body) {
      body.setAttribute("href", body.dataset.held);
      const rig = body.ownerSVGElement;
      lightHomeRig(rig, true, hose, finish);
      if (host.clientHeight && host.clientWidth) frameHeldRig(rig, host, hose);
    } else if (focusX !== 50) {
      // 背景の絵と同じ所を切り抜く（CSS の background-position と同じ計算を viewBox で行う）
      const box = host.getBoundingClientRect();
      const width = box.width && box.height ? Math.min(1280, 720 * box.width / box.height) : 1280;
      copy.setAttribute("viewBox", `${((1280 - width) * focusX / 100).toFixed(1)} 0 ${width.toFixed(1)} 720`);
    }
    copy.removeAttribute("width"); copy.removeAttribute("height");
    layer.append(copy);
  }
  if (cs?.filter && cs.filter !== "none") layer.style.filter = cs.filter;
  if (black) layer.classList.add("black");
  if (store && interior) {
    // 冒頭の夕景とは別の構図。立ち絵へのピント移動は光も含めて一緒に行う。
    const roomArt = el("div.atelier-shot", {
      "aria-hidden": "true", dataset: { object: interior, ready: "yes" },
    });
    addStoreView(roomArt, store, artX, focusY);
    addBackgroundDetail(roomArt, "lights", artX, focusY, "tonari-mosaic");
    layer.append(roomArt);
  } else if (store) addStoreView(layer, store, artX, focusY);
  else if (interior) layer.append(tonariRoom(interior));
  if (detail) addBackgroundDetail(layer, detail, artX, focusY, node.dataset.sceneBg);
  host.replaceChildren(layer);
  if (showRain && art && node.dataset.sceneBg === "bg_home_shisha_night.png") {
    addHomeWindowRain(layer.querySelector("svg.scene-art"));
  } else if (showRain) {
    const rain = weather.cloneNode(true);
    rain.removeAttribute("id");
    rain.classList.add("vt-weather");
    // 縦の店内画と外窓の大きな2店だけ、既存の雨粒の一部をガラスに沿って流す。
    if (interior || /^(?:bg_cafe_(?:overcast_)?(?:day|night)|bg_mukai_shop)\.png$/.test(node.dataset.sceneBg)) {
      rain.classList.add("dripping-glass");
    }
    // 窓は原画の座標。背景と同じ切り抜き位置で、画面外にある窓も枠ごと隠す。
    if (weather.dataset.mode === "indoor" || rain.querySelector(".weather-ground")) {
      rain.style.setProperty("--glass-x", `${focusX}%`);
      rain.style.setProperty("--glass-y", `${art ? 50 : focusY}%`);
    }
    if (interior && !store && weather.dataset.mode === "indoor") {
      // 縦の店内では右の2枚の窓だけに水滴を重ねる。画像と同じ位置で切り抜く。
      rain.dataset.format = "portrait";
      rain.style.setProperty("--glass-x", "50%");
      rain.style.setProperty("--glass-y", "34%");
      rain.querySelectorAll(".weather-sheet.window").forEach((pane, i) => {
        if (i > 1) pane.remove();
        else Object.assign(pane.style, { left: i ? "91%" : "80%", top: "31%", width: "9%", height: "20%" });
      });
    }
    // 路面の反射は読み込み済みの背景を使う。夜は看板、昼は空の色を拾う。
    if (rain.querySelector('[data-surface="road"]')) rain.style.setProperty("--wet-art", layer.style.backgroundImage);
    host.append(rain);
  }
  return url;
}

// 会話・行動選びの上の表示に出す場所の名前（試作 VPL12: 会話は場所の名前だけ）。背景の絵の名前から決める（第1章の場所）。
const PLACES = [
  [/bg_tonari/, "tonari"], [/peppermint/, "PEPPERMINT"], [/kemurikusa/, "KEMURIYA"], [/(^|\/)eden|bg_eden_shop/, "EDEN"],
  [/bg_shop|fookah_showroom/, "Dr.fookah"], [/bg_cafe/, "喫茶こはく"], [/bg_kannon/, "観音堂"], [/bg_choizap/, "サクッとジム"],
  [/bg_c_station/, "C.STATION"], [/bg_home/, "家"], [/bg_tournament_stage/, "大会の会場"], [/bg_street|bg_toosu_park/, "橙須"],
  [/bg_rojiura_cinema/, "路地裏シネマ"], [/bg_axe_lane/, "斧投げ"], [/bg_smoke_lab/, "Dr.fookah 2階"],
];
export function placeOf(url) {
  const name = String(url || "").split("/").pop() || "";
  // 街角の絵は、柚ヶ谷や東京の場面でも使う。橙須にいない時は地名を出さない
  if (/^bg_street/.test(name) && currentCity(state).id !== "sakae") return "";
  return PLACES.find(([pattern]) => pattern.test(name) || pattern.test(url))?.[1] || "";
}

export const cssUrl = (value) => {
  const m = /url\((['"]?)(.*?)\1\)/.exec(value || "");
  return m ? new URL(m[2], document.baseURI).href : "";
};

export { inlineText as textOf } from "../../core/util.js";
export const shown = sourceVisible;
