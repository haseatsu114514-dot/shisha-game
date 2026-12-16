// 炭交換は本編の選択と温度計を写す。焼く数を決定するまで在庫も温度も変えない。
import { el } from "../../../core/util.js";
import { setAttr, setFlag, setText } from "../../../core/dom-write.js";
import { imgFileUrl } from "../../../core/img-file.js";
import { coalShape } from "../../../craft/coals.js";
import { sessionAtBench } from "../../../craft/session.js";
import { portraitTools } from "./art.js";
import { textOf } from "../frame.js";

// 説明のスポットライト: 温度（冷えていく・温度計を見て）の段は右の温度計を、ほかの段は下の操作を明るく抜く
const THERMO_LINE = /温度|冷え/;
// 5択の中は4文字まで。選ぶと温度計には低め／高めを含む元の言葉が出る。
const forecastLabel = word => word.startsWith("虹に近い") ? "虹に近い"
  : word.startsWith("最適温") ? "最適温"
  : word === "焦げる寸前！" ? "焦げそう" : word === "冷え切りそう！" ? "冷えそう" : word;

export const careView = {
  id: "care", step: "care", intro: true,
  match: panel => !!panel.querySelector(".care-coals"),
  tutorial: ({ lines, extras }) => [...lines.map(say => ({ say })), ...extras]
    .map(line => ({ target: THERMO_LINE.test(line.say) ? "thermo" : "ctrl", ...line })),
  create({ relay }) {
    const info = el("p"), question = el("p");
    let lastSpeaker;
    const hero = el("img.vtc-care-worker", { alt: "", draggable: false });
    const utensil = el("img", { alt: "", draggable: false });
    const coals = el("div.vtc-care-coals");
    const subject = el("div.vtc-care-subject", [utensil, coals]);
    // 葉の持ち（本編の .leaf-icon を写す）。一気に替えて葉が傷んだのが見え、残った赤い葉が最後の点になることにもつながる
    const life = el("span.vtc-care-life", { role: "img", dataset: { test: "vt-care-life" } });
    let leafSignature = "";
    const pic = el("div.vtc-care-pic", [
      el("div.vtc-care-art", { "aria-hidden": "true" }, [hero, subject]),
      life,
      el("div.vtc-care-dialogue", [info, question]),
    ]);
    const ctrl = el("div.vtc-care-controls");
    let panel, mirrored = [], artKey = "";
    return {
      pic, ctrl,
      // スミさんの一言は工程名（「調整 1回目」）ではなく、いま見る所を言う。炭の数は温度計の行き先（金の針と矢印・VCA11）で決める。
      // 選んだ数が一気に温度を上げて葉を傷める数（本編のボタンの data-leaf-damage）なら、そう言う。傷んだ直後は次の替え方を言う
      coach: () => {
        const choice = panel?.querySelector(".care-coals");
        if (choice?.dataset.test === "care-pull-choice") return `今の温度は「${choice.dataset.current}」`;
        if (choice?.querySelector('[data-test="care-leaf-hit"]')) return "替えるなら少しずつだ";
        const pressed = choice?.querySelector('.care-coal[aria-pressed="true"]');
        if (pressed?.dataset.leafDamage) return "葉を守るなら数を減らせ";
        return pressed && pressed.dataset.test !== "care-coal-0" ? "金の印が交換後の温度だ" : "個数の下が交換後の温度だ";
      },
      thermo: () => ({ node: panel.querySelector(".pull-care .thermo"), mode: "live", projection: true }),
      sync(livePanel, bench) {
        panel = livePanel;
        const choice = panel.querySelector(".care-coals");
        if (!choice) return;
        const session = sessionAtBench(bench);
        const look = session?.carePreviewLook || "stove";
        const shape = coalShape(session?.equip?.charcoal);
        if (artKey !== look + shape) {
          artKey = look + shape;
          pic.dataset.look = look;
          hero.hidden = look !== "counter";
          if (!hero.hidden) hero.src = imgFileUrl("ui/vertical-craft/craft-coal-hajime.webp");
          const equipment = look === "stove" ? "ui/vertical-craft/ui-stove-zoom.webp"
            : look === "basket" ? "ui/making/heat_carrier.webp" : "ui/making/heat_stove.webp";
          utensil.src = imgFileUrl(equipment);
          const charcoal = imgFileUrl(shape === "flat" ? "ui/making/coal_flat_just.webp" : "ui/making/coal_just.webp");
          coals.replaceChildren(...Array.from({ length: 4 }, () => el("img", { src: charcoal, alt: "", draggable: false, hidden: true })));
        }
        const leaves = panel.querySelector(".pull-play .leaf-icon");
        const stages = leaves ? [...leaves.children].map(node => node.dataset.stage).join(",") : "";
        if (stages !== leafSignature) {
          leafSignature = stages;
          life.replaceChildren(...Array.from(leaves?.children || [], node =>
            el("span.flavor-leaf", { "aria-hidden": "true", dataset: { stage: node.dataset.stage } }, [
              el("img.leaf-skin", { src: imgFileUrl("ui/making/ui_mockup_flavor_leaf.webp"), alt: "" }),
            ])));
          setAttr(life, "aria-label", leaves?.getAttribute("aria-label") || "");
        }
        const lead = choice.querySelector(".care-coals-lead");
        const sourceIcon = lead?.querySelector(".care-speaker-icon");
        const message = textOf(lead);
        const ask = textOf(choice.querySelector(".care-coals-ask"));
        if (info.textContent !== message || sourceIcon !== lastSpeaker) {
          lastSpeaker = sourceIcon;
          info.replaceChildren(...(sourceIcon ? [sourceIcon.cloneNode(true)] : []), el("span", { text: message }));
        }
        if (question.textContent !== ask) question.textContent = ask;
        setFlag(question, "hidden", !ask);

        const live = [...choice.querySelectorAll("button")];
        if (live.length !== mirrored.length || live.some((node, i) => node !== mirrored[i].source)) {
          const rail = el("div.vtc-care-rail", { role: "group", "aria-label": "入れ替える炭の個数" });
          const actions = [];
          mirrored = live.map(source => {
            const key = source.dataset.test, number = source.matches(".care-coal");
            const button = el("button", { type: "button", dataset: { key, test: `vt-${key}` },
              onclick: () => { if (!source.disabled && !source.closest("[inert]")) relay(source); },
            });
            if (number) {
              const count = key.slice("care-coal-".length);
              const forecast = forecastLabel(source.dataset.forecast);
              button.append(el("span", [el("b", { text: count }), "個"]), el("small", { text: forecast }));
              if (source.dataset.leafDamage) button.append(el("i.vtc-care-risk", { text: "!", "aria-hidden": "true" }));
              rail.append(button);
            } else {
              if (key !== "care-confirm") button.append(el("span.vtc-care-tool", { "aria-hidden": "true",
                html: key === "care-pull" ? portraitTools.mouthpiece : portraitTools.serve }));
              button.append(textOf(source));
              actions.push(button);
            }
            return { source, button, number };
          });
          ctrl.dataset.optional = String(choice.dataset.test === "care-pull-choice");
          const risk = rail.querySelector(".vtc-care-risk");
          const warning = risk ? [el("div.vtc-care-warning", [risk.cloneNode(true), "一気に替えると葉が傷みます"])] : [];
          ctrl.replaceChildren(...(rail.childElementCount ? [rail, ...warning, ...actions] : actions));
        }
        for (const { source, button, number } of mirrored) {
          setFlag(button, "disabled", source.disabled);
          if (source.dataset.test === "care-confirm") setText(button, textOf(source));
          if (!number) continue;
          setAttr(button, "aria-label", source.getAttribute("aria-label"));
          const pressed = source.getAttribute("aria-pressed");
          setAttr(button, "aria-pressed", pressed);
          if (pressed === "true") {
            const count = Number(source.dataset.test.slice("care-coal-".length));
            if (coals.dataset.count !== String(count)) {
              coals.dataset.count = String(count);
              Array.from(coals.children).forEach((coal, i) => setFlag(coal, "hidden", i >= count));
            }
          }
        }
      },
    };
  },
};
