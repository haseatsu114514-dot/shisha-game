// 本編とは別ページの試遊用。保存は呼ばず、判定・支払い・習得は本編に任せる。
import { newGame, newState, enterEphemeralState } from "../../js/core/state.js";
import { ensureGrowth, HIDANE_KEYS, totalExpFor } from "../../js/core/growth.js";
import {
  BOARD_KEYS,
  BOARD_JA,
  HIDANE_NAME,
  HUB,
  overlapNote,
  FEATURES,
  boardRoutes,
  statCount,
  statTotal,
  perkOf,
  perkIcon,
  hasMet,
  lessonKnown,
  lessonLock,
  lightNodes,
  nodeStatus,
  pathTo,
  paymentFor,
  replay,
} from "../../js/core/growth-board.js";
import { byID as NODE_BY_ID, maps } from "./constellations.js";
import { camera } from "./camera.js";

const $ = (s) => document.querySelector(s);
const icons = {
  summary: "M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14",
  sound: "M3 9h4l5-4v14l-5-4H3z M16 9q3 3 0 6M19 6q6 6 0 12",
  mute: "M3 9h4l5-4v14l-5-4H3z M16 10l5 5m-5 0 5-5",
  next: "M12 2v4m0 12v4M2 12h4m12 0h4M12 4a8 8 0 1 1-.01 0M12 10l2 2-2 2-2-2z",
  overview: "M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6",
  in: "M5 12h14M12 5v14",
  out: "M5 12h14",
  close: "M6 6l12 12M6 18 18 6",
  more: "M9 5l7 7-7 7",
  check: "M4 12l5 5 11-11",
  lock: "M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 14v3",
  body: "M12 2l2.6 7.4L22 12l-7.4 2.6L12 22l-2.6-7.4L2 12l7.4-2.6zM19 2v4m-2-2h4",
  sense: "M2 12Q12-2 22 12 12 26 2 12zM12 8a4 4 0 1 1-.01 0",
  wisdom: "M12 8Q9 3 3 3v13q5 0 9 5 4-5 9-5V3q-6 0-9 5v13M6 8l3 2m6 0 3-2",
  flame: "M13 2C14 9 4 10 6 17Q7 21 11 22Q8 17 14 13Q14 16 16 17Q17 20 14 22C24 19 18 6 13 2Z",
};
const svg = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[k]}"/></svg>`;
const pic = (src, cls = "") => `<img class="${cls}" alt="" draggable="false" src="${src}">`;
const art = (key) => "../../img/ui/growth_board/" + key + ".webp";
const fire = (k) => pic(art("hidane_" + k), "fire");
const people = { minto: "みんと", hiyori: "ひより", tsumugi: "つむぎ", sumi: "スミさん", adam: "アダム", naru: "なる" };
const accents = {
  minto: "#77efd2", hiyori: "#ffab98", tsumugi: "#e4a5ff",
  sumi: "#92b5f3", adam: "#f89073", naru: "#ffd077",
};
const plane = $("#plane"),
  dialog = $("dialog");
let g,
  board,
  selected,
  view,
  guide,
  practice,
  sound = true,
  audio;
const cam = camera($("#map"), () => selected);
const nodes = () => maps[board];
const status = (n) => nodeStatus(n, g, view);
const available = () => nodes().filter((n) => status(n) === "available");
const hidden = (n) => n.kind === "lesson" && !lessonKnown(n, g);
const known = (n) => n.kind === "lesson" && !hidden(n);
const title = (n) => {
  if (hidden(n)) return hasMet(n.who) ? "まだ秘めた力" : "まだ見ぬ縁";
  return perkOf(n)?.notable?.name || perkOf(n)?.name || n.name;
};
const desc = (n) => {
  if (hidden(n)) return hasMet(n.who) ? "物語が進むとスキルが見える" : "出会うと顔とスキルがわかる";
  return perkOf(n)?.short || n.short;
};
const portrait = (n) => pic("../../img/ui/face_icons/new/face_" + n.who + ".webp", "face");
const clasp = `<svg class="clasp" viewBox="0 0 32 32" aria-hidden="true">
  <path d="M9 14V10a7 7 0 0 1 14 0v4" stroke-width="3"/>
  <path fill="currentColor" fill-rule="evenodd" stroke="none"
    d="M6 12h20q2 0 2 2v10q0 2-2 2l-10 4-10-4q-2 0-2-2V14q0-2 2-2ZM16 16a2.6 2.6 0 0 0-1.35 4.8l-.8 3.3h4.3l-.8-3.3A2.6 2.6 0 0 0 16 16Z"/>
</svg>`;
const mount = `<svg class="mount" viewBox="-50 -50 100 100" aria-hidden="true">
  <circle r="39" stroke-width="2.7"/>
  <path d="M-40-14Q-34-34-13-40 M13-40Q34-34 40-14 M40 14Q34 34 13 40 M-13 40Q-34 34-40 14"/>
  <path fill="currentColor" stroke="none" d="M0-50 5-43 0-36-5-43ZM0 50 5 43 0 36-5 43ZM-50 0-43-4-38 0-43 4ZM50 0 43-4 38 0 43 4Z"/>
</svg>`;
const picture = (n) => {
  if (hidden(n)) return clasp;
  if (known(n)) return `<span class="cameo" style="--accent:${accents[n.who]}">${portrait(n)}${mount}</span>`;
  if (n.kind === "gate") return fire(n.board);
  return pic(art("icons/" + (n.kind === "skill" ? "skill_" + n.id : perkIcon(n.perk))));
};
const type = (n) =>
  n.kind === "lesson"
    ? hidden(n)
      ? "人のマス"
      : people[n.who] + "のスキル"
    : n.kind === "skill"
      ? "スキル"
      : n.kind === "gate"
        ? "色のマス"
        : n.notable
          ? "金のマス"
          : "能力";
function reason(n) {
  const st = status(n);
  if (st === "sealed") {
    if (hidden(n)) return hasMet(n.who) ? "物語の先" : "未対面";
    const lock = lessonLock(n, view.unlocked);
    return lock.battle ? "1対1で勝つ" : `♥${lock.heartNow} / ${n.need}`;
  }
  if (st === "short") return n.kind === "gate" ? "色の火が必要" : `火種があと${n.cost - g.hidane.any}つ必要`;
  return { available: "今灯せる", unlocked: ["lesson", "skill"].includes(n.kind) ? "習得済み" : "点灯済み", far: "道の先" }[
    st
  ];
}

function start(empty = false) {
  const s = newGame(null);
  s.chapter = 2;
  s.flags._hiyori_real_self_known = true;
  for (const id in people) s.met[id] = true;
  Object.assign(s.affinity, { minto: 100, hiyori: 45, tsumugi: 100, naru: 50 });
  g = ensureGrowth(s);
  Object.assign(g, {
    level: 20,
    xp: totalExpFor(20),
    earned: 24,
    hidane: { any: 20, body: 2, sense: 1, wisdom: 1 },
    colorIssued: { body: 2, sense: 1, wisdom: 1 },
  });
  if (!empty) lightNodes(["B1", "B2", "B3", "B5", "B6", "S1", "S2", "W1"]);
  $("#level").innerHTML = `Lv. <b>${g.level}</b>`;
  switchBoard("body");
}

function chime(gain = false) {
  if (!sound || !window.AudioContext) return;
  audio ||= new AudioContext();
  if (audio.state === "suspended") audio.resume();
  const root = [392, 440, 523.25][BOARD_KEYS.indexOf(board)];
  for (const [i, f] of (gain ? [1, 1.5, 2, 2.5] : [1.5]).entries()) {
    const osc = audio.createOscillator(),
      amp = audio.createGain(),
      t = audio.currentTime + i * 0.064;
    osc.frequency.value = root * f;
    amp.gain.setValueAtTime(0, t);
    amp.gain.linearRampToValueAtTime(gain ? 0.055 : 0.025, t + 0.012);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + (gain ? 0.9 : 0.17));
    osc.connect(amp).connect(audio.destination);
    osc.start(t);
    osc.stop(t + 1);
  }
}

function switchBoard(k) {
  board = k;
  document.body.dataset.board = k;
  guide = null;
  view = replay(g, []);
  selected = available().find((n) => n.gx === 0) || available()[0] || nodes()[0];
  render();
  cam.measure(nodes());
  cam.overview(true);
}
function render() {
  $(".reward")?.remove();
  const focused = document.activeElement.dataset.tab;
  $("#wallet").innerHTML = HIDANE_KEYS.map(
    (k) => `<span data-fire="${k}">${fire(k)}<small>${HIDANE_NAME[k]}</small><b>${g.hidane[k]}</b></span>`
  ).join("");
  $("#tabs").innerHTML = BOARD_KEYS.map((k) => {
    const count = statCount(k, view.unlocked);
    return `<button data-tab="${k}" aria-pressed="${board === k}">${svg(k)}<strong>${BOARD_JA[k]}</strong>
      <span>${count}<small> / ${statTotal(k)}</small></span></button>`;
  }).join("");
  $("#next").removeAttribute("aria-label");
  $("#next").innerHTML = svg("next") + (available().length ? "灯せるマス" + svg("more") : "育成のまとめ");
  renderMap();
  renderCard();
  if (focused) $(`[data-tab="${focused}"]`).focus({ preventScroll: true });
}

function renderMap() {
  const route = guide || (status(selected) === "sealed" ? [] : pathTo(selected.id, view.unlocked).path);
  const lit = (id) => id === HUB || view.unlocked.has(id);
  const lines = [];
  for (const n of nodes()) {
    for (const id of n.links) {
      if (id !== HUB && id > n.id) continue;
      const other = NODE_BY_ID[id] || { gx: 0, gy: 0 };
      const path =
        (lit(id) && route[0] === n.id) || (lit(n.id) && route[0] === id) || (route.includes(id) && route.includes(n.id));
      const cls = lit(id) && lit(n.id) ? "lit" : path ? "route" : lit(id) || lit(n.id) ? "near" : "";
      const x = n.gx * 100,
        y = n.gy * 100,
        a = other.gx * 100,
        b = other.gy * 100;
      // 道を少したわませ、両端を隣の紋の下に隠す。
      const bend = board === "sense" ? Math.sign(x*b-y*a) * (Math.hypot(a-x,b-y)<180 ? .09 : .12) : (x+a>0 ? .1 : -.1);
      const d = `M${x} ${y} Q${(x + a) / 2 + (b - y) * bend} ${(y + b) / 2 + (x - a) * bend} ${a} ${b}`;
      // 連結順に関係なく、点線は灯した側から選んだマスへ流す。
      const reverse = path && route.indexOf(n.id) < route.indexOf(id);
      lines.push(`<path class="${cls}${reverse ? " reverse" : ""}" d="${d}"/>`);
    }
  }
  const hub = `<div class="hub" aria-hidden="true">${pic(art("hub_" + board))}${fire(board)}</div>`;
  const cells = nodes()
    .map((n) => {
      const st = status(n),
        current = n === selected;
      const mark =
        st === "unlocked"
          ? svg("check")
          : st === "sealed" && !hidden(n)
            ? svg("lock")
            : n.kind === "skill" || n.cost > 1
              ? fire("any") + n.cost
              : "";
      return `<button data-id="${n.id}" class="node ${n.kind}${hidden(n) ? " unknown" : ""}${n.notable ? " notable" : ""}${route.includes(n.id) ? " trail" : ""}"
      data-status="${st}" aria-pressed="${current}" aria-label="${known(n) ? people[n.who] + "の" : ""}${title(n)}　${reason(n)}" tabindex="${current ? 0 : -1}"
      style="left:calc(var(--cell)*${n.gx});top:calc(var(--cell)*${n.gy})">
      <i class="gem">${picture(n)}</i>${n.feature || n.notable ? '<i class="star">✦</i>' : ""}
      ${mark ? `<em>${mark}</em>` : ""}${current ? '<i class="cursor"></i>' : ""}
    </button>`;
    })
    .join("");
  plane.innerHTML = `<svg class="roads" viewBox="-650 -700 1300 1300" aria-hidden="true">${lines.join("")}</svg>${hub}${cells}`;
}

const price = (k, amount) => `<span class="cost">${fire(k)}${HIDANE_NAME[k]} <b>× ${amount}</b></span>`;
function renderCard() {
  const n = selected,
    st = status(n);
  const pay = paymentFor(n, view.hidane, view.ctx);
  const k = pay ? Object.keys(pay)[0] : n.kind === "gate" ? n.board : "any";
  const label = reason(n);
  const card = $("#card");
  card.dataset.status = st;
  card.classList.toggle("character", known(n));
  card.classList.toggle("unknown", hidden(n));
  card.style.setProperty("--accent", known(n) ? accents[n.who] : "");
  $(".copy").innerHTML = `<div class="seal">${picture(n)}</div><div class="text">
    <div class="meta">${type(n)}<span>${label}</span></div>
    <h2>${title(n)}</h2>
    <p>${desc(n)}${n.feature ? `<span class="feature">✦ ${FEATURES[n.feature].short}</span>` : ""}</p></div>
    <button data-act="detail">詳しく${svg("more")}</button>`;
  const ready = st === "available";
  $("#payment").innerHTML =
    st === "far"
      ? `あと <b>${pathTo(n.id, view.unlocked).path.length}</b> マス`
      : st === "unlocked"
        ? svg("check") + label
        : hidden(n)
          ? "物語を進めよう"
          : !pay && n.kind === "gate"
            ? "色の火 × 1"
            : price(k, n.cost);
  const primary = $("#primary");
  primary.disabled = st === "sealed";
  primary.innerHTML = ready
    ? svg("flame") + (known(n) ? "習得する" : "灯す")
    : st === "far"
      ? "道順を見る"
      : st === "sealed"
        ? svg("lock") + "未解放"
        : guide && st === "unlocked"
          ? "道の続きへ"
          : available().length
            ? "次の候補" + svg("more")
            : "まとめ";
  if (guide) {
    $("#next").setAttribute("aria-label", "道案内をやめる");
    $("#next").innerHTML = svg("close") + title(NODE_BY_ID[guide.at(-1)]) + "まで " + guide.length + "マス";
  }
}

function select(n, center = false, keepGuide = false) {
  if (!keepGuide) guide = null;
  selected = n;
  render();
  cam.focus(n, center);
}
function next() {
  if (guide) {
    select(selected);
    return;
  }
  const choices = available();
  if (!choices.length) return summary();
  select(choices[(choices.indexOf(selected) + 1) % choices.length], true);
}

function ignite() {
  const n = selected;
  if (status(n) !== "available" || !lightNodes([n.id]).length) return;
  view = replay(g, []);
  chime(true);
  if (guide) {
    guide.shift();
    if (!guide.length) guide = null;
  }
  render();
  const source = $(`[data-fire="${Object.keys(g.paid[n.id])[0]}"]`);
  const node = $(`[data-id="${n.id}"]`);
  node.classList.add("fresh");
  source.classList.add("spent");
  if (n.kind === "lesson" || n.kind === "skill") reward(n);
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
    for (let i = 0; i < 12; i++) {
      const spark = document.createElement("i");
      spark.className = "spark";
      spark.style.setProperty("--angle", i * 30 + "deg");
      spark.style.animationDelay = (i % 3) * 0.05 + "s";
      node.append(spark);
      spark.onanimationend = () => spark.remove();
    }
  }
  if (guide) {
    const route = guide;
    setTimeout(
      () => {
        if (guide === route && selected === n) select(NODE_BY_ID[route[0]], false, true);
      },
      n.kind === "skill" ? 1900 : 660
    );
  }
}

function sheet(heading, body, footer = "") {
  dialog.innerHTML = `<div class="sheet-head"><h2 id="heading">${heading}</h2>
    <button data-act="close" aria-label="閉じる">${svg("close")}</button></div>
    <div class="sheet-body">${body}</div>${footer ? "<footer>" + footer + "</footer>" : ""}`;
  if (!dialog.open) dialog.showModal();
  dialog.querySelector("[data-act=close]").focus();
}

function row(n, end) {
  return `<button class="row" data-jump="${n.id}"><i>${picture(n)}</i>
    <span><b>${title(n)}</b><small>${desc(n)}</small></span>${end}${svg("more")}</button>`;
}

function routeSheet() {
  const { path } = pathTo(selected.id, view.unlocked);
  const trial = replay(g, path);
  const cost = path.reduce((sum, id) => {
    const n = NODE_BY_ID[id];
    const k = Object.keys(trial.pays[id] || {})[0] || (n.kind === "gate" ? "color" : "any");
    sum[k] = (sum[k] || 0) + n.cost;
    return sum;
  }, {});
  const bill = Object.entries(cost)
    .map(([k, v]) => (k === "color" ? "色の火 × " + v : price(k, v)))
    .join("　");
  const obstacle = path.find((id) => !trial.pays[id]);
  const hint = obstacle ? `「${title(NODE_BY_ID[obstacle])}」の手前まで灯せます。` : "上から順に、一つずつ灯せます。";
  sheet(
    title(selected) + "への道",
    `<p class="bill">合計　${bill}</p>
    ${path.map((id) => row(NODE_BY_ID[id], trial.pays[id] ? svg("check") : svg("lock"))).join("")}
    <p>${trial.pending.length ? hint : "最初のマスに必要な火が足りません。"}</p>`,
    '<button data-act="guide">最初のマスへ</button>'
  );
}

function skillImage(n) {
  const manga = {
    K01: "prep",
    K02: "notebook",
    K03: "morning",
    K05: "morning",
    K06: "steam_calm",
    K17: "prep",
    K18: "prep",
    K22: "steam_calm",
    K23: "notebook",
    K24: "notebook",
    K25: "k04",
    K26: "k16",
    K27: "prep",
    K28: "k04",
    K29: "k16",
    K30: "k07",
  };
  return pic(art("skill_art/sk_" + (manga[n.id] || n.id.toLowerCase())), "comic");
}

function reward(n) {
  const banner = document.createElement("div");
  banner.className = "reward";
  banner.setAttribute("role", "status");
  if (known(n)) {
    banner.classList.add("character");
    banner.style.setProperty("--accent", accents[n.who]);
    banner.innerHTML = `${portrait(n)}<div><small>${people[n.who]}のスキル習得</small><strong>${title(n)}</strong></div>`;
  } else {
    banner.innerHTML = skillImage(n) + `<div><small>スキル習得</small><strong>${title(n)}</strong></div>`;
  }
  $("#map").append(banner);
  setTimeout(() => banner.remove(), 2300);
}

function characterDetail(n) {
  // 正体が分かるまでは、内部の場面名や人物ごとの条件も見せない。
  if (hidden(n)) {
    const hint = hasMet(n.who) ? "物語をもう少し進めると、このマスの中身がわかります。"
      : "物語の中でこの人に出会うと、顔とスキルが見えるようになります。";
    return sheet(title(n), `<div class="detail"><i>${clasp}</i>人のマス　${reason(n)}</div><p>${hint}</p>`);
  }
  const name = people[n.who], lock = lessonLock(n, view.unlocked);
  const condition = n.rival ? `${name}との1対1で勝利` : n.need ? `${name}との好感度 ♥${n.need}` : "灯したマスから道をつなぐ";
  const hearts = n.need ? `<span class="hearts" aria-label="好感度 ${lock?.heartNow ?? n.need} / ${n.need}">
    ${Array.from({length:n.need}, (_, i) => `<b class="${i < (lock?.heartNow ?? n.need) ? "lit" : ""}">♥</b>`).join("")}</span>` : "";
  sheet(title(n), `<div class="bond" style="--accent:${accents[n.who]}">
    ${portrait(n)}<div><strong>${name}</strong>${hearts}<span>${reason(n)}</span></div></div>
    <p>${n.text}</p>${status(n) === "unlocked" ? "" : `<h3>習得条件</h3><p>${condition}</p>`}`);
}

function detail() {
  const n = selected,
    p = perkOf(n);
  if (n.kind === "lesson") return characterDetail(n);
  let extra = n.kind === "skill" ? skillImage(n) : "";
  const note = overlapNote(n, g, view.unlocked);
  if (note) extra += `<p>${note}</p>`;
  if (p?.notable) extra += `<p>${p.notable.text}</p>`;
  if (n.feature) extra += `<p>✦ ${FEATURES[n.feature].text}</p>`;
  if (n.kind === "gate")
    extra += "<p>ひし形には色の火を使います。この盤と同じ色が先に選ばれ、なければ別の色でも灯せます。</p>";
  sheet(
    title(n),
    `<div class="detail"><i>${picture(n)}</i>${type(n)}　${reason(n)}</div>
    <p>${p?.text || n.text}</p>${extra}${n.scene ? "<p>効く場面　" + n.scene + "</p>" : ""}`
  );
}
function skills() {
  const choices = nodes().filter(
    (n) => (n.kind === "lesson" || n.kind === "skill") && !hidden(n) && status(n) !== "unlocked"
  );
  const routes = boardRoutes(board, view.unlocked);
  const ordered = choices
    .map((n) => ({ n, path: routes(n.id).path }))
    .sort((a, b) => a.path.length - b.path.length);
  const list = ordered.map(({ n, path }) => row(n, status(n) === "sealed" ? svg("lock") : "あと" + path.length + "マス"));
  sheet(
    BOARD_JA[board] + "盤のスキル",
    list.join("") || "<p>今見えているスキルをすべて覚えました。</p>",
    '<button data-act="summary">育成のまとめ</button>'
  );
}

function summary() {
  const list = g.nodes
    .slice()
    .reverse()
    .map((id) => NODE_BY_ID[id]);
  sheet(
    "育成のまとめ",
    BOARD_KEYS.map((k) => {
      const lit = list.filter((n) => n.board === k);
      return `<h3>${BOARD_JA[k]}盤　${lit.length}マス</h3>${lit.map((n) => row(n, "")).join("")}`;
    }).join(""),
    '<button data-act="skills">スキルを探す</button><button data-act="reset">試遊をやり直す</button>'
  );
}

function help() {
  sheet(
    "盤の見方",
    `<h3>光るマスから、道を伸ばす</h3>
    <p>マスを選ぶと効果と費用がわかります。「灯す」を押すと火を使い、隣へ進めます。✓ は灯した印です。</p>
    <p class="legend">${fire("any")} 火種</p><p>丸は能力、六角はスキル。金のマスは効果が大きめです。</p>
    <p class="legend">${svg("lock")} 人のマス</p><p>出会うと錠が顔に変わります。顔に小さな錠が残っていたら、「詳しく」で好感度や勝負の条件を確認できます。</p>
    <p class="legend">${BOARD_KEYS.map(fire).join("")} 色の火</p><p>ひし形のマス専用です。まず盤と同じ色から使います。</p>
    <h3>遠くのマスまで進むには</h3>
    <p>盤をなぞって移動し、ピンチで拡大・縮小。「全体」で見渡して、気になるマスを選び、「道順を見る」で道をたどれます。</p>
    <p>上の本で灯したマスを確認できます。盤の名前の横は、基本の能力マスを灯した数です。</p>
    <p>この試遊は本編のセーブに影響しません。ページを開き直すと最初の状態に戻ります。</p>`,
    '<button data-act="learn">灯し方を練習</button><button data-act="reset">試遊をやり直す</button>'
  );
}

// 練習では本編と同じ消費・つながりを試す。途中で抜けても元の残高と道案内に戻る。
function learn() {
  if (dialog.open) dialog.close();
  const temp = newState();
  practice = {
    previous: { g, board, selected, view, guide },
    restore: enterEphemeralState(temp),
    position: cam.savePosition(),
  };
  g = ensureGrowth(temp);
  g.earned = 5;
  g.hidane.any = 4;
  g.colorIssued.body = g.hidane.body = 1;
  lightNodes(["B1"]);
  document.body.classList.add("learning");
  $("#level").textContent = "練習中";
  $("#coach").hidden = false;
  for (const el of document.querySelectorAll("#tabs,#summary,#wallet,#help")) el.inert = true;
  switchBoard("body");
  select(NODE_BY_ID.B4, true);
  teach("start");
}
function finishPractice() {
  practice.restore();
  ({ g, board, selected, view, guide } = practice.previous);
  document.body.dataset.board = board;
  document.body.classList.remove("learning");
  $("#level").innerHTML = `Lv. <b>${g.level}</b>`;
  $("#coach").hidden = true;
  $("#map").removeAttribute("data-practice");
  for (const el of document.querySelectorAll("#tabs,#summary,#wallet,#help")) el.inert = false;
  render();
  cam.measure(nodes());
  practice.position();
  practice = null;
  (guide ? $("#next") : $("#learn")).focus({ preventScroll: true });
}
const steps = {
  start: ["1 / 3　丸は能力のマス", "白い火種で「人柄」を灯そう。"],
  choose: ["2 / 3　隣に道がつながった！", "矢印の六角形を選ぼう。", "選択待ち"],
  skill: ["2 / 3　六角形はスキル", "火種２つで「聞き上手」を灯そう。"],
  learned: ["聞き上手を習得！", "次は、少し先のひし形まで進もう。", "次へ"],
  gate: ["3 / 3　ひし形は色のマス", "赤い「紅火」を１つ使って灯そう。"],
  done: ["練習完了！", "遠いマスを選ぶと「道順を見る」で行き方がわかるよ。", "盤に戻る"],
};
function teach(step) {
  practice.step = step;
  $("#map").dataset.practice = step;
  const [heading, tip, action] = steps[step];
  $("#step").textContent = heading;
  $("#tip").textContent = tip;
  $("#skip").hidden = step === "done";
  const button = $("#primary");
  if (action) button.textContent = action;
  button.disabled = step === "choose";
  for (const n of plane.querySelectorAll(".node")) {
    const target = step === "choose" && n.dataset.id === "K25";
    n.disabled = !target;
    n.tabIndex = target ? 0 : -1;
  }
  (button.disabled ? $('.node:not(:disabled)') : button).focus({ preventScroll: true });
}
function practiceAction() {
  const step = practice.step;
  if (step === "done") return finishPractice();
  if (step === "learned") {
    g.earned += 3;
    g.hidane.any += 3;
    lightNodes(["B7", "B11", "B14"]);
    view = replay(g, []);
    select(NODE_BY_ID.BG3, true);
    return teach("gate");
  }
  if (step === "choose") return;
  ignite();
  teach({ start: "choose", skill: "learned", gate: "done" }[step]);
}

function primary() {
  if (practice) return practiceAction();
  const st = status(selected);
  if (st === "available") ignite();
  else if (st === "far") routeSheet();
  else if (st === "unlocked" && guide) select(NODE_BY_ID[guide[0]], false, true);
  else if (st !== "sealed") {
    guide = null;
    next();
  }
}
function keyboardMove(key) {
  const [x, y] = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[key];
  const score = (n) => {
    const dx = n.gx - selected.gx,
      dy = n.gy - selected.gy;
    const along = dx * x + dy * y,
      cross = Math.abs(dy * x - dx * y);
    return along > 0 && along >= cross ? along + cross * 1.5 - (selected.links.includes(n.id) ? 0.4 : 0) : Infinity;
  };
  const n = nodes()
    .slice()
    .sort((a, b) => score(a) - score(b))[0];
  if (isFinite(score(n))) select(n);
  $('[aria-pressed="true"].node').focus({ preventScroll: true });
}
document.addEventListener("keydown", (e) => {
  if (dialog.open || e.altKey || e.ctrlKey || e.metaKey) return;
  if (practice) {
    if (e.key === "Escape") finishPractice();
    if (e.key === "Enter" && e.repeat) e.preventDefault();
    return;
  }
  if (e.key.startsWith("Arrow")) {
    e.preventDefault();
    keyboardMove(e.key);
  } else if (e.key === "Enter" && (e.target === document.body || e.target.matches('.node[aria-pressed="true"]'))) {
    e.preventDefault();
    if (!e.repeat) primary();
  } else if (e.key === "Escape") cam.overview(false);
});
document.addEventListener("click", (e) => {
  const button = e.target.closest("button");
  if (!button) return;
  const { tab, id, jump, act } = button.dataset;
  if (button.id !== "primary" && button.id !== "sound") chime();
  if (act === "learn" || button.id === "learn") return learn();
  if (button.id === "skip") return finishPractice();
  if (practice) {
    if (practice.step === "choose" && id === "K25") {
      select(NODE_BY_ID.K25, true);
      teach("skill");
    }
    return;
  }
  if (tab) switchBoard(tab);
  if (id) {
    select(NODE_BY_ID[id], false, guide?.[0] === id);
    if (e.detail === 0) $(`[data-id="${id}"]`).focus({ preventScroll: true });
  }
  if (jump) {
    dialog.close();
    const n = NODE_BY_ID[jump];
    if (n.board !== board) switchBoard(n.board);
    select(n, true);
  }
  if (act === "close") dialog.close();
  if (act === "detail") detail();
  if (act === "summary") summary();
  if (act === "skills") skills();
  if (act === "guide") {
    dialog.close();
    guide = pathTo(selected.id, view.unlocked).path;
    select(NODE_BY_ID[guide[0]], true, true);
  }
  if (act === "reset")
    sheet(
      "試遊をやり直す",
      "<p>今回灯したマスを消して、どちらの状態から試しますか？</p>",
      '<button data-act="sample">最初の状態</button><button data-act="empty">すべて未点灯</button>'
    );
  if (act === "sample" || act === "empty") {
    dialog.close();
    start(act === "empty");
  }
});
function setSound(on) {
  sound = on;
  $("#sound").innerHTML = svg(sound ? "sound" : "mute");
  $("#sound").setAttribute("aria-pressed", sound);
  $("#sound").title = sound ? "効果音を消す" : "効果音を鳴らす";
}
for (const id of ["summary", "in", "out", "overview"]) $("#" + id).innerHTML = svg(id);
$("#overview").innerHTML += "<span>全体</span>";
$("#overview").onclick = () => cam.overview();
$("#in").onclick = () => cam.zoom(1.28);
$("#out").onclick = () => cam.zoom(0.78);
$("#primary").onclick = primary;
$("#next").onclick = next;
$("#summary").onclick = summary;
$("#wallet").onclick = $("#help").onclick = help;
$("#sound").onclick = () => {
  setSound(!sound);
  chime();
};
setSound(true);
// 試遊リンクから才能の地紋だけを朝日の案に切り替える。
if (new URLSearchParams(location.search).get("motif") === "dawn") $(".motif").classList.add("dawn");
$("#dust").innerHTML = Array.from(
  { length: 16 },
  () => `<i style="left:${Math.random() * 100}%;top:${Math.random() * 100}%;animation-delay:-${Math.random() * 9}s"></i>`
).join("");
start();
