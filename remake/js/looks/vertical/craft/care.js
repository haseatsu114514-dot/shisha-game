// 調整の炭替え。お客さんの席へ炭入れを持って行き、蓋を外した台の炭をトングで1個ずつ入れ替える（care-swap.js）。
// 温度の予測・在庫・決定は本編（js/craft/pull.js）から受け取る。決定するまで在庫も温度も変えない。
import { tournamentFormat } from "../../../craft/tournament-format.js";
import { el } from "../../../core/util.js";
import { setAttr, setFlag, setText } from "../../../core/dom-write.js";
import { sessionAtBench } from "../../../craft/session.js";
import { coalSwap } from "./care-swap.js";
import { renderPullLeaves } from "./pull-leaves.js";

// 説明のスポットライト: 温度（冷えていく・温度計を見て）の段は右の温度計を、ほかの段は下の操作を明るく抜く
const THERMO_LINE = /温度|冷え/;
// 顔の絵がないお客さん
const GUEST_FACE = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><path fill="#21182b" d="M0 0h40v40H0z"/><g fill="#ecdabe"><circle cx="20" cy="15" r="7"/><path d="M6 40q0-15 14-15t14 15z"/></g></svg>');

export const careView = {
  id: "care", step: "care", intro: true,
  match: panel => panel.craftStep?.id === "care",
  tutorial: ({ lines, extras }) => [...lines.map(say => ({ say })), ...extras]
    .map(line => ({
      target: THERMO_LINE.test(line.say) ? "thermo" : "ctrl",
      ...line,
      label: line.say.includes("炭を選ぶ間") ? "下の炭をタップで交換・取消 替えない時も「決定」" : line.label,
    })),
  create({ cs }) {
    const time = el("b.vtc-care-time", { hidden: true, dataset: { test: "vt-care-time" } });
    const forecast = el("span.sr-only", { role: "status" });
    let care, phase, panel, talk, built = null;
    const live = model => panel?.isConnected && panel.craftStep === model && !panel.closest("[inert]");
    const setLid = on => { if (live(care) && care.phase === "coals") care.setLid(on); };
    const swap = coalSwap({ change: n => { if (live(care)) care.select(n); }, lidTap: () => setLid(!care?.lid?.on) });
    // 葉の持ち。一気に替えて葉が傷んだのが見え、残った赤い葉が最後の点になることにもつながる
    const life = el("span.vtc-care-life", { role: "img", dataset: { test: "vt-care-life" } });
    const pic = el("div.vtc-care-pic", [swap.rig, el("div.vtc-care-state", [life, time]), forecast]);
    const press = act => () => { if (live(care)) act(); };
    // ほかの工程と同じ組み: 左に決める中身、右下に丸い決定
    const plan = el("b"), risk = el("small", { hidden: true, text: "葉が傷む" });
    // 蓋（ロートス系・アマバースト系だけ）。つけないと炭1個分ほど低い
    const lids = [["蓋をつける", true], ["つけない", false]].map(([text, on]) => el("button", { type: "button", text,
      dataset: { test: `vt-care-lid-${on ? "on" : "off"}` }, onclick: press(() => setLid(on)) }));
    const lid = el("div.vtc-care-lid", { role: "group", "aria-label": "蓋", hidden: true }, lids);
    const info = el("div.vtc-care-info", [plan, risk, lid]);
    const confirm = el("button.vtc-ok.vtc-care-ok", { type: "button", dataset: { test: "vt-care-confirm" }, onclick: press(() => care.confirm()) },
      [el("span.vtc-ok-t", { text: "決定" })]);
    const back = el("button.vtc-care-back", { type: "button", "aria-label": "このまま戻す", dataset: { test: "vt-care-return" }, onclick: press(() => care.choose(false)) },
      [el("span", { text: "このまま" }), el("span", { text: "戻す" })]);
    const pull = el("button.vtc-ok.vtc-care-ok", { type: "button", "aria-label": "吸って調整する", dataset: { test: "vt-care-pull" }, onclick: press(() => care.choose(true)) },
      [el("span.vtc-ok-t.small", [el("span", { text: "吸って" }), el("span", { text: "調整する" })])]);
    const ctrl = el("div.vtc-care-controls", [swap.carrier, info, back, confirm, pull, swap.air]);
    const hurts = n => !!care?.forecasts?.[n]?.hurts;
    const nextHurts = () => care.selected < care.forecasts.length - 1 && hurts(care.selected + 1);
    return {
      pic, ctrl,
      fresh: () => care?.phase === "coals" && care.selected === 0 && !care.locked,
      // お客さん・審査員・スミさんの一声は、入った時だけ本人の顔で出す
      aside() {
        if (!care?.who || care.phase === "exchange" || care.phase === "coals" && (care.selected || care.locked)) return null;
        if (talk?.care !== care || talk.text !== care.message) talk = { care, name: care.who, face: care.face || GUEST_FACE, text: care.message };
        return talk;
      },
      coach: () => {
        if (!care) return "";
        const { phase, selected, locked } = care;
        if (phase === "pull" && cs.mode === "tutorial") return care.inside ? `${care.reach} このまま戻せるぞ` : `${care.reach} 一口試してみろ`;
        if (phase === "pull") return care.inside ? `${care.reach} 戻せば葉が残る` : `${care.reach} 吸うと葉が減る`;
        if (care.hit) return care.steadyFire ? "火の番で葉の傷みを半分に抑えたぞ" : "葉が傷んだ 替えるなら少しずつだ";
        const moved = care.lid && care.lid.on !== care.lid.was;
        if (locked && !selected && !moved) return "そのままだと 熱は落ちていくぞ";
        if (locked && !selected) return care.lid.on ? "蓋で熱がこもるのを待て" : "熱が逃げるのを待て";
        if (care.steadyFire && !care.supplied) return "火の番で熱が長持ちするぞ";
        if (phase !== "coals") return care.supplied ? `足りない${care.supplied}個は支給の炭だ` : care.fireKeeper ? "焼けのいい炭を選んだな" : "熱が戻るのを待て";
        if (!selected) return !moved ? care.ask : care.lid.on ? "蓋をつけると 炭1個分ほど上がる" : "蓋がないと 炭1個分ほど下がる";
        return hurts(selected) ? "下の灰色の炭を押して数を減らせ" : nextHurts() ? "あと1個替えると葉が傷むぞ" : "金の印が交換後の温度だ";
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
        const { selected, locked } = care;
        if (phase !== care.phase) {
          phase = care.phase;
          pic.dataset.phase = ctrl.dataset.phase = phase;
          for (const node of [back, pull]) setFlag(node, "hidden", phase !== "pull");
          for (const node of [info, confirm]) setFlag(node, "hidden", phase === "pull");
        }
        if (care.lid) {
          pic.dataset.lid = care.lid.on ? "on" : "off";
          pic.dataset.lidWas = care.lid.was ? "on" : "off";
          lids.forEach((button, i) => { setAttr(button, "aria-pressed", String(care.lid.on === !i)); setFlag(button, "disabled", !!locked); });
        } else { delete pic.dataset.lid; delete pic.dataset.lidWas; }
        setFlag(lid, "hidden", !care.lid);
        const choosing = phase === "coals", risky = choosing && nextHurts();
        swap.sync({ count: selected, lock: !!locked, risky });
        setText(plan, care.confirmLabel);
        setFlag(risk, "hidden", !(choosing && hurts(selected)));
        setAttr(confirm, "aria-label", care.confirmLabel);
        setFlag(confirm, "disabled", !!locked);
        setText(forecast, choosing && selected ? care.forecasts[selected].label : "");
      },
    };
  },
};
