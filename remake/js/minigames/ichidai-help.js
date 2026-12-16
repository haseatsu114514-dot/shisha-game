import { el } from "../core/util.js";
import { SE } from "../core/audio.js";
import { artUrl } from "./ichidai-art.js";
import { CARDS, createDuel, preview } from "./ichidai-duel.js";

export function sound(key) {
  try { SE[key]?.(); } catch { /* 音が使えない環境でも続ける */ }
}

export function button(id, content, onclick, style = "", label) {
  return el("button.ichi-button", { type: "button", class: style, "aria-label": label, dataset: { test: "ichi-" + id },
    onclick() { sound("click"); onclick(); } }, content);
}

// 縦の卓の中で閉じるシート。裏の手札を押させず、閉じたら同じ操作に戻す。
export function sheet(host, id, title, content, closed = () => {}, okText = "閉じる") {
  if (host.querySelector(".ichi-sheet")) return;
  const previous = document.activeElement;
  const page = host.firstElementChild;
  const close = () => {
    if (!layer.isConnected) return;
    layer.remove();
    page.inert = false;
    closed();
    previous?.focus({ preventScroll: true });
  };
  const focus = button(id === "quit" ? "quit-cancel" : id + "-close", okText, close, "gold");
  const layer = el("div.ichi-sheet", {
    role: "dialog", "aria-modal": "true", "aria-label": title, dataset: { test: "ichi-" + id + "-sheet" },
    onkeydown(e) {
      if (e.key === "Escape") { e.stopPropagation(); close(); }
      if (e.key === "Tab") {
        const controls = layer.querySelectorAll("button, [tabindex='0']");
        if (e.shiftKey && e.target === controls[0]) { e.preventDefault(); focus.focus(); }
        if (!e.shiftKey && e.target === focus) { e.preventDefault(); controls[0].focus(); }
      }
    },
  }, el("section.ichi-paper", [
    el("h2.ichi-heading", title), el("div.ichi-sheet-content", { tabindex: "0" }, content), focus,
  ]));
  page.inert = true;
  host.append(layer);
  focus.focus({ preventScroll: true });
}

// 入門と同じ注文を別の卓で試算する。遊び方を何度開いても対戦中の手札は動かさない。
function example() {
  const demo = createDuel({ tournament: "intro" });
  const { heat, hand } = demo.seats[0];
  const target = demo.targets[0];
  const suit = (name) => el("span.ichi-suit", { dataset: { suit: name } }, [el("i"), name]);
  const result = el("div.ichi-example-result", { "aria-live": "polite", "aria-atomic": "true" });
  const samples = ["heat_in", "ice_hose", "encore"].map((id) => {
    const card = CARDS[id];
    const change = card.delta > 0 ? "+" + card.delta : card.delta === 0 ? "±0" : "−" + Math.abs(card.delta);
    return el("button.ichi-example-card", {
      type: "button", dataset: { example: id, suit: card.suit }, onclick() { sound("card"); compare(id); },
    }, [
      el("span.ichi-example-art", { style: { backgroundImage: 'url("' + artUrl("card", id) + '")' } },
        el("b", "熱" + change)),
      el("b", card.name), suit(card.suit),
    ]);
  });
  function compare(id) {
    const r = preview(demo, 0, [hand.indexOf(id)]);
    for (const node of samples) node.setAttribute("aria-pressed", String(node.dataset.example === id));
    const diff = Math.abs(r.heat - target.heat);
    result.replaceChildren(
      el("div", ["熱 " + heat + " → " + r.heat + "　", el("b", diff ? "注文との差 " + diff : "ぴったり！")]),
      el("div", ["熱 " + r.base + "点 ＋ 香り " + r.aroma + "点 ＝ ", el("strong", r.points + "点")]),
      el("small", r.nextBonus ? "さらに、次の一口に＋" + r.nextBonus + "点" : target.suit + "なら香りも合って＋2点"),
    );
  }
  compare("encore");
  return el("div.ichi-example", [
    el("div.ichi-example-order", ["注文の例", el("b", "熱 " + target.heat), suit(target.suit)]),
    el("p", "札をタップして見込み点を比べよう"),
    el("div.ichi-example-cards", samples), result,
  ]);
}

export function showHelp(host, settings, onClose, intro = false) {
  if (intro) {
    sheet(host, "help", "はじめての一台", [
      el("p", "注文の熱と香りに合わせよう。三口の合計点が高い人の勝ちです。"),
      example(),
      el("div.ichi-tip", [el("b", "最初の一口"), el("p", "手札から「アンコール」を選び、「1枚出す」を押そう。")]),
    ], onClose, "練習を始める");
    return;
  }
  const rule = (heading, text) => el("details.ichi-guide-rule", [
    el("summary", { tabindex: "0" }, heading), el("p", text),
  ]);
  const assist = button("assist", "", () => { settings.assist = !settings.assist; sync(); });
  function sync() {
    assist.textContent = "手札のヒント　" + (settings.assist ? "オン" : "オフ");
    assist.setAttribute("aria-pressed", String(settings.assist));
  }
  sync();
  sheet(host, "help", "遊び方", [
    el("p", "熱と香りを注文に合わせ、合計点を競います。札をタップで選択、再タップで解除。「出す」で確定します。"),
    example(),
    rule("熱と香りで何点もらえる？", "熱は5から始まり、札の数字で1〜9の間を動きます。ぴったりで5点、差1で3点、差2で1点。香りが合えば＋2点。技の条件を満たすとさらに加点。熱は次の一口に持ち越します。"),
    rule("2枚出しと交換の使い方は？", "どちらも1試合に2回まで。2枚選ぶと両方の熱と技が効きます。香りの加点は1回。手札を替えるには1枚選んで「交換」を押します。"),
    rule("相手の札を読んで一票を取るには？", "見えるのは相手の1枚目の香りだけ。その一口で単独トップなら一票で＋2点、最後は＋3点。首位が並べば一票なし。見込み点に一票は含みません。"),
    rule("勝負宣言で何が倍になる？", "一票の点だけが倍になります。相手が取っても倍です。通常対戦の2口目から1人1回。同じ一口で宣言できるのは1人だけ。"),
    rule("手札のヒントの読み方は？", "札ごとに見込み点を表示します。2枚出しができるときに1枚選ぶと、残りの札には組み合わせたときの合計点が出ます。"),
    assist,
  ], onClose);
}
