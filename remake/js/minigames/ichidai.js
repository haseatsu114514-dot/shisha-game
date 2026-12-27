// 一台勝負の縦卓。手札を動かすのは交換と確定のときだけ。選択・ヘルプ・履歴は対戦状態を変えない。
import { el } from "../core/util.js";
import { CARDS, DECKS, createDuel, swapCard, preview, resolveRound, autoPick, autoCall, canCall } from "./ichidai-duel.js";
import { sign, suit, picture, handCard, cardForecast, holdToInspect, inspectHand, showdown } from "./ichidai-hand.js";
import { artUrl, faceUrl } from "./ichidai-art.js";
import { portrait, prepareIchidaiArt } from "./ichidai-preload.js";
import { pickLine, triggersOf } from "./ichidai-lines.js";
import { playVersus } from "./ichidai-versus.js";
import { button, sheet, showHelp, sound } from "./ichidai-help.js";

export const ICHIDAI_TITLE = "一台勝負";
const deckName = (id) => DECKS.find((d) => d.id === id)?.name;
const test = (id, extra) => ({ dataset: { test: "ichi-" + id, ...extra } });
const face = (person) => el("img.ichi-avatar", { src: faceUrl(person.id), alt: "", draggable: "false" });
const details = (r) => "熱" + r.base + "　香り" + r.aroma + "　技" + r.skill + (r.bonus ? "　前回+" + r.bonus : "");
const byScore = (game) => game.seats.map((p, i) => ({ ...p, i })).sort((a, b) => b.score - a.score);
const active = new WeakMap();

function order(target, next) {
  return el("div.ichi-order", [
    el("div.ichi-current", test("target", target), [
      el("span.ichi-order-label", "今回の注文"), el("strong", ["熱 ", el("b", String(target.heat))]), suit(target.suit),
    ]),
    el("div.ichi-next", test("next-target", next), next ? [
      el("span", "次の注文"), el("b", "熱 " + next.heat), suit(next.suit),
    ] : [el("strong", "最後の一口")]),
    el("div.ichi-prize"),
  ]);
}

function scoreboard(row, person, i) {
  const { points, vote, total, score } = row;
  const names = row.cards.map((id) => CARDS[id].name).join("・");
  return el("div.ichi-score-row", {
    ...test("score-row-" + i, { points, vote, total, score }), class: vote ? "is-best" : "",
  }, [
    el("div.ichi-reveal", row.cards.map(picture)),
    el("div.ichi-score-info", [
      el("b", [person.name, el("span", "熱 " + row.heat)]),
      el("div", names), el("small", details(row)), el("b.ichi-basic", "札の得点 " + points + "点"),
    ]),
    el("div.ichi-earned", [
      vote ? el("small", "一票 +" + vote) : null, el("strong", "+" + total), el("span", "計 " + score + "点"),
    ]),
  ]);
}

export function runIchidai({ host, signal, seed, config, settings = { assist: true },
  opponent, opponents, pilot, speed = 1, reducedMotion = false }) {
  active.get(host)?.abort();
  const controller = new AbortController();
  active.set(host, controller);
  const games = [];
  const root = el("div.ichi-game", { ...test("game"), class: reducedMotion ? "is-still" : "" });
  const page = el("div.ichi-page");
  root.append(page);
  host.replaceChildren(root);
  const intro = config.tournament === "intro";
  const people = [{ id: "hajime", name: "はじめ" }, ...(config.players === 4 && !intro ? opponents : [opponent])];
  const multi = people.length === 4;
  let game, selected, timer, script, quote, finish, call;
  const done = new Promise((resolve) => { finish = resolve; });
  const leave = () => controller.abort();
  const hook = {
    get game() { return game; },
    manual() { pilot = null; clearTimeout(timer); },
    autoplay(fast = 12) { pilot = "cpu"; speed = fast; schedule(); },
  };
  window.__ichidai = hook;
  controller.signal.addEventListener("abort", () => {
    clearTimeout(timer);
    signal?.removeEventListener("abort", leave);
    if (window.__ichidai === hook) delete window.__ichidai;
    active.delete(host);
    root.remove();
    finish({ completed: !!games.length, cancelled: !games.length, games, last: games.at(-1) || null });
  }, { once: true });
  if (signal?.aborted) { leave(); return done; }
  signal?.addEventListener("abort", leave, { once: true });

  function schedule() {
    clearTimeout(timer);
    if (pilot !== "cpu" || page.inert || controller.signal.aborted) return;
    if (root.dataset.phase === "play") timer = setTimeout(() => commit(autoPick(game)), 900 / speed);
    if (root.dataset.phase === "score") timer = setTimeout(next, 1200 / speed);
  }

  async function begin() {
    root.dataset.phase = "vs";
    page.replaceChildren();
    game = createDuel({ ...config, seed: seed ?? Math.floor(Math.random() * 2 ** 32) });
    root.dataset.players = String(people.length);
    prepareIchidaiArt(game, people).then((data) => {
      script = data;
      // VSをすぐ飛ばしても、最初の一口を選ぶ間は届いた台詞を表示する。
      if (!multi && !quote && !game.round && root.dataset.phase === "play" && !controller.signal.aborted) {
        quote = line({ t: "start" }, 1);
        if (quote) page.querySelector(".ichi-rivals").replaceChildren(rival(people[1], 1));
      }
    });
    await playVersus({ host: page, players: people.map((p, i) => ({ ...p, sub: deckName(game.seats[i].kit) })),
      speed, signal: controller.signal, reducedMotion });
    if (controller.signal.aborted) return;
    play();
    if (intro && !games.length && pilot !== "cpu") help(true);
  }
  function help(first = false) {
    clearTimeout(timer);
    showHelp(root, settings, () => { if (root.dataset.phase === "play") updateHand(); schedule(); }, first);
  }
  function quit() {
    if (game.result) { next(); return; }
    clearTimeout(timer);
    sheet(root, "quit", "対戦をやめますか？", [
      el("p", "途中の対戦は戦績に入りません。"),
      button("quit-ok", "やめて戻る", leave),
    ], schedule, "対戦を続ける");
  }
  function log() {
    clearTimeout(timer);
    const entries = game.history.map(({ target, rows }, i) => el("section.ichi-log-entry", [
      el("b", [(i + 1) + "口目　熱 " + target.heat, suit(target.suit), target.caller == null ? null : "　宣言 ×2"]),
      ...rows.map((r, j) => el("div", [
        el("b", people[j].name), el("span", r.cards.map((id) => CARDS[id].name).join("・")),
        el("strong", "+" + r.total + (r.vote ? " ★" : "")),
      ])),
    ]));
    sheet(root, "log", "対戦記録", [
      ...people.map((p, i) => el("div.ichi-log-player", [face(p), el("b", p.name), deckName(game.seats[i].kit)])),
      el("p", entries.length ? "★ は一票を獲得した一口です。" : "一口ごとの得点がここに残ります。"),
      ...entries.reverse(),
    ], schedule);
  }
  root.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || page.inert || root.dataset.phase === "reveal" || root.dataset.phase === "vs") return;
    if (root.dataset.phase === "end") leave();
    else if (root.dataset.phase === "play" && selected.length) { selected = []; updateHand(); }
    else quit();
  });
  function inspect(index) {
    if (root.dataset.phase !== "play" || page.inert) return;
    clearTimeout(timer);
    sound("card");
    inspectHand(root, game, selected, select, schedule, index);
  }
  function header(number) {
    root.dataset.round = String(number);
    return el("header.ichi-header", [
      button("log", "記録", log, "round"),
      root.dataset.phase === "play" ? button("inspect", "手札", () => inspect(), "round magnify", "手札を大きく見る") : null,
      el("div.ichi-progress", [
        el("b", [number + "口目", el("small", " / " + game.targets.length)]),
        el("div", game.targets.map((_, i) => el("i", { class: i === number - 1 ? "now" : i < number ? "past" : "" }))),
      ]),
      button("help", "？", () => help(), "round", "遊び方"),
      button("quit", "×", quit, "round", game.result ? "勝負の結果へ" : "対戦をやめる"),
    ]);
  }
  function line(event, index) {
    if (speed > 1 || pilot === "cpu") return null;
    return pickLine(script, people[index].id, triggersOf(event, index));
  }
  function rival(person, i) {
    const p = game.seats[i], hint = game.hints[i];
    const speech = i === 1 ? quote : null;
    const lastVote = game.history.at(-1)?.rows[i].vote;
    return el("div.ichi-rival", test("rival-" + i, { hint }), [
      el("div.ichi-bust", portrait(person.id, speech?.face || (lastVote ? "smile" : "serious"))),
      el("div.ichi-rival-name", [el("b", person.name), el("strong", p.score + "点"), el("span", "熱 " + p.heat)]),
      !multi ? el("div.ichi-backs", { "aria-hidden": "true" }, Array.from({ length: 4 }, () =>
        el("img", { src: artUrl("back", "deck"), alt: "" }))) : null,
      el("div.ichi-hint", [multi ? "札 " : "相手の札　", suit(hint)]),
      !multi && speech ? el("div.ichi-say", test("say", { line: speech.id }), speech.text) : null,
    ]);
  }

  function play() {
    root.dataset.phase = "play";
    selected = [];
    call = false;
    const me = game.seats[0], target = game.targets[game.round];
    quote = game.round ? null : line({ t: "start" }, 1);
    const hand = el("div.ichi-hand", test("hand"), me.hand.map((id, i) => handCard(CARDS[id], () => select(i))));
    holdToInspect(hand, inspect);
    hand.append(el("div.ichi-grip", { "aria-hidden": "true" }));
    page.replaceChildren(
      header(game.round + 1),
      el("div.ichi-rivals", people.slice(1).map((p, i) => rival(p, i + 1))),
      order(target, game.targets[game.round + 1]),
      el("div.ichi-self", [face(people[0]), el("b", "あなた"), el("strong", me.score + "点"),
        el("span.ichi-doubles", "2枚出し 残" + me.doubles + "回"),
        intro ? null : button("call", "勝負宣言", () => { call = !call; updateHand(); }, "ichi-call")]),
      el("div.ichi-thermo", test("heat", { heat: me.heat }), [
        el("b", "今の熱"), ...Array.from({ length: 9 }, (_, i) => el("span", { text: i + 1, class: target.heat === i + 1 ? "goal" : "" })),
      ]),
      el("div.ichi-preview", { ...test("preview"), "aria-live": "polite" }),
      hand,
      el("div.ichi-actions", [
        button("swap", "交換　残り" + me.swaps + "回", swap, "swap"),
        button("commit", "出す", () => commit(selected), "gold commit"),
      ]),
    );
    updateHand();
    schedule();
  }

  function select(i) {
    if (page.inert || pilot === "cpu" || root.dataset.phase !== "play") return;
    const max = game.seats[0].doubles ? 2 : 1;
    if (selected.includes(i)) selected = selected.filter((j) => j !== i);
    else if (selected.length < max) selected.push(i);
    else selected = [i];
    sound("card");
    updateHand();
  }
  function swap() {
    if (page.inert || pilot === "cpu" || selected.length !== 1 || !swapCard(game, selected[0])) return;
    const i = selected[0];
    const fresh = handCard(CARDS[game.seats[0].hand[i]], () => select(i));
    page.querySelector(".ichi-hand").children[i].replaceWith(fresh);
    fresh.classList.add("is-new");
    selected = [];
    sound("card");
    updateHand("新しい札を引きました");
    fresh.focus({ preventScroll: true });
  }
  function practiceHint() {
    // 交換したり先に使ったりした札を勧めない。今の熱から1枚で一番点が入る札を示す。
    const options = game.seats[0].hand.map((id, i) => ({ id, ...preview(game, 0, [i]) }));
    return options.sort((a, b) => b.points - a.points || b.nextBonus - a.nextBonus)[0];
  }
  function updateHand(message) {
    const me = game.seats[0], target = game.targets[game.round];
    const r = preview(game, 0, selected);
    const toggle = page.querySelector(".ichi-call");
    if (toggle) {
      toggle.disabled = !canCall(game);
      toggle.setAttribute("aria-pressed", String(call));
      toggle.textContent = me.called ? "宣言済み" : call ? "宣言を取消" : game.round ? "勝負宣言" : "次から宣言";
    }
    const prize = page.querySelector(".ichi-prize");
    const caller = call ? 0 : target.caller;
    prize.classList.toggle("raised", caller != null);
    const who = caller == null ? "" : caller === 0 ? "あなた" : multi ? people[caller].name : "相手";
    prize.replaceChildren(el("i"), (who ? who + "が宣言！ 単独トップに" : "単独トップに一票　") + "+" + target.vote * (call ? 2 : 1) + "点");
    const hand = page.querySelector(".ichi-hand");
    const best = !r && intro && settings.assist ? practiceHint() : null;
    const pairing = settings.assist && selected.length === 1 && me.doubles > 0;
    hand.classList.toggle("is-choosing", !!r);
    hand.querySelectorAll(".ichi-card").forEach((node, i) => {
      node.setAttribute("aria-pressed", String(selected.includes(i)));
      const value = node.querySelector(".ichi-value");
      value.hidden = !settings.assist;
      const forecast = cardForecast(game, selected, i);
      value.textContent = (forecast.pair ? "組で" : "") + forecast.points + "点";
      node.classList.toggle("is-pair", settings.assist && forecast.pair);
      node.classList.toggle("is-tip", best?.id === me.hand[i]);
      const c = CARDS[me.hand[i]];
      node.setAttribute("aria-label", [c.name, "熱" + sign(c.delta), c.suit, c.text,
        settings.assist ? value.textContent : ""].join("　"));
    });
    const meter = page.querySelector(".ichi-thermo");
    meter.querySelectorAll("span").forEach((node, i) => {
      node.classList.toggle("current", me.heat === i + 1);
      node.classList.toggle("predicted", !!r && r.heat === i + 1);
    });
    const box = page.querySelector(".ichi-preview");
    box.dataset.points = r?.points ?? "";
    box.dataset.heat = r?.heat ?? me.heat;
    box.classList.toggle("is-perfect", !!r && r.heat === target.heat && r.aroma > 0);
    if (r) {
      const cards = selected.map((i) => CARDS[me.hand[i]]);
      const next = r.nextBonus ? "　次回+" + r.nextBonus : "";
      box.replaceChildren(
        el("div.ichi-estimate", [
          el("strong", "熱 " + me.heat + " → " + r.heat),
          el("b", r.heat === target.heat ? "ぴったり！" : "目標まで " + sign(target.heat - r.heat)),
          el("strong", "見込み " + r.points + "点"),
        ]),
        el("small.ichi-points", [details(r), next]),
        el("p", call ? "相手が取っても一票は倍。宣言は一度だけ。" :
          cards.length === 1 ? cards[0].text : "2枚出し　" + cards.map((c) => c.name).join(" ＋ ")),
        ...(pairing ? [el("b.ichi-pair-note", "ほかの札の「組で」は2枚の合計点")] : []),
      );
    } else {
      const advice = call ? "相手の一票も倍になります。宣言は一度だけ。" :
        target.caller != null ? "相手が勝負宣言！ 一票の点が倍になります" :
        best ? "「" + CARDS[best.id].name + "」なら熱" + best.heat + "で" + best.points + "点" :
        game.round === 1 && canCall(game) ? "勝負宣言で一票の点が倍に。使えるのは一度だけ" :
        me.bonus ? "前の一口から ＋" + me.bonus + "点" : me.doubles ? "1〜2枚を選んで「出す」で確定。長押しで拡大" : "1枚選んで出そう。交換は残り回数があるときだけ。";
      const gap = target.heat - me.heat;
      box.replaceChildren(
        el("b", [gap ? "熱を" + Math.abs(gap) + (gap > 0 ? "上げる" : "下げる") : "熱を保つ",
          "　", suit(target.suit), " で＋2点"]),
        el("p", advice),
        ...(message ? [el("small", message)] : []),
      );
    }
    const swapButton = page.querySelector(".swap");
    swapButton.disabled = !me.swaps || selected.length !== 1;
    swapButton.textContent = "交換　残り" + me.swaps + "回";
    const submit = page.querySelector(".commit");
    submit.disabled = !r;
    submit.textContent = selected.length === 2 ? "2枚出す" : "1枚出す";
  }

  async function commit(picks) {
    if (root.dataset.phase !== "play" || page.inert) return;
    const entry = resolveRound(game, picks, pilot === "cpu" ? autoCall(game, 0, picks) : call);
    if (!entry) return;
    const { rows, target } = entry;
    if (game.result) games.push(game.result);
    sound("card");
    if (pilot !== "cpu" && speed === 1 && !reducedMotion && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const hand = page.querySelector(".ichi-hand");
      const from = picks.map(i => hand.children[i].getBoundingClientRect());
      root.dataset.phase = "reveal";
      for (const node of page.children) node.inert = true;
      await showdown(page, entry, people, from, controller.signal, !!game.result);
      if (controller.signal.aborted) return;
    }
    root.dataset.phase = "score";
    const voter = rows.findIndex((r) => r.vote);
    const index = voter > 0 ? voter : 1;
    const speech = line({ t: "score", res: rows.map((r) => ({ zone: r.heat === target.heat ? "just" : "band" })), voter }, index);
    page.replaceChildren(
      header(game.history.length),
      el("div.ichi-judgement", [
        el("div", [target.caller != null ? "勝負宣言　" : "注文　", "熱 " + target.heat, suit(target.suit)]),
        el("h2.ichi-heading", voter < 0 ? "同点で一票なし" : voter === 0 ? "あなたが一票獲得！" : people[voter].name + "が一票獲得"),
      ]),
      el("div.ichi-rows", rows.map((r, i) => scoreboard(r, people[i], i))),
      el("div.ichi-comment", [
        speech ? el("div.ichi-dialogue", [face(people[index]), el("span.ichi-say", test("say", { line: speech.id }), speech.text)]) : null,
        el("b", game.result ? (intro ? "三口" : "七口") + "の合計点で勝負" :
          "次の一口へ　熱 " + rows[0].heat + (rows[0].nextBonus ? "　ボーナス ＋" + rows[0].nextBonus + "点" : " を持ち越し")),
      ]),
      button("next", game.result ? "勝負の結果へ" : "次の一口へ", next, "gold"),
    );
    schedule();
  }
  function next() {
    if (root.dataset.phase !== "score" || page.inert) return;
    if (!game.result) { play(); return; }
    root.dataset.phase = "end";
    const { winner, rank } = game.result;
    const title = winner === 0 ? "勝利" : rank === 1 ? "引き分け" : multi ? "第" + rank + "位" : "敗北";
    const podium = byScore(game);
    const speech = line({ t: "end", result: game.result }, winner > 0 ? winner : 1);
    sound(winner === 0 ? "win" : "select");
    page.replaceChildren(
      el("section.ichi-result", test("result"), [
        el("div.ichi-finish", [
          portrait(people[rank === 1 ? 0 : podium[0].i].id, "smile"),
          el("div", [el("small", "対戦結果"), el("h2", title)]),
        ]),
        speech ? el("p.ichi-say", test("say"), speech.text) : null,
        el("div.ichi-podium", podium.map((p) => el("div", { class: p.i === 0 ? "mine" : "" }, [
          face(people[p.i]), el("span", [el("b", people[p.i].name), el("small", deckName(p.kit))]),
          el("span", p.votes + "票"), el("strong", p.score + "点"),
        ]))),
        button("log", "対戦記録を見る", log, "quiet"),
        el("div.ichi-actions", [button("leave", "メニューへ", leave), button("rematch", "もう一度", begin, "gold")]),
      ]),
    );
  }
  begin();
  return done;
}
