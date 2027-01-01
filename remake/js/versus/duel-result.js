// 対戦モードの開票。名札・票・一台の比較は常に同じ席順。両端末で同じ側に同じ色を出す。
import { el } from "../core/util.js";
import { coinReward } from "./coins.js";
import { DB, bgUrl } from "../core/data.js";
import { balanceParts } from "./duel-panel.js";
import { feelMark, judgeDialog, openBalanceSheet } from "./judges.js";
import { kitArt } from "./equipment.js";
import { characterCrest } from "../vn/intro-graphic.js";
import { portraitStillUrl } from "../looks/vertical/stills.js";
import { flavorPackageArt } from "../daily/shop-product-art.js";
import { fighterArt, mirrorFighter } from "./cast.js";
import { victoryMark } from "./victory-mark.js";
import { seriesWinner } from "./duel-series.js";
import { resultTalk } from "./duel-talk.js";
import { flavorEdge, qualityOf, voteGaps } from "./duel-rules.js";
import { drawCenter, drawLabel } from "../core/judge-preferences.js";
import { failureHint, lossHint } from "./feedback.js";
import { openChallenge } from "./ghost.js";
import { canPracticeVote, openVotePractice } from "./vote-practice.js";
import { expressionArt } from "./duel-portraits.js";
import { judgePortrait } from "./guests.js";
import { withDuelPortraits } from "./duel-judge-art.js";
import { GENRES } from "../core/flavor-genres.js";
import { FIGHTER_NAMES as names, FINAL, FLAVORS, LEAF_TASTES, RIVALS, duelStage, favoriteTaste, shortFlavor } from "./rules.js";

const seat = i => i === null ? "見送り" : (i + 1) + "P";
const number = n => n == null ? "─" : String(Math.round(n * 10) / 10);

// 同じ技術点で三票が揃っても、聞こえてくる声は一人ずつ違う。
// 決め手は通信で届いた理由そのまま。好物や内訳を台詞から明かさない。
// ここに書くのはストーリーにも出る十二人の声。対戦だけに来る常連は、同じ順番で自分の声（regulars.js の lines）を持つ。
const decisions = {
  "甲乙つけがたい": {
    label: "同点",
    path: "M3 6h18v4H3zm0 8h18v4H3z",
    lines: {
      "ブロンドマン": "どっちも至高だ",
      "自称オーナーと仲良い": "なるの友達でも 決められない",
      "グラム警察": "差はゼロです",
      "ひとり応援団": "二人に拍手！",
      "あげはのギャル友": "まだ決まんない…",
      "充電2%": "二台とも撮った",
      "未認可フレーバー警察": "両方 認可済みか？",
      "読書のふり": "どっちも捨て難い",
      "野煙先輩": "…多少はね？",
      "みんと狂": "どっちも推せる",
      "ダークウーメン": "決め手に欠けるね",
      "週14通い": "また明日 決めます",
    },
  },
  "一台を仕上げた": {
    label: "完成",
    path: "M1 12l4-4 5 5L20 3l4 4-14 14z",
    lines: {
      "ブロンドマン": "ブロンド 輝いた！",
      "自称オーナーと仲良い": "なるの店で 一服だ",
      "グラム警察": "一台 確認！",
      "ひとり応援団": "よくやったー！",
      "あげはのギャル友": "今度は迷わない",
      "充電2%": "撮影 間に合った",
      "未認可フレーバー警察": "認可 確認した",
      "読書のふり": "あ できてる",
      "野煙先輩": "いいゾ〜これ",
      "みんと狂": "みんとちゃんに届け",
      "ダークウーメン": "いい煙ね",
      "週14通い": "今日の二回目に ぴったり",
    },
  },
  "どちらも提供できず": {
    label: "未提供",
    path: "M2 5l3-3 7 7 7-7 3 3-7 7 7 7-3 3-7-7-7 7-3-3 7-7z",
    lines: {
      "ブロンドマン": "ブロンド まだかな",
      "自称オーナーと仲良い": "仲良しでも 待てるさ",
      "グラム警察": "提供 ゼロ台か…",
      "ひとり応援団": "二人とも次だ！",
      "あげはのギャル友": "あれ 両方？",
      "充電2%": "充電してくるね",
      "未認可フレーバー警察": "どっちも 未確認だ",
      "読書のふり": "続き 読んでるね",
      "野煙先輩": "ファッ!? 炭は？",
      "みんと狂": "みんとちゃん 待ってる",
      "ダークウーメン": "煙 待ってるわ",
      "週14通い": "次の回まで 待ちます",
    },
  },
  "技術点が上": {
    label: "技術",
    path: "M12 1c1 5-5 6-4 12-2-1-2-3-2-4C0 17 6 23 12 23s12-7 6-16q0 3-2 4c1-4-1-8-4-10Zm0 12c0 3-4 4-3 7q3 3 6 0 1-3-3-7Z",
    lines: {
      "ブロンドマン": "この腕 まぶしいね",
      "自称オーナーと仲良い": "なるの見る目は確かだ",
      "グラム警察": "腕前 異常なし",
      "ひとり応援団": "ブラボーッ！",
      "あげはのギャル友": "腕で決めた！",
      "充電2%": "手元 撮らせて！",
      "未認可フレーバー警察": "この腕は 確かだ",
      "読書のふり": "本 閉じちゃった",
      "野煙先輩": "やりますねぇ",
      "みんと狂": "その腕 推せる",
      "ダークウーメン": "見事な腕ね",
      "週14通い": "通う価値 あります",
    },
  },
  "味が好みに近い": {
    label: "味",
    path: "M2 20C6 12 11 10 16 7Q10 9 6 13C5 3 17 5 22 1c0 16-7 19-14 16l-4 5Z",
    lines: {
      "ブロンドマン": "ブロンドに合う味",
      "自称オーナーと仲良い": "口の中 すっきり",
      "グラム警察": "この味は要記録",
      "ひとり応援団": "この味に一票だ！",
      "あげはのギャル友": "味なら即決！",
      "充電2%": "この味 メモった",
      "未認可フレーバー警察": "この味 認可済み",
      "読書のふり": "余韻に浸ってます",
      "野煙先輩": "王道を往く味だ",
      "みんと狂": "この味 尊い",
      "ダークウーメン": "この濃さ いいね",
      "週14通い": "次の回も この味で",
    },
  },
  "吸い感が好みに近い": {
    label: "吸い感",
    path: "M2 11h12a5 5 0 1 0-5-6l3 .6A2 2 0 1 1 14 8H4Zm0 5h15a2 2 0 1 1-2 2.4l-3 .6a5 5 0 1 0 5-6H4Zm0 5h7l1-3H4Z",
    lines: {
      "ブロンドマン": "至高のひと吸い！",
      "自称オーナーと仲良い": "風が吹いたな",
      "グラム警察": "吸い心地 良好",
      "ひとり応援団": "声が出るぞーっ！",
      "あげはのギャル友": "吸ったら決まった",
      "充電2%": "ひと吸いで充電！",
      "未認可フレーバー警察": "吸い心地も 問題なし",
      "読書のふり": "読書のお供にぜひ",
      "野煙先輩": "煙 白スギィ！",
      "みんと狂": "尊いひと吸い",
      "ダークウーメン": "じっくり吸えるね",
      "週14通い": "もう一回だけ……",
    },
  },
};

function comment(slip, guest, reason) {
  const decision = decisions[reason];
  const line = decision?.lines[guest.alias] ?? guest.lines?.[Object.keys(decisions).indexOf(reason)];
  if (!line) return slip.append(el("strong", reason));
  slip.append(el("strong", line), el("i", { title: reason, "aria-label": reason, role: "img" }, [
    el("div", { html: `<svg viewBox="0 0 24 24"><path d="${decision.path}" fill="currentColor" fill-rule="evenodd"/></svg>` }),
    decision.label,
  ]));
}

// 内訳は開いた時だけ組み立てる。合計は開票した点数をそのまま使う。
function balanceTable(parts, marks) {
  const items = [["均等配分", "symmetry"], ["フルーティ", "fruit"], ["吸い感", "draw"], ["技術点の1割", "technique"]];
  const row = (label, values, unit = "点") => el("tr", [
    el("td", values[0] + unit), el("th", { scope: "row" }, label), el("td", values[1] + unit),
  ]);
  return el("table.sv-dr-breakdown", [
    el("thead", [el("tr", ["1P", parts ? "採点項目" : "確定結果", "2P"].map(text => el("th", { scope: "col" }, text)))]),
    parts && el("tbody", [
      ...items.map(([label, key]) => row(label, parts.map(p => number(p[key])))),
      row("味の減点", parts.map(p => p.penalty ? "−" + p.penalty : "0"), "%"),
      row("吸い感の倍率", parts.map(p => p.preferred ? "×1" : "×0.5"), ""),
    ]),
    el("tfoot", [row("特別採点", marks)]),
  ]);
}

// 作業台の順に、左右のゲージの間で工程を示す。
const steps = {
  water: ["水入れ（参考）", "M12 1C9 6 4 10 4 15a8 8 0 0 0 16 0C20 10 15 6 12 1Zm-5 13h2q0 4 4 4v2q-6 0-6-6Z"],
  quality: ["完成品質", "M12 1 15 8 23 9 17 15 18 23 12 19 6 23 7 15 1 9 9 8z"],
  holes: ["穴あけ", "M2 12a10 10 0 1 1 20 0 10 10 0 1 1-20 0Zm6-6v3h3V6zm6 0v3h3V6zm-9 5v3h3v-3zm6 0v3h3v-3zm6 0v3h3v-3zm-9 5v3h3v-3zm6 0v3h3v-3z"],
  heat: ["炭焼き", decisions["技術点が上"].path],
  steam: ["雑念回避", "M10 3h4v4h-4zM3 10h4v4H3zm14 0h4v4h-4zM6 21l6-12 6 12-6-3z"],
  pull: ["吸い出し", decisions["吸い感が好みに近い"].path],
};

// 末尾の「ド」「ル」だけを次の行に残さず、狭い時は器の種類の前で折る。
function kitName(id) {
  return DB.equipById[id].name.split(/(?=リッド$|ハガル$|ボウル$)/).map(part => el("span", part));
}

// 記念カードと同じく、一覧の箱を押した時だけ大きく見せる。
function inspectBlend(id, grams) {
  const name = FLAVORS[id];
  judgeDialog(name + "の配合", [
    el("header", [el("h2", "配合"), el("div.sv-dr-genres", LEAF_TASTES[id].map(key => {
      const { icon, color, name } = GENRES[key];
      return el("span", { style: { color }, html: `<svg aria-hidden="true" viewBox="0 0 24 24">${icon}</svg>${name}` });
    }))]),
    el("div.sv-dr-package", [
      flavorPackageArt(id, 1, { unit: "em", fallback: () => el("i") }),
      el("b", name),
      el("div", grams.map((g, i) => el("span", [seat(i), el("strong", typeof g === "number" ? g + "g" : g)]))),
    ]),
  ]);
}

// 両席の順序、色、技術点は切り替えても不変。配合は12g、工程は100点を満量にする。
function recipes(entries, players, sound, hiddenMix) {
  const row = (title, cells, { leaf, step, feel, kit } = {}) => {
    function cell(i) {
      const value = cells[i];
      const amount = Number.isFinite(value) ? value / (leaf ? 12 : 100) : null;
      const label = leaf && typeof value === "number" ? value ? value + "g" : "─" : step ? number(value) : value;
      const best = step && cells.every(Number.isFinite) && Number(label) > Number(number(cells[1 - i]));
      return el("td", { dataset: { seat: i }, class: best ? "best" : "" }, [
        kit && el("span.sv-dr-kit", [kitArt(entries[i].equipment)]),
        feel && value !== "─" && Number.isFinite(entries[i].forecast)
          && el("small.sv-dr-forecast", "予想 " + drawLabel(entries[i].forecast)),
        el("span", label),
        feel && value !== "─" && feelMark(value, entries[i].resistance),
        amount !== null && (!leaf || value > 0) && el("i", {
          "aria-hidden": "true", style: { "--amount": amount },
        }),
      ]);
    }
    const art = leaf && flavorPackageArt(leaf, 1.85, { unit: "em", fallback: () => document.createDocumentFragment() });
    const mark = step && el("span", { "aria-hidden": "true",
      html: `<svg viewBox="0 0 24 24"><path d="${step}" fill-rule="evenodd" fill="currentColor"/></svg>` });
    const heading = leaf ? el("button.sv-dr-inspect", {
      type: "button", "aria-haspopup": "dialog", "aria-label": FLAVORS[leaf] + "の配合を拡大",
      onclick: () => { sound("cursor"); inspectBlend(leaf, cells); },
    }, [art, title]) : [mark, title];
    return el("tr", [cell(0), el("th", { scope: "row" }, heading), cell(1)]);
  }
  // 非公開の葉は行も作らない。自分と同じ葉のグラム数・拡大表示・味の補正からも漏らさない。
  const flavors = [...new Set(entries.flatMap(e => Object.keys(e.mix ?? {})))];
  const density = flavors.length <= 2 ? "few short" : flavors.length <= 4 ? "few" : flavors.length >= 8 ? "many" : "";
  return el("table", { "aria-label": "1Pと2Pの一台を比較" }, [
    el("tbody.sv-dr-scores", [
      row("技術点", entries.map(e => e.failed ? "失敗" : [e.score.toFixed(1) + "点",
        e.boost && el("small.sv-dr-boost", "加点＋" + number(e.boost) + "込み")])),
    ]),
    el("tbody.sv-dr-blend", { class: density }, [
      row("吸い感", entries.map(e => e.feel ?? "─"), { feel: true }),
      row("味の補正", entries.map((entry, i) => {
        if (!entry.mix) return hiddenMix;
        if (entry.failed) return "─";
        const edge = flavorEdge(players[i].character, entry.mix);
        return (edge > 0 ? "+" : "") + number(edge) + "点";
      })),
      ...flavors.map(id => row(shortFlavor(id), entries.map(e => e.mix ? e.mix[id] ?? 0 : hiddenMix), { leaf: id })),
    ]),
    el("tbody.sv-dr-work", { hidden: true }, [
      ...Object.entries(steps).map(([id, [name, step]]) => row(name, entries.map(e => id === "quality" ? e.quality : e.steps[id]), { step })),
      row("ハガル", entries.map(e => kitName(e.equipment.bowl)), { kit: true }),
      row("熱管理器", entries.map(e => kitName(e.equipment.hms))),
    ]),
  ]);
}

// 勝敗の発表でだけ、入場時の立ち絵から勝敗に合わせた表情に切り替える。
const reactions = {
  hajime: ["excited", "sad"], naru: ["excited", "sad"], ageha: ["smile", "sad"],
  sumi: ["smile", "thinking"],
  samechan: ["excited", "surprise"], mashiro: ["smile", "sad"], ayatori: ["smug", "wild"],
  kumicho: ["smug", "sad"], rio: ["smile", "shock"], hiyori: ["smile", "sad"],
  adam: ["smile", "surprise"], minto: ["wink", "sad"], kuraudo: ["smile", "sad"], dr_charcoal: ["evil", "surprise"],
};

function reaction(character, won, side) {
  const face = reactions[character]?.[won ? 0 : 1];
  const art = expressionArt(character, face, ".sv-dr-reaction");
  if (art && mirrorFighter(character, side)) art.classList.add("vd-mirror");
  return art;
}

// 読み上げと登場は勝者から。左右は得票・表情と同じ席のまま。
function exchange(players, winner, splitVote, fast) {
  const seats = [winner, 1 - winner];
  const [first, second] = seats.map(i => players[i].character);
  const lines = resultTalk(first, second, splitVote);
  if (!lines) return null;
  return el("div.sv-dr-talk", seats.map((i, index) => {
    const bubble = el("p", {
      dataset: { seat: i }, role: "group", "aria-label": names[players[i].character], text: lines[index],
    });
    if (!fast) bubble.animate?.([{ opacity: 0, transform: "translateY(-4px)" }, { opacity: 1, transform: "none" }],
      { delay: index * 550, duration: 180, easing: "ease-out", fill: "backwards" });
    return bubble;
  }));
}

export function roundLabel(series) {
  return series.shops.length === 3 ? "最終戦" : "第" + series.shops.length + "戦";
}

// 各店の得票とマッチの勝ち数を別に置く。開票が終わるまでは前の店までの印だけ。
export function matchScore(series, pending = null) {
  const wins = series.wins.map((n, i) => n - Number(pending === i));
  const champion = pending === null ? seriesWinner(series) : null;
  const label = champion !== null ? seat(champion) + " 総合勝利" : roundLabel(series);
  const plate = i => el("span", { dataset: { seat: i } }, [
    el("b", seat(i)), el("strong", wins[i] + "勝"),
    ...[0, 1].map(n => el("i", { "aria-hidden": "true", class: n < wins[i] && "lit" })),
  ]);
  return el("div.vd-score", { class: champion !== null && "decided", role: "status" }, [plate(0), el("b", label), plate(1)]);
}

// 一店ごとの票を両端に残し、左右の席と勝った店を結び付ける。
function scorecard(series) {
  return el("ol.sv-dr-record", { "aria-label": "3本勝負の戦績", hidden: true },
    series.rounds.map(({ winner, votes }, i) => {
      const shop = duelStage(series.shops[i]);
      const score = side => el("div", { dataset: { seat: side }, class: side === winner && "won" }, [
        el("strong", String(votes[side])), "票",
      ]);
      const rank = "第" + (i + 1) + "戦";
      return el("li", {
        style: { "--order": i },
        "aria-label": rank + "　" + shop.shop + "　" + votes[0] + "対" + votes[1] + "で" + seat(winner) + "の勝ち",
      }, [
        el("img", { src: bgUrl(shop.bg), alt: "" }),
        score(0),
        el("div.sv-dr-shop", [
          el("img", { src: characterCrest(shop.id), alt: "" }), el("small", rank), el("b", shop.shop),
        ]),
        score(1),
      ]);
    }));
}

// 勝った選手には本編の縦スチル。引き分けは予告の絵、敗北はストーリーの撃破絵。
const victoryStills = {
  naru: "cg_naru_last_chance",
  ageha: "cg_bond_ageha",
  adam: "cg_bond_adam",
  minto: "cg_minto_cheki",
  [FINAL.id]: "cg_ch5_shisha_9000",
};

// 大きな画像は「スチル」を開いた時だけ読み、未着でも開票と再戦は待たせない。
function stillButton(character, outcome, sound) {
  const source = outcome === "loss" ? `img/ui/versus/victory/${character}.webp`
    : outcome === "draw" && character !== FINAL.id ? `img/ui/versus/reel/${character}.webp`
    : portraitStillUrl(victoryStills[character]);
  const name = names[character];
  const trigger = el("button.sv-dr-still", {
    type: "button", "aria-haspopup": "dialog", "aria-label": name + "のスチルを見る",
  }, [el("span", "スチル")]);
  trigger.onclick = () => {
    sound("confirm");
    const message = el("p", { role: "status", text: "読み込み中…" });
    const photo = el("img", {
      alt: name, hidden: true,
      onload: () => { photo.hidden = false; message.remove(); },
      onerror: () => { message.textContent = "画像を読み込めませんでした"; },
    });
    const modal = el("dialog.sv-dr-photo", { "aria-label": name + "のスチル" }, [
      photo, message, el("button", { type: "button", autofocus: true, onclick: () => modal.close() },
        [el("b", name), el("span", "結果へ")]),
    ]);
    modal.addEventListener("close", () => { modal.remove(); sound("cursor"); }, { once: true });
    trigger.closest(".sv-duel-result").append(modal);
    modal.showModal();
    photo.src = source;
  };
  return trigger;
}

// 見送りと獲得済みの票を除く。相手の配合が非公開のときは、開票済みの理由だけを使う。
export function duelHint(rival, entries, players, side, votes, failure, concealed = false) {
  const mine = entries[side], other = entries[1 - side];
  if (mine.failed) return failureHint(failure);
  const missed = rival.judges.flatMap((guest, i) => votes[i].side === 1 - side ? [{ guest, vote: votes[i] }] : []);
  const support = missed.find(({ vote }) => vote.reason.startsWith("推しに"));
  const regular = missed.filter(row => row !== support && row.guest.id !== "balance");
  if (support && !regular.length) {
    return { cause: "ゴースト" + support.vote.reason, action: "別の2人の好みを狙ってみよう" };
  }
  // 半分先生は別の採点表。単独で決めた時と、100点中半分以上の差がついた時に取り上げる。
  const marks = missed.find(({ guest }) => guest.id === "balance")?.vote.marks;
  if (marks && (!regular.length || marks[1 - side] - marks[side] >= 50)) {
    const parts = balanceParts(mine);
    const action = parts.gap !== 0 || parts.penalty > 0 ? "果物だけの葉を2種類 6gずつにしよう"
      : !parts.preferred ? "吸い感を「普通」に合わせよう" : "工程の点を上げて差をつけよう";
    return { cause: "半分先生 " + marks[side] + "点 ／ 相手 " + marks[1 - side] + "点", action };
  }
  const center = e => ({ ...e, resistance: e.resistance ?? drawCenter(e.feel) });
  const a = center(mine), b = center(other);
  const edge = concealed ? 0 : flavorEdge(players[side].character, a.mix) - flavorEdge(players[1 - side].character, b.mix);
  const rows = regular.map(({ guest, vote }) => {
    if (concealed) {
      return { guest, taste: +(vote.reason === "味が好みに近い"), feel: +(vote.reason === "吸い感が好みに近い"),
        work: +(vote.reason === "技術点が上"), tasteLoss: 0 };
    }
    const { gaps, left } = voteGaps(guest, a, b, edge);
    return { guest, taste: -gaps[0][0], feel: -gaps[1][0], work: -gaps[2][0], tasteLoss: left.tasteLoss, liked: left.taste >= 0 };
  });
  // 同じ一台でも、ゴーストの加点だけで技術点の優劣が変わる。
  if (other.boost && other.score > mine.score && other.score - other.boost <= mine.score &&
      regular.every(({ vote }) => vote.reason === "技術点が上")) {
    return { cause: "ゴーストの技術点に＋" + number(other.boost), action: "仕上がりの点を少し上げよう" };
  }
  return lossHint(rows, { ...mine, steps: { ...mine.steps, quality: mine.quality } }, { ...other.steps, quality: other.quality });
}

export async function showDuelResult({ canSelect, players, entries, result, rival, side, sound, show, music, friend, series, stamps, roomEnded, ghost, failure, forecast, coins: gameCoins }) {
  const { votes, winner } = result;
  // 見送りも含め全員分を照合。総合成績の欄では個別の試合の満票を表示しない。
  const swept = winner === side && votes.length === rival.judges.length && votes.every(v => v.side === side);
  const totals = [0, 0];
  const units = players.map(() => document.createTextNode("票"));
  const counts = players.map(() => el("strong", "0"));
  const faces = players.map(({ character, name }, i) => el("div.sv-dr-player", { dataset: { seat: i, self: String(i === side) } }, [
    el("div.sv-dr-face", { dataset: { fighter: character } }, [fighterArt(character, i), el("div", [counts[i], units[i]])]),
    el("div.sv-dr-tag", [el("b", seat(i) + (i === side ? " あなた" : ghost ? " ゴースト" : friend ? " 相手" : " CPU")),
      friend || i === side ? el("span", names[character]) : null]),
    el("b.sv-dr-name", { class: [...name].length >= 10 && "long" }, [el("bdi", name)]),
  ]));
  // 画像を待たずに開票を始める。片方でも読めなければ二人とも元の絵を保つ。
  const portraits = winner === null ? [] : players.map((p, i) => reaction(p.character, i === winner, i));
  const ready = portraits.length && portraits.every(img => img?.decode)
    && Promise.all(portraits.map(img => img.decode())).then(() => true, () => false);
  const title = el("h1", { "aria-live": "polite", text: "開票" });
  const slips = withDuelPortraits(rival).judges.map(guest => el("li", [
    el("img", { src: judgePortrait(guest), alt: "" }),
    el("span", [el("b", guest.alias ?? guest.name)]),
  ]));
  const list = el("ol.sv-dr-votes", { "aria-live": "polite" }, slips);
  const conceal = ghost && (!ghost.reveal || seriesWinner(series) === null);
  // ゴーストの本気加点は総合点のみ。元の一台から完成品質を取り出す。
  const comparison = entries.map((entry, i) => ({
    ...entry, forecast: i === side ? forecast : undefined, quality: qualityOf(i === 1 && ghost ? ghost.entry : entry), mix: i === 1 && conceal ? null : entry.mix,
    boost: i === 1 && ghost ? entry.score - ghost.entry.score : undefined,
  }));
  const table = recipes(comparison,
    ghost ? [players[0], ghost] : players, sound, ghost?.reveal ? "決着後" : "非公開");
  const details = el("div.sv-dr-compare", { hidden: true, tabindex: "0" }, [table]);
  const skip = el("button.sv-go", { type: "button", text: "結果を見る", onclick: () => finish(true) });
  // 旧版の部屋への復帰時、過去の得票がなければ通常の投票画面を使う。
  const record = seriesWinner(series) !== null && series.rounds?.length === series.shops.length
    ? scorecard(series) : null;
  // 開票箱、葉の箱、炭、優勝杯。選択中の札に合わせてインクの色を反転する。
  const symbols = [
    "M3 12h5l-1-2H4L2 15h20l-2-5h-3l-1 2h4 M2 17h20v5H2z M7 6l8-4 3 6-4 5h-4z",
    "M3 5l9-3 9 3-9 3z M3 7l8 3v12l-8-3z M13 10l8-3v12l-8 3z",
    "M2 14h20l-4 7H6z M5 12L3 6l6-2 2 6z M13 10l2-7 6 2-2 7z",
    "M5 2h14v2h4v4a6 6 0 0 1-6 6h-1l-2 2v3h4v3H6v-3h4v-3l-2-2H7a6 6 0 0 1-6-6V4h4zM5 6H3v2q0 3 3 4zm14 0-1 6q3-1 3-4V6z",
  ];
  const labels = ["投票", "配合", "工程"];
  if (record) labels.push("戦績");
  const views = el("div.sv-dr-views", { role: "group", "aria-label": record ? "最後の一台と戦績" : "二人の一台を比べる", hidden: true },
    labels.map((text, i) => el("button", {
      type: "button", "aria-pressed": String(i === 0), onclick: () => { sound("cursor"); display(i); },
    }, [el("span", { "aria-hidden": "true", html: `<svg viewBox="0 0 24 24"><path d="${symbols[i]}" fill="currentColor"/></svg>` }), text])));
  if (canPracticeVote({ entries, friend, ghost, series })) {
    const practice = el("button.sv-dr-practice-open", {
      type: "button", "aria-haspopup": "dialog", "aria-label": "一票を取り返す練習",
      onclick() {
        sound("cursor");
        openVotePractice({ players, entries, rival, side, votes, sound, trigger: practice });
      },
    }, "練習");
    views.append(practice);
  }
  // 発行できるのは自分が提供した一台だけ。対戦相手や部屋の情報は渡さない。
  if (!entries[side].failed) views.append(el("button.vg-create", {
    type: "button", "aria-haspopup": "dialog", "aria-label": "挑戦状を作る",
    onclick: () => openChallenge(players[side], entries[side], rival.id, sound, canSelect),
  }, "挑戦状"));
  // 短い画面では、選択中の札をもう一度押して続きを読める。
  const more = el("small", { hidden: true });
  const atEnd = () => details.scrollTop + details.clientHeight >= details.scrollHeight - 1;
  const track = () => {
    more.hidden = details.scrollHeight <= details.clientHeight + 1;
    const text = atEnd() ? "先頭▲" : "続き▼";
    if (more.textContent !== text) more.textContent = text;
  };
  details.addEventListener("scroll", track, { passive: true });
  const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(track);
  observer?.observe(details);
  observer?.observe(table);
  function display(i) {
    const comparing = i === 1 || i === 2;
    const button = views.children[i];
    if (button.getAttribute("aria-pressed") === "true") {
      if (comparing && !more.hidden) {
        const step = details.clientHeight - table.tBodies[0].offsetHeight;
        // 最後の行が途中で切れても、次のページでその行を読み直せるように。
        const rows = table.tBodies[i].rows;
        const next = [...rows].find(row => row.offsetTop + row.offsetHeight > details.scrollTop + details.clientHeight);
        const top = next ? next.offsetTop - table.tBodies[0].offsetHeight : 0;
        details.scrollTop = atEnd() ? 0 : top > details.scrollTop ? top : details.scrollTop + step;
        track();
      }
      return;
    }
    if (comparing) button.append(more);
    else more.remove();
    labels.forEach((_, j) => views.children[j].setAttribute("aria-pressed", String(i === j)));
    list.hidden = i !== 0;
    details.hidden = !comparing;
    if (record) {
      const overall = i === 3;
      if (swept && overall !== screen.classList.contains("is-record")) {
        title.replaceChildren(victoryMark(overall ? "勝利" : "完全勝利"));
      }
      // 通算と、最後の一台の票数・配合を同じ見出しにしない。
      const heading = screen.querySelector(".vd-score > b");
      if (overall) heading.textContent = seat(winner) + " 総合勝利";
      else heading.replaceChildren(el("small", roundLabel(series)), rival.shop);
      record.hidden = !overall;
      screen.classList.toggle("is-record", overall);
      for (const [j, count] of counts.entries()) {
        count.textContent = overall ? series.wins[j] : totals[j];
        units[j].data = overall ? "勝" : "票";
      }
    }
    table.tBodies[1].hidden = i !== 1;
    table.tBodies[2].hidden = i !== 2;
    screen.classList.toggle("is-comparing", comparing);
    details.scrollTop = 0;
    track();
  }
  const footer = el("footer", { hidden: true });
  const strip = series && matchScore(series, winner);
  const screen = el("section.sv-duel-result", [
    strip, el("header", [...faces, title]), list, details, record, skip, views, footer,
  ]);
  // 結果の操作列に収め、開票中も二人の顔と票を空けておく。
  stamps.attach(screen);
  show(screen);
  skip.focus({ preventScroll: true });

  let timer, count = 0, leader = null;
  let resultUrl;
  function reveal() {
    const { side: pick, reason, marks } = votes[count];
    const slip = slips[count];
    const guest = rival.judges[count++];
    slip.dataset.seat = pick;
    // 同票の間は直前の首位を覚えておく。投票理由と開票の逆転は別。
    if (pick !== null) counts[pick].textContent = ++totals[pick];
    const leads = pick !== null && totals[pick] > totals[1 - pick];
    const comeback = leads && leader !== null && leader !== pick;
    if (leads) leader = pick;
    const unanimous = pick !== null && totals[pick] === votes.length;
    comment(slip, guest, reason);
    const flag = el("b", [comeback && el("em", "逆転"), unanimous && el("em", "満票"), seat(pick)]);
    slip.append(flag);
    // 特別審査員の採点も選手と同じ席順。票の入った側だけを帯で示す。
    if (marks) {
      slip.classList.add("is-scored");
      marks.forEach((points, i) => {
        const score = el("small", points + "点");
        if (i === pick) flag.append(score);
        else slip.append(el("div.sv-dr-mark", { dataset: { seat: i } }, [seat(i), score]));
      });
    }
    if (pick !== null && !screen.classList.contains("is-fast")) {
      counts[pick].animate?.([{ transform: "scale(1.32)" }, { transform: "scale(1)" }],
        { duration: 240, easing: "ease-out" });
      // 最後の票と勝敗の発表の間にも、直前の「同票」を残さない。
      title.textContent = totals[0] === totals[1] ? "同票" : "開票";
    }
  }
  function finish(fast) {
    if (skip.hidden) return;
    clearTimeout(timer);
    if (fast) screen.classList.add("is-fast");
    while (count < votes.length) reveal();
    if (winner !== null) {
      faces[winner].classList.add("is-winner");
      if (strip) strip.replaceWith(matchScore(series));
    }
    if (ready) ready.then(ok => {
      if (ok && screen.isConnected) portraits.forEach((img, i) => faces[i].querySelector(".vd-fighter").replaceWith(img));
    });
    const outcome = winner === null ? "draw" : winner === side ? "win" : "loss";
    // 票が揃う前に曲で勝敗を知らせない。スキップ時も同じ位置で切り替える。
    music(outcome === "win" ? "win" : "result");
    // 両者が提供したCPU戦の決着だけ。三本勝負の通算勝数を票差と取り違えない。
    if (!friend && !ghost && winner !== null && (!series || seriesWinner(series) === winner)
        && entries.every(entry => !entry.failed)) {
      const split = !series && totals[winner] === 2 && totals[1 - winner] === 1;
      const talk = exchange(players, winner, split, fast);
      if (talk) title.parentElement.append(talk);
    }
    title.replaceChildren(outcome === "draw" ? "引き分け" : outcome === "win" ? victoryMark(swept ? "完全勝利" : "勝利") : "敗北");
    title.classList.add("is-done", "is-" + outcome);
    if (gameCoins) {
      const reward = coinReward(gameCoins);
      reward.classList.add("sv-dr-coins");
      title.parentElement.append(reward);
    }
    if (outcome === "loss") {
      const hint = duelHint(rival, comparison, ghost ? [players[0], ghost] : players, side, votes, failure, conceal);
      title.parentElement.append(el("div.sv-dr-hint", { role: "status" }, [
        el("b", (record ? roundLabel(series) + "　" : "") + hint.cause), el("span", hint.action),
      ]));
    } else if (outcome === "win" && !series && !friend && !ghost && totals[side] === rival.judges.length - 1) {
      // 同じ顔ぶれで再戦できるCPUの一戦勝負。相手に入れた人も、見送った人も対象。
      const index = votes.findIndex(v => v.side !== side);
      const guest = rival.judges[index];
      // 飛び入りのひとことが投票欄に出ていれば、同じ台詞を繰り返さず好みを添える。
      const hint = guest.comment === votes[index].reason
        ? GENRES[favoriteTaste(guest)].name + "が好き　吸い感は「" + guest.feel + "」"
        : "「" + guest.comment + "」";
      title.parentElement.append(el("div.sv-dr-hint.sv-dr-last-vote", { role: "status" }, [
        el("b", "満票まであと1票　" + (guest.alias ?? guest.name) + "のヒント"), el("span", hint),
      ]));
    }
    // スキップ直前に変わったURLは、hashchangeが開票後に届いても受け取らない。
    resultUrl = location.href;
    skip.hidden = true;
    stamps.finish(result);
    const character = players[side].character;
    if (character === FINAL.id || RIVALS.some(r => r.id === character)) {
      faces[side].querySelector(".sv-dr-face").append(stillButton(character, outcome, sound));
    }
    // 開票中や未提供のときは内訳を開かない。
    const { marks } = votes[1];
    if (marks) {
      // 部屋と画面の更新時期が違うと、同じ一台でも再計算の点数がずれる。
      // 両席の確定点と一致するときだけ、手元の採点条件と内訳を見せる。
      const parts = entries.map(balanceParts);
      const matches = parts.every((part, i) => part.mark === marks[i]);
      const label = matches ? "内訳" : "合計";
      slips[1].append(el("button.sv-dr-details", {
        type: "button", "aria-haspopup": "dialog", "aria-label": "半分先生の採点" + label + "を見る",
        onclick: () => {
          sound("cursor");
          openBalanceSheet(rival.judges[1], balanceTable(matches ? parts : null, marks), matches);
        },
      }, label));
    }
    views.hidden = footer.hidden = false;
    if (record) display(3);
    views.querySelector('[aria-pressed="true"]').focus({ preventScroll: true });
    sound("enter");
  }
  function tick() {
    if (!screen.isConnected) return;
    if (count === votes.length) return finish(false);
    reveal();
    sound("confirm");
    timer = setTimeout(tick, 720);
  }
  return new Promise(resolve => {
    function leave(action) {
      observer?.disconnect();
      screen.querySelector(".sv-dr-practice[open]")?.close();
      roomEnded?.removeEventListener("abort", endRoom);
      window.removeEventListener("hashchange", receive);
      resolve(action);
    }
    function receive({ newURL }) {
      if (!resultUrl || newURL === resultUrl || newURL !== location.href) return;
      resultUrl = newURL;
      if (!location.hash.startsWith("#ghost=")) return;
      // 発行・内訳ダイアログは結果画面の外にあるため、受取画面に残さない。
      document.querySelector("dialog.vg-editor[open], dialog.sv-judges-sheet[open]")?.close();
      leave("challenge");
    }
    // 通信戦と受諾済みの挑戦状は、それぞれの進行に任せる。
    if (!friend && !ghost && (!series || seriesWinner(series) !== null)) {
      window.addEventListener("hashchange", receive);
    }
    const exit = (label, type, action) => el("button." + type, { type: "button", text: label, onclick: () => {
      sound("confirm");
      leave(action);
    } });
    const next = !series ? "再戦" : seriesWinner(series) !== null ? "もう一度戦う"
      : series.draw ? "同じ店で再戦" : series.shops.length === 2 ? "最終戦へ" : "第2戦へ";
    const back = exit(ghost ? "終了" : friend ? "退室" : "選び直す", "sv-back", "back");
    const again = exit(next, "sv-go", "rematch");
    footer.append(back, again);
    function endRoom() {
      stamps.dispose();
      // 開いている配合・採点内訳はそのまま読み返せるようにする。
      const focused = document.activeElement === again;
      back.textContent = "戻る";
      again.replaceWith(el("span.sv-dr-ended", { role: "status" },
        roomEnded.reason === "version" ? "対戦ルール更新のため再読み込みしてください"
          : roomEnded.reason === "forbidden" ? "席に戻れません" : "部屋が閉じました"));
      if (focused) back.focus({ preventScroll: true });
    }
    if (roomEnded?.aborted) endRoom();
    else roomEnded?.addEventListener("abort", endRoom, { once: true });
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) finish(true);
    else timer = setTimeout(tick, 400);
  });
}
