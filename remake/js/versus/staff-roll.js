// 水煙VSのスタッフロール。「もっと遊ぶ」から開き、最後に同じメニューへ戻る。
// 倒した順に勝利のスチルを見せながら、店主と常連の「それから」、続けて制作の名前を流す。
import { isInterrupted, watchGameVisibility } from "../core/rotate-guard.js";
import { el } from "../core/util.js";
import { characterCrest } from "../vn/intro-graphic.js";
import { FINAL, TRUE_FINAL, RIVALS, shortFlavor } from "./rules.js";

const TIME = 43; // 流れきるまでの秒数。長くしない（2026-12-26 オーナー）。一行は4秒ほど見えている
// それぞれの店の会話とドラマ（script.js）の続きになる一言だけにする。常連は席順（rules.js の judges）。
const REGULARS = {
  naru: ["ブロンドリーフを なるに褒められた", "なるとの仲を また自慢した", "三段アイスも 計量済み"],
  ageha: ["応援団 ふたりになった", "アイスの味で まだ迷ってる", "充電満タン ……容量がない"],
  adam: ["新しい味も ひとつだけ認可した", "南の島の本を 読み終えた", "屋上で また炭を焼いている"],
  minto: ["みんとちゃんの写真 また増えた", "ブロンドリーフの話は 聞かなかったことにした", "週14回 きっちり通った"],
};
// 博士戦の審査員は四人の店主なので、店主の一言は最後にまとめる。
const OWNERS = {
  naru: ["なる", "盗んだ味を 新作にした"],
  ageha: ["あげは", "三段アイスを 四段にした"],
  adam: ["アダム", "ダブルアップルランドの土地を 探し始めた"],
  minto: ["みんと", "はじめくんを また指名した"],
  dr_charcoal: ["博士", "翌朝 やっぱり測りに来た"],
  dark_mecha: ["ダークメカ", "角に 上着を掛けられている"],
};
const HOME = [["スミさん", "グラスを 十七個洗った"], ["つむぎ", "カードを もう一枚作った"], ["はじめ", "翌日も いつもどおりバイト"]];

const rows = list => el("dl", list.map(([who, what]) => el("div", [
  el("dt", { class: [...who].length >= 8 ? "is-long" : "" }, who), el("dd", what),
])));

function shop(id, i, defeated) {
  const last = id === FINAL.id;
  const rival = last ? FINAL : RIVALS.find(row => row.id === id);
  return el("div.sv-roll-shop", { dataset: { rival: id, still: id } }, [
    el("small", last ? "FINAL" : "STAGE 0" + (i + 1)),
    el("p.sv-roll-sign", [el("img", { src: characterCrest(id), alt: "" }), rival.shop]),
    el("h2", rival.name),
    el("p.sv-roll-alias", rival.title),
    rows(last ? defeated.map(owner => OWNERS[owner]) : REGULARS[id].map((line, seat) => [rival.judges[seat].alias, line])),
  ]);
}

const credit = (title, name, ...lines) => el("div.sv-roll-credit", { dataset: { still: "tonari" } }, [
  el("h3", title), ...lines.map(line => el("p", line)), name && el("strong", name),
]);
const notes = (title, ...lines) => el("div.sv-roll-notes", { dataset: { still: "tonari" } }, [
  el("h3", title), ...lines.map(line => el("p", line)),
]);

/** progress.defeated＝倒した順。done＝「もっと遊ぶ」へ戻る。 */
export function staffRoll(progress, done, sound) {
  const winning = Object.entries(progress.mix || {}).sort(([, a], [, b]) => b - a).map(([id]) => shortFlavor(id));
  const leave = () => {
    sound("confirm");
    run?.cancel();
    watcher.disconnect();
    stopWatching?.();
    done();
  };
  const skip = el("button.sv-film-skip", { type: "button", text: "とばす", onclick: leave });
  const home = el("button.sv-go", { type: "button", text: "メニューに戻る", onclick: leave });
  // 一つの研究室には博士と試作機がいる。後日談と勝利絵は店ごとに一度だけ。
  const shops = progress.defeated.filter(id => id !== TRUE_FINAL.id);
  const blocks = [
    el("div.sv-roll-head", { dataset: { still: "title" } }, [el("small", "STAFF ROLL"), el("h2", "それからの みんな")]),
    ...shops.map((id, i) => shop(id, i, progress.defeated)),
    el("div.sv-roll-shop", { dataset: { still: "tonari" } }, [
      el("p.sv-roll-sign", "tonari"), el("p.sv-roll-alias", "はじめのバイト先"), rows(HOME),
    ]),
    credit("制作", "あつき", "企画・監督　シナリオ", "キャラクター原案　グラフィック　演出", "選曲・サウンド　プログラム"),
    notes("音楽", "Cool Highway　MintoDog", "Dark Horse　Centurion_of_war", "Daisy　Kistol", "以上 OpenGameArt（CC0）",
      "間接照明とブラックコーヒー", "オオヒラセイジ（OpenTracks）",
      "Mind Duel　shimtone（OpenTracks）", "火花　音楽生成 OpenAI Sound",
      "追跡者（タイトル）　BGM:MusMus"),
    notes("効果音（CC0）", "oresamp／Mullnet／DJ_SoMaR", "RutgerMuller／AmberdeMeillon／Jofae", "craigsmith／qubodup（Freesound）",
      "Joseph Sardin（BigSoundBank）", "Till Behrend（OpenGameArt）／Kenney"),
    notes("コールとランクの声", "hexgrad「Kokoro-82M」（Apache License 2.0）", "ONNX版 thewh1teagle",
      "Kyutai「Pocket TTS」（CC BY 4.0）", "ONNX版 KevinAHM", "話者 Cosette：Expresso（元録音 CC BY-NC 4.0）",
      "合成音声を抜粋し 速度や反響・打音を調整", "creativecommons.org/licenses/by/4.0/"),
    notes("書体と改行", "Noto Sans JP（Adobe・Google）", "Zen Old Mincho（The Zen Old Mincho Project Authors）",
      "Barlow（The Barlow Project Authors）", "以上 SIL Open Font License 1.1", "BudouX（Google LLC・Apache License 2.0）"),
    credit("勝利の一台", "あなた", winning.join("・")),
    el("div.sv-roll-end", { dataset: { still: "tonari" } }, [
      el("h2", "またのご来店を お待ちしております"),
      el("img", { src: "img/ui/versus/logo.svg", alt: "水煙VS（シーシャバーサス）" }),
      el("p", "次の一台は どんな味にしますか？"),
      home,
    ]),
  ];
  const track = el("div.sv-roll-track", blocks);
  const view = el("div.sv-roll-view", [track]);
  const still = (id, src) => el("img", { src, alt: "", dataset: { still: id }, onerror: e => e.currentTarget.remove() });
  const stills = el("div.sv-roll-stills", { "aria-hidden": "true" }, [
    el("div", { dataset: { still: "title" }, class: "now" }, [el("img", { src: "img/ui/versus/logo.svg", alt: "" })]),
    ...shops.map(id => still(id, `img/ui/versus/victory/${id}.webp`)),
    still("tonari", "img/backgrounds/bg_tonari_inside_night.webp"),
  ]);
  const roll = el("section.sv-roll", { "aria-label": "スタッフロール", onkeydown(event) {
    // 開いた時の Enter を押し続けても、とばしたことにしない。
    if (event.repeat && ["Enter", "Escape"].includes(event.key)) event.preventDefault();
    else if (event.key === "Escape") leave();
  } }, [stills, skip, view]);

  // 流れてきた区切りに合わせて絵を替える。指で戻した時は、見えている中でいちばん下の区切りに合わせる。
  const seen = new Set();
  const watcher = new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) seen[isIntersecting ? "add" : "delete"](target);
    const now = blocks.findLast(block => seen.has(block));
    if (now) for (const item of stills.children) item.classList.toggle("now", item.dataset.still === now.dataset.still);
  }, { root: view, rootMargin: "0px 0px -47%" });

  let run, stopWatching;
  const hold = () => { if (run?.playState !== "finished") isInterrupted() ? run?.pause() : run?.play(); };
  // 画面に載ってから流し始める。動きを減らす設定では、指で送ってもらう。
  requestAnimationFrame(() => {
    if (!roll.isConnected) return;
    for (const block of blocks) watcher.observe(block);
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return void (view.tabIndex = 0);
    run = track.animate({ transform: ["translateY(72cqh)", "translateY(calc(100cqh - 100%))"] },
      { duration: TIME * 1000, easing: "linear", fill: "both" });
    run.onfinish = () => {
      roll.dataset.ended = "";
      home.focus({ preventScroll: true });
    };
    stopWatching = watchGameVisibility(hold);
    hold();
  });
  return roll;
}
