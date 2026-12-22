// 調整の炭替え。上に蓋を外した台、下に焼きたての炭が載ったコンロ。押した炭をトングで1個ずつ入れ替える（care-swap.js）。
// 温度の予測・在庫・決定は本編（js/craft/pull.js）から受け取る。決定するまで在庫も温度も変えない。
import { tournamentFormat } from "../../../craft/tournament-format.js";
import { el } from "../../../core/util.js";
import { setFlag, setText } from "../../../core/dom-write.js";
import { sessionAtBench } from "../../../craft/session.js";
import { coalSwap } from "./care-swap.js";
import { renderPullLeaves } from "./pull-leaves.js";

// 説明のスポットライト: 温度（冷えていく・温度計を見て）の段は右の温度計を、ほかの段は下の操作を明るく抜く
const THERMO_LINE = /温度|冷え/;

export const careView = {
  id: "care", step: "care", intro: true,
  match: panel => panel.craftStep?.id === "care",
  tutorial: ({ lines, extras }) => [...lines.map(say => ({ say })), ...extras]
    .map(line => ({ target: THERMO_LINE.test(line.say) ? "thermo" : "ctrl", ...line })),
  create() {
    const info = el("p"), question = el("p");
    const time = el("b.vtc-care-time", { hidden: true, dataset: { test: "vt-care-time" } });
    const forecast = el("span.sr-only", { role: "status" });
    let lastSpeaker, care, phase, panel, built = null;
    const live = model => panel?.isConnected && panel.craftStep === model && !panel.closest("[inert]");
    const swap = coalSwap({ change: n => { if (live(care)) care.select(n); } });
    // 葉の持ち。一気に替えて葉が傷んだのが見え、残った赤い葉が最後の点になることにもつながる
    const life = el("span.vtc-care-life", { role: "img", dataset: { test: "vt-care-life" } });
    const pic = el("div.vtc-care-pic", [swap.rig, life, el("div.vtc-care-dialogue", [time, info, question]), forecast]);
    const button = (key, click) => el("button", { type: "button", dataset: { key, test: `vt-${key}` },
      onclick: () => { if (live(care)) click(); } });
    const warning = el("p.vtc-care-warning", { hidden: true }, [el("i.vtc-care-risk", { text: "!", "aria-hidden": "true" }), el("span")]);
    const confirm = button("care-confirm", () => care.confirm());
    const back = button("care-return", () => care.choose(false)), pull = button("care-pull", () => care.choose(true));
    back.textContent = "このまま戻す";
    pull.textContent = "吸って調整する";
    const actions = el("div.vtc-care-actions", [warning, confirm, back, pull]);
    const ctrl = el("div.vtc-heat-ctrl.vtc-care-controls", [swap.stove, actions, swap.air]);
    const hurts = n => !!care?.forecasts?.[n]?.hurts;
    return {
      pic, ctrl,
      fresh: () => care?.phase === "coals" && care.selected === 0 && !care.locked,
      coach: () => {
        if (care?.phase === "pull") return `今の温度は「${care.current}」`;
        if (care?.hit) return "替えるなら少しずつだ";
        if (care?.phase !== "coals") return care?.selected ? "熱が戻るのを待て" : "灰をかぶった炭のままだな";
        if (!care.selected) return "替える分だけ炭をタップしろ";
        return hurts(care.selected) ? "葉を守るなら数を減らせ" : "金の印が交換後の温度だ";
      },
      thermo: () => care?.thermometer,
      sync(livePanel, bench) {
        panel = livePanel;
        care = panel.craftStep;
        if (!care) return;
        const session = sessionAtBench(bench);
        if (built !== care && session) {
          built = care;
          swap.build(session);
        }
        renderPullLeaves(life, session?.leaf);
        const format = tournamentFormat(session);
        setFlag(time, "hidden", !format);
        if (format) setText(time, `提供から${session.tastedMinutes}分　調整 ${session.careRound}/${format.rounds}`);
        const { who, face, message, ask, selected, locked } = care;
        if (info.textContent !== message || who !== lastSpeaker) {
          lastSpeaker = who;
          const icon = !who ? null : face ? el("img.care-speaker-icon", { src: face, alt: who })
            : el("i.care-speaker-icon.guest", { role: "img", "aria-label": who });
          info.replaceChildren(...(icon ? [icon] : []), el("span", { text: message }));
        }
        setText(question, ask);
        setFlag(question, "hidden", !ask);
        if (phase !== care.phase) {
          phase = care.phase;
          pic.dataset.phase = ctrl.dataset.phase = phase;
          swap.stove.classList.toggle("on", phase === "coals");
          for (const node of [back, pull]) setFlag(node, "hidden", phase !== "pull");
          setFlag(confirm, "hidden", phase === "pull");
        }
        pic.dataset.count = String(selected);
        const next = phase === "coals" && selected < care.forecasts.length - 1 && hurts(selected + 1);
        swap.sync({ count: selected, lock: !!locked, risky: next });
        const risk = phase === "coals" && (hurts(selected) || next);
        setText(warning.lastChild, hurts(selected) ? "一気に熱が上がって葉が傷みます" : "あと1個替えると葉が傷みます");
        warning.classList.toggle("on", hurts(selected));
        setFlag(warning, "hidden", !risk);
        setText(confirm, care.confirmLabel);
        setFlag(confirm, "disabled", !!locked);
        setText(forecast, phase === "coals" && selected ? care.forecasts[selected].label : "");
      },
    };
  },
};
