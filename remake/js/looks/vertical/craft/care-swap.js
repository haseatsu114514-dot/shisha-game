// 調整の炭替え: 蓋を外した台の頭と、コンロの焼きたての炭。押した炭をトングが1個ずつ運び、灰をかぶった炭は受け皿へよける。
// 個数の決定・在庫・温度は本編（js/craft/pull.js の prepareCoals）。ここは選んでいる個数を見せて、押した炭を個数へ直すだけ。
import { el } from "../../../core/util.js";
import { SE } from "../../../core/audio.js";
import { setAttr, setFlag } from "../../../core/dom-write.js";
import { imgFileUrl } from "../../../core/img-file.js";
import { coalCount, coalShape, coalTypes } from "../../../craft/coals.js";
import { coalSpriteFiles, STOVE_ZOOM_SPOTS } from "../../../craft/heat_view.js";
import { risingSparks } from "./heat-effects.js";
import { grabCoal } from "./heat-tongs.js";
import { rigModelName } from "./rig-model.js";
import { swapGear } from "./serve-gear.js";

const FRESH = 4; // コンロに用意する焼きたての炭
const MAKING = imgFileUrl("ui/making/");
const FLY_MS = 560;
// よけた炭を置く受け皿の上（20cm四方の絵での割合%）。ハガルの足元を避けて左右へ分ける。
const ASH_SPOTS = [[25, 65], [77, 66], [31, 76], [70, 77]];
const still = () => document.body.classList.contains("reduce-shake") || matchMedia("(prefers-reduced-motion: reduce)").matches;
const sprite = (type, look) => el("img", { alt: "", draggable: "false", src: MAKING + coalSpriteFiles(type)[look].replace(/\.png$/, ".webp") });
const at = ({ x, y, width }) => ({ left: x + "%", top: y + "%", width: width + "%" });

/** 台の頭（rig）・コンロ（stove）・その間を飛ぶ炭の層（air）。change(n) で本編へ個数を渡す。 */
export function coalSwap({ change }) {
  const rig = el("div.vtc-care-rig", { role: "group", dataset: { test: "vt-care-rig" } });
  const stove = el("div.vtc-stove.on", { role: "group", "aria-label": "焼きたての炭" });
  const air = el("div.vtc-care-air", { "aria-hidden": "true" });
  let bed, slots = [], coals = [], ashes = [], gear, charcoal, kept = 0, locked = false;

  const spots = () => gear.spots(slots.slice(kept).some(slot => slot.coal != null) ? FRESH : kept);
  const placed = () => slots.filter(slot => slot.coal != null).length;

  function build(cs) {
    charcoal = coalTypes(cs, 1)[0];
    gear = swapGear(rigModelName(cs) || "c_station", cs);
    kept = Math.max(coalCount(cs), cs.careCoals?.count || 0);
    slots = Array.from({ length: FRESH }, (_, i) => {
      const old = i < kept;
      const button = el("button.vtc-care-slot", { type: "button", dataset: { test: `vt-care-slot-${i}`, shape: coalShape(charcoal) },
        onclick: () => slots[i].coal == null ? swap(i, nextCoal()) : swap(i, null) }, [
        el("i.vtc-c-seat"), old && el("span.vtc-care-old", [sprite(charcoal, "white")]), el("span.vtc-care-new", [sprite(charcoal, "dust")]),
      ].filter(Boolean));
      return { button, old, coal: null, moving: [] };
    });
    ashes = slots.slice(0, kept).map((_, i) => el("span.vtc-care-ash", {
      style: at({ x: ASH_SPOTS[i][0], y: ASH_SPOTS[i][1], width: gear.spots(FRESH)[0].width * .94 }),
    }, [sprite(charcoal, "white")]));
    bed = el("div.vtc-care-bed", { style: { clipPath: gear.clip } }, [el("i.vtc-care-heat"), ...slots.map(slot => slot.button)]);
    rig.dataset.shape = gear.shape;
    rig.setAttribute("aria-label", `${gear.label}の炭`);
    rig.replaceChildren(gear.tray, el("div.vtc-care-head", [
      ...ashes, gear.bowl,
      el("div.vtc-care-hold", { style: { transform: gear.fit } }, [
        gear.pan, bed, el("div.vtc-care-covers", gear.cover),
      ].filter(Boolean)),
    ]), risingSparks());

    coals = STOVE_ZOOM_SPOTS[FRESH].map(([x, y], i) => {
      const button = el("button.vtc-coal", { type: "button", dataset: { test: `vt-care-fresh-${i}`, shape: coalShape(charcoal) },
        style: { left: x * 100 + "%", top: y * 100 + "%" }, onclick: event => {
          swap(slots.findIndex(slot => slot.coal == null), i);
          // キーボードでは、続けて次の炭を運べるように移す
          if (event.detail === 0) (coals.find(coal => !coal.button.disabled)?.button || slots.at(-1).button).focus();
        } }, [el("i.vtc-c-seat"), sprite(charcoal, "dust"), el("i.vtc-care-risk", { text: "!", "aria-hidden": "true", hidden: true })]);
      return { button, away: 0 };
    });
    stove.replaceChildren(el("img", { src: imgFileUrl("ui/vertical-craft/ui-stove-zoom.webp"), alt: "", draggable: "false" }),
      ...coals.map(coal => coal.button));
    paint();
  }

  const nextCoal = () => coals.findIndex((_, i) => !slots.some(slot => slot.coal === i));

  /** 押した炭1個分の入れ替え。to がコンロの炭の番号、null なら元へ戻す。 */
  function swap(index, to, report = true) {
    const slot = slots[index];
    if (locked || !slot || to === -1 || slot.coal === to) return;
    const from = slot.coal, returning = to == null;
    slot.moving.slice().forEach(stop => stop());
    slot.coal = to;
    if (report) change(placed());
    paint();
    if (still() || !air.clientWidth) { paint(); return; }
    const target = { node: bed, ...spots()[index] ?? gear.spots(FRESH)[index] };
    const home = { node: stove, x: parseFloat(coals[to ?? from].button.style.left), y: parseFloat(coals[to ?? from].button.style.top), width: null, button: coals[to ?? from].button };
    SE.coalSnip();
    const path = returning ? [target, home] : [home, target];
    fly(slot, path, "dust", { tong: true, coal: coals[to ?? from], land: () => { if (!returning) { SE.coalPlace(); spark(target); } } });
    if (slot.old) {
      const [x, y] = ASH_SPOTS[index];
      const tray = { node: rig.querySelector(".vtc-care-head"), x, y, width: gear.spots(FRESH)[0].width * .94 };
      fly(slot, returning ? [tray, target] : [target, tray], "white", { delay: returning ? 120 : 60 });
    }
    paint();
  }

  // 絵の中の割合から、飛ぶ層の中の位置と幅へ直す。
  function place({ node, x, y, width, button }) {
    const layer = air.getBoundingClientRect(), box = node.getBoundingClientRect(), k = air.offsetWidth / layer.width;
    return { x: (box.left + box.width * x / 100 - layer.left) * k, y: (box.top + box.height * y / 100 - layer.top) * k,
      width: button ? button.querySelector("img").getBoundingClientRect().width * k : box.width * width / 100 * k };
  }

  function fly(slot, path, look, { tong = false, coal, delay = 0, land } = {}) {
    const [a, b] = path.map(place);
    // トングの絵（heat-tongs.js）は炭ボタンの大きさに合わせてあるので、同じ寸法の入れ物で運ぶ。
    const bit = el("span.vtc-coal.vtc-care-flying", { dataset: { shape: coalShape(charcoal) },
      style: { left: a.x + "px", top: a.y + "px", "--cw": a.width / 1.21 + "px" } }, [sprite(charcoal, look)]);
    air.append(bit);
    if (tong) grabCoal(bit);
    const dx = b.x - a.x, dy = b.y - a.y, scale = b.width / a.width, lift = -Math.max(26, Math.abs(dy) * .12);
    const pose = (x, y, s) => ({ transform: `translate(-50%, -50%) translate(${x}px, ${y}px) scale(${s})` });
    const hold = tong ? .3 : 0;
    const motion = bit.animate([
      { ...pose(0, 0, 1), offset: 0 }, { ...pose(0, 0, 1), offset: hold, easing: "cubic-bezier(.45,0,.4,1)" },
      { ...pose(dx, dy + lift, scale), offset: .86, easing: "ease-in" }, { ...pose(dx, dy, scale), offset: 1 },
    ], { duration: tong ? FLY_MS : FLY_MS * .62, delay, fill: "both" });
    if (coal) coal.away++;
    let ended = false;
    const stop = landed => {
      if (ended) return;
      ended = true;
      motion.cancel();
      bit.remove();
      if (coal) coal.away--;
      slot.moving = slot.moving.filter(other => other !== stop);
      if (landed === true) land?.();
      paint();
    };
    slot.moving.push(stop);
    motion.onfinish = () => stop(true);
  }

  function spark(target) {
    const { x, y, width } = place(target);
    const burst = el("span.vtc-care-spark", { style: { left: x + "px", top: y + "px", width: width + "px" } }, Array.from({ length: 9 }, (_, i) => el("i", { style: { "--a": i * 47 - 96 + "deg", "--d": 62 + i * 5 % 9 * 11 + "%" } })));
    air.append(burst);
    setTimeout(() => burst.remove(), 520);
  }

  function paint() {
    const layout = spots();
    slots.forEach((slot, i) => {
      const { button, old, coal, moving } = slot;
      const spot = layout[i] || gear.spots(FRESH)[i];
      Object.assign(button.style, at(spot), { zIndex: String(Math.round(spot.y)) });
      button.dataset.state = coal != null ? "fresh" : old ? "old" : "empty";
      button.toggleAttribute("data-moving", moving.length > 0);
      setFlag(button, "hidden", coal == null && !old);
      setFlag(button, "disabled", locked || coal == null && nextCoal() < 0);
      setAttr(button, "aria-label", coal != null ? `${i + 1}つ目の新しい炭。押すとコンロへ戻す` : `${i + 1}つ目の消耗した炭。押すと替える`);
      ashes[i]?.toggleAttribute("data-on", coal != null && !moving.length);
    });
    coals.forEach(({ button, away }, i) => {
      const used = slots.some(slot => slot.coal === i);
      button.classList.toggle("taken", used || away > 0);
      setFlag(button, "disabled", locked || used);
      setAttr(button, "aria-label", `焼きたての炭 ${i + 1}。押すと台へ運ぶ`);
    });
    rig.style.setProperty("--fresh", placed() / FRESH);
  }

  return {
    rig, stove, air, build,
    /** 本編の個数へ合わせる。押した時はもう合っているので何もしない（自動操作・説明からの変更用）。 */
    sync({ count, lock, risky }) {
      if (locked !== lock) { locked = lock; paint(); }
      if (placed() !== count) {
        const was = locked;
        locked = false;
        while (placed() < count) swap(slots.findIndex(slot => slot.coal == null), nextCoal(), false);
        while (placed() > count) swap(slots.findLastIndex(slot => slot.coal != null), null, false);
        if (was) { locked = true; paint(); }
      }
      coals.forEach(({ button }) => setFlag(button.querySelector(".vtc-care-risk"), "hidden", !risky || button.classList.contains("taken")));
    },
  };
}
