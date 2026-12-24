// 調整の炭替え: 蓋を外した台の頭と、焼きたての炭を入れて席まで運んだ炭壺。押した炭をトングが1個ずつ運び、灰をかぶった炭は空いた所へ入る。
// 個数の決定・在庫・温度は本編（js/craft/pull.js の prepareCoals）。ここは選んでいる個数を見せて、押した炭を個数へ直すだけ。
import { el } from "../../../core/util.js";
import { SE } from "../../../core/audio.js";
import { setAttr, setFlag } from "../../../core/dom-write.js";
import { imgFileUrl } from "../../../core/img-file.js";
import { careCoalLimit } from "../../../craft/coal-capacity.js";
import { coalCount } from "../../../craft/coals.js";
import { bedCoals, coalArt, potCoals, wear } from "./care-coals.js";
import { risingSparks } from "./heat-effects.js";
import { grabCoal } from "./heat-tongs.js";
import { rigModelName } from "./rig-model.js";
import { swapGear } from "./serve-gear.js";

const FLY_MS = 560;
/** 炭壺の絵: 明かりなし・炭の明かりあり。 */
const COAL_POT = ["care-coal-pot", "care-coal-pot-lit"].map(name => imgFileUrl(`ui/vertical-craft/${name}.webp`));
const still = () => document.body.classList.contains("reduce-shake") || matchMedia("(prefers-reduced-motion: reduce)").matches;
const at = ({ x, y, width, z }) => ({ left: x + "%", top: y + "%", width: width + "%", zIndex: String(z) });
const freshCoal = () => el("span.vtc-care-new", [coalArt("new"), coalArt("hot")]);
const oldCoal = () => el("span.vtc-care-old", [coalArt("old")]);

/** 台の頭（rig）・炭入れ（carrier）・その間を飛ぶ炭の層（air）。change(n) で本編へ個数を渡す。lidTap は皿に置いた蓋を押した時。 */
export function coalSwap({ change, lidTap }) {
  const rig = el("div.vtc-care-rig", { role: "group", dataset: { test: "vt-care-rig" } });
  const carrier = el("div.vtc-care-carrier", { role: "group", "aria-label": "炭壺", dataset: { test: "vt-care-carrier" } });
  const air = el("div.vtc-care-air", { "aria-hidden": "true" });
  // kept＝台に載っている数、limit＝載せられる数（炭壺にも同じ数を用意する）
  // over＝リッドの筒の口の高さ（炭はここを通って出入りする）
  let bed, over, slots = [], coals = [], few, full, kept = 0, limit = 0, locked = false;

  // 数が増えると、全部の炭を並べ直す
  const spots = () => slots.slice(kept).some(slot => slot.coal != null) ? full : few;
  const placed = () => slots.filter(slot => slot.coal != null).length;
  const holder = i => slots.findIndex(slot => slot.coal === i);

  function build(cs) {
    const gear = swapGear(rigModelName(cs) || "c_station", cs);
    kept = Math.max(coalCount(cs), cs.careCoals?.count || 0);
    limit = careCoalLimit(cs);
    few = bedCoals(cs, kept, gear);
    full = bedCoals(cs, limit, gear);
    slots = Array.from({ length: limit }, (_, i) => {
      const old = i < kept;
      const button = el("button.vtc-care-slot", { type: "button", dataset: { test: `vt-care-slot-${i}` },
        onclick: () => slots[i].coal == null ? swap(i, nextCoal()) : swap(i, null) }, [
        el("i.vtc-c-seat"), old && oldCoal(), freshCoal(),
      ].filter(Boolean));
      return { button, old, coal: null, moving: [] };
    });
    bed = el("div.vtc-care-bed", { style: { clipPath: gear.clip } }, [el("i.vtc-care-heat", { style: gear.glow }), ...slots.map(slot => slot.button)]);
    over = gear.over;
    rig.dataset.shape = gear.shape;
    rig.setAttribute("aria-label", `${gear.label}の炭`);
    // 皿に置いた蓋も押せる。読み上げとキーボードは下の「つける／つけない」だけにする
    gear.rest?.append(el("button.vtc-care-lidtap", { type: "button", tabIndex: -1, "aria-hidden": "true", dataset: { test: "vt-care-lid-tap" }, onclick: lidTap }));
    rig.replaceChildren(...[gear.tray, gear.rest, gear.bowl, el("div.vtc-care-hold", { style: { transform: gear.fit } }, [
      gear.pan, gear.inside, bed, gear.wall, gear.cover && el("div.vtc-care-covers", [gear.cover]),
    ].filter(Boolean)), risingSparks()].filter(Boolean));

    coals = potCoals(cs).map((spot, i) => {
      const button = el("button.vtc-care-coal", { type: "button", dataset: { test: `vt-care-fresh-${i}` }, onclick: event => {
        swap(slots.findIndex(slot => slot.coal == null), i);
        // キーボードでは、続けて次の炭を運べるように移す
        if (event.detail === 0) (coals.find(coal => !coal.button.disabled)?.button || slots.at(-1).button).focus();
      } }, [freshCoal(), el("i.vtc-care-risk", { text: "!", "aria-hidden": "true", hidden: true })]);
      const ash = el("button.vtc-care-coal", { type: "button", hidden: true, "aria-label": "外した炭。押すと台へ戻す", dataset: { test: `vt-care-ash-${i}` },
        onclick: () => swap(holder(i), null) }, [oldCoal()]);
      const seat = el("span.vtc-care-seat", { style: at(spot) }, [el("i.vtc-c-seat"), ash, button]);
      wear(seat, spot);
      return { seat, button, ash, spot, away: 0 };
    });
    // 炭の明かりが落ちた絵を重ね、壺に残った炭の数だけ明るくする（--lit）
    const art = () => COAL_POT.map(src => el("img", { src, alt: "", draggable: "false" }));
    carrier.replaceChildren(...art(), ...coals.map(coal => coal.seat), el("span.vtc-care-lip", art()));
    paint();
  }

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
    const target = { node: bed, ...(spots()[index] || full[index]) };
    const home = { node: carrier, ...coal.spot };
    SE.coalSnip();
    if (slot.old) fly(slot, returning ? [home, target] : [target, home], oldCoal, { coal, side: -1 });
    fly(slot, returning ? [target, home] : [home, target], freshCoal, { tong: true, coal, side: 1,
      land: () => { if (!returning) { SE.coalPlace(); spark(target); } } });
    paint();
  }

  // 絵の中の割合から、飛ぶ層の中の位置と幅へ直す。
  function place({ node, x, y, width }) {
    const layer = air.getBoundingClientRect(), box = node.getBoundingClientRect(), k = air.offsetWidth / layer.width;
    return { x: (box.left + box.width * x / 100 - layer.left) * k, y: (box.top + box.height * y / 100 - layer.top) * k,
      width: box.width * width / 100 * k };
  }

  function fly(slot, path, look, { tong = false, coal, side, land }) {
    const [a, b] = path.map(place);
    // 炭の向きは置き場所ごとに違うので、運ぶ間に入れ替える。
    const poses = path.map(spot => { const pose = look(); wear(pose, spot); return pose; });
    // トングの絵（heat-tongs.js）は、炭を焼くコンロの炭の大きさに合わせてある。同じ寸法の入れ物で運ぶ。
    const bit = el("span.vtc-coal.vtc-care-flying", { dataset: { shape: "cube" },
      style: { left: a.x + "px", top: a.y + "px", "--cw": a.width * .72 + "px" } }, poses);
    air.append(bit);
    if (tong) grabCoal(bit);
    // 運ぶ炭と外す炭がすれ違うように、左右へふくらませる
    const dx = b.x - a.x, dy = b.y - a.y, scale = b.width / a.width, bulge = side * a.width * .34;
    const pose = (x, y, s) => ({ transform: `translate(-50%, -50%) translate(${x}px, ${y}px) scale(${s})` });
    const hold = tong ? .3 : 0, out = path[0].node === bed;
    let mid = { ...pose(dx * .5 + bulge, dy * .5 - 18, (1 + scale) / 2), offset: hold + (1 - hold) * .5 };
    if (over) {
      const { y } = place({ ...path[out ? 0 : 1], y: over });
      mid = { ...pose(out ? 0 : dx, y - a.y, out ? 1 : scale), offset: hold + (1 - hold) * (out ? .36 : .6) };
    }
    const motion = bit.animate([
      { ...pose(0, 0, 1), offset: 0 }, { ...pose(0, 0, 1), offset: hold, easing: "cubic-bezier(.5,0,.7,.6)" },
      { ...mid, easing: "cubic-bezier(.3,.5,.5,1)" },
      { ...pose(dx, dy - 12, scale), offset: .88, easing: "ease-in" }, { ...pose(dx, dy, scale), offset: 1 },
    ], { duration: FLY_MS, fill: "both" });
    poses.forEach((pose, i) => pose.animate([{ opacity: 1 - i, offset: .5 }, { opacity: i, offset: .68 }], { duration: FLY_MS, fill: "both" }));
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
    const burst = el("span.vtc-care-spark", { style: { left: x + "px", top: y + "px", width: width * .73 + "px" } }, Array.from({ length: 9 }, (_, i) => el("i", { style: { "--a": i * 47 - 96 + "deg", "--d": 62 + i * 5 % 9 * 11 + "%" } })));
    air.append(burst);
    setTimeout(() => burst.remove(), 520);
  }

  function paint() {
    const layout = spots();
    slots.forEach((slot, i) => {
      const { button, old, coal, moving } = slot;
      const spot = layout[i] || full[i];
      Object.assign(button.style, at(spot));
      wear(button, spot);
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
    rig.style.setProperty("--fresh", placed() / limit);
    carrier.style.setProperty("--lit", coals.filter(({ seat }) => seat.dataset.state === "fresh").length / limit);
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
