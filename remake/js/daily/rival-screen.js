// 一台勝負。対戦の申し込みと開票だけを担当し、投票・報酬・保存はやり直さない。
import { el } from "../core/util.js";
import { DB, realName, faceIconUrl } from "../core/data.js";
import { SE } from "../core/audio.js";
import { BATTLE_ROSTER } from "../core/battle-roster.js";
import { fxMode } from "../craft/fx.js";
import { HEADS } from "../chapters/battle-versus.js";
import { characterCrest, graphicIntro } from "../vn/intro-graphic.js";
import { rivalPlan } from "./rival-judging.js";
import { rivalTaunt } from "./rival-lines.js";
import { rivalRecord, rivalReward } from "./rival-record.js";

const nameOf = who => who === "dr_charcoal" ? "博士の記録" : realName(who);
const picture = (src, cls) => el("img." + cls, { src, alt: "", draggable: false, onerror: e => e.currentTarget.remove() });
const button = (text, test, onclick, primary = false) => el("button.rb-button" + (primary ? ".primary" : ""),
  { text, type: "button", dataset: { test }, onclick });
const recordLabel = record => record.wins + "勝 " + record.losses + "敗";
const summary = (title, note) => el("header.rb-heading", [el("h2", title), el("small", note)]);
const footer = (...actions) => el("footer.rb-footer", actions);

// トップレイヤーの間は背後の地図・制作へキーを渡さない。読み込みで所有者を失ったら閉じる。
function openSheet(test, label, valid, render) {
  return new Promise(resolve => {
    const dialog = el("dialog.rb-sheet", { "aria-label": label, dataset: { test } });
    let closed = false;
    const close = (value = null) => {
      if (closed) return;
      closed = true;
      clearInterval(watch);
      if (dialog.open) dialog.close();
      dialog.remove();
      resolve(value);
    };
    const watch = setInterval(() => { if (!dialog.isConnected || !valid()) close(); }, 250);
    dialog.addEventListener("cancel", event => { event.preventDefault(); close(); });
    dialog.addEventListener("keydown", event => {
      event.stopPropagation();
      if (!["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(event.key)) return;
      const buttons = [...dialog.querySelectorAll("button:enabled")];
      if (!buttons.length) return;
      event.preventDefault();
      const direction = ["ArrowLeft", "ArrowUp"].includes(event.key) ? -1 : 1;
      buttons[(buttons.indexOf(document.activeElement) + direction + buttons.length) % buttons.length].focus();
    });
    document.body.append(dialog);
    dialog.showModal();
    render(dialog, close);
  });
}

function poster(who) {
  const [x, y, h] = HEADS[who];
  const img = picture(graphicIntro(who, "vertical-poster").portrait, "rb-portrait");
  Object.assign(img.style, { width: (10000 / h) + "%", left: (-100 * x / h) + "%", top: (-100 * y / h) + "%" });
  return el("div.rb-poster", [
    picture(characterCrest(who), "rb-crest"), el("div.rb-head", [img]),
    el("b", nameOf(who)),
  ]);
}

function guestRow(guest, result = null) {
  return el("div.rb-guest", [
    picture(guest.image, "rb-face"),
    el("div", [el("small", guest.name), el("b", guest.preference)]),
    result,
  ]);
}

function showBook(dialog, s, back) {
  const entries = BATTLE_ROSTER.filter(id => rivalRecord(s, id).played);
  const won = entries.filter(id => rivalRecord(s, id).wins).length;
  dialog.replaceChildren(summary("一台勝負の戦績", "勝った相手　" + won + " / " + BATTLE_ROSTER.length),
    el("section.rb-scroll.rb-book", [
      entries.length ? null : el("p", "まだ勝負の記録はない。最初の一台を作ろう。"),
      ...entries.map(id => {
        const record = rivalRecord(s, id), last = record.last;
        const mix = Object.entries(last?.mix || {}).map(([key, grams]) => {
          const leaf = DB.flavorById[key];
          return (leaf?.short_name || leaf?.name || key) + " " + Number(grams.toFixed(1)) + "g";
        });
        return el("article", [
          el("h3", [picture(characterCrest(id), "rb-emblem"), nameOf(id), el("strong", recordLabel(record))]),
          last && el("small", "前回　第" + last.chapter + "章 DAY " + last.day + "　" +
            (last.failed ? "未完成" : last.mine + " 対 " + last.rival)),
          mix.length ? el("p", mix.join("　")) : null,
        ]);
      }),
    ]), footer(button("戻る", "rival-book-back", back, true)));
  dialog.querySelector("button").focus({ preventScroll: true });
}

export function chooseRivalBattle(s, choices, valid, seen) {
  return openSheet("rival-invite", "一台勝負の申し込み", valid, (dialog, close) => {
    const exit = () => { SE.cancel(); close(); };
    function list() {
      dialog.replaceChildren(summary("誰に挑む？", "一台勝負"),
        el("section.rb-scroll.rb-choices", choices.map(entry => {
          const who = entry.charId;
          const row = button("", "rival-pick-" + who, () => { SE.select(); invite(entry); });
          row.append(picture(faceIconUrl(who, s), "rb-face"), el("b", nameOf(who)),
            el("small", entry.enabled ? recordLabel(rivalRecord(s, who)) : entry.reason));
          return row;
        })), footer(button("やめる", "vt-battle-cancel", exit)));
      dialog.querySelector("button").focus();
    }
    function invite(entry) {
      const who = entry.charId, plan = rivalPlan(who, s);
      if (!plan) { close(); return; }
      if (entry.enabled) seen(who);
      const record = rivalRecord(s, who);
      const reward = rivalReward(s, who);
      const rules = s.chapter >= 5 ? "勝っても何度でも挑める" : "負けたらすぐ再挑戦。勝った相手とは次章から";
      const prize = [
        reward.base ? (reward.base === 10 ? "勝利で経験値を少し獲得" : "勝利で経験値を獲得") : "",
        reward.lesson ? "心得の盤「" + reward.lesson + "」の勝利条件を達成" : "",
      ].filter(Boolean);
      const book = button("戦績", "rival-book", () => showBook(dialog, s, () => invite(entry)));
      const go = button("挑む", "vt-battle-go", () => { SE.select(); close(who); }, true);
      go.disabled = !entry.enabled;
      dialog.replaceChildren(
        summary("一台勝負", record.played ? recordLabel(record) : "初対戦"),
        el("section.rb-scroll.rb-invite", [
          el("div.rb-match", [poster("hajime"), poster(who), el("i.rb-vs", "VS")]),
          el("div.rb-taunt", [el("b", plan.style), el("p", "「" + rivalTaunt(who, s) + "」")]),
          el("div.rb-guests", [
            el("h3", [el("span", "今日の常連"), el("strong", "2票で勝利")]),
            ...plan.guests.map(guest => guestRow(guest)),
            el("p", "出来ばえ50％ ＋ 好み50％　同点の票ははじめへ"),
          ]),
          el("div.rb-cost", [
            el("b", entry.enabled ? "無料　時間・体力・手持ちの葉はそのまま" : entry.reason),
            el("p", entry.enabled ? rules : "ほかの相手の戦績も確認できる"),
            ...(entry.enabled ? prize.map(text => el("p.rb-prize", text)) : []),
          ]),
        ]),
        footer(button(choices.length > 1 ? "戻る" : "やめる", "vt-battle-cancel", choices.length > 1 ? list : exit), book, entry.enabled ? go : null),
      );
      (entry.enabled ? go : book).focus({ preventScroll: true });
    }
    if (choices.length === 1) invite(choices[0]);
    else list();
  });
}

// 左右の顔を交互に送ってから、計算済みの一票に止める。演出中に再抽選はしない。
function ballot(guest, who, s) {
  const mine = guest.winner === "hajime";
  const verdict = el("div.rb-ballot", [
    el("span.rb-wake", ["開票待ち"]),
    el("span.rb-spin", ["hajime", who, "hajime"].map(id => picture(faceIconUrl(id, s), "rb-face"))),
    picture(faceIconUrl(guest.winner, s), "rb-stop"),
    el("strong", nameOf(guest.winner) + "に一票"),
    el("small", guest.mine + " 対 " + guest.rival),
  ]);
  const row = el("article.rb-vote", { dataset: { side: mine ? "mine" : "other", phase: "wait" } },
    [guestRow(guest, verdict), el("p", guest.line)]);
  return row;
}

export async function showRivalResult(s, who, cs, match, reward, current) {
  const mode = fxMode();
  const { servingModel } = await import("../looks/vertical/craft/serve.js");
  if (!current()) return;
  const won = match.result === "win";
  const turn = rivalRecord(s, who);
  const trophy = [reward.earned ? "経験値 ＋" + reward.earned : "",
    reward.lesson ? "心得の盤「" + reward.lesson + "」の勝利条件を達成" : ""].filter(Boolean);
  const caption = match.failed ? "未完成" : won ? "はじめの勝ち" : nameOf(who) + "の勝ち";
  return openSheet("rival-result", "一台勝負の結果", current, (dialog, close) => {
    const rows = match.failed ? [] : match.judges.map(j => ballot(j, who, s));
    const title = summary("常連の投票", "一台勝負");
    const tally = el("b.rb-tally", { "aria-live": "polite", text: "0 – 0" });
    const side = (id, model) => el("div.rb-side", [el("div.rb-cup", [model]), el("b", nameOf(id))]);
    const reveal = el("div.rb-outcome", { "aria-live": "polite" });
    const next = button("開票をスキップ", "rival-result-next", () => {
      if (!done) finish();
      else { SE.select(); close(); }
    }, true);
    const other = servingModel({ equip: { bowl: "silicone_bowl", hms: "lotos_hagal" } }, "stand_stainless");
    dialog.replaceChildren(title,
      el("section.rb-scroll.rb-result", [
        el("div.rb-duo", [side("hajime", match.failed ? el("span", "未完成") : servingModel(cs)), tally, side(who, other)]),
        ...rows, reveal,
      ]), footer(next));
    next.focus({ preventScroll: true });
    let done = false, timer, mine = 0;
    function finish() {
      clearTimeout(timer);
      if (done || !dialog.isConnected) return;
      done = true;
      rows.forEach(row => { row.dataset.phase = "final"; });
      tally.textContent = match.failed ? "–" : match.mine + " – " + match.rival;
      title.replaceChildren(el("h2", caption), el("small", recordLabel(turn)));
      reveal.replaceChildren(
        el("b", won ? (turn.wins === 1 ? "初勝利" : "勝利") : "すぐに再挑戦できる"),
        ...(won ? trophy : [match.advice]).map(text => el("p", text)));
      next.textContent = "次へ";
      dialog.dataset.outcome = match.result;
      if (won && mode !== "off") SE.perfect();
    }
    function count(index) {
      if (done || !dialog.isConnected) return;
      if (index >= rows.length) { finish(); return; }
      const row = rows[index];
      row.dataset.phase = "spinning";
      SE.tick();
      timer = setTimeout(() => {
        if (!dialog.isConnected || done) return;
        row.dataset.phase = "final";
        if (match.judges[index].winner === "hajime") mine++;
        tally.textContent = mine + " – " + (index + 1 - mine);
        SE.stamp();
        timer = setTimeout(() => count(index + 1), 620);
      }, index === 2 && mine === 1 ? 1250 : 760);
    }
    if (mode === "full" && rows.length) timer = setTimeout(() => count(0), 420);
    else finish();
  });
}
