// 店に居合わせた相手でも、名乗りと同じ店名・差し色・立ち絵で紹介する。
import { el } from "../../core/util.js";
import { faceFrame, portraitInfo } from "../../core/data.js";
import { duelIdentity } from "../../chapters/battle-versus.js";

// 店主との約束（ch1_bonds の battle_promise_*）で話した一台の続き。
const shopLines = {
  naru: "ノートの右側、空けといたぞ。お前ならどう作る？",
  adam: "はじめよ。今日はお前の『いつもの』を吸わせてくれ。",
  minto: "今日はみんとから、はじめくんをご指名でーすっ♡",
  ageha: "ハジメっち、準備いい？　うちも本気で作るし！",
  kumicho: "あんちゃん、ひとつ稽古といきやしょう。",
  kuraudo: "……この曲で、一台ずつ。聴き比べよう。",
};

export function duelCard(entry, chapter) {
  const id = entry.charId;
  const { name, label, latin, tint, background } = duelIdentity(id);
  const who = entry.name || name;
  const line = entry.invitation || shopLines[id];
  const title = chapter >= 5 ? "一台勝負" : "練習試合";
  const rule = ["一台ずつ作って、", "シーシャの出来ばえを競う。"];
  const rematch = chapter >= 5 ? "何度でも再戦できる。" : "勝った相手との再戦は、次の章から。";
  const note = "大会の出場条件・順位には影響しません。";
  const art = portraitInfo(id, "normal");
  const frame = art && faceFrame(art.folder, art.style);
  const portrait = art && el("img", { alt: "", src: art.src, onerror: e => e.currentTarget.remove(),
    style: frame ? {
      width: `${89600 / frame.unit}%`, left: `${-100 * frame.eye[0] / frame.unit}%`, top: `${-100 * frame.eye[1] / frame.unit}%`,
    } : { width: "670%", left: "-335%", top: "-120%" },
  });
  const verticalCard = el("article.vt-duel", { dataset: { card: "duel", rival: id },
    style: { "--tint": tint, "--length": [...who].length, "--roman": latin.length },
  }, [
    el("div.vt-duel-art", { "aria-hidden": "true", style: background ? { backgroundImage: `url("${background}")` } : {} }, [
      el("b.vt-duel-type", latin), el("div.vt-duel-face", [portrait]),
    ]),
    el("b.vt-duel-mode", title),
    el("div.vt-duel-bill", [
      el("div.vt-duel-store", label || ""), el("h2", who),
      line ? el("p.vt-duel-quote", `「${line}」`) : null,
    ]),
    el("p.vt-duel-rule", [rule[0], el("br"), rule[1]]),
    el("strong", rematch), el("small", note),
  ]);
  return { title: `${who}との${title}`, body: [line, rule.join(""), rematch, note].filter(Boolean).join("　"), verticalCard };
}
