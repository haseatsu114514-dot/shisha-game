// tonari の一台勝負。店を訪れる常連が好みを伝え、一人ずつ投票する。
import { el } from "../core/util.js";
import { SE } from "../core/audio.js";
import { arena, countUp, names, portrait, img, face, button, link, shine, showArt } from "./arena.js";
import { REGULARS, RIVALS, duelResult } from "./duel-model.js";

export const duelLink = id => "?mode=duel&rival=" + id;
export const opponentId = id => RIVALS.find(p => p.id === id)?.id ?? RIVALS[0].id;

function rules(root) {
  const modal = el("dialog.ac-detail.ad-rules", { "aria-label": "一台勝負のルール" }, [
    el("h2", "常連の心をつかめ"),
    el("p", "お客さんは一人一票。二台を吸い比べて、点の高い方に投票する。2票以上で勝ちだ。"),
    el("section", [
      ...[["常連それぞれの好み", 50], ["工程の総合点", 25], ["一台の完成度", 25]].map(([text, value]) =>
        el("div.ac-metric", [text, el("b", value + "点")])),
    ]),
    el("p", "ライバルは自分の得意な一台で挑んでくる。評価が同点なら挑戦者のはじめに一票。"),
    button("閉じる", () => modal.close(), "ac-close"),
  ]);
  modal.addEventListener("close", () => modal.remove(), { once: true });
  root.append(modal);
  modal.showModal();
}

const heading = (stage, text) => el("header.ac-title", [
  el("i.ad-lamp", { "aria-hidden": "true" }), el("b", "tonari"), el("span", text),
  button("ルール", () => rules(stage.root), "ad-how"),
]);

function fighters(rival, mine, other, winner) {
  function side(id, total) {
    const mine = id === "hajime";
    return el("div.ad-side", { dataset: { side: mine ? "mine" : "other", won: String(winner === id) } }, [
      portrait(id, winner === id ? "smile" : "normal"),
      el("div.ad-name", [el("small", mine ? "挑戦者" : "ライバル"), el("strong", names[id])]),
      total != null ? el("b.ad-points", String(total)) : null,
    ]);
  }
  return el("section.ad-ring", { dataset: { choice: !winner ? "open" : winner === "hajime" ? "mine" : "other" } },
    [side("hajime", mine), side(rival, other), shine(),
    el("div.ad-vs", [img(showArt("versus.svg"), "対")])]);
}

// 完成済みの一台からなら、配合を変えずに違うライバルと戦える。
export function chooseRival(cs, initial) {
  const stage = arena("duel");
  const ready = !!cs;
  let selected = opponentId(initial);
  const entries = el("section.ad-customers", [
    el("h2", ["今夜の常連", el("small", "先に2票で勝利")]),
    ...REGULARS.map(guest => el("div", [
      img(guest.image), el("div", [el("small", guest.name), el("strong", guest.preference)]),
    ])),
  ]);
  const picks = el("nav.ad-picks", { "aria-label": "対戦相手" });
  const style = el("p.ad-style", { "aria-live": "polite" });
  const actions = el("footer.ad-actions");
  function load() {
    const contestant = RIVALS.find(r => r.id === selected);
    stage.root.querySelector(".ad-ring")?.replaceWith(fighters(selected));
    picks.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.id === selected)));
    style.textContent = contestant.name + "の得意技　" + contestant.style;
    function challenge() {
      stage.close();
      return playDuel(cs, selected);
    }
    actions.replaceChildren(
      ready ? button("この一台で勝負", challenge) : link("一台作って挑む", duelLink(selected)),
      ready ? button("一台の評価に戻る", stage.close, "ac-sub")
        : link("見本の一台で投票を見る", "?step=vote&rival=" + selected, "ac-sub"));
  }
  for (const r of RIVALS) {
    const pick = button([face(r.id), r.name], () => {
      if (selected !== r.id) { selected = r.id; SE.select(); load(); }
    }, "ad-choice");
    pick.dataset.id = r.id;
    picks.append(pick);
  }
  stage.show("lineup", heading(stage, "一台勝負"), fighters(selected), style, picks, entries, actions);
  load();
}

function guestList(judges, open, id) {
  return el("div.ad-votes", judges.map((j, i) => {
    const revealed = i <= open;
    return el("div", { dataset: { choice: !revealed ? "hidden" : j.winner === id ? "other" : "mine" } }, [
      img(j.image), el("span", revealed ? names[j.winner] : "審査中"),
    ]);
  }));
}

export function playDuel(cs, opponent) {
  const stage = arena("duel");
  const id = opponentId(opponent);
  const result = duelResult(cs, id);
  return new Promise(resolve => {
    function close() {
      stage.close();
      resolve();
    }
    function reveal(index) {
      const j = result.judges[index];
      const progress = result.judges.slice(0, index + 1);
      const mine = progress.filter(v => v.winner === "hajime").length;
      const other = progress.length - mine;
      const next = index === 2 ? finish : () => reveal(index + 1);
      const score = (n, who) => el("div", { class: who === j.winner ? "chosen" : "" }, [
        names[who], el("b", String(n)), el("small", "点"),
      ]);
      stage.show("voting", heading(stage, cs.sample ? "見本の投票" : "常連の投票"),
        fighters(id, mine, other, j.winner),
        el("section.ad-vote", [
          guestList(result.judges, index, id),
          el("div.ad-taster", [
            img(j.image), el("div", [el("small", (index + 1) + "人目の常連"), el("h2", j.name), el("span", j.preference)]),
          ]),
          el("p", [el("span", j.line)]),
          el("div.ad-values", [score(j.mine, "hajime"), score(j.rival, id)]),
          el("div.ad-bars", { "aria-hidden": "true" }, [
            el("i", { style: { "--pts": j.mine + "%" } }), el("i", { style: { "--pts": j.rival + "%" } }),
          ]),
          el("h3", [img(showArt("vote-token.webp")), el("strong", names[j.winner]), "に一票！"]),
        ]),
        el("footer.ac-actions", [
          index > 0 ? button("戻る", () => reveal(index - 1), "ac-back") : null,
          button(index === 2 ? "勝負の結果へ" : "次の常連へ", next),
        ]));
      stage.root.querySelectorAll(".ad-values b").forEach((n, i) => countUp(stage, n, i ? j.rival : j.mine));
      stage.sound.judge(index);
      stage.after(475, () => stage.sound.vote(1, j.winner === "hajime"));
    }
    function finish() {
      const winner = result.winner;
      stage.show("decision", heading(stage, "勝負の結果"),
        el("div.ad-win", [
          el("div.ac-rays"), portrait(winner, "smile"), shine(),
          el("div.ad-victor", [img("img/ui/awards/cup-gold.webp"), el("h1", "勝者"), el("b", names[winner])]),
        ]),
        el("div.ad-total", [face("hajime"), "はじめ", el("strong", result.mine + " － " + result.rival), names[id], face(id)]),
        el("section.ad-summary", [
          el("h2", ["常連の一票", el("small", "お客さんを押すと講評へ")]),
          ...result.judges.map((j, i) => button([img(j.image),
            el("div", [el("strong", j.name), el("small", j.preference)]),
            el("b", { dataset: { choice: j.winner === "hajime" ? "mine" : "other" } }, names[j.winner]), el("span", "›")], () => { stage.sound.start(); reveal(i); }, "ad-verdict")),
        ]),
        el("footer.ad-actions", [
          button("一台の評価を見る", close, "ac-next.ac-review"),
          link("対戦相手を選んでもう一台", "?step=duel", "ac-sub"),
        ]));
      stage.sound.result(winner === "hajime" ? 1 : 4);
    }
    stage.sound.start();
    reveal(0);
  });
}
