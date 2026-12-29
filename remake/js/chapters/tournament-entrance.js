// 大会の入場カットイン（ライバル → 主人公）。第1章の entrance() を共有部品にしたもの（#2031）。
// 保存には触れない演出だけの部品。通常は自動送り。会話のSKIP中はタップでも1枚ずつ送れる。
import { playBattleVersus } from "./battle-versus.js";
import { realName } from "../core/data.js";
import { state } from "../core/state.js";
import { el, sleep } from "../core/util.js";
import { layers, imageReady } from "../core/ui.js";
import { SE, createEntryCalls, preloadVersusAudio } from "../core/audio.js";
import { vnTest } from "../vn/engine.js";
import { introSources } from "../vn/intro.js";
import { showMode, stageLights, tournamentStylesReady } from "../craft/tournament-show.js";

// 章ごとの入場カード。ring＝二つ名、note＝はじめの心の声。face は人物素材の id（内部名と違う人物だけ）。
export const ENTRANCE_CARDS = Object.freeze({
  1: [
    { id: "naru", ring: "孤高の探求者", note: "なるさんなら レモンの香りをどこまで拾うだろう" },
    { id: "adam", ring: "ダブルアップルの匠", note: "ダブルアップルにレモンか 俺ならどっちを立てるだろう" },
    { id: "minto", ring: "甘い嵐", note: "甘い煙であれだけ評判の人だ 酸味をどう使うんだろう" },
    { id: "hajime", ring: "tonariの新星", note: "……俺だ よし 行こう" },
  ],
  2: [
    { id: "ageha", ring: "MELTY PUFF の直感", note: "あげはさん もう葉を決めてるのかな 迷いが顔に出ない" },
    { id: "kumicho", ring: "スジを通す煙", note: "神崎さんの煙 あんなに穏やかなのに味が残るんだよな" },
    { id: "kuraudo", ring: "カシスの余韻", note: "吸い終わった後の香りか クラウドさんならそこまで考えてそうだ" },
    { id: "hajime", ring: "橙須の新星", note: "手順は頭に入ってる よし 最後まで作りきろ" },
  ],
  3: [
    { id: "ayatori", ring: "煙幕の勝負師", note: "洞吹さん 何を混ぜたんだろう ……もう考えさせられてる" },
    { id: "steve", ring: "低温の研究家", note: "スティーブさんなら 低い熱でチョコの甘さを引き出せそうだ" },
    { id: "volk", ring: "鉄の煙", note: "ヴォルクさんは手がぶれない 二度目の調整も強そうだ" },
    { id: "hajime", ring: "A県を背負う職人", note: "……呼ばれた 息を吐こう よし 俺の番だ" },
  ],
  4: [
    { id: "naru", ring: "孤高の探求者", note: "なるとまた同じ舞台だ あの甘さ 今日はどう来るかな" },
    { id: "master_hookah", ring: "龍々水煙館の宗師", note: "王さん 客席を見てる もう吸う人の息を見てるのか" },
    { id: "sheikh", ring: "世界王者", note: "あれだけ歓声が上がっても 王者は自分の間で歩くんだな" },
    { id: "hajime", ring: "日本を背負う職人", note: "ここまで来た 俺の一台 吸ってもらおう" },
  ],
});

// ミント2gが課題の旧セーブでだけ、ライバルの入場時に思い浮かべる香りを変える。
const MINT_NOTES = Object.freeze({
  naru: "なるさんなら ミントの清涼感をどこまで引き出すだろう",
  adam: "ダブルアップルにミントか 俺ならどっちを立てるだろう",
  minto: "甘い煙であれだけ評判の人だ 清涼感をどう使うんだろう",
});

const NAME = { master_hookah: "王 煙楼" };

// 入場だけの補正。クラウドは原画の頭の高さをあげはに合わせる（35.5% / 23%）。
// 下を支点に拡大すると頭が画面外へ出るので、この絵だけ上を固定する。
const ENTRY_FRAMING = Object.freeze({
  ageha: { fade: 12 },
  kumicho: { fade: 12 },
  kuraudo: { fade: 12, zoom: 1.54, origin: "top" },
  hajime: { fade: 12 },
});

// 第1章の自分の番では、前夜の過ごし方を思い返す。未選択なら通常のカードを使う。
export const CH1_EVE_NOTES = Object.freeze({
  practice: "昨日は最後まで通せた 今日もあの手順でいこう",
  talk_sumi: "俺が決められるのは 出す煙だ よし 作ろう",
  sleep_early: "よく寝た 手も軽い よし 行ける",
  drill: "昨日何度もやったところだ 一つずついこう",
});

// 透過原画が届いた層だけ文字と置き換える。通信中や欠番でも名乗りは読める。
function ticketImage(name) {
  return el("img", {
    src: `img/ui/tournament-show/entry-${name}.webp`, alt: "", draggable: "false",
    onload: e => e.currentTarget.parentElement?.classList.add("printed"),
    onerror: e => e.currentTarget.remove(),
  });
}

function entryTag(number) {
  const folio = String(number).padStart(2, "0");
  return el("span.ent-tag", [
    el("span.ent-tag-label", { text: "エントリーナンバー" }),
    ticketImage("caption"),
    el("b.ent-number", [folio, number <= 4 ? ticketImage(`number-${folio}`) : null]),
  ]);
}

// 会話のSKIP中も、名乗りは自動では飛ばさない。タップした1枚だけを送る。
// 初対面のカットイン（vn/intro.js）や入場後のVSには入力を持ち越さない。
function holdEntryCard(card) {
  const duration = 2800;
  if (!document.body.classList.contains("vn-skip")) return sleep(duration);
  return new Promise(resolve => {
    const timer = setTimeout(finish, duration);
    function finish() {
      clearTimeout(timer);
      card.removeEventListener("click", finish);
      card.style.pointerEvents = "";
      resolve();
    }
    card.style.pointerEvents = "auto";
    card.addEventListener("click", finish);
  });
}

/** cards を順に1枚ずつ出す。chapter を渡すと ENTRANCE_CARDS の章のカードを使う。heroNote ははじめのカードの一言を差し替える。 */
export async function playEntrance(chapterOrCards, { auto = Boolean(window.__remake?.craftTest?.auto || vnTest.turbo), heroNote = null } = {}) {
  const styles = tournamentStylesReady();
  if (styles) await styles;
  const cards = Array.isArray(chapterOrCards) ? chapterOrCards
    : chapterOrCards === 1 && state.flags?._legacy_mint_tournament
      ? ENTRANCE_CARDS[1].map(card => MINT_NOTES[card.id] ? { ...card, note: MINT_NOTES[card.id] } : card)
      : ENTRANCE_CARDS[chapterOrCards];
  if (!cards?.length || !layers?.fx) return;
  const chapter = Array.isArray(chapterOrCards) ? null : chapterOrCards;
  const calls = auto ? null : createEntryCalls(cards.map(c => c.face || c.id));
  if (chapter && !auto && ["full", "calm"].includes(showMode())) void preloadVersusAudio(chapter, { rushOnly: true });
  const host = el("div.entrance");
  // 初対面の既読や台詞を動かさず、設定で選ばれた人物絵・背景だけを再利用する。
  const tags = cards.map((_, index) => entryTag(index + 1));
  const cast = cards.map(c => introSources(c.face || c.id));
  const ready = cast.map(({ p, background }, index) => Promise.all([
    index === 0 && calls?.ready,
    p && imageReady(p.src), background && imageReady(background),
  ]));
  // 舞台の光（TSH12）。
  stageLights(host, { beams: 4, dust: 16 });
  layers.fx.append(host);
  try {
    for (const [index, c] of cards.entries()) {
      const me = c.id === "hajime";
      const { p, art, background, graphic } = cast[index];
      const framing = graphic && ENTRY_FRAMING[c.face || c.id];
      await ready[index];
      if (!host.isConnected) return;
      const card = el(`div.ent-card${me ? ".me" : ""}`, { dataset: { art: graphic ? "graphic" : "classic" } }, [
        background ? el("img.ent-backdrop", { src: background, alt: "", onerror: e => e.currentTarget.remove() }) : null,
        p ? el("img.ent-portrait", {
          src: p.src, alt: "", onerror: e => e.currentTarget.remove(),
          class: framing && "ent-framed",
          style: framing && {
            "--entry-size": framing.zoom || 1,
            "--entry-fade": `${framing.fade}%`,
            "--entry-origin": framing.origin || "bottom",
          },
        }) : null,
        tags[index],
        el("div.ent-meta", [
          el("div.ent-ring", { text: c.ring }),
          el("div.ent-name", { text: me ? "はじめ" : (NAME[c.id] || realName(c.face || c.id)) }),
          el("div.ent-note", [el("small.ent-speaker", { text: "はじめ" }), el("span", { text: `（${me && heroNote ? heroNote : c.note}）` })]),
        ]),
      ]);
      if (framing) card.dataset.frame = c.face || c.id;
      if (art?.color) card.style.setProperty("--entry-ink", art.color);
      host.querySelector(".ent-card")?.remove();
      host.append(card);
      await sleep(30);
      card.classList.add("in");
      me ? SE.fanfare() : SE.select();
      calls?.play(index, card);
      await (auto ? sleep(80) : holdEntryCard(card));
      calls?.stop();
    }
    // 名乗りと前夜の一言を最後まで見せてから、同じ出場者で一枚の対戦画面にする。
    if (!auto && cards.length === 4 && host.isConnected) {
      const ids = cards.map(c => c.face || c.id);
      // 最後に登場した主人公を左上に置き、ライバルは入場順のまま。
      await playBattleVersus([ids.at(-1), ...ids.slice(0, -1)], host, chapter);
    }
  } finally {
    calls?.stop();
    host.remove();
  }
}
