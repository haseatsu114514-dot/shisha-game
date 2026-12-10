// 調整での炭交換と、交換後の任意の試し吸い。吸う時は通常の吸い出し画面を使う。
import { el } from "../../../core/util.js";
import { setAttr, setData, setFlag } from "../../../core/dom-write.js";
import { imgFileUrl } from "../../../core/img-file.js";
import { coalShape } from "../../../craft/coals.js";
import { sessionAtBench } from "../../../craft/session.js";
import { portraitTools } from "./art.js";
import { textOf } from "../frame.js";

export const careView = {
  id: "care",
  step: "care",
  intro: true,
  match: (panel) => !!panel.querySelector(".care-coals"),
  create({ relay }) {
    const info = el("p"), question = el("p");
    const art = el("div.vtc-care-art", { "aria-hidden": "true" });
    const copy = el("div.vtc-care-dialogue", [info, question]);
    const pic = el("div.vtc-care-pic", [art, copy]);
    const ctrl = el("div.vtc-care-controls");
    const firing = el("div.vtc-care-firing", { "aria-hidden": "true" });
    const legend = el("div.vtc-care-legend", { hidden: true });
    let panel, sourceLegend = null;
    let mirrored = [];
    const reserve = el("span.vtc-care-reserve", { "aria-hidden": "true" });
    function lightCoals(count) {
      Array.from(reserve.children).forEach((coal, index) => coal.classList.toggle("dim", index >= count));
    }
    function activate(event) {
      const key = event.target.closest("button")?.dataset.key;
      const live = key && panel?.querySelector(`[data-test="${key}"]`);
      if (!live || live.disabled || live.closest("[inert]")) return;
      relay(live);
    }
    ctrl.addEventListener("click", activate);
    return {
      pic, ctrl,
      coach: (bench) => textOf(bench.querySelector(".bench-title")),
      thermo: () => ({ node: panel.querySelector(".pull-care .thermo"), mode: "live" }),
      sync(livePanel, bench) {
        panel = livePanel;
        const choice = panel.querySelector(".care-coals");
        if (!choice) return;
        const session = sessionAtBench(bench);
        const look = session?.carePreviewLook || "counter";
        if (pic.dataset.look !== look) {
          pic.dataset.look = ctrl.dataset.look = look;
          const src = look === "basket" ? imgFileUrl("ui/making/heat_carrier.webp")
            : look === "hands" ? imgFileUrl("ui/making/hajime_heat_scene.webp")
            : new URL("previews/portrait-stage/img/craft-coal-hajime.webp", document.baseURI).href;
          const picture = el("div.vtc-care-subject", [el("img", { src, alt: "", draggable: "false" })]);
          if (look === "basket") picture.append(reserve);
          art.replaceChildren(picture);
        }
        const message = textOf(choice.querySelector(".care-coals-lead"));
        if (info.textContent !== message) info.textContent = message;
        const ask = textOf(choice.querySelector(".care-coals-question") || choice.querySelector(".care-coals-ask"));
        if (question.textContent !== ask) question.textContent = ask;
        if (question.hidden !== !ask) question.hidden = !ask;
        const nextLegend = choice.querySelector(".care-coal-legend");
        if (sourceLegend !== nextLegend) {
          sourceLegend = nextLegend;
          legend.hidden = !sourceLegend;
          legend.replaceChildren(...(sourceLegend ? [sourceLegend.cloneNode(true)] : []));
        }
        const batch = choice.querySelector('[data-test="care-heating"]')?.dataset.count || "";
        if (firing.dataset.count !== batch) {
          firing.dataset.count = batch;
          const shape = coalShape(session?.equip?.charcoal);
          firing.replaceChildren(...Array.from({ length: Number(batch) }, () => el("img", {
            src: imgFileUrl(`ui/making/heat_${shape}_lit.webp`), alt: "",
          })));
        }
        const live = [...choice.querySelectorAll("button")];
        if (mirrored.length !== live.length || live.some((b, i) => b !== mirrored[i].source)) {
          ctrl.dataset.optional = String(choice.dataset.test === "care-pull-choice");
          const shape = coalShape(session?.equip?.charcoal);
          const charcoal = imgFileUrl(`ui/making/heat_${shape}_lit.webp`);
          if (look === "basket" && live.some(source => source.matches(".care-coal"))) {
            reserve.replaceChildren(...live.filter(source => source.matches(".care-coal") && source.dataset.test !== "care-coal-0")
              .map(() => el("img", { src: charcoal, alt: "" })));
          }
          const swaps = el("div.vtc-care-swap-buttons");
          const buttons = [];
          mirrored = live.map(source => {
            const key = source.dataset.test;
            const forecast = source.querySelector(".care-coal-forecast");
            const scale = forecast?.cloneNode(true);
            const label = source.querySelector(".btn-label");
            let icon;
            if (scale) {
              const count = Number(key.slice("care-coal-".length));
              icon = el("span.vtc-care-embers", { "aria-hidden": "true" }, Array.from({ length: count },
                () => el("img", { src: charcoal, alt: "", draggable: "false" })));
            } else {
              icon = el("span.vtc-care-tool", { html: key === "care-pull" ? portraitTools.mouthpiece : portraitTools.serve });
            }
            const button = el("button", {
              type: "button", dataset: { key, test: `vt-${key}` },
            }, [icon, scale ? label.cloneNode(true) : textOf(label) || textOf(source), scale]);
            if (scale) {
              const count = Number(key.slice("care-coal-".length));
              for (const event of ["focus", "pointerenter"]) button.addEventListener(event, () => {
                source.dispatchEvent(new Event(event));
                lightCoals(count);
              });
              for (const event of ["blur", "pointerleave"]) button.addEventListener(event, () => {
                source.dispatchEvent(new Event(event));
                lightCoals(reserve.childElementCount);
              });
              swaps.append(button);
            }
            else buttons.push(button);
            return { source, button, forecast, scale };
          });
          if (look === "basket" && ctrl.dataset.optional === "true") {
            const used = session.careCoals?.count || 0;
            Array.from(reserve.children).slice(0, used).forEach(coal => coal.remove());
          }
          if (swaps.childElementCount) buttons.push(legend, swaps);
          ctrl.replaceChildren(firing, ...buttons);
        }
        for (const { source, button, forecast, scale } of mirrored) {
          setFlag(button, "disabled", source.disabled);
          if (!scale) continue;
          setAttr(button, "aria-label", source.getAttribute("aria-label"));
          setData(scale, "burns", forecast.dataset.burns);
          const end = forecast.style.getPropertyValue("--care-end");
          if (end !== scale.style.getPropertyValue("--care-end")) scale.style.setProperty("--care-end", end);
        }
      },
    };
  },
};
