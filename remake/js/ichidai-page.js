// 「一台勝負」単体版。対戦記録はこのページを開いている間だけ。
import { el } from "./core/util.js";
import { initSideArea } from "./core/side-area.js";
import { calmFlash } from "./core/transition-kit.js";
import { DB } from "./core/data.js";
import { unlockAudio, preloadBgm, playBgm } from "./core/audio.js";
import { runIchidai, ICHIDAI_TITLE } from "./minigames/ichidai.js";
import { artUrl } from "./minigames/ichidai-art.js";
import { DECKS, TOURS } from "./minigames/ichidai-duel.js";
import { button, showHelp } from "./minigames/ichidai-help.js";
import { portrait } from "./minigames/ichidai-preload.js";
import { playVersus } from "./minigames/ichidai-versus.js";

initSideArea({ stage: document.getElementById("stage"), standalone: true });
// 単体ページは本編のデータ読み込みを通らないため、使う曲だけマニフェストへ登録する（斧投げ単体ページと同じ形）。
DB.manifest.bgm = ["bgm_judging.bgm"];
void preloadBgm("bgm_judging");
window.addEventListener("pointerdown", unlockAudio);
window.addEventListener("keydown", unlockAudio);
// 単体ページでは、対戦設定（タイトル）から対戦・判定まで同じ曲を流し続ける。音の解放前は pending になり、最初の操作で鳴り始める
playBgm("bgm_judging");
const host = document.getElementById("ichidai-app");
const params = new URLSearchParams(location.search);
if (!/^[a-z0-9_]{1,24}$/.test(params.get("face") || "")) params.delete("face");
const settings = { assist: params.get("assist") !== "0" };
const RIVALS = [{ id: "sumi", name: "スミさん" }, { id: "naru", name: "なる" }, { id: "adam", name: "アダム" }];
const sample = [{ id: "hajime", name: "はじめ", sub: "" }, ...RIVALS];
const speed = Math.max(0.1, Math.min(50, Number(params.get("speed")) || 1));
const levels = ["やさしい", "ふつう", "つよい"];
const record = { wins: 0, losses: 0, draws: 0 };
const config = {
  kit: DECKS.find((d) => d.id === params.get("kit"))?.id || "s1",
  tournament: TOURS.find((t) => t.id === params.get("tournament"))?.id || "practice",
  level: ["0", "1", "2"].includes(params.get("level")) ? Number(params.get("level")) : 1,
  opponentKit: params.get("foe"), players: params.get("players") === "4" ? 4 : 2,
};
let last = null;

async function start(intro = false) {
  const outcome = await runIchidai({
    host, settings, speed, pilot: params.get("pilot"), seed: params.has("seed") ? Number(params.get("seed")) : null,
    config: intro ? { ...config, tournament: "intro" } : config, reducedMotion: calmFlash(),
    opponent: { id: params.get("face") || "sumi", name: params.get("name") || "スミさん" },
    opponents: RIVALS,
  });
  for (const g of outcome.games) {
    if (g.winner === 0) record.wins++;
    else if (g.rank === 1) record.draws++;
    else record.losses++;
    last = g;
  }
  menu();
}

function setup() {
  const field = (key, title, options) => {
    const select = el("select", { dataset: { test: "ichi-" + key } },
      options.map((item) => el("option", { value: item.id, selected: config[key] === item.id, text: item.name })));
    const note = el("span");
    const update = () => { note.textContent = options[select.selectedIndex].description || ""; };
    select.addEventListener("change", update);
    update();
    return el("label.ichi-field", [el("b", title), select, note]);
  };
  const form = el("section.ichi-setup", [
    el("h2.ichi-heading", "対戦設定"),
    el("div.ichi-form", [
      field("players", "対戦人数", [{ id: 2, name: "2人戦　スミさんと対決" }, { id: 4, name: "4人戦　スミ・なる・アダム" }]),
      field("level", "相手の強さ", levels.map((name, id) => ({ id, name }))),
      field("kit", "自分のデッキ", DECKS),
      field("tournament", "大会", TOURS),
    ]),
    el("div.ichi-actions", [
      button("setup-back", "戻る", menu),
      button("setup-start", "対戦を始める", () => {
        for (const el of form.querySelectorAll("select")) {
          const key = el.dataset.test.slice(5);
          config[key] = typeof config[key] === "number" ? Number(el.value) : el.value;
        }
        start();
      }, "gold"),
    ]),
  ]);
  host.replaceChildren(form);
}

function sampleButton() {
  const raw = params.get("versus") || "";
  const players = /^[234]$/.test(raw) ? sample.slice(0, Number(raw)) :
    raw.split(",").filter((id) => /^[a-z0-9_]{1,24}$/.test(id)).slice(0, 4)
      .map((id) => sample.find((p) => p.id === id) || { id, name: id });
  if (players.length < 2) return null;
  return button("menu-versus", "VS演出を見る", async () => {
    const screen = host.firstElementChild;
    screen.inert = true;
    await playVersus({ host, players, speed, reducedMotion: calmFlash() });
    screen.inert = false;
  });
}

function menu() {
  const fan = ["heat_in", "duel", "blow"].map((id) =>
    el("span.ichi-cover-card", el("img", { src: artUrl("card", id), alt: "", draggable: false })));
  host.replaceChildren(el("section.ichi-menu", [
    el("div.ichi-cover", { "aria-hidden": "true" }, [
      el("div.ichi-cover-art", [portrait("hajime", "serious"), portrait("sumi", "smile")]),
      el("div.ichi-fan", fan),
    ]),
    el("div.ichi-title", [
      el("p.ichi-brand", "水煙前線　- EN:CODE -"),
      el("h1", ICHIDAI_TITLE),
      el("p.ichi-catch", "熱を読み、香りを重ねる。七口の勝負。"),
    ]),
    el("div.ichi-menu-buttons", [
      button("menu-quick", [el("strong", "すぐ対戦"), el("small", config.players + "人戦　／　" + levels[config.level])], () => start(params.get("tournament") === "intro"), "gold"),
      el("div.ichi-pair", [
        button("menu-start", "対戦設定", setup),
        button("menu-intro", [el("span", { "aria-hidden": "true" }, "⚑ "), "入門の三口"], () => start(true), "", "入門の三口で練習"),
      ]),
      sampleButton(),
      el("div.ichi-foot", [
        button("menu-help", "？　遊び方", () => showHelp(host, settings), "quiet"),
        el("span", { dataset: { test: "ichi-menu-result" }, text: last ?
          "前回 " + last.scores.join(" 対 ") + "\n" + (last.winner === 0 ? "勝ち" : last.rank === 1 ? "引き分け" : last.players === 4 ? last.rank + "位" : "負け") +
          "　" + record.wins + "勝 " + record.losses + "敗 " + record.draws + "分" : "初めての方は「入門の三口」へ" }),
      ]),
    ]),
  ]));
}
menu();
