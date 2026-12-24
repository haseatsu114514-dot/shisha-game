// 水煙VSはもしもの勝負。本編の見どころはスチルと開幕演出で見せ、章データやセーブは開かない。
import { el } from "../core/util.js";
import { cupPreview } from "../chapters/battle-versus.js";
import { withMinigameStyles } from "../minigames/minigame-styles.js";
import { RIVALS } from "./rules.js";

const cuts = [
  {
    id: "smoke", seconds: 4, backdrop: "story/tonari-night-s",
    panels: ["img/ui/making/cold_open_tongs", "img/ui/making/cold_open_face", "img/ui/making/cold_open_back"],
    lead: "『水煙VS』のシーシャ作りと審査を受け継ぐ", title: "シーシャバトルRPG",
  },
  {
    id: "sumi", backdrop: "story/tonari-night-s", shots: ["gallery/sumi-training"],
    lead: "バイト歴3か月。地元大会まで、あと2週間。", title: "「はじめ。大会出ろ」",
    reply: "「え、俺が、大会にですか？」",
  },
  {
    id: "lesson", backdrop: "world/shop-kemurikusa", shots: ["img/cgs/portrait/cg_bond_naru"],
    lead: "「甘い葉は、真ん中から攻めると先に焦げるんだ", title: "だから外からじわっと追い込む」",
  },
  {
    id: "growth", backdrop: "world/map-day", shots: ["gameplay/city-day-s", "img/ui/versus/levels"],
    lead: "街を巡って経験値をため、レベルアップ。", title: "仲を深めて、ライバルの技を習得。",
  },
  {
    id: "minto", backdrop: "world/shop-peppermint", shots: ["img/cgs/portrait/cg_minto_casual"],
    lead: "待ち合わせに来たのは、私服のみんと。", title: "「……外だと、こういう感じなの。」",
  },
  {
    id: "date", seconds: 7, backdrop: "img/cgs/portrait/cg_bond_minto",
    panels: ["img/cgs/portrait/cg_ageha_lover_aan", "img/cgs/portrait/cg_samechan_lover_cinema", "img/cgs/portrait/cg_hiyori_lover_shoulder"],
    lines: ["あーん", "……見るでない。", "肩、五分だけ貸して"],
    lead: "映画館やカフェで、ふたりきりの時間を。", title: "仲のいい友達から、恋人にも。",
  },
  {
    id: "craft", backdrop: "world/shop-tonari", shots: ["gameplay/heat-control-s", "gameplay/finished-shisha-s"],
    lead: "吸い出しのあとも、炭を足して熱を調整。", title: "「吸う顔まで見て作れ」",
  },
  {
    id: "rival", seconds: 5, backdrop: "world/shop-kemurikusa",
    shots: ["chara/naru-stand", "img/ui/conversation_cutin/hajime_resolve"],
    lead: "「手の内は、もう全部見せた。\nそれでも俺が勝つ」", title: "「──望むところです」",
  },
  {
    id: "contest", seconds: 8, backdrop: "gameplay/first-contest-s",
    lead: "地元大会のお題は「レモンを2g以上」。", title: "同じお題で、4人対戦！",
  },
  {
    id: "encode", seconds: 8, backdrop: "story/tonari-night-s", shots: ["logo-s"],
    lead: "地元を勝ち抜き、東京、そしてドバイへ。", title: "目指せ、シーシャの世界王者！",
  },
];

const still = (file, cls) => el("img." + cls, {
  src: (file.startsWith("img/") ? file : "../promo/img/" + file) + ".webp",
  alt: "", decoding: "async",
  onerror: e => {
    if (file === "logo-s") e.currentTarget.replaceWith(el("span." + cls, "水煙前線"));
    else e.currentTarget.hidden = true;
  },
});

// 手送りで追いついたときも、別の人の台詞だけが背景に浮かばないよう絵と一緒に出す。
function panel(file, line) {
  const image = still(file, "sv-panel-art");
  const cell = el("div", [image]);
  const showLine = () => { if (line) cell.append(el("span", line)); };
  if (image.decode) image.decode().then(showLine, () => {});
  else image.addEventListener("load", showLine, { once: true });
  return cell;
}

function compose(cut) {
  return el("div.sv-frame", { dataset: { cut: cut.id } }, [
    still(cut.backdrop, "sv-film-bg"),
    cut.panels && el("div.sv-panels", cut.panels.map((file, i) => panel(file, cut.lines?.[i]))),
    cut.id === "encode" && el("div.sv-ensemble", ["adam", "naru", "ageha", "minto", "hajime"]
      .map(id => still("chara/" + id + "-stand", "sv-cast-" + id))),
    ...(cut.shots || []).map(file => still(file, "sv-print")),
    cut.reply && el("div.sv-reaction", [still("img/ui/face_icons/new/face_hajime", "sv-reaction-face"), cut.reply]),
  ]);
}

// 4人の対戦開始には本編と同じ8秒を取る。手送りのときは制限時間なし。
export function trailer(done, sound) {
  let at = 0;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let auto = !reduced.matches;
  let clock, nextFrame, cupReady = false;
  // タイトルから直接カードを開いたときも、対戦に必要なスタイルだけを読み込む。
  withMinigameStyles("versus-cup", null, () => { cupReady = true; }, 12000)?.catch(() => {});
  const visual = el("div.sv-film", { inert: true, "aria-hidden": "true" });
  const copy = el("div.sv-caption", { "aria-live": "polite", "aria-atomic": "true" });
  const track = el("div.sv-track", { "aria-hidden": "true" }, cuts.map(() => el("i")));
  const player = el("section.sv-promo", { "aria-label": "水煙前線 -EN:CODE- 本編予告" });
  const button = (cls, label, handler) => el("button.sv-" + cls, { type: "button", text: label,
    onclick: () => { sound("cursor"); handler(); } });
  const back = button("film-prev", "前へ", () => seek(at - 1));
  const play = button("film-play", "", () => {
    auto = !auto;
    // 手送りで完成画を見たあと「自動再生」を押した場合は、開幕から見せる。
    if (auto && !reduced.matches && visual.lastChild.querySelector('.battle-vs[data-mode="still"]')) display(at);
    else playback();
  });
  const forward = button("film-next", "", () => seek(at + 1));
  const exit = button("film-skip", "とばす", close);
  const info = el("div.sv-film-info", [
    el("div.sv-genre", [el("b", "無料ブラウザゲーム"), "シーシャバトルRPG"]),
    el("strong", ["2027年初頭", el("small", "リリース予定")]),
    el("div.sv-runtime", [
      el("span", ["想定プレイ時間", el("b", "5時間")]),
      el("span", ["登場キャラ", el("b", "30人以上")]),
      el("span", ["制作期間", el("b", "11か月")]),
    ]),
  ]);
  player.append(
    el("div.sv-film-top", [still("logo-s", "sv-film-logo"), el("span", "本編予告"), exit]), track, visual,
    copy, info, el("div.sv-film-nav", [back, play, forward]));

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
  function opening(still) {
    const rivals = ["naru", "adam", "minto"].map(id => RIVALS.find(r => r.id === id));
    return cupPreview([{ id: "hajime", name: "はじめ" }, ...rivals], still);
  }
  function display(index) {
    if (index === cuts.length) return close();
    clock?.cancel();
    at = index;
    const cut = cuts[at];
    // 前の絵を下に残して重ねる。回線が遅い時のために次の一場面だけ先に用意する。
    if (visual.childElementCount === 2) visual.firstChild.remove();
    const frame = nextFrame?.dataset.cut === cut.id ? nextFrame : compose(cut);
    const stillFrame = !auto || reduced.matches;
    frame.toggleAttribute("data-still", stillFrame);
    if (cut.id === "contest") {
      const preview = frame.querySelector(".battle-vs");
      // 入場の絵を先読み中に手送りに変わった場合は、4人の完成画に差し替える。
      const mode = stillFrame ? "still" : "full";
      if (preview?.dataset.mode !== mode) {
        preview?.remove();
        frame.append(cupReady ? opening(stillFrame) : still("gameplay/first-contest", "sv-print"));
      }
    }
    visual.append(frame);
    nextFrame = cuts[index + 1] && compose(cuts[index + 1]);
    if (cupReady && nextFrame?.dataset.cut === "contest") nextFrame.append(opening(stillFrame));
    info.hidden = cut.id !== "encode";
    copy.dataset.cut = cut.id;
    copy.toggleAttribute("data-still", stillFrame);
    copy.replaceChildren(el("p", cut.lead), el("h2", cut.title));
    back.disabled = at === 0;
    forward.textContent = at === cuts.length - 1 ? "カードへ" : "次へ";
    forward.classList.toggle("last", at === cuts.length - 1);
    const progress = el("b");
    [...track.children].forEach((item, i) => {
      item.classList.toggle("seen", i < at);
      item.replaceChildren();
    });
    track.children[at].append(progress);
    clock = progress.animate([{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }],
      { duration: (cut.seconds || 5) * 1000, fill: "both" });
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
