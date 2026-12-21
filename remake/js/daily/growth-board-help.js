// 心得の盤の「？」（絵つきの見方。2026-11-11 オーナー「UIが文字が多くてごちゃついてる。基本アイコンとか絵でシンプルにして、
// その代わり？や、チュートリアルを充実させる」SBD116）。
// 盤・レベルアップの画面から外した説明（凡例・火種の使い道・効く場面・決まり）をここに集め、絵と短い一行で、ページをめくって読む。
// 絵は盤と同じ画像（remake/img/ui/growth_board/）。読めない時は形だけが出る。規則・保存には触れない。
import { el } from "../core/util.js";
import { portraitOnly } from "../core/portrait-mode.js";
import { modal } from "../core/ui.js";
import { SE } from "../core/audio.js";
import { BOARD_JA, BOARD_WHERE, HIDANE_NAME, PERK_TIERS, GATE_TIER, SQUARE_PERKS, perkIcon } from "../core/growth-board-data.js";
import { FRESHNESS_HELP, HIDANE_PER_LEVEL, KEY_GIFT, COLORED_GIFT, WIN_HIDANE, BOARD_TOTAL, COLOR_LIMIT } from "../core/growth.js";

// 盤のヘルプはページをめくっても、同じ小窓と送りボタンを使う。
// 縦ではシートの部品だけを組む。従来の写しで省いていた飾り（aria-hidden）は読み込まない。
const ROWS = new Set(["gh-dots", "gh-head", "gh-nav", "gh-inline", "gh-count", "gh-list", "gh-art", "gh-gains", "gh-gain-fires", "gh-perks"]);
function part(spec, attrs = {}, children = []) {
  if (!portraitOnly()) return el(spec, attrs, children);
  if (Array.isArray(attrs)) { children = attrs; attrs = {}; }
  if (attrs["aria-hidden"]) return null;
  const [tag, ...names] = spec.split(".");
  const kind = tag === "button" ? "btn" : tag === "img" ? "img" : /^h[34]$/.test(tag) ? "h" : "blk";
  const row = tag === "li" || ROWS.has(names[0]);
  const style = kind === "blk" ? (row ? ".rs-row" : ".rs-col") : kind === "btn" ? ".rs-col" : kind === "h" ? `.rs-${tag}` : "";
  const classes = names.map(name => `.s-${name}`).join("");
  const { dataset, text, ...rest } = attrs;
  return el(`${kind === "btn" || kind === "img" ? tag : "div"}.rs-${kind}${style}${classes}`, {
    ...rest, text, dataset: { kind, ...(dataset?.test ? { test: `sheet-${dataset.test}` } : {}) },
  }, children);
}

const ART = "img/ui/growth_board/";
const pic = (file, cls = "") => {
  if (portraitOnly() && !cls) return null;
  const img = part(`img.gh-pic${cls}`, { src: `${ART}${file}`, alt: "", draggable: "false" });
  img.addEventListener("error", () => { if (portraitOnly()) img.remove(); else img.classList.add("missing"); });
  return img;
};
/** 見本のマス（形と状態だけ。押せない） */
const sample = (kind, state = "", inner = null) => portraitOnly() ? null : part(`span.gh-node.k-${kind}${state ? `.s-${state}` : ""}`, { "aria-hidden": "true" }, [inner,
  state === "lit" ? part("i.gh-mark", { text: "✓" }) : state === "pending" ? part("i.gh-mark", { text: "+" }) : null]);
const fire = (kind) => part(`span.gh-fire.k-${kind}`, { "aria-hidden": "true" }, [pic(`hidane_${kind}.webp`)]);
const row = (art, title, text) => part("li.gh-row", [part("span.gh-art", [].concat(art)), part("div.gh-text", [part("b", { text: title }), text ? part("span", { text }) : null])]);
const gain = (label, fires) => part("li.gh-gain", [part("span.gh-gain-label", { text: label }), part("span.gh-gain-fires", fires)]);
const n = (kind, count) => part("span.gh-count", [fire(kind), part("b", { text: `×${count}` })]);
/** 「ながれ」の手順（GB05・SBD124）: 丸い台に手順の絵（flow_1〜4.webp）。番号は台の右下の小さな札。絵が読めない時は今までの番号の丸だけ */
const step = (i) => part("span.gh-step", [pic(`flow_${i}.webp`, ".gh-step-pic"), part("i.gh-step-no", { text: String(i) })]);

/** 能力のアイコンの意味（盤の右の横棒・能力のマスの絵）。数字は盤の右に出るので、ここは何が伸びるかだけ */
export const PERK_HELP = Object.freeze({
  stamina: "最大体力が増える", sleep: "寝た時の体力の戻りが増える", charm: "好感度が上がりやすい", stage: "大会の審査員の第一印象が上がる",
  heat: "炭焼き・熱管理のジャスト帯が広がる", pull: "吸い出しのジャスト帯が広がる", dodge: "蒸らしで雑念に当たりにくくなる", breath: "リフレッシュの範囲が広がる",
  floorRare: "店番にレア客が来やすくなる", floorTop: "店番でトップ替えを頼まれやすくなる",
  floorMatch: "店番のリロードで注文に合うミックスが出やすくなる",
  gauge: "作りのゲージがゆっくりになる", leaf: "吸いすぎても葉が傷みにくい", tongue: "フレーバーの熟練度が伸びやすい", coal: "炭の熱が下がりにくい",
  exp: "もらえる経験値が増える（レベルが早く上がる）", luck: "パッキースロットで揃った時の経験値が増える",
});

/** ページ（題・絵つきの行）。id は開く場所の指定に使う */
export const HELP_PAGES = Object.freeze([
  { id: "flow", title: "ながれ", build: () => part("ol.gh-flow", [
    part("li", [step(1), part("div", [part("b", { text: "経験値をためる" }), part("span", { text: "人との交流や外出、シーシャ作り、大会で経験値が入る。" })])]),
    part("li", [step(2), part("div", [part("b", { text: "その場でレベルアップ" }), part("span.gh-inline", [n("any", HIDANE_PER_LEVEL), part("span", { text: "火種が手に入る" })])])]),
    part("li", [step(3), part("div", [part("b", { text: "観音堂などで振り返る" }), part("span", { text: "初回の案内後は、地図のメニューからも「心得の盤」を開ける。" })])]),
    part("li", [step(4), part("div", [part("b", { text: "火種でマスを灯す" }), part("span", { text: "灯した分だけ力が伸びる。時間も体力も使わない。" })])]),
  ]) },
  { id: "fire", title: "火種", build: () => part("div", [
    part("ul.gh-list", [
      row(fire("any"), HIDANE_NAME.any, "能力・スキル・人のマスに使う。受け取りの上限に届くと、色のマスにも使える。"),
      row([fire("body"), fire("sense"), fire("wisdom")], `色の火（${HIDANE_NAME.body}・${HIDANE_NAME.sense}・${HIDANE_NAME.wisdom}）`, "ひし形の「色のマス」を灯す。どの色の火でも使える。"),
    ]),
    // 火種はふつうのマス、色の火は色のマスだけ（2026-12-11 SBD169）。色の火が使い道なく余らないよう、持てる数を決めてある（core/growth-color.js）
    part("p.gh-note", { text: "色の火は、まだ灯していない色のマスの数まで持てる。余った分は火種に変わる。" }),
    part("p.gh-note", { text: `上限は各色${COLOR_LIMIT}個。くじでは通常の箱のラストワン賞で一度だけ手に入る。` }),
    part("h4.gh-sub", { text: "もらえる時" }),
    part("ul.gh-gains", [
      gain("レベルが1つ上がる", [n("any", HIDANE_PER_LEVEL)]),
      gain("節目（Lv.10ごと）", [n("body", KEY_GIFT.color), n("any", KEY_GIFT.any)]),
      gain("♥5になった人から", [n("sense", KEY_GIFT.color), n("any", KEY_GIFT.any)]),
      gain("大会で一台を仕上げる", [n("wisdom", COLORED_GIFT)]),
      gain("大会で優勝", [n("any", WIN_HIDANE)]),
      gain("通常くじのB賞（各店で初回）", [n("any", 1)]),
      gain("遊びのご褒美・ラストワン賞", [n("body", 1)]),
    ]),
  ]) },
  { id: "kinds", title: "マスの種類", build: () => part("ul.gh-list", [
    row(sample("stat", "", pic("icons/perk_stamina.webp")), "能力のマス", "火種1つで灯せる。灯すたびに能力が少し伸びる。"),
    row(sample("stat", "notable", pic("icons/perk_charm.webp")), "金のマス", "金の★が目印。火種1つで、能力が通常の2倍伸びる。"),
    row(sample("stat", "feature", pic("icons/perk_heat.webp")), "✦のマス", "灯すと、できることが1つ増える"),
    row(sample("skill", "", pic("frame_skill.webp")), "スキル", "六角の枠のマスに火種を2〜7個使うと、新しい技や便利な効果が手に入る。"),
    row(sample("lesson", "", pic("frame_lesson.webp")), "人のマス", "条件を満たすと、火種1つでその人の技を覚えられる。ライバルの場合は1対1で勝とう。"),
    row(sample("gate", "", pic("hidane_body.webp")), "色のマス", "ひし形の枠に角炭。色の火1つで灯す。先の道が開き、このマスの力も入る"),
  ]) },
  // 人のマス（旧 授業。SBD140→SBD163）: 灯すまでの順番と札の下の印。盤の右のパネルの図と同じ順番
  { id: "lesson", title: "人のマス", build: () => part("ul.gh-list.gh-plain.gh-lesson", [
    row(part("span.gh-key", { text: "1" }), "出会う", "会うまでは錠の印。誰のマスかは伏せてある"),
    row(part("span.gh-key", { text: "2" }), "♥5まで仲良くなる", "スミさんなど、仲の良さを問わない人もいる"),
    row(part("span.gh-key", { text: "3" }), "盤で灯す", "道をつなげて火種1で灯す。灯したらすぐ身につく"),
    row(part("span.gh-key", { text: "VS" }), "ライバルは勝負", "ライバルのマスは、1対1のバトルで勝つと灯せる。好感度は関係ない"),
    row(part("span.gh-key", { text: "札" }), "条件の見方", "何が要るかは、マスを選ぶと表示される"),
    row(part("span.gh-tag.gb-lesson-tag.t-now", { text: "今" }), "今灯せる", "内省の時に、札を選んで「灯す」"),
  ]) },
  { id: "perks", title: "能力", build: () => part("div.gh-perks", Object.keys(BOARD_JA).map((k) => part(`section.gh-perk-col.b-${k}`, [
    part("h4", { text: `${BOARD_JA[k]}盤` }),
    part("ul", Object.entries(SQUARE_PERKS[k].perks).map(([key, p]) => part("li", { dataset: { perk: key } }, [
      part("span.gh-perk-icon", { "aria-hidden": "true" }, [pic(`icons/${perkIcon(key)}.webp`)]),
      part("div.gh-text", [part("b", { text: p.name }), part("span", { text: PERK_HELP[key] || "" })]),
    ]))),
  ]))) },
  { id: "states", title: "マスの状態", build: () => part("ul.gh-list", [
    row(sample("stat", "lit"), "灯した", "マスに✓がつき、道が太く光る"),
    row(sample("stat", "pending"), "組み直しで灯した", "＋と点線は仮置き。「決定」で確定する"),
    row(sample("stat", "ready"), "今灯せる", "暗いマスに金の輪がつく"),
    row(sample("stat", "far"), "道がまだ", "線でつながった隣を先に灯す。どの道から進んでもいい"),
    row(sample("lesson", "sealed", pic("silhouette_unknown.webp")), "まだ灯せない・錠", "まだ会っていない／条件がまだ"),
  ]) },
  { id: "how", title: "操作", build: () => part("ul.gh-list.gh-plain", [
    row(part("span.gh-key", { text: "1" }), "マスを押す", "灯すと何が変わるかが出る"),
    row(part("span.gh-key", { text: "2" }), "「灯す」", "その場で灯って身につく。選んだマスをもう一度押しても灯る"),
    row(part("span.gh-key", { text: "→" }), "近くのスキル", "育成のまとめから、近くのスキルを選ぶと移動できる"),
    row(part("span.gh-key", { text: "＋" }), "拡大・移動", "全体／少しヒキの切り替えと、ドラッグ・スクロール"),
  ]) },
  { id: "rules", title: "決まり", build: () => part("ul.gh-list.gh-plain", [
    row(part("span.gh-key", { text: "初" }), "初回ボーナス", "初めての交流や訪問では、追加のEXPが入る。相手や場所ごとに、1周に1回ずつもらえる。"),
    row(part("span.gh-key", { text: "学" }), `再訪の基本EXP（${FRESHNESS_HELP.period}）`, [
      `同じ人や場所を訪れると、${FRESHNESS_HELP.firstReduced}回目から基本EXPが減る。`,
      `毎日1回ずつ通うと、${FRESHNESS_HELP.firstReduced}日目からは通常の${FRESHNESS_HELP.steps[1].percent}%。途中で別の場所に寄っても回数は残る。`,
      "地図の「？」で倍率を確認できる。",
    ].join("")),
    row(part("span.gh-key", { text: "帯" }), "遠いマスほど大きい", `近く ×${PERK_TIERS[1].mult}、中ほど ×${PERK_TIERS[2].mult}、色のマスの先 ×${PERK_TIERS[3].mult}、色のマス ×${GATE_TIER.mult}`),
    ...Object.keys(BOARD_JA).map((k) => row(part(`span.gh-key.b-${k}`, { text: BOARD_JA[k].slice(0, 1) }), `${BOARD_JA[k]}盤`, BOARD_WHERE[k])),
    row(part("span.gh-key", { text: "才" }), "行動の疲れ", "才能盤の能力マスで基礎体力が増え、疲れにくくなる。"),
    row(part("span.gh-key", { text: "直" }), "組み直し", "章や周回が始まって最初の行動をするまでは、盤を組み直せる。人のマスで覚えた技は残る。"),
    row(part("span.gh-key", { text: "数" }), `火種と色の火は合計${BOARD_TOTAL}個`, "すべてのマスを灯せる数が手に入る。全部受け取った後は、火種でも色のマスを灯せる。"),
  ]) },
]);

/** 見方を開く。page は開くページの id（省略で最初）。閉じるまで待つ */
export async function openBoardHelp({ page = "flow" } = {}) {
  let index = Math.max(0, HELP_PAGES.findIndex((p) => p.id === page));
  const title = part("h3.gh-title"), body = part("div.gh-page"), dots = part("div.gh-dots", { role: "tablist" });
  const prev = part("button.btn.small.gh-prev", { type: "button", text: "前へ", dataset: { test: "board-help-prev" } });
  const next = part("button.btn.small.primary.gh-next", { type: "button", text: "次へ", dataset: { test: "board-help-next" } });
  const direct = portraitOnly();
  const label = text => direct ? el("span.rs-inl", { text, dataset: { kind: "inl" } }) : el("span", { text });
  const draw = () => {
    const p = HELP_PAGES[index];
    title.textContent = `${index + 1}/${HELP_PAGES.length}　${p.title}`;
    body.replaceChildren(p.build());
    body.dataset.page = p.id;
    dots.replaceChildren(...HELP_PAGES.map((x, i) => part(`button.gh-dot${i === index ? ".on" : ""}`, { type: "button", role: "tab", title: x.title, "aria-label": x.title,
      "aria-selected": String(i === index), dataset: { test: `board-help-tab-${x.id}` }, onclick: () => go(i) }, [label(x.title)])));
    prev.disabled = index === 0; next.disabled = index === HELP_PAGES.length - 1;
  };
  const go = (i) => { index = Math.max(0, Math.min(HELP_PAGES.length - 1, i)); SE.click?.(); draw(); };
  prev.addEventListener("click", () => go(index - 1));
  next.addEventListener("click", () => go(index + 1));
  draw();
  const pages = part("div.gh", { dataset: { test: "board-help-pages" } }, [dots, part("div.gh-head", [title, part("div.gh-nav", [prev, next])]), body]);
  await modal({
    title: "育成の見方", className: "gboard-help",
    body: pages, verticalSheet: direct ? { tree: pages } : null,
    options: [{ label: "閉じる", value: true, primary: true, test: "board-help-close" }],
  });
}
