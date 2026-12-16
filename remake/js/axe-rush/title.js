import { wrapSpeech } from "./wrap.js";

const art = new URL("../../axe-rush/", import.meta.url);
const portraits = new URL("../../img/sprites/character_variants/new/handdrawn/maki/", import.meta.url);

// The bar keeps its arrival greeting and paid/free choices. EXTRA has a
// separate mode list, so Maki points to the controls on the current screen.
export function makiTitle({ greeting, label = "斧投げ" } = {}) {
  const bar = greeting !== undefined;
  const lines = bar ? [
    ["normal", greeting],
    ["smile", "あたしのレッスンは無料だよ。ちょっと遊んでいくかい？"],
    ["excited", "記録はあたしがつけてるよ。下の「記録」を見てごらん！"],
  ] : [
    ["smile", "いらっしゃい！　待ってたよ。\n今夜はあたしと勝負するかい？"],
    ["excited", "「対戦」で相手を選べるよ。\nひよりも張り切ってるからね！"],
    ["normal", "ひとりで記録に挑むなら、\n「10投チャレンジ」だね。"],
    ["smile", "気軽に遊ぶなら「3投練習」！\nレッスンはあたしに任せな！"],
  ];
  const cover = document.createElement("section");
  cover.className = "ar-welcome";
  cover.innerHTML = `
    <h2 class="ar-brand"><img src="${art}logo.svg" alt="AXE RUSH"><span></span></h2>
    <button class="ar-guide" type="button" data-test="venue-host-maki">
      <span class="ar-portrait"><img class="ar-maki" alt=""></span>
      <span class="ar-speech">
        <strong>斧崎マキ</strong>
        <span data-test="venue-host-line" aria-live="polite"></span>
        <span class="ar-next">マキに聞く</span>
      </span>
    </button>`;
  cover.querySelector(".ar-brand span").textContent = label;
  const guide = cover.querySelector(".ar-guide");
  const portrait = guide.querySelector("img");
  const speech = guide.querySelector("[aria-live]");
  let index = 0;
  function showLine() {
    const [face, text] = lines[index];
    portrait.src = portraits + "chr_maki_" + face + ".webp";
    speech.textContent = bar ? wrapSpeech(text, 18) : text;
  }
  guide.addEventListener("click", () => {
    index = (index + 1) % lines.length;
    showLine();
  });
  showLine();
  return cover;
}
