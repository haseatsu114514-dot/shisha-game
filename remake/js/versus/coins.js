import { el } from "../core/util.js";

export function coinIcon(size = 24) {
  return el("img.sv-coin", { src: "img/ui/versus/coin-" + size + ".png", width: size, height: size, alt: "コイン" });
}

export function coinReward({ earned, total }) {
  const icons = el("span.sv-coin-stack", { "aria-hidden": "true" }, [
    coinIcon(32), earned === 2 && coinIcon(32),
  ]);
  return el("p.sv-coins", { role: "status" }, [
    icons, el("b", earned ? "コイン ＋" + earned : "コイン受取済み"),
    el("span", "所持 " + total + "枚"),
  ]);
}
