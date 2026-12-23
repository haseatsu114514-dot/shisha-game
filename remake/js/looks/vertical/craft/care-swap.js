// 調整の炭替え: 蓋を外した台の頭と、焼きたての炭を入れて席まで運んだ炭壺。押した炭をトングが1個ずつ運び、灰をかぶった炭は空いた所へ入る。
// 個数の決定・在庫・温度は本編（js/craft/pull.js の prepareCoals）。ここは選んでいる個数を見せて、押した炭を個数へ直すだけ。
import { el } from "../../../core/util.js";
import { SE } from "../../../core/audio.js";
import { setAttr, setFlag } from "../../../core/dom-write.js";
import { imgFileUrl } from "../../../core/img-file.js";
import { coalCount, coalShape, coalTypes } from "../../../craft/coals.js";
import { coalSpriteFiles } from "../../../craft/heat_view.js";
import { risingSparks } from "./heat-effects.js";
import { grabCoal } from "./heat-tongs.js";
import { rigModelName } from "./rig-model.js";
import { swapGear } from "./serve-gear.js";

const FRESH = 4; // 炭入れに用意する焼きたての炭
const MAKING = imgFileUrl("ui/making/");
const FLY_MS = 560;
// 炭入れの絵（炭壺。19.6cm幅・水平から32度）での炭の中心。割合%。前後にばらして置き、手前（y が大きい）ほど上に重ねる。
const CARRIER_SPOTS = [[36.6, 47.2], [48, 36.2], [63.6, 42.2], [51.6, 56.4]];
/** 炭壺の絵: 明かりなし・炭4個の明かりあり。 */
const COAL_POT = ["care-coal-pot", "care-coal-pot-lit"].map(name => imgFileUrl(`ui/vertical-craft/${name}.webp`));
const still = () => document.body.classList.contains("reduce-shake") || matchMedia("(prefers-reduced-motion: reduce)").matches;
const sprite = (type, look) => el("img", { alt: "", draggable: "false", src: MAKING + coalSpriteFiles(type)[look].replace(/\.png$/, ".webp") });
const at = ({ x, y, width }) => ({ left: x + "%", top: y + "%", width: width + "%" });

/** 台の頭（rig）・炭入れ（carrier）・その間を飛ぶ炭の層（air）。change(n) で本編へ個数を渡す。 */
export function coalSwap({ change }) {
  const rig = el("div.vtc-care-rig", { role: "group", dataset: { test: "vt-care-rig" } });
  const carrier = el("div.vtc-care-carrier", { role: "group", "aria-label": "炭壺", dataset: { test: "vt-care-carrier" } });
  const air = el("div.vtc-care-air", { "aria-hidden": "true" });
  let bed, slots = [], coals = [], gear, charcoal, kept = 0, locked = false;

  const spots = () => gear.spots(slots.slice(kept).some(slot => slot.coal != null) ? FRESH : kept);
  const placed = () => slots.filter(slot => slot.coal != null).length;
  const holder = i => slots.findIndex(slot => slot.coal === i);

  function build(cs) {
    charcoal = coalTypes(cs, 1)[0];
    gear = swapGear(rigModelName(cs) || "c_station", cs);
    kept = Math.max(coalCount(cs), cs.careCoals?.count || 0);
    const shape = coalShape(charcoal);
    slots = Array.from({ length: FRESH }, (_, i) => {
      const old = i < kept;
      const button = el("button.vtc-care-slot", { type: "button", dataset: { test: `vt-care-slot-${i}`, shape },
        onclick: () => slots[i].coal == null ? swap(i, nextCoal()) : swap(i, null) }, [
        el("i.vtc-c-seat"), old && oldCoal(), freshCoal(),
      ].filter(Boolean));
      return { button, old, coal: null, moving: [] };
    });
    bed = el("div.vtc-care-bed", { style: { clipPath: gear.clip } }, [el("i.vtc-care-heat"), ...slots.map(slot => slot.button)]);
    rig.dataset.shape = gear.shape;
    rig.setAttribute("aria-label", `${gear.label}の炭`);
    rig.replaceChildren(...[gear.tray, gear.rest, gear.bowl, el("div.vtc-care-hold", { style: { transform: gear.fit } }, [
      gear.pan, bed, el("div.vtc-care-covers", gear.cover),
    ].filter(Boolean)), risingSparks()].filter(Boolean));

    coals = CARRIER_SPOTS.map(([x, y], i) => {
      const button = el("button.vtc-care-coal", { type: "button", dataset: { test: `vt-care-fresh-${i}`, shape }, onclick: event => {
        swap(slots.findIndex(slot => slot.coal == null), i);
        // キーボードでは、続けて次の炭を運べるように移す
        if (event.detail === 0) (coals.find(coal => !coal.button.disabled)?.button || slots.at(-1).button).focus();
      } }, [freshCoal(), el("i.vtc-care-risk", { text: "!", "aria-hidden": "true", hidden: true })]);
      const ash = el("button.vtc-care-coal", { type: "button", hidden: true, "aria-label": "外した炭。押すと台へ戻す", dataset: { test: `vt-care-ash-${i}`, shape },
        onclick: () => swap(holder(i), null) }, [oldCoal()]);
      const seat = el("span.vtc-care-seat", { style: { left: x + "%", top: y + "%", zIndex: String(Math.round(y)) } }, [el("i.vtc-c-seat"), ash, button]);
      return { seat, button, ash, x, y, away: 0 };
    });
    // 炭の明かりが落ちた絵を重ね、壺に残った炭の数だけ明るくする（--lit）
    const art = () => COAL_POT.map(src => el("img", { src, alt: "", draggable: "false" }));
    carrier.replaceChildren(...art(), ...coals.map(coal => coal.seat), el("span.vtc-care-lip", art()));
    paint();
  }

  const freshCoal = () => el("span.vtc-care-new", [sprite(charcoal, "dust"), sprite(charcoal, "hot")]);
  const oldCoal = () => el("span.vtc-care-old", [sprite(charcoal, "white")]);
  const nextCoal = () => coals.findIndex((_, i) => holder(i) < 0);

  /** 押した炭1個分の入れ替え。to が炭入れの炭の番号、null なら元へ戻す。外した炭は、運んだ炭のいた所へ入る。 */
  function swap(index, to, report = true) {
    const slot = slots[index];
    if (locked || !slot || to === -1 || slot.coal === to) return;
    const coal = coals[to ?? slot.coal], returning = to == null;
    slot.moving.slice().forEach(stop => stop());
    slot.coal = to;
    if (report) change(placed());
    paint();
    if (still() || !air.clientWidth) return;
    const target = { node: bed, ...spots()[index] ?? gear.spots(FRESH)[index] };
    const home = { node: carrier, x: coal.x, y: coal.y, seat: coal.seat };
    SE.coalSnip();
    if (slot.old) fly(slot, returning ? [home, target] : [target, home], oldCoal(), { coal, side: -1 });
    fly(slot, returning ? [target, home] : [home, target], freshCoal(), { tong: true, coal, side: 1,
      land: () => { if (!returning) { SE.coalPlace(); spark(target); } } });
    paint();
  }

  // 絵の中の割合から、飛ぶ層の中の位置と幅へ直す。
  function place({ node, x, y, width, seat }) {
    const layer = air.getBoundingClientRect(), box = node.getBoundingClientRect(), k = air.offsetWidth / layer.width;
    return { x: (box.left + box.width * x / 100 - layer.left) * k, y: (box.top + box.height * y / 100 - layer.top) * k,
      width: (seat ? seat.getBoundingClientRect().width : box.width * width / 100) * k };
  }

  function fly(slot, path, look, { tong = false, coal, side, land }) {
    const [a, b] = path.map(place);
    // トングの絵（heat-tongs.js）は炭ボタンの大きさに合わせてあるので、同じ寸法の入れ物で運ぶ。
    const bit = el("span.vtc-coal.vtc-care-flying", { dataset: { shape: coalShape(charcoal) },
      style: { left: a.x + "px", top: a.y + "px", "--cw": a.width / 1.21 + "px" } }, [look]);
    air.append(bit);
    if (tong) grabCoal(bit);
    // 運ぶ炭と外す炭がすれ違うように、左右へふくらませる
    const dx = b.x - a.x, dy = b.y - a.y, scale = b.width / a.width, bulge = side * a.width * .34;
    const pose = (x, y, s) => ({ transform: `translate(-50%, -50%) translate(${x}px, ${y}px) scale(${s})` });
    const hold = tong ? .3 : 0;
    const motion = bit.animate([
      { ...pose(0, 0, 1), offset: 0 }, { ...pose(0, 0, 1), offset: hold, easing: "cubic-bezier(.5,0,.7,.6)" },
      { ...pose(dx * .5 + bulge, dy * .5 - 18, (1 + scale) / 2), offset: hold + (1 - hold) * .5, easing: "cubic-bezier(.3,.5,.5,1)" },
      { ...pose(dx, dy - 12, scale), offset: .88, easing: "ease-in" }, { ...pose(dx, dy, scale), offset: 1 },
    ], { duration: FLY_MS, fill: "both" });
    coal.away++;
    let ended = false;
    const stop = landed => {
      if (ended) return;
      ended = true;
      motion.cancel();
      bit.remove();
      coal.away--;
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
      setAttr(button, "aria-label", coal != null ? `${i + 1}つ目の新しい炭。押すと炭壺へ戻す` : `${i + 1}つ目の消耗した炭。押すと替える`);
    });
    coals.forEach(({ seat, button, ash, away }, i) => {
      const slot = slots[holder(i)];
      // 運んでいる間は、どちらの炭も鉢にはない
      seat.dataset.state = away ? "empty" : !slot ? "fresh" : slot.old ? "old" : "empty";
      setFlag(ash, "hidden", !slot?.old || away > 0);
      setFlag(ash, "disabled", locked);
      setFlag(button, "disabled", locked || !!slot);
      setAttr(button, "aria-label", `焼きたての炭 ${i + 1}。押すと台へ運ぶ`);
    });
    rig.style.setProperty("--fresh", placed() / FRESH);
    carrier.style.setProperty("--lit", coals.filter(({ seat }) => seat.dataset.state === "fresh").length / FRESH);
  }

  return {
    rig, carrier, air, build,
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
      coals.forEach(({ seat, button }) => setFlag(button.querySelector(".vtc-care-risk"), "hidden", !risky || seat.dataset.state !== "fresh"));
    },
  };
}
