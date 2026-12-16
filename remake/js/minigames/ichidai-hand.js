// 卓、拡大表示、採点で同じ札を描く。数字は対戦側の preview から取り、相手の伏せ札は参照しない。
import { el } from "../core/util.js";
import { CARDS, preview } from "./ichidai-duel.js";
import { artUrl } from "./ichidai-art.js";
import { button, sheet, sound } from "./ichidai-help.js";

export const sign = (n) => n > 0 ? "+" + n : n < 0 ? "−" + Math.abs(n) : "±0";
export const suit = (name) => el("span.ichi-suit", { dataset: { suit: name } }, [el("i"), name]);
export const picture = (id) => el("img", { src: artUrl("card", id), alt: "", draggable: "false" });

export function handCard(card, onclick) {
  return el(onclick ? "button.ichi-card" : "div.ichi-card", {
    type: onclick ? "button" : null, dataset: { card: card.id, suit: card.suit }, onclick,
    "aria-label": [card.name, "熱" + sign(card.delta), card.suit, card.text].join("　"),
  }, [
    el("span.ichi-illustration", [picture(card.id), el("b.ichi-gem", sign(card.delta)), suit(card.suit)]),
    el("b.ichi-card-name", card.name), el("span.ichi-skill", card.skill), el("span.ichi-value", { hidden: true }),
  ]);
}

export function cardForecast(game, selected, i) {
  const pair = selected.length === 1 && selected[0] !== i && game.seats[0].doubles > 0;
  return { pair, ...preview(game, 0, pair ? [selected[0], i] : [i]) };
}

// タップと長押しを分ける。長押し中に開いたシートの裏で札を選んでしまわないようにする。
export function holdToInspect(hand, inspect) {
  let timer, held = false;
  const cancel = () => clearTimeout(timer);
  hand.addEventListener("pointerdown", (event) => {
    cancel();
    held = false;
    const card = event.target.closest(".ichi-card");
    if (!card || !event.isPrimary || event.button !== 0) return;
    timer = setTimeout(() => {
      if (!card.isConnected || card.closest("[inert]")) return;
      held = true;
      inspect([...hand.children].indexOf(card));
    }, 440);
  });
  for (const event of ["pointercancel", "pointerup", "pointerleave"]) hand.addEventListener(event, cancel);
  // タッチ終了後に同じ座標の「この札を選ぶ」へ送られる疑似クリックを止める。
  hand.addEventListener("touchend", (event) => {
    if (held && event.cancelable) event.preventDefault();
    held = false;
  }, { passive: false });
  hand.addEventListener("contextmenu", (event) => event.preventDefault());
}

// 手元の札は左右に送れる。眺めている間は手札・選択・交換回数を変更しない。
export function inspectHand(root, game, selected, pick, resume, initial) {
  let index = initial ?? selected.at(-1) ?? 0, down = null;
  const me = game.seats[0], goal = game.targets[game.round];
  const display = el("div.ichi-held");
  const report = el("div.ichi-inspect-report", { "aria-live": "polite" });
  const apply = button("pick", "", () => {
    root.querySelector('[data-test="ichi-inspect-close"]').click();
    pick(index);
  }, "gold");
  const tabs = me.hand.map((id, i) => {
    const c = CARDS[id];
    return button("tab-" + i, [picture(id), el("span", c.name)], () => show(i), "ichi-thumb");
  });
  function show(i) {
    index = (i + tabs.length) % tabs.length;
    const card = CARDS[me.hand[index]], r = cardForecast(game, selected, index);
    const chosen = selected.includes(index);
    const hero = handCard(card);
    hero.setAttribute("aria-hidden", "true");
    display.replaceChildren(...[-1, 1].map((d) => {
      const c = CARDS[me.hand[(index + d + tabs.length) % tabs.length]];
      const side = button(d < 0 ? "prev" : "next", picture(c.id), () => show(index + d),
        "ichi-wing", d < 0 ? "前の札" : "次の札");
      side.dataset.suit = c.suit;
      return side;
    }), hero, el("div.ichi-grip", { "aria-hidden": "true" }));
    tabs.forEach((tab, j) => tab.setAttribute("aria-pressed", String(index === j)));
    report.replaceChildren(
      el("b", [(r.pair ? "2枚で" : "1枚で") + " 熱 " + me.heat + " → " + r.heat, el("strong", r.points + "点")]),
      el("p", card.text),
    );
    apply.textContent = chosen ? "選択を外す" : r.pair ? "2枚目に選ぶ" : selected.length ? "この札に変更" : "この札を選ぶ";
  }
  display.onpointerdown = (event) => {
    if (!event.isPrimary) return;
    down = event.clientX;
    event.target.setPointerCapture(event.pointerId);
  };
  display.onpointermove = (event) => {
    if (down === null || !event.isPrimary) return;
    const x = Math.max(-60, Math.min(60, event.clientX - down));
    display.querySelector(".ichi-card").style.transform = "translateX(" + x + "px) rotate(" + x / 8 + "deg)";
  };
  display.onpointercancel = () => {
    display.querySelector(".ichi-card").style.transform = "";
    down = null;
  };
  display.onpointerup = (event) => {
    if (!event.isPrimary) return;
    if (down !== null && Math.abs(down - event.clientX) > 36) {
      sound("card");
      show(index + Math.sign(down - event.clientX));
    }
    display.onpointercancel();
  };
  const intro = el("div.ichi-inspect-goal", ["今回の注文　熱 " + goal.heat, suit(goal.suit)]);
  sheet(root, "inspect", "手札を見る", [intro, display, report, el("div.ichi-tabs", tabs), apply], resume, "卓に戻る");
  show(index);
}

// 公開は確定済みの履歴だけから描く。スキップ・中断・再戦でも二度採点しない。
export async function showdown(page, entry, people, from, signal, last) {
  const { rows, target } = entry;
  const top = Math.max(...rows.map((r) => r.points));
  const layer = el("div.ichi-showdown", { dataset: { test: "ichi-showdown" }, "aria-hidden": "true" });
  const seats = rows.map((r, i) => el("div.ichi-seat", {
    class: r.vote ? "winner" : "",
  }, [
    el("b", [people[i].name, el("strong", r.points + "点")]),
    el("div.ichi-played", r.cards.map((id) => handCard(CARDS[id]))),
  ]));
  const headline = target.caller != null ? "勝負宣言" : last ? "最後の一口" : "一斉公開";
  const winner = rows.findIndex((r) => r.vote);
  const stamp = el("div.ichi-stamp", headline);
  layer.append(el("div.ichi-across", seats.slice(1)), stamp, seats[0]);
  page.append(layer);
  const anim = (el, frames, ms, delay = 0) => el.animate(frames, {
    duration: ms, delay, fill: "both", easing: "cubic-bezier(.18,.74,.24,1)",
  });
  const motion = layer.animate([
    { opacity: 0 }, { opacity: 1, offset: .1 }, { opacity: 1, offset: .93 }, { opacity: 0 },
  ], { duration: 1850, fill: "both" });
  const skip = () => motion.finish();
  const key = (e) => { if (e.key === "Escape" || e.key === "Enter") skip(); };
  layer.addEventListener("click", skip);
  signal.addEventListener("abort", skip, { once: true });
  document.addEventListener("keydown", key);
  for (const [i, seat] of seats.entries()) {
    for (const [n, card] of seat.querySelectorAll(".ichi-card").entries()) {
      const rect = card.getBoundingClientRect(), source = from[n];
      const offset = i ? "translateY(-55%) rotateY(165deg)" :
        "translate(" + (source.x - rect.x) + "px," + (source.y - rect.y) + "px) scale(.72)";
      anim(card, [{ transform: offset, opacity: 0 }, { opacity: 1, offset: .25 }, { transform: "none" }], 485, i ? 165 : 0);
    }
    anim(seat.firstChild, [{ opacity: 0, transform: "scale(1.6)" }, { opacity: 1, transform: "none" }], 240, 595);
  }
  const flash = anim(stamp, [{ opacity: 1 }, { opacity: 0 }], 120, 640);
  flash.finished.then(() => {
    if (!layer.isConnected || motion.playState !== "running") return;
    stamp.textContent = winner < 0 ? top + "点で同点" : people[winner].name + "に一票　+" + target.vote;
    sound(winner === 0 ? "win" : "select");
    anim(stamp, [{ opacity: 0, transform: "scale(1.4)" }, { opacity: 1, transform: "none" }], 200);
  });
  await motion.finished;
  signal.removeEventListener("abort", skip);
  document.removeEventListener("keydown", key);
  layer.remove();
}
