// 縦画面の作る場面: 詰め方（試作の pack・VPL77・VPL91）。上の絵＝選んでいる詰め方の器、下＝3枚の札（押して選ぶ）と、
// 選んでいる詰め方の説明（決定の左）・右下の「決定」。十字キーは出さない。
// stepPack の選択肢・説明・決定を直接使う。押せる状態や吸い感の予測は本編の担当。
// 工程の初回の説明（本編は札を出す前に開く）の間は、説明が指す3枚の札を決める前の形で見せる（押しても何も起きない）。
// 説明のスポットライト（craft/tutorial.js・VPN32）は、器の絵→3枚の札→決定の順に明るく抜く。
import { el } from "../../../core/util.js";
import { packingBowlPreview } from "../../../craft/art.js";
import { sessionAtBench } from "../../../craft/session.js";
import { TUTORIAL_STEP_HELP } from "../../../craft/bench-ui.js";
import { speech } from "./tutorial.js";

// 札の印（試作の PACKS の dens・speed）: 詰まり具合の点と、熱の入りの速さの矢印。本編の詰め方の注記（熱が早い／標準／遅い）を絵にしたもの
const MARKS = { fluffy: [1, 3], normal: [2, 2], firm: [3, 1] };
const COAL = '<path d="M12 3.5c1 3.5 5 5.2 5 9.7a5 5 0 0 1-10 0c0-2 1-3.3 2-4.6.3 1.6 1 2.5 2 2.9-.3-2.9.2-5.4 1-8z"/>';
// 本編が札を出す前（初回の説明の間）に見せる札（本編 stepPack の選択肢の値と名前）
const PREVIEW = [["fluffy", "ふんわり"], ["normal", "ノーマル"], ["firm", "デンスパック"]];
// 本編の説明（チュートリアル・練習の初回。TUTORIAL_STEP_HELP.pack）。この文の時は段を分けて、指す所を決める
const PACK_HELP = speech(TUTORIAL_STEP_HELP.pack.detail);

export const packView = {
  id: "pack",
  step: "pack",
  match: panel => panel.craftStep?.id === "pack",
  intro: true, // stepPack は札を出す前に初回の説明を開く
  // 説明のスポットライトの段（craft/tutorial.js）。本編の説明の文を段に分け、器の絵・3枚の札・決定を順に指す
  tutorial: ({ text, lines, extras }) => text === PACK_HELP ? [
    { target: "bowl", say: "ハガルは葉を入れる器、ボウルとも呼ぶ" }, // 本編の文のまま
    { target: "draw", say: "水で決めた吸い感に、詰め方が加わる" },
    { target: "cards", label: "●は葉の密度、矢印は温まる速さ。デンスパックは最も密", say: "ふんわりなら軽く、密にすると重くなる" }, // 本編の文のまま
    // 迷った時の一言は、説明を閉じた後でスミさんの顔から読める。
  ] : [
    // ほかの文（練習の「？」など）: 本文は器・札の順、補足の一覧（詰め方ごとの説明）はその札、補足の段落は決定を指す
    ...lines.map((say, i) => ({ target: ["bowl", "cards"][i] || "cards", say })),
    ...extras.map((line) => ({ ...line, target: line.label ? (view) => view.spots.card(line.label) : "ok" })),
  ],
  create({ sync, icon }) {
    const profile = el("div.vtc-pack-vessel", { dataset: { test: "vt-pack-bowl" } });
    const pic = el("div.vtc-pack-pic", [profile]);
    const cards = el("div.vtc-cards", { role: "group", "aria-label": "詰め方を見比べる" });
    const infoName = el("b"), infoText = el("span"), infoEffect = el("small", { hidden: true });
    const info = el("div.vtc-packinfo", { role: "status", "aria-live": "polite", dataset: { test: "vt-pack-info" } }, [infoName, infoText, infoEffect]);
    const ok = el("button.vtc-ok.vtc-pack-ok", { type: "button", "aria-label": "この詰め方で決める", dataset: { test: "vt-pack-ok" } }, [el("span.vtc-ok-t", { text: "決定" })]);
    const ctrl = el("div.vtc-pack", [cards, info, ok]);
    let panel = null, sig = "", cardSig = "";
    const cardNamed = (name) => [...cards.children].find((card) => card.querySelector("b")?.textContent === name) || null;

    cards.addEventListener("click", (event) => {
      const card = event.target.closest(".vtc-card");
      if (!card || card.disabled) return;
      const step = panel?.craftStep;
      if (step?.id !== "pack" || panel.closest("[inert]")) return;
      step.select(step.options.find(o => o.value === card.dataset.value));
      sync();
    });
    ok.addEventListener("click", () => {
      if (panel?.craftStep?.id === "pack" && !panel.closest("[inert]")) panel.craftStep.confirm();
    });

    return {
      pic, ctrl,
      spots: { bowl: profile, cards, ok, info, card: cardNamed },
      coach: () => panel?.craftStep?.coach || "見比べて選べ。迷えばノーマル",
      // 詰め方の画面では温度計はまだ灰色のまま使わないので出さない（加熱・蒸らしでは従来どおり出す）
      thermo: () => null,
      sync(livePanel, bench) {
        panel = livePanel;
        const cs = sessionAtBench(bench);
        const id = cs?.equip?.bowl;
        const step = panel.craftStep;
        const items = !step ? PREVIEW.map(([value, name]) => ({ value, name, note: "", on: value === "normal", off: false })) : step.options.map(option => ({
          value: option.value, name: option.label, note: option.surface, on: step.selected === option, off: step.done,
          recommended: step.lighten && option.value === "fluffy",
        }));
        const next = JSON.stringify([id, items, step?.effect, step?.disabled]);
        if (next === sig) return;
        sig = next;
        const chosen = items.find((item) => item.on) || items.find((item) => item.value === "normal") || items[0];
        profile.replaceChildren(packingBowlPreview(cs, chosen?.value, { maxHeight: 220, maxWidth: 250 }));
        pic.dataset.pack = chosen?.value || "";
        // 札は並びが変わった時だけ作り直し、選んでいる・押せるは書き換えるだけ（器の絵を読み直さない）
        const nextCards = JSON.stringify([id, items.map(({ value, name, note }) => [value, name, note])]);
        if (nextCards !== cardSig) {
          cardSig = nextCards;
          const versus = cs?.practiceKind === "versus";
          cards.replaceChildren(...items.map((item) => {
            const [dens, speed] = MARKS[item.value] || [2, 2];
            // VSは水に加わる変化だけを札に示す。合計の吸い感は上の金の輪で見る。
            const feel = ["軽く", "そのまま", "重く"][dens - 1];
            const heat = ["遅い", "標準", "早い"][speed - 1];
            return el("button.vtc-card", {
              type: "button", dataset: { value: item.value, test: `vt-pack-card-${item.value}` },
              "aria-label": versus ? `${item.name}。吸い感は${feel}。温まりは${heat}` : `${item.name}。${item.note}`,
            }, [
              el("span.vtc-card-vessel", [packingBowlPreview(cs, item.value, { maxWidth: 96 })]),
              el("b", { text: item.name }),
              ...(versus ? [
                el("span.vtc-pack-stat", ["吸い感", el("strong", feel)]),
                el("span.vtc-pack-stat", ["温まり", el("strong", heat)]),
              ] : [
                el("span.vtc-dens", { "aria-hidden": "true" }, [1, 2, 3].map((n) => el(`i${n <= dens ? ".on" : ""}`))),
                el("span.vtc-heat", { "aria-hidden": "true", html: `${icon(COAL)}${[1, 2, 3].map((n) => `<i${n <= speed ? ' class="on"' : ""}></i>`).join("")}` }),
              ]),
            ]);
          }));
        }
        items.forEach((item, i) => {
          const card = cards.children[i];
          card.disabled = item.off;
          card.classList.toggle("recommended", !!item.recommended);
          card.setAttribute("aria-pressed", String(item.on));
        });
        infoName.textContent = chosen?.name || "";
        infoText.textContent = step?.selected.desc || "";
        infoEffect.textContent = step?.effect || "";
        infoEffect.hidden = !infoEffect.textContent;
        ok.disabled = !!(step?.disabled || step?.done);
      },
      leave() { panel = null; },
    };
  },
};
