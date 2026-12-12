import { el } from "../core/util.js";
import { SE } from "../core/audio.js";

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

export function showHelp(host, settings, onClose, intro = false) {
  const tip = (heading, text) => el("div.ichi-tip", [el("b", heading), el("p", text)]);
  if (intro) {
    sheet(host, "help", "はじめての一台", [
      tip("三口の合計点で勝負", "今回の注文と、手札の熱と香りを見比べよう。熱がぴったりなら5点、香りも合えばさらに2点。"),
      tip("最初は「アンコール」", "熱5のまま、注文と同じ果実を出せます。次の一口にも2点のおまけがつきます。"),
      tip("札をタップして「1枚出す」", "札を選ぶと、出したあとの熱と見込み点がわかります。迷ったら右上の「？」へ。"),
    ], onClose, "練習を始める");
    return;
  }
  const assist = button("assist", "", () => { settings.assist = !settings.assist; sync(); });
  function sync() {
    assist.textContent = "手札のヒント　" + (settings.assist ? "オン" : "オフ");
    assist.setAttribute("aria-pressed", String(settings.assist));
  }
  sync();
  sheet(host, "help", "遊び方", [
    tip("目標の熱と香りに合わせよう", "手札をタップして見込み点を確認し、「出す」で勝負。もう一度タップすると選び直せます。合計点が一番高い人の勝ちです。"),
    tip("熱は次の一口に引き継ぎます", "熱5から始まり、札の数字で1〜9の間を動きます。目標ぴったりで5点、差1で3点、差2で1点。注文と同じ香りがあれば、さらに2点。"),
    tip("勝負どころで2枚出し", "手札を2枚選ぶと、両方の熱と技が効きます。香りの加点は1回分です。2枚出しと、選んだ1枚の交換はそれぞれ1試合に2回まで。"),
    tip("相手の札を読んで一票を狙おう", "相手は先に札を決め、1枚目の香りだけを見せます。一口の得点が単独トップなら一票で＋2点。最後は＋3点です。同点には票が入りません。"),
    tip("一度だけの勝負宣言", "通常対戦の2口目から、1人1回だけ一票の点を倍にできます。相手が一票を取っても倍になるので、強い手があるときに。誰かが宣言した一口には重ねられません。"),
    tip("手札のヒント", "オンにすると、1枚で出したときの得点を各札に表示します。見込み点に一票は含まれません。"),
    assist,
  ], onClose);
}
