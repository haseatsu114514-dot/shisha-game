// 制限時間のない工程だけで、相手の手元と申し込み時の三人を見返せる。
import { el } from "../../../core/util.js";
import { realName, faceIconUrl } from "../../../core/data.js";
import { state } from "../../../core/state.js";
import { rivalComment } from "../../../daily/rival-lines.js";

const windows = new Set(["water", "mix", "pack", "coal-count", "timer", "care"]);
const reaction = { pack: "mix", timer: "heat", care: "pull" };

export function rivalBenchHint(cs, step) {
  if (!windows.has(step)) return null;
  const { who, plan } = cs.rival;
  const record = who === "dr_charcoal";
  const name = record ? "博士の記録" : realName(who);
  const stage = cs.pullDone ? 3 : cs.heat ? 2 : cs.mixInfo ? 1 : 0;
  const current = ["準備中", "配合済み", "蒸らし中", "提供済み"][stage];
  const face = faceIconUrl(who, state);
  const label = name + (record ? "" : "の得意な一台") + "と常連の好み";
  const info = el("div.vtc-rival-info", { id: "vt-rival-guests", hidden: true, dataset: { test: "vt-rival-guests" } }, [
    !record && el("div", [el("b", name), el("small", current)]),
    el("p", plan.style),
    ...plan.guests.map(guest => el("div.vtc-rival-guest", [
      el("img", { src: guest.image, alt: "", onerror: event => event.target.hidden = true }),
      el("span", guest.name), el("b", guest.preference),
    ])),
  ]);
  const button = el("button.vtc-rival-badge", { type: "button", "aria-label": label, "aria-controls": info.id, "aria-expanded": "false",
    dataset: { test: "vt-rival-reminder" },
  }, [
    face && el("img", { src: face, alt: "", onerror: event => event.target.hidden = true }),
    el("b", "VS"),
    el("span", { "aria-hidden": "true" }, [1, 2, 3].map(n => el(n <= stage ? "i.lit" : "i"))),
  ]);
  const line = cs.careRound > 1 ? "" : rivalComment(who, reaction[step], cs);
  const say = line && el("div.vtc-rival-say", { role: "status" }, [el("b", name), line]);
  const toggle = open => {
    if (say) say.remove();
    info.hidden = !open;
    button.setAttribute("aria-expanded", String(open));
  };
  button.addEventListener("click", () => {
    // タップだけではボタンがフォーカスされない端末でも、手元に戻ったら閉じる。
    button.focus({ preventScroll: true });
    toggle(info.hidden);
  });
  button.addEventListener("keydown", event => {
    if (event.key === "Escape") toggle(false);
  });
  button.addEventListener("blur", () => toggle(false));
  return el("div.vtc-rival", [button, info, say]);
}
