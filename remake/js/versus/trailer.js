// 本編予告。本編の画面とスチルで構成し、章データや本編のセーブは開かない。
import { el } from "../core/util.js";

const cuts = [
  {
    id: "cheki", backdrop: "world/shop-peppermint", shots: ["gallery/minto-cheki"],
    title: "「初デート、したいな」",
    lines: ["みんとやあげは、8人のヒロイン。", "交わす言葉しだいで、友達にも恋人にも。"],
  },
  {
    id: "sumi", backdrop: "story/tonari-night-s", shots: ["gallery/sumi-training"],
    title: "「はじめ。大会出ろ」",
    lines: ["路地裏のシーシャ屋、tonari。", "バイト歴、三か月。大会まで二週間。"],
  },
  {
    id: "town", backdrop: "world/shop-kemurikusa", shots: ["gameplay/city-day-s", "gameplay/ageha-break-s"],
    title: "今日は、どこへ行こう？",
    lines: ["なるの店でシーシャを教わるか。", "あげはの店でプリクラを撮るか。"],
  },
  {
    id: "growth", backdrop: "world/shop-kemurikusa", shots: ["levels", "chara/naru-stand"],
    title: "街歩きも、修業になる。",
    lines: ["レベルが上がると、能力が2つ伸びるか、", "新しい技を1つ覚える。"],
  },
  {
    id: "craft", backdrop: "world/shop-tonari", shots: ["gameplay/heat-control-s", "gameplay/finished-shisha-s"],
    title: "最後のひと口まで。",
    lines: ["吸い出しを終えたら、お客さんの席へ。", "炭を焼き足して、煙の温度を整えよう。"],
  },
  {
    id: "contest", backdrop: "gameplay/first-contest-s", shots: ["gallery/tournament-thumb"],
    title: "同じお題で、4人対戦。",
    lines: ["地元大会のお題は「レモンを2g以上」。", "なる、アダム、みんとと票を競う。"],
  },
  {
    id: "encode", backdrop: "story/tonari-night-s", shots: ["logo-s"],
    title: "見習いから、世界王者へ。",
    cast: ["adam", "naru", "ageha", "minto", "hajime"],
    lines: ["『水煙VS』は、もしもの勝負。", "本編の舞台は、地元から東京、ドバイへ。"],
  },
];

const still = (file, cls) => el("img." + cls, {
  src: file === "levels" ? "img/ui/versus/levels.webp" : "../promo/img/" + file + ".webp",
  alt: "", decoding: "async",
  onerror: e => {
    if (file === "logo-s") e.currentTarget.replaceWith(el("span." + cls, "水煙前線"));
    else e.currentTarget.hidden = true;
  },
});

// 7場面を各6秒。写真の送りと残り時間に同じ時計を使い、手送り時は読む時間を制限しない。
export function trailer(done, sound) {
  let at = 0;
  let auto = !matchMedia("(prefers-reduced-motion: reduce)").matches;
  let clock, nextFrame;
  const visual = el("div.sv-film", { "aria-hidden": "true" });
  const copy = el("div.sv-caption", { "aria-live": "polite", "aria-atomic": "true" });
  const track = el("div.sv-track", { "aria-hidden": "true" }, cuts.map(() => el("i")));
  const number = el("b");
  const player = el("section.sv-promo", { "aria-label": "水煙前線 -EN:CODE- 本編予告" });
  const button = (cls, label, handler) => el("button.sv-" + cls, { type: "button", text: label,
    onclick: () => { sound("cursor"); handler(); } });
  const back = button("film-prev", "前へ", () => seek(at - 1));
  const play = button("film-play", "", () => { auto = !auto; playback(); });
  const forward = button("film-next", "", () => seek(at + 1));
  const exit = button("film-skip", "とばす", close);
  player.append(
    el("div.sv-film-top", [still("logo-s", "sv-film-logo"), el("span", "本編予告"), number, exit]), track, visual,
    copy,
    el("div.sv-film-info", [
      el("div.sv-genre", [el("b", "フリーゲーム"), "シーシャバトルADVゲーム"]),
      el("strong", ["2027年初頭", el("small", "リリース予定")]),
      el("div.sv-runtime", ["想定プレイ時間 ", el("b", "5時間"), el("span", "制作期間 "), el("b", "11か月")]),
    ]),
    el("div.sv-film-nav", [back, play, forward]));

  function close() {
    clock.cancel();
    document.removeEventListener("visibilitychange", playback);
    done();
  }
  function playback() {
    play.textContent = auto ? "一時停止" : "自動再生";
    player.dataset.playing = auto && !document.hidden ? "yes" : "no";
    if (auto && !document.hidden) clock.play();
    else clock.pause();
  }
  function seek(index) {
    if (index < 0) return;
    auto = false;
    display(index);
  }
  function compose(cut) {
    return el("div.sv-frame", { dataset: { cut: cut.id } }, [
      still(cut.backdrop, "sv-film-bg"),
      cut.cast && el("div.sv-ensemble", cut.cast.map(id => still("chara/" + id + "-stand", "sv-cast-" + id))),
      ...cut.shots.map(file => still(file, "sv-print")),
    ]);
  }
  function display(index) {
    if (index === cuts.length) return close();
    clock?.cancel();
    at = index;
    const cut = cuts[at];
    number.textContent = String(index + 1).padStart(2, "0") + " / " + String(cuts.length).padStart(2, "0");
    // 前の絵を下に残して重ねる。回線が遅い時のために次の一場面だけ先に用意する。
    if (visual.childElementCount === 2) visual.firstChild.remove();
    visual.append(nextFrame?.dataset.cut === cut.id ? nextFrame : compose(cut));
    nextFrame = cuts[index + 1] && compose(cuts[index + 1]);
    copy.replaceChildren(el("h2", cut.title), el("p", [cut.lines[0], el("br"), cut.lines[1]]));
    back.disabled = at === 0;
    forward.textContent = at === cuts.length - 1 ? "カードへ" : "次へ";
    forward.classList.toggle("last", at === cuts.length - 1);
    const progress = el("b");
    [...track.children].forEach((item, i) => {
      item.classList.toggle("seen", i < at);
      item.replaceChildren();
    });
    track.children[at].append(progress);
    clock = progress.animate([{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], { duration: 6000, fill: "both" });
    clock.onfinish = e => { if (e.target === clock && auto && !document.hidden) display(at + 1); };
    playback();
  }
  player.onkeydown = event => {
    if (event.key === "Escape") exit.click();
    if (event.key === "ArrowLeft") back.click();
    if (event.key === "ArrowRight") forward.click();
  };
  display(0);
  document.addEventListener("visibilitychange", playback);
  return player;
}
