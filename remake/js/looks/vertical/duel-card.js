// 申し込み専用の正方形の絵と、初登場の横長の絵を使い分ける。訪問先の店内や対戦開始演出には依存しない。
import { addressHajime } from "../../core/story-context.js";
import { state } from "../../core/state.js";
import { rivalPanel } from "../../daily/rival-ballot.js";
import { el } from "../../core/util.js";
import { DB, faceFrame, portraitInfo, realName } from "../../core/data.js";
import { STORE_LOGOS } from "../../core/store-logos.js";
import { characterCrest, graphicIntro } from "../../vn/intro-graphic.js";

const posters = {
  naru: { intro: true, latin: "NARU", tint: "#ffc328", shop: "naru" },
  adam: { latin: "ADAM", tint: "#f23938", shop: "adam" },
  minto: { latin: "MINTO", tint: "#5de6b4", shop: "minto" },
  ageha: { latin: "AGEHA", tint: "#ff589f", shop: "ch2_ageha" },
  kumicho: { latin: "KANZAKI", tint: "#ed585d", shop: "ch2_kumicho" },
  kuraudo: { intro: true, latin: "KURAUDO", tint: "#ff3968", shop: "ch2_rei" },
  ayatori: { latin: "HORABUKI", tint: "#f9b599", shop: "ch3_enmaku" },
  steve: { latin: "STEVE", tint: "#e4eb45", shop: "ch3_steve" },
  volk: { latin: "VOLK", tint: "#8ccdfa", label: "鉄の煙" },
  master_hookah: { latin: "WANG", tint: "#36d8b4", shop: "ch4_dubai_longlong" },
  sheikh: { latin: "SHEIKH", tint: "#ffd76c", label: "ドバイ王族" },
  dr_charcoal: { latin: "CHARCOAL", tint: "#48d3fb", label: "SMOKE LAB" },
};

// 店主との約束（ch1_bonds の battle_promise_*）で話した一台の続き。
const shopLines = {
  naru: "ノートの右側 空けといたぞ お前ならどう作る？",
  adam: "はじめよ 今日はお前の『いつもの』を吸わせてくれ",
  minto: "今日はみんとから はじめくんをご指名でーすっ♡",
  ageha: "ハジメっち 準備いい？ うちも本気で作るし！",
  kumicho: "あんちゃん ひとつ稽古といきやしょう",
  kuraudo: "……この曲で 一台ずつ 聴き比べよう",
};

/**
 * 第5章の最後の相手（博士の研究所の申し込み）。姿は勝負の日まで見せず、紋章と名前だけで出す。
 * left: 博士の期限（章内日90日目）まであと何日か。期限が無い時は null。
 */
export function finaleCard(left) {
  const who = "SHISHA-9000", title = "最後の勝負";
  const rule = ["挑めば 勝負は明日", "今日の残りは準備にあてる"];
  const limit = left > 0 ? `期限の90日目まであと${left}日` : "";
  const verticalCard = el("article.vt-duel", { dataset: { card: "duel", rival: "shisha_9000", art: "crest" },
    style: { "--tint": "#a274ff", "--length": 6.6, "--roman": 4 },
  }, [
    el("div.vt-duel-art", { "aria-hidden": "true" }, [
      el("div.vt-duel-motif", { style: { backgroundImage: `url("${graphicIntro("shisha_9000", "vertical-poster")?.background}")` } }),
      el("b.vt-duel-type", "9000"),
      el("img.vt-duel-crest", { alt: "", src: characterCrest("shisha_9000") }),
    ]),
    el("b.vt-duel-mode", title),
    el("div.vt-duel-bill", [el("div.vt-duel-store", STORE_LOGOS.ch5_lab.name), el("h2", who)]),
    el("p.vt-duel-rule", [rule[0], el("br"), rule[1]]),
    limit ? el("strong", limit) : null,
  ]);
  return { title: `${who}との${title}`, body: [...rule, limit].filter(Boolean).join(" "), verticalCard };
}

export function duelCard(entry, chapter) {
  const id = entry.charId;
  const { latin, tint, shop, label, intro } = posters[id];
  const background = intro ? graphicIntro(id, "vertical-poster")?.background : `img/ui/duel-cards/${id}.webp`;
  const who = entry.name || (id === "master_hookah" ? "王 煙楼" : realName(id));
  const line = addressHajime(entry.invitation || shopLines[id] || "", id, state, DB.characters);
  const title = chapter >= 5 ? "一台勝負" : chapter === 3 ? "練習試合　チョコ4g以上" : "練習試合";
  const tastes = rivalPanel(id, state).map(guest => guest.preference).join("・");
  const rule = [`常連3人　${tastes}`, "票が多い方の勝ち 同票は決選"];
  const rematch = "勝った相手との再戦は 次の周回から";
  const note = "無料 大会の出場条件・順位に影響なし";
  const art = portraitInfo(id, "normal");
  const frame = art && faceFrame(art.folder, art.style);
  const portrait = art && el("img", { alt: "", src: art.src, onerror: e => e.currentTarget.remove(),
    style: frame ? {
      width: `${89600 / frame.unit}%`, left: `${-100 * frame.eye[0] / frame.unit}%`, top: `${-100 * frame.eye[1] / frame.unit}%`,
    } : { width: "670%", left: "-335%", top: "-120%" },
  });
  const verticalCard = el("article.vt-duel", { dataset: { card: "duel", rival: id, art: intro ? "intro" : "square" },
    style: { "--tint": tint, "--length": [...who].length, "--roman": latin.length },
  }, [
    el("div.vt-duel-art", { "aria-hidden": "true" }, [
      background && el("div.vt-duel-motif", { style: { backgroundImage: `url("${background}")` } }),
      el("b.vt-duel-type", latin), el("div.vt-duel-face", [portrait]),
    ]),
    el("b.vt-duel-mode", title),
    el("div.vt-duel-bill", [
      el("div.vt-duel-store", label || STORE_LOGOS[shop].name), el("h2", who),
      line ? el("p.vt-duel-quote", `「${line}」`) : null,
    ]),
    el("p.vt-duel-rule", [rule[0], el("br"), rule[1]]),
    el("strong", rematch), el("small", note),
  ]);
  return { title: `${who}との${title}`, body: [line, rule.join("　"), rematch, note].filter(Boolean).join("　"), verticalCard };
}
