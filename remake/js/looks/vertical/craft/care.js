import { tournamentFormat } from "../../../craft/tournament-format.js";
// 炭交換は本編から温度予測と操作を受け取る。焼く数を決定するまで在庫も温度も変えない。
import { el } from "../../../core/util.js";
import { setAttr, setFlag, setText } from "../../../core/dom-write.js";
import { imgFileUrl } from "../../../core/img-file.js";
import { coalShape } from "../../../craft/coals.js";
import { sessionAtBench } from "../../../craft/session.js";
import { portraitTools } from "./art.js";
import { renderPullLeaves } from "./pull-leaves.js";

// 説明のスポットライト: 温度（冷えていく・温度計を見て）の段は右の温度計を、ほかの段は下の操作を明るく抜く
const THERMO_LINE = /温度|冷え/;
// 5択の中は4文字まで。選ぶと温度計には低め／高めを含む元の言葉が出る。
const forecastLabel = word => word.startsWith("虹に近い") ? "虹に近い"
  : word.startsWith("最適温") ? "最適温"
  : word === "焦げる寸前！" ? "焦げそう" : word === "冷え切りそう！" ? "冷えそう" : word;

export const careView = {
  id: "care", step: "care", intro: true,
  match: panel => panel.craftStep?.id === "care",
  tutorial: ({ lines, extras }) => [...lines.map(say => ({ say })), ...extras]
    .map(line => ({ target: THERMO_LINE.test(line.say) ? "thermo" : "ctrl", ...line })),
  create() {
    const info = el("p"), question = el("p");
    const time = el("b.vtc-care-time", { hidden: true, dataset: { test: "vt-care-time" } });
    let lastSpeaker;
    const hero = el("img.vtc-care-worker", { alt: "", draggable: false });
    const utensil = el("img", { alt: "", draggable: false });
    const coals = el("div.vtc-care-coals");
    const subject = el("div.vtc-care-subject", [utensil, coals]);
    // 葉の持ち。一気に替えて葉が傷んだのが見え、残った赤い葉が最後の点になることにもつながる
    const life = el("span.vtc-care-life", { role: "img", dataset: { test: "vt-care-life" } });
    const pic = el("div.vtc-care-pic", [
      el("div.vtc-care-art", { "aria-hidden": "true" }, [hero, subject]),
      life,
      el("div.vtc-care-dialogue", [time, info, question]),
    ]);
    const ctrl = el("div.vtc-care-controls");
    let care, phase, buttons, confirm, artKey = "";
    function showControls(panel, model) {
      const button = (key, click) => el("button", {
        type: "button", dataset: { key, test: `vt-${key}` },
        onclick: event => {
          if (event.currentTarget.isConnected && panel.isConnected && panel.craftStep === model && !panel.closest("[inert]")) click();
        },
      });
      ctrl.dataset.optional = String(model.phase === "pull");
      if (model.phase === "pull") {
        const action = (key, icon, label, pull) => {
          const node = button(key, () => model.choose(pull));
          node.append(el("span.vtc-care-tool", { "aria-hidden": "true", html: icon }), label);
          return node;
        };
        ctrl.replaceChildren(action("care-return", portraitTools.serve, "このまま戻す", false),
          action("care-pull", portraitTools.mouthpiece, "吸って調整する", true));
      } else if (model.phase === "coals") {
        const risk = () => el("i.vtc-care-risk", { text: "!", "aria-hidden": "true" });
        buttons = model.forecasts.map(({ label, word, hurts }, count) => {
          const node = button(`care-coal-${count}`, () => model.select(count));
          node.setAttribute("aria-label", label);
          node.append(el("span", [el("b", { text: String(count) }), "個"]), el("small", { text: forecastLabel(word) }));
          if (hurts) node.append(risk());
          return node;
        });
        const rail = el("div.vtc-care-rail", { role: "group", "aria-label": "入れ替える炭の個数" }, buttons);
        const warning = model.forecasts.some(item => item.hurts)
          ? [el("div.vtc-care-warning", [risk(), "一気に替えると葉が傷みます"])] : [];
        confirm = button("care-confirm", model.confirm);
        ctrl.replaceChildren(rail, ...warning, confirm);
      } else ctrl.replaceChildren();
    }
    return {
      pic, ctrl,
      fresh: () => care?.phase === "coals" && care.selected === 0 && !care.locked,
      coach: () => {
        if (care?.phase === "pull") return `今の温度は「${care.current}」`;
        if (care?.hit) return "替えるなら少しずつだ";
        if (care?.phase === "coals" && care.selected) {
          return care.forecasts[care.selected].hurts ? "葉を守るなら数を減らせ" : "金の印が交換後の温度だ";
        }
        return "個数の下が交換後の温度だ";
      },
      thermo: () => care?.thermometer,
      sync(panel, bench) {
        care = panel.craftStep;
        if (!care) return;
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
        renderPullLeaves(life, session?.leaf);
        const format = tournamentFormat(session);
        setFlag(time, "hidden", !format);
        if (format) setText(time, `提供から${session.tastedMinutes}分　調整 ${session.careRound}/${format.rounds}`);
        const { who, face, message, ask, selected } = care;
        if (info.textContent !== message || who !== lastSpeaker) {
          lastSpeaker = who;
          const icon = !who ? null : face ? el("img.care-speaker-icon", { src: face, alt: who })
            : el("i.care-speaker-icon.guest", { role: "img", "aria-label": who });
          info.replaceChildren(...(icon ? [icon] : []), el("span", { text: message }));
        }
        setText(question, ask);
        setFlag(question, "hidden", !ask);
        if (coals.dataset.count !== String(selected)) {
          coals.dataset.count = String(selected);
          Array.from(coals.children).forEach((coal, i) => setFlag(coal, "hidden", i >= selected));
        }
        if (phase !== care.phase) {
          phase = care.phase;
          showControls(panel, care);
        }
        if (phase === "coals") {
          buttons.forEach((button, n) => {
            setFlag(button, "disabled", !!care.locked);
            setAttr(button, "aria-pressed", String(n === selected));
          });
          setText(confirm, care.confirmLabel);
          setFlag(confirm, "disabled", !!care.locked);
        }
      },
    };
  },
};
