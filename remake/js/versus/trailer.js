// 水煙VSはもしもの勝負。本編の見どころはスチルと開幕演出で見せ、章データやセーブは開かない。
import { el } from "../core/util.js";
import { cupPreview } from "../chapters/battle-versus.js";
import { withMinigameStyles } from "../minigames/minigame-styles.js";
import { RIVALS } from "./rules.js";
import { VS_SKINS, VS_BLACK_SKINS, VS_PHRASE, VS_SET_NAME, VS_RAMUNE_IDS } from "../core/versus-gift.js";
import { RAMUNE } from "../core/ramune.js";
import { rigPreview } from "../looks/vertical/rig-preview.js";
import { tongPreview } from "../looks/vertical/tong-preview.js";
import { hosePreview } from "../looks/vertical/hose-preview.js";

const cuts = [
  {
    id: "smoke", backdrop: "story/tonari-night-s",
    panels: ["img/ui/making/cold_open_tongs", "img/ui/making/cold_open_face", "img/ui/making/cold_open_back"],
    lead: "『水煙VS』のシーシャ作りと対戦が進化！", title: "シーシャバトルRPG",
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
    id: "date", backdrop: "img/cgs/portrait/cg_bond_minto",
    panels: ["img/cgs/portrait/cg_ageha_lover_aan", "img/cgs/portrait/cg_samechan_lover_cinema", "img/cgs/portrait/cg_hiyori_lover_shoulder"],
    lines: ["あーん", "……見るでない。", "肩、五分だけ貸して"],
    lead: "映画館やカフェで、ふたりきりの時間を。", title: "仲のいい友達から、恋人にも。",
  },
  {
    id: "craft", backdrop: "world/shop-tonari", shots: ["gameplay/heat-control-s", "gameplay/finished-shisha-s"],
    lead: "吸い出しのあとも、炭を足して熱を調整。", title: "「吸う顔まで見て作れ」",
  },
  {
    id: "rival", backdrop: "world/shop-kemurikusa",
    shots: ["chara/naru-stand", "img/ui/conversation_cutin/hajime_resolve"],
    lead: "「手の内は、もう全部見せた。\nそれでも俺が勝つ」", title: "「──望むところです」",
  },
  {
    id: "contest", backdrop: "gameplay/first-contest-s",
    lead: "地元大会のお題は「レモンを2g以上」。", title: "同じお題で、4人対戦！",
  },
  {
    id: "encode", backdrop: "story/tonari-night-s", shots: ["logo-s"],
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

// 印刷済みの一枚を縮小して見せる。カード本体は戻った時も同じ絵柄・記録を保つ。
function cardNotice(canvas, timed) {
  const note = el("div.sv-card-notice");
  if (canvas) {
    const thumb = el("canvas", { width: 144, height: 144, "aria-hidden": "true" });
    const ctx = thumb.getContext("2d");
    if (ctx) {
      ctx.drawImage(canvas, 0, 0, thumb.width, thumb.height);
      note.append(thumb);
    }
    note.append(el("span", [el("b", "最後にクリア特典をゲット！"),
      timed ? "クリアタイム入りの記念カードも！" : "撃破順入りの記念カードも！"]));
  } else {
    note.append(el("span", [el("b", "最後にクリア特典をゲット！"), timed ? "クリアタイムと撃破順も発表！" : "全員の撃破順も発表！"]));
  }
  return note;
}

export function trailer(done, sound, canvas, timed) {
  let at = 0, nextFrame, cupReady = false;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  // タイトルから直接カードを開いたときも、対戦に必要なスタイルだけを読み込む。
  withMinigameStyles("versus-cup", null, () => { cupReady = true; }, 12000)?.catch(() => {});
  const visual = el("div.sv-film", { "aria-hidden": "true", onclick: () => {
    forward.focus({ preventScroll: true });
    forward.click();
  } });
  const copy = el("div.sv-caption", { "aria-live": "polite", "aria-atomic": "true" });
  const track = el("div.sv-track", { "aria-hidden": "true" }, cuts.map(() => el("i")));
  const counter = el("b.sv-page-number");
  const notice = cardNotice(canvas, timed);
  const player = el("section.sv-promo", { "aria-label": "水煙前線 -EN:CODE- 本編予告" });
  const button = (cls, label, handler) => el("button.sv-" + cls, { type: "button", text: label,
    onclick: () => { sound("cursor"); handler(); } });
  const back = button("film-prev", "前へ", () => display(at - 1));
  const forward = button("film-next", "次へ", () => display(at + 1));
  const exit = button("film-skip", "とばす", reward);
  const info = el("div.sv-film-info", [
    el("div.sv-genre", [el("b", "無料ブラウザゲーム"), "シーシャバトルRPG"]),
    el("strong", ["2027年初頭", el("small", "リリース予定")]),
    el("div.sv-runtime", [
      el("span", ["想定プレイ時間", el("b", "5時間")]),
      el("span", ["登場キャラ", el("b", "30人以上")]),
      el("span", ["制作期間", el("b", "11か月")]),
    ]),
  ]);
  const pages = [
    el("div.sv-film-top", [still("logo-s", "sv-film-logo"), el("span", "本編予告"), exit]), track, visual,
    copy, notice, info, el("div.sv-film-nav", [back, counter, forward])];
  player.append(...pages);

  // 予告をとばしても特典は見逃さない。ここ以外にあいことばを載せない。
  function reward() {
    const word = el("b.sv-phrase", VS_PHRASE);
    const copyWord = button("phrase-copy", "コピー", async () => {
      try {
        await navigator.clipboard.writeText(VS_PHRASE);
        copyWord.textContent = "コピー済";
      } catch {
        if (!word.isConnected) return;
        const range = document.createRange();
        range.selectNodeContents(word);
        const selection = window.getSelection();
        selection?.removeAllRanges();
        selection?.addRange(range);
        copyWord.textContent = "長押し";
      }
    });
    const resume = button("film-prev", "戻る", () => {
      player.replaceChildren(...pages);
      forward.focus({ preventScroll: true });
    });
    const finish = button("film-next", "記念カードへ", done);
    const tools = {
      rig: ["台", (skin, set) => rigPreview(skin, set.find(item => item.tool === "hose"))],
      hose: ["ホース", hosePreview],
      tongs: ["トング", tongPreview],
    };
    const finishes = [VS_SKINS, VS_BLACK_SKINS];
    function displayItem(index, color, zoom = false) {
      const set = finishes[color];
      const skin = set[index];
      const [tool, preview] = tools[skin.tool];
      const art = el("span", { html: preview(skin, set) });
      const cls = "sv-gift-" + skin.tool;
      if (zoom) return el("div." + cls, [art, el("strong", [el("small", tool), skin.name])]);
      return el("button." + cls, {
        type: "button", "aria-label": skin.finish + "の" + tool + "「" + skin.name + "」を拡大",
        onclick: e => inspect(index, color, e.currentTarget),
      }, [art]);
    }
    function inspect(index, color, trigger) {
      sound("confirm");
      const item = el("div.sv-showpiece", { "aria-live": "polite" });
      const close = button("film-next", "閉じる", () => {
        player.replaceChildren(prize);
        trigger.focus({ preventScroll: true });
      });
      // 拡大したまま色だけを替え、前後に送ったときもその色で見せる。
      const choices = finishes.map(([rig], i) => button("finish", rig.finish, () => {
        if (i === color) return;
        color = i;
        show();
      }));
      function show() {
        item.dataset.finish = finishes[color][0].finish;
        item.replaceChildren(displayItem(index, color, true));
        choices.forEach((option, i) => option.setAttribute("aria-pressed", String(color === i)));
      }
      function turn(step) {
        const size = finishes[color].length;
        index = (index + size + step) % size;
        show();
      }
      const left = button("film-prev", "前", () => turn(-1));
      const right = button("film-next", "次", () => turn(1));
      const view = el("div.sv-inspect", { role: "group", "aria-label": VS_SET_NAME + "のスキン" }, [
        el("h2", VS_SET_NAME), item,
        el("div.sv-finishes", { role: "group", "aria-label": "色の切り替え" }, choices),
        el("div.sv-film-nav", [left, close, right]),
      ]);
      view.onkeydown = event => {
        event.stopPropagation();
        if (event.repeat && ["Escape", "Enter", " ", "ArrowLeft", "ArrowRight"].includes(event.key)) {
          event.preventDefault();
          return;
        }
        if (event.key === "ArrowLeft") left.click();
        if (event.key === "ArrowRight") right.click();
        if (event.key === "Escape") close.click();
      };
      show();
      player.replaceChildren(view);
      close.focus({ preventScroll: true });
    }

    const prize = el("div.sv-gift", [
      el("div.sv-gift-scene", [
        still("world/shop-tonari", "sv-gift-shop"),
        el("h2", [
          el("small", ["水煙VS ", el("br"), "クリア限定"]),
          el("strong", VS_SET_NAME),
          el("span", ["スキンセット", el("b", "白・黒　各3点")]),
        ]),
        ...finishes.map((set, i) => el("div.sv-collection", { dataset: { finish: set[0].finish } },
          set.map((_, index) => displayItem(index, i)))),
        el("span.sv-magnify", "タップで拡大"),
      ]),
      el("div.sv-gift-extra", [
        el("b", "＋"),
        el("div.sv-ramune", VS_RAMUNE_IDS.map(id => {
          const { image, name } = RAMUNE[id];
          return el("span", [el("img", { src: image, alt: "" }), name, el("small", "×1")]);
        })),
        still("img/sprites/character_variants/new/pakki/chr_pakki_excited", "sv-gift-host"),
      ]),
      el("div.sv-ticket", [
        el("small", "本編で使えるあいことば"),
        el("div", [word, copyWord]),
      ]),
      el("div.sv-gift-help", [
        still("logo-s", "sv-gift-logo"),
        el("p", ["リリース後に本編の", el("br"), el("b", "メニュー → アワード"), "で入力！"]),
      ]),
      el("div.sv-film-nav", [resume, finish]),
    ]);
    player.replaceChildren(prize);
    finish.focus({ preventScroll: true });
  }

  function opening() {
    const rivals = ["naru", "adam", "minto"].map(id => RIVALS.find(r => r.id === id));
    return cupPreview([{ id: "hajime", name: "はじめ" }, ...rivals], reduced.matches);
  }
  function display(index) {
    if (index < 0) return;
    if (index === cuts.length) return reward();
    at = index;
    const cut = cuts[at];
    const frame = nextFrame?.dataset.cut === cut.id ? nextFrame : compose(cut);
    frame.inert = true;
    if (cut.id === "contest" && !frame.querySelector(".battle-vs")) {
      frame.append(cupReady ? opening() : still("gameplay/first-contest", "sv-print"));
    }
    visual.replaceChildren(frame);
    // 再生待ちを挟まず、次のページの絵だけを先読みする。
    nextFrame = cuts[index + 1] && compose(cuts[index + 1]);
    if (cupReady && nextFrame?.dataset.cut === "contest") nextFrame.append(opening());
    notice.hidden = at !== 0;
    info.hidden = cut.id !== "encode";
    copy.dataset.cut = cut.id;
    copy.replaceChildren(el("p", cut.lead), el("h2", cut.title));
    if (!at && document.activeElement === back) forward.focus({ preventScroll: true });
    back.disabled = at === 0;
    forward.textContent = at === cuts.length - 1 ? "クリア特典へ" : "次へ";
    counter.textContent = (at + 1) + " / " + cuts.length;
    [...track.children].forEach((item, i) => item.classList.toggle("seen", i <= at));
  }
  player.onkeydown = event => {
    if (event.repeat && ["Escape", "Enter", " ", "ArrowLeft", "ArrowRight"].includes(event.key)) {
      event.preventDefault();
      return;
    }
    const gift = player.querySelector(".sv-gift");
    if (gift) {
      if (event.key === "ArrowLeft") gift.querySelector(".sv-film-prev").click();
      if (event.key === "Escape" || event.key === "ArrowRight") gift.querySelector(".sv-film-next").click();
      return;
    }
    if (event.key === "Escape") exit.click();
    if (event.key === "ArrowLeft") back.click();
    if (event.key === "ArrowRight") forward.click();
  };
  display(0);
  return player;
}
