// 記念カードの特典と、任意で開く「水煙前線」の予告。
import { el } from "../core/util.js";
import { cupPreview } from "../chapters/battle-versus.js";
import { withMinigameStyles } from "../minigames/minigame-styles.js";
import { RIVALS } from "./rules.js";
import { VS_OFFICIAL_SITE_URL, VS_OFFICIAL_X_URL } from "./links.js";
import { hasVersusClear, VS_RIG_SKINS, VS_RAMUNE } from "../core/versus-gift.js";
import { RAMUNE } from "../core/ramune.js";
import { rigPreview } from "../looks/vertical/rig-preview.js";

// 一枚ずつ手で送る。各場面の中では、絵を見せてから言葉を出す（間は css/versus-trailer.css の --lead・--title）。
const lab = {
  id: "lab", backdrop: "img/backgrounds/bg_smoke_lab",
  shots: ["img/sprites/character_variants/new/dr_kemuri/chr_dr_kemuri_serious"],
  lead: "私が負けた一台だ",
  title: "……君なら作れるかい？",
};
const cuts = [
  lab,
  // 前置き。VSの続きではなく、制作中の別の作品の予告だと先に伝える（#6113 の15）。
  {
    id: "preface", backdrop: "img/ui/making/portrait/cold_open_back",
    title: "『水煙VS』の先に\n広がる物語", lead: "ここから流れるのは いま制作中の本編\n『水煙前線 -EN:CODE-』の予告です",
  },
  {
    id: "smoke", backdrop: "story/tonari-night-s",
    panels: ["img/ui/making/portrait/cold_open_tongs", "img/ui/making/portrait/cold_open_face", "img/ui/making/portrait/cold_open_back"],
    lead: "『水煙VS』のシーシャ作りと対戦が進化！", title: "シーシャバトルRPG",
  },
  {
    id: "sumi", backdrop: "story/tonari-night-s", shots: ["gallery/sumi-training"],
    lead: "バイト歴3か月 地元大会まで あと2週間", title: "「はじめ 大会出ろ」",
    reply: "「え 俺が 大会にですか？」",
  },
  {
    id: "lesson", backdrop: "world/shop-kemurikusa", shots: ["img/cgs/portrait/cg_bond_naru"],
    lead: "「甘い葉は 真ん中から攻めると先に焦げるんだ", title: "だから外からじわっと追い込む」",
  },
  {
    id: "growth", backdrop: "world/map-day", scene: ["gameplay/city-day"],
    skills: [
      { at: "Lv.20", name: "双煙リング", effect: "吸い出しのジャストで評価UP", icon: "img/ui/growth_board/icons/skill_K21" },
      { at: "なる 交流★5", name: "配合の勘", effect: "家で新しい配合を試すと熟練度UP", icon: "img/ui/face_icons/new/face_naru" },
    ],
    lead: "街を巡って経験値をため レベルアップ", title: "仲を深めたライバルからも技を習得！",
  },
  {
    // 対戦で見慣れた姿から、同じ顔の位置で私服の一枚へ切り替える。
    id: "minto", backdrop: "world/shop-peppermint", known: ["chara/minto-bg-m", "chara/minto-stand"], shots: ["img/cgs/portrait/cg_minto_casual"],
    lead: "待ち合わせに来たのは 私服のみんと", title: "「……外だと こういう感じなの」",
  },
  {
    id: "date", backdrop: "img/cgs/portrait/cg_bond_minto",
    panels: ["img/cgs/portrait/cg_ageha_lover_aan", "img/cgs/portrait/cg_samechan_lover_cinema", "img/cgs/portrait/cg_hiyori_lover_shoulder"],
    lines: ["あーん", "……見るでない", "肩 五分だけ貸して"],
    lead: "映画館やカフェで ふたりきりの時間を", title: "仲のいい友達から 恋人にも",
  },
  {
    id: "craft", backdrop: "world/shop-tonari", scene: ["gameplay/finished-shisha", "img/ui/versus/care"],
    lead: "本編は 提供したあとの火加減も勝負", title: "炭をいくつ替える？",
  },
  {
    id: "rival", backdrop: "world/shop-kemurikusa",
    shots: ["chara/naru-stand", "img/ui/conversation_cutin/hajime_resolve"],
    lead: "「手の内は もう全部見せた\nそれでも俺が勝つ」", title: "「──望むところです」",
  },
  {
    id: "contest", backdrop: "gameplay/first-contest-s",
    lead: "地元大会のお題は「レモンを2g以上」", title: "同じお題で 4人対戦！",
  },
  {
    // 昼から夜へ畳みかけ、暗転のあと一枚だけを長く見せる。明るい順に並べ、明滅はさせない。
    id: "climax", backdrop: "hero/kv-town-tall",
    burst: ["hiyori", "naru", "adam", "samechan", "ageha", "minto", "tsumugi", "rio", "sumi"].map(id => "img/ui/versus/reel/" + id),
    lead: "勝負はついた", title: "物語は ここからだ",
  },
  {
    id: "encode", backdrop: "story/tonari-night-s", shots: ["logo-s"],
    lead: "地元を勝ち抜き 東京 そしてドバイへ", title: "目指せ シーシャの世界王者！",
  },
];
// 幕後と前置きは予告の枚数に含めない。
const pagesInTrailer = cuts.slice(2);

const still = (file, cls) => el("img." + cls, {
  src: (file.startsWith("img/") ? file : "../promo/img/" + file) + ".webp",
  alt: "", decoding: "async",
  onerror: e => {
    if (file === "logo-s") e.currentTarget.replaceWith(el("span." + cls, "水煙前線"));
    else e.currentTarget.hidden = true;
  },
});

// 畳みかける一枚ごとの長さ（秒）。だんだん速くして、終わりの暗転へつなぐ。
const BURST = [.55, .45, .38, .32, .28, .25, .22, .2, .2];
// 言葉を叩きつける・割り込む・暗転が明ける瞬間（ミリ秒）。店主の登場と同じ音を使い、着地の0.5秒前から鳴らす。
const HITS = { sumi: 1750, rival: 2250, climax: 3300 };
const burst = files => el("div.sv-burst", files.map((file, i) => {
  const image = still(file, "sv-burst-art");
  image.style.setProperty("--at", BURST.slice(0, i).reduce((a, b) => a + b, 0).toFixed(2) + "s");
  image.style.setProperty("--for", BURST[i] + "s");
  return image;
}));

// 手送りで追いついたときも、別の人の台詞だけが背景に浮かばないよう絵と一緒に出す。
function panel(file, line) {
  const image = still(file, "sv-panel-art");
  const cell = el("div", [image]);
  const showLine = () => { if (line) cell.append(el("span", line)); };
  if (image.decode) image.decode().then(showLine, () => {});
  else image.addEventListener("load", showLine, { once: true });
  return cell;
}

// 本編のレベル制の例。手帳の縮小画像では読めない習得条件と技名を、予告の字幕と同じ大きさで出す。
function skillsPreview(skills) {
  return el("div.sv-skills", skills.map(({ at, name, effect, icon }) => el("div.sv-learn", [
    still(icon, "sv-skill-icon"), el("span", at), el("b", name), el("small", effect),
  ])));
}

function compose(cut) {
  return el("div.sv-frame", { dataset: { cut: cut.id } }, [
    still(cut.backdrop, "sv-film-bg"),
    cut.panels && el("div.sv-panels", cut.panels.map((file, i) => panel(file, cut.lines?.[i]))),
    cut.id === "encode" && el("div.sv-ensemble", ["adam", "naru", "ageha", "minto", "hajime"]
      .map(id => still("chara/" + id + "-stand", "sv-cast-" + id))),
    cut.scene && el("div.sv-showcase", [
      el("div.sv-setting", [still(cut.scene[0], "sv-setting-art")]),
      cut.id === "growth" && still("chara/naru-stand", "sv-teacher"),
      cut.skills ? skillsPreview(cut.skills) : el("div.sv-closeup", [still(cut.scene[1], "sv-detail")]),
    ]),
    ...(cut.shots || []).map(file => still(file, "sv-print")),
    cut.known && el("div.sv-known", [still(cut.known[0], "sv-known-bg"), still(cut.known[1], "sv-known-art")]),
    cut.burst && burst(cut.burst),
    cut.reply && el("div.sv-reaction", [still("img/ui/face_icons/new/face_hajime", "sv-reaction-face"), cut.reply]),
  ]);
}

const control = sound => (cls, label, handler) => el("button.sv-" + cls, { type: "button", text: label,
  onclick: () => { sound("cursor"); handler(); } });

export function trailer(done, sound) {
  let at = 0, nextFrame, cupReady = false, holdTimer, hitTimer;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  void document.fonts?.load('700 20px "Suien Reel"', "物語").catch(() => {}); // 前置きの一行目から明朝で出す
  // タイトルから直接カードを開いたときも、対戦に必要なスタイルだけを読み込む。
  withMinigameStyles("versus-cup", null, () => { cupReady = true; }, 12000)?.catch(() => {});
  const visual = el("div.sv-film", { "aria-hidden": "true", onclick: () => {
    forward.focus({ preventScroll: true });
    forward.click();
  } });
  const copy = el("div.sv-caption", { "aria-live": "polite", "aria-atomic": "true" });
  const track = el("div.sv-track", { "aria-hidden": "true" }, pagesInTrailer.map(() => el("i")));
  const counter = el("b.sv-page-number");
  const player = el("section.sv-promo");
  const heading = el("span");
  const button = control(sound);
  const back = button("film-prev", "前へ", () => display(at - 1));
  const forward = button("film-next", "次へ", () => display(at + 1));
  const exit = button("film-skip", "閉じる", () => {
    clearTimeout(holdTimer);
    clearTimeout(hitTimer);
    done();
  });
  const externalIcon = () => el("span.sv-ext-icon", {
    "aria-hidden": "true",
    html: '<svg viewBox="0 0 24 24"><path d="M12 4H3v17h17v-9M10 14 21 3M14 3h7v7"/></svg>',
  });
  const info = el("div.sv-film-info", [
    el("div.sv-genre", [el("b", "無料ブラウザゲーム"), "シーシャバトルRPG"]),
    el("strong", ["2027年初頭", el("small", "リリース予定")]),
    el("div.sv-runtime", [
      el("span", ["想定プレイ時間", el("b", "5時間")]),
      el("span", ["登場キャラ", el("b", "30人以上")]),
      el("span", ["制作期間", el("b", "11か月")]),
    ]),
    el("div.sv-official-links", [
      el("a.sv-official-link", {
        href: VS_OFFICIAL_SITE_URL, target: "_blank", rel: "noopener noreferrer",
      }, [el("span", "公式サイト"), externalIcon()]),
      el("a.sv-official-link", {
        href: VS_OFFICIAL_X_URL, target: "_blank", rel: "noopener noreferrer",
      }, [el("span", "公式X"), externalIcon()]),
    ]),
  ]);
  player.append(
    el("div.sv-film-top", [still("logo-s", "sv-film-logo"), heading, exit]), track, visual,
    copy, info, el("div.sv-film-nav", [back, counter, forward]));

  function opening() {
    const rivals = ["naru", "adam", "minto"].map(id => RIVALS.find(r => r.id === id));
    return cupPreview([{ id: "hajime", name: "はじめ" }, ...rivals], reduced.matches);
  }
  function display(index) {
    if (index < 0) return;
    if (index === cuts.length) return done();
    at = index;
    const cut = cuts[at];
    const frame = nextFrame?.dataset.cut === cut.id ? nextFrame : compose(cut);
    frame.inert = true;
    if (cut.id === "contest" && !frame.querySelector(".battle-vs")) {
      frame.append(cupReady ? opening() : still("gameplay/first-contest", "sv-print"));
    }
    player.dataset.cut = cut.id;
    clearTimeout(holdTimer);
    clearTimeout(hitTimer);
    delete player.dataset.hold;
    const cue = () => {
      if (HITS[cut.id] && !reduced.matches) hitTimer = setTimeout(() => { if (frame.isConnected) sound("enter"); }, HITS[cut.id] - 500);
    };
    visual.replaceChildren(frame);
    // 畳みかける場面だけは、絵がそろうまで動きを始めない。届かなくても1.5秒で進める。
    if (cut.burst) {
      const go = () => {
        if (cuts[at] !== cut || !("hold" in player.dataset)) return;
        delete player.dataset.hold;
        cue();
      };
      player.dataset.hold = "";
      holdTimer = setTimeout(go, 1500);
      Promise.allSettled([...frame.querySelectorAll("img")].map(image => image.decode())).then(go);
    } else cue();
    // 次の一枚に加え、枚数の多い場面は三つ前から読んでおく。
    for (const file of cuts[index + 3]?.burst || []) still(file, "sv-burst-art");
    // 再生待ちを挟まず、次のページの絵だけを先読みする。
    nextFrame = cuts[index + 1] && compose(cuts[index + 1]);
    if (cupReady && nextFrame?.dataset.cut === "contest") nextFrame.append(opening());
    const preface = cut.id === "preface";
    info.hidden = cut.id !== "encode";
    heading.textContent = cut === lab ? "その夜 博士の研究所" : "本編予告";
    player.setAttribute("aria-label", cut === lab ? "水煙VS " + heading.textContent : "水煙前線 -EN:CODE- 本編予告");
    copy.dataset.cut = cut.id;
    const title = el("h2", cut.title);
    // 絵の部分は読み上げ対象外。見出しで技と習得条件を一緒に伝える。
    if (cut.skills) {
      const examples = cut.skills.map(skill => skill.at + "で" + skill.name);
      title.setAttribute("aria-label", [cut.title, ...examples].join("　"));
    }
    const lead = el("p", cut.lead);
    if (preface) copy.replaceChildren(title, lead, el("b.sv-reel-tag", "本編・制作中　予告映像"));
    else copy.replaceChildren(lead, title);
    if (!at && document.activeElement === back) forward.focus({ preventScroll: true });
    back.disabled = at === 0;
    forward.textContent = preface ? "予告を見る" : at === cuts.length - 1 ? "メニューに戻る" : "次へ";
    const page = pagesInTrailer.indexOf(cut) + 1;
    counter.textContent = page ? page + " / " + pagesInTrailer.length : "";
    [...track.children].forEach((item, i) => item.classList.toggle("seen", i < page));
  }
  player.onkeydown = event => {
    if (event.repeat && ["Escape", "Enter", " ", "ArrowLeft", "ArrowRight"].includes(event.key)) {
      event.preventDefault();
      return;
    }
    if (event.key === "Escape") exit.click();
    if (event.key === "ArrowLeft") back.click();
    if (event.key === "ArrowRight") forward.click();
  };
  display(0);
  return player;
}

// 配布用の別サイトから開いた人が、本編と同じ配信元のタブを自分で開く。
// 直前に開いたタブだけにクリアの有無を伝える。セーブ本体・個人情報は渡さない。
function receiptButton(player, sound) {
  const transfer = el("button.sv-receipt", { type: "button", text: "本編用に特典を引き継ぐ ↗" });
  const status = el("p", { role: "status", text: "新しいタブで保存を確認します" });
  transfer.onclick = () => {
    sound("confirm");
    const tab = window.open("versus-reward.html", "_blank");
    if (!tab) {
      status.textContent = "新しいタブを許可してもう一度";
      return;
    }
    function stop() {
      window.removeEventListener("message", reply);
      clearTimeout(timeout);
    }
    function reply(event) {
      if (event.origin !== location.origin || event.source !== tab || event.data !== "sv:receipt-ready") return;
      stop();
      if (player.isConnected) tab.postMessage("sv:cleared", location.origin);
    }
    const timeout = setTimeout(stop, 30000);
    window.addEventListener("message", reply);
  };
  return el("div.sv-after-clear", [transfer, status]);
}

// ブラウザが埋め込み側の保存を拒んでも、勝利直後は画面上のクリアを確認できる。
export function reward(done, sound, progress) {
  const player = el("section.sv-promo", { "aria-label": "水煙VS クリア特典" });
  const button = control(sound);
  const saved = hasVersusClear();
  const embedded = window.top !== window && progress?.clears > 0;
  const finish = button("film-next", "記念カードへ", done);
  const rigName = VS_RIG_SKINS[0].name;
  const ramune = RAMUNE[VS_RAMUNE.id];
  const art = skin => el("span", { html: rigPreview(skin) });
  function inspect(selected, trigger) {
    sound("confirm");
    const item = el("div.sv-showpiece", { "aria-live": "polite" });
    const close = button("film-next", "閉じる", () => {
      player.replaceChildren(prize);
      trigger.focus({ preventScroll: true });
    });
    const choices = VS_RIG_SKINS.map(skin => button("finish", skin.finish, () => show(skin)));
    function show(skin) {
      if (item.dataset.finish === skin.finish) return;
      item.dataset.finish = skin.finish;
      item.replaceChildren(el("div", [
        art(skin), el("strong", [el("small", "台スキン"), skin.name + "・" + skin.finish]),
      ]));
      choices.forEach((option, i) => option.setAttribute("aria-pressed", String(VS_RIG_SKINS[i] === skin)));
    }
    const view = el("div.sv-inspect", { role: "group", "aria-label": rigName + "の拡大表示" }, [
      el("h2", "水煙VS クリア特典"), item,
      el("div.sv-finishes", { role: "group", "aria-label": "色の切り替え" }, choices),
      el("div.sv-film-nav", [close]),
    ]);
    view.onkeydown = event => {
      event.stopPropagation();
      if (event.repeat && ["Escape", "Enter", " ", "ArrowLeft", "ArrowRight"].includes(event.key)) {
        event.preventDefault();
        return;
      }
      if (event.key === "ArrowLeft") choices[0].click();
      if (event.key === "ArrowRight") choices[1].click();
      if (event.key === "Escape") close.click();
    };
    show(selected);
    player.replaceChildren(view);
    close.focus({ preventScroll: true });
  }
  const prize = el("div.sv-gift", [
    el("div.sv-gift-scene", [
      still("world/shop-tonari", "sv-gift-shop"),
      el("h2", [
        el("small", ["水煙VS ", el("br"), "クリア特典"]),
        el("strong", rigName),
        el("span", ["台スキン", el("b", "白・黒 2色")]),
      ]),
      ...VS_RIG_SKINS.map(skin => el("button.sv-gift-rig", {
        type: "button", "aria-label": skin.finish + "の台「" + skin.name + "」を拡大",
        dataset: { finish: skin.finish },
        onclick: e => inspect(skin, e.currentTarget),
      }, [art(skin)])),
      el("span.sv-magnify", "タップで拡大"),
    ]),
    el("div.sv-gift-extra", [
      el("b", "＋"),
      el("div.sv-ramune", [
        el("img", { src: ramune.image, alt: "" }), ramune.name, el("small", "×" + VS_RAMUNE.count),
      ]),
      still("img/ui/versus/dot/guests/pakki_excited", "sv-gift-host"),
    ]),
    el("div.sv-gift-help", [
      still("logo-s", "sv-gift-logo"),
      el("p", embedded
        ? [saved ? "保存先が違っても" : "進行は保存できません", el("br"), el("b", "特典だけを本編に引き継げます")]
        : saved ? ["本編と保存先が同じなら", el("br"), el("b", "『水煙前線』第2章から受取可能")]
        : ["クリア記録を保存できていません", el("br"), "本編での受け取りには保存が必要です"]),
    ]),
    embedded ? receiptButton(player, sound) : saved && el("div.sv-after-clear", [
      el("strong", "受け取り方（入力不要）"),
      el("p", "アワードの「あいことば」を開いて"),
      el("p", [el("b", "「水煙VS特典」"), "を選ぶと受け取れます"]),
    ]),
    el("div.sv-film-nav", [finish]),
  ]);
  player.replaceChildren(prize);
  player.onkeydown = event => {
    if (event.key === "Escape" && !event.repeat) finish.click();
  };
  return player;
}
